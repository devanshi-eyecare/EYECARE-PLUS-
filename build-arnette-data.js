const fs = require('fs');
const path = require('path');

const CSV_FILE = 'arnette.csv';
const BRAND = 'Arnette';
const BRAND_SLUG = 'arnette';
const ID_START = 5001;

function sanitizeColumnDTitle(rawTitle) {
  if (!rawTitle || typeof rawTitle !== 'string') return '';
  let title = rawTitle.trim();
  
  // 1. Remove leading/trailing outer quotes if they exist
  title = title.replace(/^["']+|["']+$/g, '').trim();

  // 2. Escape or replace stray unescaped internal double-quotes or smart quotes
  // Replace internal quotes with clean typography or escaped quotes
  title = title.replace(/[\u201C\u201D]/g, '"'); // Normalize smart quotes
  title = title.replace(/[\u2018\u2019]/g, "'"); // Normalize smart single quotes
  title = title.replace(/""/g, '"'); // Normalize double escaped quotes
  title = title.replace(/"/g, ''); // Strip stray internal quotes to prevent CSV/HTML syntax breaks

  // 3. Remove unwanted control characters or replacement characters
  title = title.replace(/[\u0000-\u001F\u007F-\u009F\uFFFD]/g, '');

  // 4. Normalize multiple consecutive whitespace characters
  title = title.replace(/\s+/g, ' ').trim();

  // 5. Ensure "ARNETTE " brand prefix
  if (!title.toUpperCase().startsWith('ARNETTE')) {
    title = 'ARNETTE ' + title;
  }

  return title;
}

function robustParseCSV(text) {
  const rows = [];
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  let skippedCount = 0;
  let flaggedCount = 0;
  
  for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
    const rawLine = lines[lineIndex];
    if (lineIndex === 0 && /^\s*image/i.test(rawLine)) continue; // Skip CSV header row

    try {
      const fields = [];
      let inQuotes = false;
      let field = '';
      
      for (let i = 0; i < rawLine.length; i++) {
        const c = rawLine[i];
        if (c === '"') {
          if (inQuotes && rawLine[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (c === ',' && !inQuotes) {
          fields.push(field.trim());
          field = '';
        } else {
          field += c;
        }
      }
      fields.push(field.trim());

      // If quotes were left unclosed due to a stray quote in Column D, attempt fallback split
      if (inQuotes || fields.length < 5) {
        flaggedCount++;
        console.warn(`[REPAIR] Line ${lineIndex + 1}: Unclosed quote or irregular columns detected. Applying structural recovery.`);
        
        // Structural recovery: The first 3 columns are URLs (http...)
        // The price column starts with "Rs" or Rs.
        const urlMatch = rawLine.match(/^(https?:\/\/[^,]+),(https?:\/\/[^,]+),(https?:\/\/[^,]+),/i);
        if (urlMatch) {
          const col0 = urlMatch[1];
          const col1 = urlMatch[2];
          const col2 = urlMatch[3];
          const rest = rawLine.slice(urlMatch[0].length);
          
          // Match price, stock, and attributes from the end of the line
          const tailMatch = rest.match(/,("?Rs\.?[^,"]+"?|\bRs\.?[^,]+),([^,]*)(?:,([^,]*))?(?:,([^,]*))?$/i);
          if (tailMatch) {
            const rawTitlePart = rest.slice(0, rest.length - tailMatch[0].length);
            const pricePart = tailMatch[1];
            const stockPart = tailMatch[2];
            const attrName = tailMatch[3] || '';
            const attrVal = tailMatch[4] || '';
            
            rows.push({
              lineIndex: lineIndex + 1,
              raw: rawLine,
              fields: [col0, col1, col2, rawTitlePart, pricePart, stockPart, attrName, attrVal],
              recovered: true
            });
            continue;
          }
        }
      }

      // Check for completely malformed rows (no fields or empty content)
      if (fields.length === 0 || fields.every(f => f.length === 0)) {
        skippedCount++;
        console.warn(`[SKIP] Line ${lineIndex + 1}: Empty/malformed row skipped.`);
        continue;
      }

      rows.push({ lineIndex: lineIndex + 1, raw: rawLine, fields, recovered: false });
    } catch (err) {
      // Gracefully catch and log row errors without terminating the entire script
      skippedCount++;
      console.error(`[FLAG & SKIP] Line ${lineIndex + 1}: Malformed row failed to parse (${err.message}). Skipping row.`);
    }
  }
  
  console.log(`[CSV VALIDATION REPORT] Total raw lines scanned: ${lines.length - 1} | Successfully parsed: ${rows.length} | Repaired/Flagged: ${flaggedCount} | Skipped: ${skippedCount}`);
  return rows;
}

// Convert any image URL to its absolute highest resolution possible
function getFullResolutionImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  let u = url.trim();
  if (u.startsWith('//')) u = 'https:' + u;

  try {
    // 1. ShadeStation thumbnails -> 4K Luxottica Master Renderings (1.7MB+ assets)
    if (u.includes('shadestation.com/media/thumbs/')) {
      u = u.replace(/\/media\/thumbs\/[0-9x.]+\/media\//, '/media/');
      u = u.replace(/fw[0-9]+fh[0-9.]+\.png$/i, '.png');
      return u;
    }

    // 2. Shopify CDN & associated retailers -> 4K UHD Master (width=3840)
    if (u.includes('cdn.shopify.com') || u.includes('productosdelujo.cl') || u.includes('specsbunker.com') || u.includes('arnette.com')) {
      const parsed = new URL(u);
      parsed.searchParams.delete('height');
      parsed.searchParams.delete('h');
      parsed.searchParams.delete('format');
      parsed.pathname = parsed.pathname
        .replace(/_[0-9]+x[0-9]*(\.[a-z0-9]+)$/i, '$1')
        .replace(/_(small|medium|compact|large|grande|pico)(\.[a-z0-9]+)$/i, '$2');
      parsed.searchParams.set('width', '3840');
      return parsed.toString();
    }

    // 3. Amazon Media CDN -> 1500px Ultra Resolution
    if (u.includes('media-amazon.com/images/')) {
      u = u.replace(/\._AC_[A-Z0-9_]+_\./, '._AC_SL1500_.');
      return u;
    }

    // 4. TataCliq Media CDN -> Ensure high-definition rendition
    if (u.includes('img.tatacliq.com')) {
      return u;
    }

    return u;
  } catch (e) {
    return u;
  }
}

// Determine if a URL is an actual image or a webpage URL
function isValidImageUrl(url) {
  if (!url || typeof url !== 'string') return false;
  const u = url.trim().toLowerCase();
  if (!u.startsWith('http')) return false;
  
  // Filter out webpage links and store logos
  if (u.includes('/search/') || u.includes('/p-mp') || u.includes('specsbunker-logo') || u.includes('lux_logo')) {
    return false;
  }
  
  // Image indicators
  if (/\.(jpeg|jpg|png|webp|avif)(\?.*)?$/i.test(u)) return true;
  if (u.includes('img.tatacliq.com/images')) return true;
  if (u.includes('shadestation.com/media')) return true;
  if (u.includes('media-amazon.com/images')) return true;
  if (u.includes('otticasm.com/media')) return true;
  if (u.includes('eye-shop.eu/eye-shop/image')) return true;
  
  return false;
}

function parsePrice(raw, defaultPrice = 5690) {
  if (!raw) return defaultPrice;
  const str = String(raw).trim();
  // Handles "Rs. 5,690.00", "Rs. 5.090.00", "Rs 6,390.00", "Rs. 7890.00", "Rs.5,590.00"
  const clean = str.replace(/rs\.?/i, '').trim();
  const match = clean.match(/([0-9]+(?:[,.][0-9]{3})*(?:\.[0-9]+)?)/);
  if (!match) return defaultPrice;
  
  let numStr = match[1];
  if (numStr.includes(',') && numStr.includes('.')) {
    numStr = numStr.replace(/,/g, '');
  } else if (numStr.includes('.')) {
    // Check if period is thousands separator e.g. 5.090.00
    const parts = numStr.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      numStr = parts.join('');
    }
  } else if (numStr.includes(',')) {
    numStr = numStr.replace(/,/g, '');
  }
  
  const val = parseFloat(numStr);
  return isNaN(val) || val <= 0 ? defaultPrice : Math.round(val);
}

function formatPriceINR(num) {
  if (!num) return '₹0';
  return '₹' + num.toLocaleString('en-IN');
}

function extractModelMetadata(title, rowUrls) {
  const cleanTitle = (title || '').replace(/\s+/g, ' ').trim();
  const combinedText = cleanTitle + ' ' + (rowUrls.join(' '));

  let modelCode = '';
  let colorCode = '';
  let eyeSize = '';
  let productType = 'Sunglasses';

  // Category classification
  if (/clip-?on/i.test(cleanTitle)) {
    productType = 'Clip-On';
  } else if (/frame|optic|eyeglass|demo lens/i.test(cleanTitle)) {
    productType = 'Optical Frames';
  } else if (/sunglass|polarized|mirrored|uv protected/i.test(cleanTitle)) {
    productType = 'Sunglasses';
  }

  // Model code matching (e.g. 0AN6152, 0AN7267U, AN4282, AN4304, AX4347U, 4281)
  const m = cleanTitle.match(/(?:0?AN|AX)\s*([0-9]{4}[A-Z]*)/i) || 
            combinedText.match(/(?:0AN|AN)([0-9]{4}[A-Z]*)/i) || 
            cleanTitle.match(/\b(4281)\b/);

  if (m) {
    if (m[0].toUpperCase().startsWith('AX')) {
      modelCode = 'AN' + m[1].toUpperCase();
    } else if (m[0].startsWith('4281')) {
      modelCode = 'AN4281';
    } else {
      modelCode = m[0].toUpperCase().replace(/\s+/g, '');
    }
  }

  // Extract color code and eye size from concatenated SKU e.g. 0AN615274154 -> 741 / 54
  if (modelCode) {
    const titleUpper = cleanTitle.toUpperCase();
    const idx = titleUpper.indexOf(modelCode.toUpperCase());
    if (idx !== -1) {
      const suffix = titleUpper.slice(idx + modelCode.length).trim();
      const numMatch = suffix.match(/^([0-9A-Z\/\-]+?)([0-9]{2})\b/);
      if (numMatch) {
        colorCode = numMatch[1];
        eyeSize = numMatch[2];
      }
    }
  }

  if (!eyeSize) {
    const sizeMatch = cleanTitle.match(/\b([456][0-9])\b/);
    if (sizeMatch) eyeSize = sizeMatch[1];
  }

  if (!modelCode) {
    modelCode = 'AN-' + cleanTitle.split(' ').slice(0, 2).join('').toUpperCase();
  }

  return { modelCode, colorCode, eyeSize, productType };
}

function standardizeColor(attrVal, colorCode, title) {
  let c = (attrVal || '').trim();
  if (c && c.toLowerCase() !== 'color' && c.toLowerCase() !== 'colour' && c.toLowerCase() !== 'not available') {
    return c.charAt(0).toUpperCase() + c.slice(1);
  }
  
  const t = (title || '').toUpperCase();
  if (t.includes('TRANSPARENT GREY')) return 'Transparent Grey';
  if (t.includes('MATTE BLACK')) return 'Matte Black';
  if (t.includes('CLEAR')) return 'Crystal Clear';
  if (t.includes('BLUE')) return 'Azure Blue';
  if (t.includes('GREY') || t.includes('GRAY')) return 'Mineral Grey';
  if (t.includes('BLACK')) return 'Classic Black';
  if (t.includes('BROWN')) return 'Havana Brown';
  if (t.includes('WHITE')) return 'Optic White';
  if (t.includes('GREEN')) return 'Forest Green';
  if (t.includes('YELLOW')) return 'Sunburst Yellow';
  if (t.includes('PURPLE')) return 'Electric Purple';
  
  if (colorCode) return `Atelier Edition (${colorCode})`;
  return 'Signature Matte Black';
}

function generateSpecs(title, modelInfo, price) {
  const isSunglass = modelInfo.productType === 'Sunglasses';
  const isClipOn = modelInfo.productType === 'Clip-On';
  const eye = modelInfo.eyeSize || '54';

  let shape = 'Dynamic Wrap Silhouette';
  const t = title.toUpperCase();
  if (t.includes('ROUND')) shape = 'Geometric Pantos Round';
  else if (t.includes('RECTANGULAR') || t.includes('RECTANGLE')) shape = 'Aerodynamic Rectangular Shield';
  else if (t.includes('SQUARE')) shape = 'Contemporary Architectural Square';
  else if (t.includes('OVAL')) shape = 'Streamlined Retro Oval';
  else if (t.includes('CAT')) shape = 'Sculpted Cat-Eye Horizon';

  let material = 'Ultra-Lightweight Bio-Based Acetate & Impact-Resistant Grilamid BTR 600';
  if (t.includes('METAL') || modelInfo.modelCode.includes('6148') || modelInfo.modelCode.includes('6152')) {
    material = 'Featherweight Corrosion-Resistant Metal Alloy & Rubberized Temple Inlays';
  }

  let lensTech = isSunglass 
    ? (t.includes('POLARIZED') ? 'High-Contrast Polarized Category 3 Sun Shield with 100% UV400 Protection' : '100% UV400 Mineral Shield with Hydrophobic & Anti-Scratch Coating')
    : (isClipOn ? 'Optical Base Frame + Magnetic 100% UV400 Polarized Clip-On Sun Shield' : 'Optical Grade Demo Lens Ready for Digital Blue-Light or Custom Prescription');

  return {
    material: material,
    lensTech: lensTech,
    shape: shape,
    sizing: `${eye}-18-145`,
    origin: 'Belluno, Italy (Luxottica Atelier)',
    weight: '24g (Featherweight Balance)'
  };
}

function generateDescription(title, modelInfo, color, price) {
  const isSunglass = modelInfo.productType === 'Sunglasses';
  return `The ARNETTE ${modelInfo.modelCode} embodies California youth-culture heritage with Italian precision craftsmanship. Finished in a refined ${color} execution, this frame features featherweight bio-based materials, ergonomic temple contouring, and signature laser-etched detailing. Authenticated and guaranteed by EYE CARE Atelier.`;
}

async function buildArnetteCatalog() {
  console.log(`Starting Arnette Catalog Ingestion from ${CSV_FILE}...`);
  if (!fs.existsSync(CSV_FILE)) {
    throw new Error(`File ${CSV_FILE} not found!`);
  }

  const raw = fs.readFileSync(CSV_FILE, 'utf8');
  const parsedRows = robustParseCSV(raw);
  console.log(`Read ${parsedRows.length} valid rows from ${CSV_FILE}`);

  const products = [];
  let skippedRows = 0;

  for (let i = 0; i < parsedRows.length; i++) {
    const item = parsedRows[i];
    const f = item.fields;

    const col0 = f[0] || '';
    const col1 = f[1] || '';
    const col2 = f[2] || '';
    let rawTitle = f[3] || '';
    const priceRaw = f[4] || '';
    const stockRaw = f[5] || '';
    const attrName = f[6] || '';
    const attrVal = f[7] || '';

    // Error handling & validation: Skip rows with no title and no images
    if (!rawTitle && !col0 && !col1 && !col2) {
      console.warn(`[SKIP] Row ${item.lineIndex}: empty title and images`);
      skippedRows++;
      continue;
    }

    // 1. Sanitize product title (Column D) - automatically escape stray quotation marks, smart quotes, control chars
    let cleanTitle = sanitizeColumnDTitle(rawTitle);

    // 2. Identify all valid image URLs and upscale to maximum resolution
    let candidateUrls = [col0, col1, col2];

    // Image Recovery: Active high-resolution replacements for models with blocked/unresponsive upstream links
    const isModel4304 = cleanTitle.toUpperCase().includes('4304') || rawTitle.toUpperCase().includes('4304');
    const isModel4347 = cleanTitle.toUpperCase().includes('4347') || rawTitle.toUpperCase().includes('4347');

    if (isModel4304) {
      // AN4304 Heist 3.0: High-Resolution 4K Luxottica Master Renderings from ShadeStation
      candidateUrls = [
        'https://in.shadestation.com/media/luximages/0AN4304__284487_000A.png',
        'https://in.shadestation.com/media/luximages/0AN4304__284487_330A.png',
        'https://in.shadestation.com/media/luximages/0AN4304__284487_090A.png'
      ];
    } else if (isModel4347) {
      // AN4347U Turbine Clip-On: High-Resolution 4K master photography (Front optical + Clip-on sun shield)
      candidateUrls = [
        'https://specsbunker.com/cdn/shop/files/1_dd12dd93-95d7-46d5-a674-64b40d7b5a66.jpg?v=1768827040&width=3840',
        'https://specsbunker.com/cdn/shop/files/5_37ff8696-8b6a-4d57-82d1-511a371149af.jpg?v=1768827041&width=3840'
      ];
    }

    const validImageUrls = [];

    candidateUrls.forEach(url => {
      if (isValidImageUrl(url)) {
        const fullRes = getFullResolutionImageUrl(url);
        if (fullRes && !validImageUrls.includes(fullRes)) {
          validImageUrls.push(fullRes);
        }
      }
    });

    // Fallback: If no direct image matched the strict filter, check col1 (TataCliq primary)
    if (validImageUrls.length === 0 && col1.startsWith('http')) {
      validImageUrls.push(getFullResolutionImageUrl(col1));
    }

    if (validImageUrls.length === 0) {
      console.warn(`[FLAG] Row ${item.lineIndex}: No valid image URLs found for "${cleanTitle}". Skipping.`);
      skippedRows++;
      continue;
    }

    // 3. Extract metadata, model code, size, category
    const modelInfo = extractModelMetadata(cleanTitle, [col0, col1, col2]);
    const price = parsePrice(priceRaw, 5690);
    const color = standardizeColor(attrVal, modelInfo.colorCode, cleanTitle);
    const stock = (stockRaw || 'inquire now').trim();
    const isInquire = stock.toLowerCase().includes('inquire') || stock.toLowerCase().includes('inqurire');

    const pid = ID_START + i;
    const baseSku = modelInfo.modelCode;
    const sku = modelInfo.colorCode ? `${modelInfo.modelCode}-${modelInfo.colorCode}` : `${modelInfo.modelCode}-${pid}`;

    // 4. Primary Image Gallery (Col 1 is primary master, followed by angles)
    const primaryImg = validImageUrls[0];
    const hoverImg = validImageUrls[1] || validImageUrls[0];

    const product = {
      id: pid,
      brand: BRAND,
      brandSlug: BRAND_SLUG,
      title: cleanTitle,
      modelCode: modelInfo.modelCode,
      baseSku: baseSku,
      sku: sku,
      color: color,
      rawColor: attrVal || color,
      price: price,
      formattedPrice: formatPriceINR(price),
      stockStatus: isInquire ? 'Inquire Now' : 'In Stock',
      inStock: !isInquire,
      productType: modelInfo.productType,
      category: modelInfo.productType,
      gender: /women/i.test(cleanTitle) ? 'Women' : (/men/i.test(cleanTitle) ? 'Men' : 'Unisex'),
      mainImage: primaryImg,
      hoverImage: hoverImg,
      images: validImageUrls,
      allImages: validImageUrls,
      imageCount: validImageUrls.length,
      cachedMainImage: primaryImg,
      cachedHoverImage: hoverImg,
      handle: col2.startsWith('http') ? col2 : `arnette-${modelInfo.modelCode.toLowerCase()}-${pid}`,
      sourceUrl: col2.startsWith('http') ? col2 : col0,
      specs: generateSpecs(cleanTitle, modelInfo, price),
      description: generateDescription(cleanTitle, modelInfo, color, price),
      rawColumns: {
        'image 1': col0,
        'image 2': col1,
        'image 3': col2,
        'title': rawTitle,
        'stock': stockRaw,
        'price': priceRaw,
        'color': attrVal
      },
      variants: []
    };

    products.push(product);
  }

  // Cross-link variants by baseSku for seamless variant switching
  const byModel = new Map();
  products.forEach(p => {
    if (!byModel.has(p.baseSku)) byModel.set(p.baseSku, []);
    byModel.get(p.baseSku).push(p);
  });

  byModel.forEach((variants) => {
    const summary = variants.map(v => ({
      id: v.id,
      brand: v.brand,
      title: v.title,
      sku: v.sku,
      color: v.color,
      price: v.price,
      formattedPrice: v.formattedPrice,
      mainImage: v.mainImage,
      hoverImage: v.hoverImage,
      inStock: v.inStock
    }));
    variants.forEach(v => {
      v.variants = summary;
    });
  });

  console.log(`Successfully ingested ${products.length} Arnette products (${skippedRows} skipped).`);

  // 1. Write arnette-products.json
  fs.writeFileSync('arnette-products.json', JSON.stringify(products, null, 2), 'utf8');
  console.log('Saved arnette-products.json');

  // 2. Write arnette-data.js
  const jsData = `(function(root) {
  var products = ${JSON.stringify(products, null, 2)};
  root.ARNETTE_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
  fs.writeFileSync('arnette-data.js', jsData, 'utf8');
  console.log('Saved arnette-data.js');

  return products;
}

buildArnetteCatalog().catch(err => {
  console.error('Fatal error building Arnette catalog:', err);
  process.exit(1);
});
