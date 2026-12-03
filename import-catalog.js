/**
 * EYE CARE — Universal CSV Product & Variant Catalog Importer
 * 
 * Key Capabilities:
 * 1. Brand Grouping:
 *    - Recognizes and standardizes "Calvin Klein" brand naming and metadata.
 *    - Cross-links products under the brand structure for seamless storefront filtering.
 * 
 * 2. Multiple Image Rendering & Sequencing (Array / Carousel):
 *    - Extracts all sequential image URLs across both multi-column formats (scale-in src, transition src, image 1, image 2...)
 *      and delimited single-column formats (comma, newline, pipe, or semicolon separated).
 *    - Preserves strict sequential order [Perspective 1, Perspective 2, Packaging / Case, etc.].
 *    - Isolates image sequences per color variant so colorways never mix.
 * 
 * 3. High-Resolution Master Images:
 *    - Automatically strips downscaling query parameters (&width=533, ?width=533, &w=533, height constraints).
 *    - Removes Shopify thumbnail suffixes (_533x533, _compact, etc.) to deliver uncompressed original master assets.
 * 
 * 4. Master Database & State Synchronization:
 *    - Generates brand JSON & JS (calvin-klein-products.json, calvin-klein-data.js).
 *    - Synchronizes store-products.json & store-data.js with unified catalog data.
 */

const fs = require('fs');
const path = require('path');

// CLI Arguments: node import-catalog.js [csvFile] [brandName] [idStart]
const args = process.argv.slice(2);
const CSV_FILE = args[0] || 'calvin-klein.csv';
const BRAND_OVERRIDE = args[1] || 'Calvin Klein';
const ID_START = parseInt(args[2], 10) || 3001;

console.log(`\n======================================================`);
console.log(`📦 EYE CARE — Universal CSV Catalog Importer`);
console.log(`📄 Source CSV:    ${CSV_FILE}`);
console.log(`🏷️ Brand Name:    ${BRAND_OVERRIDE}`);
console.log(`🔢 ID Start:      ${ID_START}`);
console.log(`======================================================\n`);

if (!fs.existsSync(CSV_FILE)) {
  console.error(`❌ Error: CSV file "${CSV_FILE}" not found.`);
  process.exit(1);
}

const csvRawText = fs.readFileSync(CSV_FILE, 'utf8');

/**
 * Standard RFC 4180 CSV parser
 */
function parseCSV(text) {
  const lines = [];
  let row = [];
  let inQuotes = false;
  let currentToken = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentToken += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(currentToken.trim());
      currentToken = '';
    } else if ((char === '\r' || char === '\n') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') i++;
      row.push(currentToken.trim());
      currentToken = '';
      if (row.some(field => field.length > 0)) {
        lines.push(row);
      }
      row = [];
    } else {
      currentToken += char;
    }
  }
  if (currentToken.length > 0 || row.length > 0) {
    row.push(currentToken.trim());
    lines.push(row);
  }
  return lines;
}

/**
 * Extracts multiple image URLs from a single cell or column value
 * Handles comma-separated, newline-separated, pipe-separated, or whitespace-separated URLs
 */
function extractUrlsFromField(val) {
  if (!val || typeof val !== 'string') return [];
  const s = val.trim();
  if (s.length < 5) return [];

  // Match all absolute http/https URLs in the string
  const urlMatches = s.match(/https?:\/\/[^\s"',;|]+/gi);
  if (urlMatches && urlMatches.length > 0) {
    return urlMatches;
  }

  // Split on delimiters for relative or protocol-relative paths
  const parts = s.split(/[\r\n;,|]+/).map(p => p.trim()).filter(Boolean);
  return parts;
}

/**
 * Validates whether a string is a genuine image URL rather than plain text
 */
function isImageUrl(str) {
  if (!str || typeof str !== 'string') return false;
  const s = str.trim();
  if (s.length < 5) return false;

  // Must look like a URL or image asset
  const isWebUrl = s.startsWith('http://') || s.startsWith('https://') || s.startsWith('//') || s.startsWith('/');
  const hasImgExt = /\.(jpg|jpeg|png|webp|gif|svg|avif)(\?.*)?$/i.test(s);
  const isCdn = s.includes('/cdn/') || s.includes('/media/') || s.includes('/shopify/');

  if (!isWebUrl && !hasImgExt && !isCdn) return false;

  // Discard product webpage links like /products/... unless they are direct image files
  if (s.includes('/products/') && !hasImgExt) return false;

  return true;
}

/**
 * Transforms any CDN or thumbnail image URL into its full-resolution master original asset
 * Strips downscaling query parameters and thumbnail dimension suffixes
 */
function getFullResImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  let u = url.trim();
  if (u.startsWith('//')) u = 'https:' + u;

  try {
    const parsed = new URL(u);
    parsed.searchParams.delete('width');
    parsed.searchParams.delete('w');
    parsed.searchParams.delete('height');
    parsed.searchParams.delete('h');
    parsed.searchParams.delete('format');
    parsed.pathname = parsed.pathname
      .replace(/_[0-9]+x[0-9]*(\.[a-z0-9]+)$/i, '$1')
      .replace(/_(small|medium|compact|large|grande|pico)(\.[a-z0-9]+)$/i, '$2');
    return parsed.toString();
  } catch (e) {
    u = u.replace(/([?&])(width|w)=[0-9]+/gi, '');
    u = u.replace(/([?&])(height|h)=[0-9]+/gi, '');
    u = u.replace(/([?&])format=[a-z0-9]+/gi, '');
    u = u.replace(/_[0-9]+x[0-9]*(\.[a-z0-9]+)$/i, '$1');
    u = u.replace(/_(small|medium|compact|large|grande|pico)(\.[a-z0-9]+)$/i, '$2');
    u = u.replace(/\?&/g, '?').replace(/&&/g, '&').replace(/[?&]$/, '');
    if (!u.includes('?') && u.includes('&')) {
      u = u.replace('&', '?');
    }
    return u;
  }
}

/**
 * Parse numeric price safely from string ("Rs. 13,990.00", "₹10,590", "14990", etc.)
 */
function parsePrice(raw, defaultPrice = 11990) {
  if (!raw) return defaultPrice;
  const str = String(raw).trim();
  const match = str.match(/([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)/);
  if (!match) return defaultPrice;
  const numStr = match[1].replace(/,/g, '');
  const val = parseFloat(numStr);
  return isNaN(val) || val <= 0 ? defaultPrice : Math.round(val);
}

/**
 * Format currency to Indian Rupee (INR)
 */
function formatPriceINR(num) {
  if (!num) return '₹0';
  return '₹' + num.toLocaleString('en-IN');
}

/**
 * Extract model code / SKU and color code from title and URL
 */
function extractModelMetadata(title, url, defaultBrand) {
  let cleanTitle = (title || '').replace(/\s+/g, ' ').trim();
  let cleanUrl = (url || '').trim();

  let brandName = defaultBrand || 'Calvin Klein';
  const upperTitle = cleanTitle.toUpperCase();
  const upperUrl = cleanUrl.toUpperCase();

  if (upperTitle.includes('TOM FORD') || upperUrl.includes('TOM-FORD')) brandName = 'Tom Ford';
  else if (upperTitle.includes('BALMAIN') || upperUrl.includes('BALMAIN')) brandName = 'Balmain';
  else if (upperTitle.includes('RAY-BAN') || upperTitle.includes('RAYBAN') || upperUrl.includes('RAY-BAN')) brandName = 'Ray-Ban';
  else if (upperTitle.includes('CALVIN') || upperTitle.includes('CK') || upperUrl.includes('CALVIN-KLEIN')) brandName = 'Calvin Klein';

  let modelCode = '';
  let colorCode = '';
  let eyeSize = '';
  let productType = 'Optical Frames';

  if (/sunglass/i.test(cleanTitle) || /sunglass/i.test(cleanUrl)) {
    productType = 'Sunglasses';
  } else if (/clip-?on/i.test(cleanTitle) || /clip-?on/i.test(cleanUrl)) {
    productType = 'Clip-On';
  } else if (/frame/i.test(cleanTitle) || /optic/i.test(cleanTitle)) {
    productType = 'Optical Frames';
  }

  // Model regex patterns:
  // e.g. CK26522I, CK25562SI, CK24544LBI, CK20312, TF5516B, RB3025, etc.
  const modelRegex = /\b(CK[0-9]{4,5}[A-Z]*|TF[0-9]{3,4}[A-Z]*|FT[0-9]{3,4}[A-Z]*|RB[0-9]{4}[A-Z]*|RBR[0-9]{4}[A-Z]*|BPS-[0-9]{3}[A-Z]*)\b/i;
  const titleMatch = cleanTitle.match(modelRegex);
  const urlMatch = cleanUrl.match(modelRegex);

  if (titleMatch && titleMatch[1]) {
    modelCode = titleMatch[1].toUpperCase();
  } else if (urlMatch && urlMatch[1]) {
    modelCode = urlMatch[1].toUpperCase();
  }

  // Extract color code and eye size following model code
  if (modelCode) {
    const afterModelRegex = new RegExp(modelCode + '[\\s\\-_]+([0-9A-Z]{3,4})\\b(?:[\\s\\-_]+([0-9]{2}))?', 'i');
    const matchAfter = cleanTitle.match(afterModelRegex) || cleanUrl.match(afterModelRegex);
    if (matchAfter) {
      colorCode = matchAfter[1].toUpperCase();
      if (matchAfter[2]) eyeSize = matchAfter[2];
    }
  }

  if (!modelCode) {
    modelCode = cleanTitle.split(' ').slice(0, 3).join(' ').toUpperCase();
  }

  return {
    brand: brandName,
    modelCode: modelCode,
    colorCode: colorCode,
    eyeSize: eyeSize,
    productType: productType
  };
}

/**
 * Standardize color names
 */
function standardizeColor(name, colorCode) {
  let c = (name || '').trim();
  if (/^da\s*\/\s*tor$/i.test(c)) return 'Dark Havana';
  if (/^black$/i.test(c)) return 'Classic Black';
  if (/^havana\s*tortoise$/i.test(c)) return 'Havana Tortoise';
  if (/^havana$/i.test(c)) return 'Classic Havana';
  if (!c || c.toLowerCase() === 'not available') {
    if (colorCode === '001') return 'Classic Black';
    if (colorCode === '002') return 'Matte Black';
    if (colorCode === '003') return 'Smoky Black';
    if (colorCode === '004') return 'Black / Horn';
    if (colorCode === '005') return 'Sleek Black';
    if (colorCode === '011') return 'Titanium Grey';
    if (colorCode === '020') return 'Crystal Grey';
    if (colorCode === '023' || colorCode === '025') return 'Silver / Crystal';
    if (colorCode === '040') return 'Reflective Blue';
    if (colorCode === '045') return 'Brushed Silver';
    if (colorCode === '070') return 'Gunmetal';
    if (colorCode === '206' || colorCode === '228') return 'Tortoise Havana';
    if (colorCode === '230' || colorCode === '235') return 'Havana Tortoise';
    if (colorCode === '236') return 'Amber Gold';
    if (colorCode === '237' || colorCode === '240') return 'Honey Havana';
    if (colorCode === '330') return 'Earth Brown';
    if (colorCode === '410' || colorCode === '413' || colorCode === '415' || colorCode === '438') return 'Navy Blue';
    if (colorCode === '500' || colorCode === '511' || colorCode === '535') return 'Royal Violet';
    if (colorCode === '601' || colorCode === '610') return 'Rose Pink';
    if (colorCode === '715') return 'Vintage Brown';
    if (colorCode === '716' || colorCode === '717' || colorCode === '718' || colorCode === '719') return 'Gold / Havana';
    return 'Classic ' + (colorCode ? `(${colorCode})` : 'Edition');
  }
  return c.charAt(0).toUpperCase() + c.slice(1);
}

/**
 * Generate luxury product specifications
 */
function generateSpecs(title, modelInfo, price) {
  const isSunglass = modelInfo.productType === 'Sunglasses';
  const isClipOn = modelInfo.productType === 'Clip-On';
  const eye = modelInfo.eyeSize || '53';

  return {
    material: price > 13000 ? 'Handcrafted Italian Mazzucchelli Acetate & Monel Metal' : 'Lightweight Bio-Cellulose Acetate & Precision Alloy',
    lensTech: isSunglass ? 'UV400 Category 3 Optical Sun Shield with Anti-Reflective Backing' : (isClipOn ? 'Magnetic Dual-Layer Polarized Sun Clip' : 'Blue Light Filter Ready Optical Demo Lens'),
    shape: /round/i.test(title) ? 'Geometric Round' : (/aviator/i.test(title) ? 'Modern Teardrop Aviator' : 'Refined Rectangular Silhouette'),
    sizing: `${eye}-18-145 mm (Standard Atelier Fit)`,
    weight: '26g (Featherweight Luxury Ergonomics)',
    origin: 'Manufactured by Marchon Eyewear & Distributed by EYE CARE'
  };
}

/**
 * Generate bespoke product description
 */
function generateDescription(title, modelInfo, colorName, price) {
  return `The ${title} is an authentic ${modelInfo.brand} luxury optical masterpiece in the signature ${colorName} colorway. Engineered with precision hinge mechanics, ergonomic temple contours, and museum-grade finishes for unmatched all-day wearability. Verified 100% authentic stock backed by the EYE CARE Atelier Certificate of Authenticity.`;
}

// 1. Parse CSV rows
const parsedRows = parseCSV(csvRawText);
if (parsedRows.length < 2) {
  console.error('❌ Error: CSV contains insufficient data.');
  process.exit(1);
}

const headerRow = parsedRows[0];
const dataRows = parsedRows.slice(1);

console.log(`🔍 Detected ${headerRow.length} columns in CSV header:`);
console.log(`   ${headerRow.slice(0, 8).join(', ')}...`);
console.log(`📋 Total data rows found: ${dataRows.length}\n`);

// 2. Map Column Indices Dynamically with strict pattern priority
function findColIdx(patterns) {
  for (const pat of patterns) {
    for (let i = 0; i < headerRow.length; i++) {
      const colName = headerRow[i].trim().toLowerCase();
      if (typeof pat === 'string' && colName === pat.toLowerCase()) return i;
      if (pat instanceof RegExp && pat.test(colName)) return i;
    }
  }
  return -1;
}

// 1. Detect Product Handle / URL column
let idxUrl = findColIdx(['product-card__image href', 'handle', 'url', 'product url', 'link']);
if (idxUrl === -1) {
  for (let i = 0; i < headerRow.length; i++) {
    const sample = (dataRows[0] && dataRows[0][i]) || '';
    if (sample.includes('/products/') && !/\.(jpg|jpeg|png|webp|gif|svg)/i.test(sample)) {
      idxUrl = i;
      break;
    }
  }
}

// 2. Map remaining catalog columns
const idxScaleIn = findColIdx(['scale-in src', 'product image 2', 'image 1', 'image', 'image url', 'featured image']);
const idxTransition = findColIdx(['transition src', 'product image 3', 'image 2', 'hover image', 'secondary image']);
const idxName = findColIdx(['product-card__name', 'title', 'product name', 'name']);
const idxStock = findColIdx(['product-stock', 'stock', 'availability', 'stock status']);
const idxPrice = findColIdx(['product-card__price', 'price', 'prices', 'mrp', 'cost']);
const idxGenderTag = findColIdx(['true', 'gender', 'tag', 'category tag']);
const idxColorVariant = findColIdx(['color variant', 'swatch-variant-name', 'variant', 'variant name', 'colour variant', 'color']);
const idxCategory = findColIdx(['category', 'product type']);
const idxSku = findColIdx(['sku', 'model code', 'model', 'item code']);

console.log(`📌 Dynamic Header Mappings:`);
console.log(`   - Product Name / Title:    col #${idxName} (${headerRow[idxName] || 'none'})`);
console.log(`   - Exact Price Column:      col #${idxPrice} (${headerRow[idxPrice] || 'none'})`);
console.log(`   - Color Variant Option:    col #${idxColorVariant} (${headerRow[idxColorVariant] || 'none'})`);
console.log(`   - Primary Image (Seq #1):  col #${idxScaleIn} (${headerRow[idxScaleIn] || 'none'})`);
console.log(`   - Secondary Image (Seq #2):col #${idxTransition} (${headerRow[idxTransition] || 'none'})`);
console.log(`   - URL / Handle:            col #${idxUrl} (${headerRow[idxUrl] || 'none'})\n`);

// 3. Process every row into a concrete Variant Entry with strict sequential image arrays
const rawItems = [];
let currentId = ID_START;

for (let rIdx = 0; rIdx < dataRows.length; rIdx++) {
  const row = dataRows[rIdx];
  if (!row || row.length === 0 || !row.some(cell => cell.trim().length > 0)) continue;

  const rowObj = {};
  for (let c = 0; c < headerRow.length; c++) {
    rowObj[headerRow[c]] = row[c] || '';
  }

  const rawTitle = (idxName !== -1 ? row[idxName] : row[3]) || '';
  const rawPrice = (idxPrice !== -1 ? row[idxPrice] : row[5]) || '';
  const rawUrl = (idxUrl !== -1 ? row[idxUrl] : row[0]) || '';
  const rawStock = (idxStock !== -1 ? row[idxStock] : row[4]) || 'In stock';
  
  let rawColor = (idxColorVariant !== -1 ? row[idxColorVariant] : '') || '';
  if (!rawColor || rawColor.toLowerCase() === 'color' || rawColor.toLowerCase() === 'colour') {
    for (let c = 0; c < headerRow.length; c++) {
      const cName = headerRow[c].toLowerCase();
      if (cName.includes('variant') || cName.includes('color')) {
        const val = (row[c] || '').trim();
        if (val && val.toLowerCase() !== 'color' && val.toLowerCase() !== 'colour' && val !== '-' && val !== 'Sale' && val !== '-%') {
          rawColor = val;
          break;
        }
      }
    }
  }

  const rawGender = (idxGenderTag !== -1 ? row[idxGenderTag] : row[8]) || 'Unisex';
  const rawCategoryCol = (idxCategory !== -1 ? row[idxCategory] : '') || '';
  const rawSkuCol = (idxSku !== -1 ? row[idxSku] : '') || '';

  if (!rawTitle.trim()) continue;

  const numPrice = parsePrice(rawPrice);
  const modelInfo = extractModelMetadata(rawTitle, rawUrl, BRAND_OVERRIDE);

  if (rawSkuCol.trim()) {
    modelInfo.modelCode = rawSkuCol.trim().toUpperCase();
  }

  if (rawCategoryCol.trim()) {
    modelInfo.productType = rawCategoryCol.trim();
  }

  const colorName = standardizeColor(rawColor, modelInfo.colorCode);

  // Collect sequential images specifically for THIS variant row in exact order
  const variantImages = [];
  const seenImageUrls = new Set();

  function pushImage(urlStr) {
    if (!urlStr || typeof urlStr !== 'string') return;
    const extracted = extractUrlsFromField(urlStr);
    for (const raw of extracted) {
      const clean = raw.trim();
      if (!isImageUrl(clean)) continue; // Filter out text words like "Black" or "Havana"

      const fullRes = getFullResImageUrl(clean);
      if (fullRes && !seenImageUrls.has(fullRes)) {
        seenImageUrls.add(fullRes);
        variantImages.push(fullRes);
      }
    }
  }

  // Sequence #1: Primary scale-in image
  if (idxScaleIn !== -1 && row[idxScaleIn]) pushImage(row[idxScaleIn]);
  // Sequence #2: Secondary transition / hover / packaging image
  if (idxTransition !== -1 && row[idxTransition]) pushImage(row[idxTransition]);

  // Sequence #3+: Additional image columns if present (e.g. image 1, image 2, image 3... or other image URLs)
  const extraCols = [];
  headerRow.forEach((colName, cIdx) => {
    const cLower = colName.toLowerCase();
    if (cIdx !== idxScaleIn && cIdx !== idxTransition && cIdx !== idxUrl) {
      if (!cLower.includes('text') && !cLower.includes('swatch') && 
          (cLower.startsWith('image') || cLower.startsWith('product image') || cLower.includes('photo') || cLower.includes('src') || cLower === 'images' || cLower === 'image_url')) {
        extraCols.push({ idx: cIdx, name: colName });
      }
    }
  });

  // Sort image columns naturally ("image 1", "image 2", "image 3"...)
  extraCols.sort((a, b) => {
    const numA = parseInt(a.name.replace(/[^0-9]/g, ''), 10) || 0;
    const numB = parseInt(b.name.replace(/[^0-9]/g, ''), 10) || 0;
    return numA - numB;
  });

  extraCols.forEach(col => {
    pushImage(row[col.idx]);
  });

  // Comprehensive scan of all remaining columns for any valid image URLs
  headerRow.forEach((colName, cIdx) => {
    if (cIdx !== idxScaleIn && cIdx !== idxTransition && cIdx !== idxUrl && !extraCols.some(ec => ec.idx === cIdx)) {
      const cellVal = row[cIdx];
      if (cellVal && typeof cellVal === 'string' && !cellVal.includes('/products/') && (cellVal.includes('http://') || cellVal.includes('https://') || /\.(jpg|jpeg|png|webp|gif|svg)/i.test(cellVal))) {
        pushImage(cellVal);
      }
    }
  });

  // Check if this row is a multi-row continuation of a previously parsed variant (Shopify/WooCommerce format)
  const variantSku = modelInfo.modelCode + (modelInfo.colorCode ? `-${modelInfo.colorCode}` : '');
  const existingItem = rawItems.find(it => (it.handle && it.handle === rawUrl) || (it.sku && it.sku === variantSku));
  if (existingItem && (!rawTitle.trim() || rawTitle === existingItem.title)) {
    variantImages.forEach(img => {
      if (!existingItem.images.includes(img)) {
        existingItem.images.push(img);
        existingItem.allImages.push(img);
      }
    });
    existingItem.imageCount = existingItem.images.length;
    continue;
  }

  const mainImg = variantImages[0] || '';
  const hoverImg = variantImages[1] || variantImages[0] || '';

  const inStock = !rawStock.toLowerCase().includes('sold');
  const formattedPrice = formatPriceINR(numPrice);
  const specs = generateSpecs(rawTitle, modelInfo, numPrice);
  const description = generateDescription(rawTitle, modelInfo, colorName, numPrice);

  let gender = 'Unisex';
  const gLower = rawGender.toLowerCase();
  if (gLower.includes('men') && !gLower.includes('women')) gender = 'Men';
  else if (gLower.includes('women')) gender = 'Women';
  else if (gLower.includes('unisex')) gender = 'Unisex';

  const item = {
    id: currentId++,
    brand: modelInfo.brand, // "Calvin Klein"
    brandSlug: modelInfo.brand.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    title: rawTitle.replace(/\s+/g, ' ').trim(),
    modelCode: modelInfo.modelCode,
    sku: modelInfo.modelCode + (modelInfo.colorCode ? `-${modelInfo.colorCode}` : ''),
    baseSku: modelInfo.modelCode,
    colorCode: modelInfo.colorCode,
    color: colorName,
    rawColor: rawColor,
    price: numPrice,
    formattedPrice: formattedPrice,
    stockStatus: rawStock || 'In stock',
    inStock: inStock,
    productType: modelInfo.productType,
    category: modelInfo.productType,
    gender: gender,
    mainImage: mainImg,
    hoverImage: hoverImg,
    images: [...variantImages],       // Strict sequential high-resolution image array for this colorway
    allImages: [...variantImages],    // Strict sequential high-resolution image array for this colorway
    imageCount: variantImages.length,
    cachedMainImage: mainImg,
    cachedHoverImage: hoverImg,
    handle: rawUrl,
    specs: specs,
    description: description,
    rawColumns: { ...rowObj }
  };

  rawItems.push(item);
}

console.log(`✅ Extracted ${rawItems.length} valid variant rows.`);

// 4. Group Multi-Color Variants by Base SKU / Model Code
const modelGroups = {};
for (const item of rawItems) {
  const groupKey = `${item.brand}::${item.modelCode}`;
  if (!modelGroups[groupKey]) {
    modelGroups[groupKey] = [];
  }
  modelGroups[groupKey].push(item);
}

const uniqueModelsCount = Object.keys(modelGroups).length;
console.log(`🔗 Successfully mapped into ${uniqueModelsCount} unique product models with multi-color variants.`);

// 5. Cross-link variants: Attach full variants array to every single sibling variant
for (const groupKey in modelGroups) {
  const siblings = modelGroups[groupKey];
  
  // Create variant descriptors for each color option in this model
  const variantList = siblings.map(s => ({
    id: s.id,
    brand: s.brand,
    title: s.title,
    sku: s.sku,
    baseSku: s.baseSku,
    modelCode: s.modelCode,
    color: s.color,
    colorCode: s.colorCode,
    price: s.price,
    formattedPrice: s.formattedPrice,
    stockStatus: s.stockStatus,
    inStock: s.inStock,
    mainImage: s.mainImage,
    hoverImage: s.hoverImage,
    images: [...s.images],          // Each variant retains its OWN sequential image URLs!
    allImages: [...s.allImages],
    imageCount: s.images.length,
    category: s.category,
    gender: s.gender,
    handle: s.handle
  }));

  // Attach full variants array to every sibling item
  for (const s of siblings) {
    s.variants = variantList;
  }
}

// 6. Write Brand Dataset Files
const brandSlug = BRAND_OVERRIDE.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const brandJsonFile = `${brandSlug}-products.json`;
const brandJsFile = `${brandSlug}-data.js`;

fs.writeFileSync(brandJsonFile, JSON.stringify(rawItems, null, 2), 'utf8');
console.log(`💾 Saved ${rawItems.length} products to ${brandJsonFile}`);

const varName = brandSlug.toUpperCase().replace(/-/g, '_') + '_PRODUCTS';
const brandJsContent = `/**
 * ${BRAND_OVERRIDE.toUpperCase()} — Product Catalog Dataset
 * Generated by EYE CARE Universal CSV Importer
 * Total Variants: ${rawItems.length}
 * Unique Models: ${uniqueModelsCount}
 */
(function(root) {
  var products = ${JSON.stringify(rawItems, null, 2)};
  root.${varName} = products;
  root.CALVIN_KLEIN_PRODUCTS = products;
  root.CK_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);
`;

fs.writeFileSync(brandJsFile, brandJsContent, 'utf8');
console.log(`💾 Saved browser runtime script to ${brandJsFile}`);

// 7. Synchronize Master Database (store-products.json and store-data.js)
console.log(`\n🔄 Synchronizing master store database across all atelier brands...`);

function loadExistingBrand(file) {
  try {
    if (fs.existsSync(file)) {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    }
  } catch (e) {
    console.warn(`Could not parse ${file}: ${e.message}`);
  }
  return [];
}

const raybanProducts = loadExistingBrand('rayban-products.json');
const tomfordProducts = loadExistingBrand('tomford-products.json');
const balmainProducts = loadExistingBrand('balmain-products.json');
const importedProducts = rawItems;

// Combine all brands with strict brand isolation and normalization
const brandMap = new Map();

function normalizeBrandEntry(p, defaultBrand, defaultSlug) {
  if (p.id >= 3000 && p.id < 4000) {
    p.brand = 'Calvin Klein';
    p.brandSlug = 'calvin-klein';
  } else if (p.id >= 2000 && p.id < 3000) {
    p.brand = 'Balmain';
    p.brandSlug = 'balmain';
  } else if (p.id >= 1000 && p.id < 2000) {
    p.brand = 'Tom Ford';
    p.brandSlug = 'tomford';
  } else if (p.id < 1000) {
    p.brand = 'Ray-Ban';
    p.brandSlug = 'rayban';
  } else {
    p.brand = p.brand || defaultBrand;
    p.brandSlug = p.brandSlug || defaultSlug;
  }
  return p;
}

function addProducts(list, defaultBrand, defaultSlug) {
  for (const p of list) {
    normalizeBrandEntry(p, defaultBrand, defaultSlug);
    brandMap.set(p.id, p);
  }
}

addProducts(raybanProducts, 'Ray-Ban', 'rayban');
addProducts(tomfordProducts, 'Tom Ford', 'tomford');
addProducts(balmainProducts, 'Balmain', 'balmain');
addProducts(importedProducts, 'Calvin Klein', 'calvin-klein');

const allCombinedProducts = Array.from(brandMap.values());

fs.writeFileSync('store-products.json', JSON.stringify(allCombinedProducts, null, 2), 'utf8');
console.log(`✅ Saved master ${allCombinedProducts.length} products to store-products.json`);

const storeDataJsContent = `/**
 * EYE CARE — Master Store Catalog Database
 * Sourced from official Ray-Ban, Tom Ford, Balmain Paris, and ${BRAND_OVERRIDE} catalogs
 * Total Unified Products: ${allCombinedProducts.length}
 */
(function(root) {
  var allProducts = ${JSON.stringify(allCombinedProducts, null, 2)};
  
  root.STORE_PRODUCTS = allProducts;
  root.ALL_PRODUCTS = allProducts;
  root.CALVIN_KLEIN_PRODUCTS = ${JSON.stringify(importedProducts, null, 2)};
  root.CK_PRODUCTS = ${JSON.stringify(importedProducts, null, 2)};

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = allProducts;
  }
})(typeof window !== 'undefined' ? window : global);
`;

fs.writeFileSync('store-data.js', storeDataJsContent, 'utf8');
console.log(`✅ Saved master store-data.js runtime dataset`);

console.log(`\n======================================================`);
console.log(`🎉 IMPORT COMPLETE!`);
console.log(`📊 Catalog Stats:`);
console.log(`   - Brand:             ${BRAND_OVERRIDE}`);
console.log(`   - Imported Variants: ${rawItems.length}`);
console.log(`   - Base Models:       ${uniqueModelsCount}`);
console.log(`   - Master Store Total:${allCombinedProducts.length} items`);
console.log(`======================================================\n`);
