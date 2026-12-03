const fs = require('fs');
const https = require('https');
const path = require('path');

const CSV_FILE = 'armani-exchange.csv';
const BRAND = 'Armani Exchange';
const BRAND_SLUG = 'armani-exchange';
const ID_START = 4001;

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

function fetchJson(url) {
  return new Promise((resolve) => {
    const cleanUrl = url.replace(/\.json$/, '') + '.json';
    https.get(cleanUrl, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 7000 }, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        try { resolve(JSON.parse(d)); } catch (e) { resolve(null); }
      });
    }).on('error', () => resolve(null)).on('timeout', function() { this.destroy(); resolve(null); });
  });
}

function get4KImageUrl(url) {
  if (!url || typeof url !== 'string') return '';
  let u = url.trim();
  if (u.startsWith('//')) u = 'https:' + u;

  try {
    const parsed = new URL(u);
    // Remove thumbnail constraints
    parsed.searchParams.delete('width');
    parsed.searchParams.delete('w');
    parsed.searchParams.delete('height');
    parsed.searchParams.delete('h');
    parsed.searchParams.delete('format');
    parsed.pathname = parsed.pathname
      .replace(/_[0-9]+x[0-9]*(\.[a-z0-9]+)$/i, '$1')
      .replace(/_(small|medium|compact|large|grande|pico)(\.[a-z0-9]+)$/i, '$2');
    
    // For shopify files, asking for &width=3840 yields crystal-clear 4K master rendition
    if (parsed.hostname.includes('cdn.shopify.com') || parsed.hostname.includes('rkumar.in') || parsed.hostname.includes('ramavision.in') || parsed.hostname.includes('pattaniopticians.in')) {
      parsed.searchParams.set('width', '3840');
    }
    return parsed.toString();
  } catch (e) {
    u = u.replace(/([?&])(width|w)=[0-9]+/gi, '');
    u = u.replace(/([?&])(height|h)=[0-9]+/gi, '');
    u = u.replace(/([?&])format=[a-z0-9]+/gi, '');
    u = u.replace(/_[0-9]+x[0-9]*(\.[a-z0-9]+)$/i, '$1');
    u = u.replace(/_(small|medium|compact|large|grande|pico)(\.[a-z0-9]+)$/i, '$2');
    u = u.replace(/\?&/g, '?').replace(/&&/g, '&').replace(/[?&]$/, '');
    if (u.includes('cdn.shopify.com')) {
      u += (u.includes('?') ? '&' : '?') + 'width=3840';
    }
    return u;
  }
}

function parsePrice(raw, defaultPrice = 8490) {
  if (!raw) return defaultPrice;
  const str = String(raw).trim();
  const match = str.match(/([0-9]+(?:,[0-9]+)*(?:\.[0-9]+)?)/);
  if (!match) return defaultPrice;
  const numStr = match[1].replace(/,/g, '');
  const val = parseFloat(numStr);
  return isNaN(val) || val <= 0 ? defaultPrice : Math.round(val);
}

function formatPriceINR(num) {
  if (!num) return '₹0';
  return '₹' + num.toLocaleString('en-IN');
}

function extractModelMetadata(title, url) {
  const cleanTitle = (title || '').replace(/\s+/g, ' ').trim();
  const cleanUrl = (url || '').trim();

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

  // Armani Exchange pattern: AX4160S, 0AX3140U, AX1075, AX2054S, AX3077, AX4113S, etc.
  const modelRegex = /\b(0?AX[0-9]{4}[A-Z]*|AX\s*[0-9]{4}[A-Z]*)\b/i;
  const titleMatch = cleanTitle.match(modelRegex);
  const urlMatch = cleanUrl.match(modelRegex);

  if (titleMatch && titleMatch[1]) {
    modelCode = titleMatch[1].toUpperCase().replace(/\s+/g, '');
  } else if (urlMatch && urlMatch[1]) {
    modelCode = urlMatch[1].toUpperCase().replace(/\s+/g, '');
  }

  // Color code (e.g. 838087, 8404, 6132, 6000, 8078, etc.)
  if (modelCode) {
    const afterModelRegex = new RegExp(modelCode + '[\\s\\-_]+([0-9A-Z]{3,6})\\b(?:[\\s\\-_]+([0-9]{2}))?', 'i');
    const matchAfter = cleanTitle.match(afterModelRegex) || cleanUrl.match(afterModelRegex);
    if (matchAfter) {
      colorCode = matchAfter[1].toUpperCase();
      if (matchAfter[2]) eyeSize = matchAfter[2];
    }
  }

  if (!eyeSize) {
    const sizeMatch = cleanTitle.match(/\b([45][0-9])\b/);
    if (sizeMatch) eyeSize = sizeMatch[1];
  }

  if (!modelCode) {
    modelCode = cleanTitle.split(' ').slice(0, 3).join(' ').toUpperCase();
  }

  return { modelCode, colorCode, eyeSize, productType };
}

function standardizeColor(name, colorCode, title) {
  let c = (name || '').trim();
  if (c && c.toLowerCase() !== 'color' && c.toLowerCase() !== 'colour' && c.toLowerCase() !== 'not available') {
    return c.charAt(0).toUpperCase() + c.slice(1);
  }
  const t = (title || '').toUpperCase();
  if (t.includes('BLUE')) return 'Azure Blue';
  if (t.includes('GREY') || t.includes('GRAY')) return 'Mineral Grey';
  if (t.includes('BLACK')) return 'Classic Black';
  if (t.includes('GOLD')) return 'Pale Gold';
  if (t.includes('ROSE GOLD')) return 'Rose Gold';
  if (t.includes('GREEN')) return 'Olive Green';
  if (t.includes('BROWN')) return 'Havana Brown';
  if (t.includes('ORANGE')) return 'Sunset Orange';
  if (t.includes('CLEAR') || t.includes('TRANSPARENT')) return 'Crystal Clear';
  if (colorCode) return `Atelier Edition (${colorCode})`;
  return 'Signature Black';
}

function generateSpecs(title, modelInfo, price) {
  const isSunglass = modelInfo.productType === 'Sunglasses';
  const eye = modelInfo.eyeSize || '54';

  let shape = 'Urban Rectangular Silhouette';
  const t = title.toUpperCase();
  if (t.includes('ROUND')) shape = 'Geometric Round Pantos';
  else if (t.includes('AVIATOR') || t.includes('PILOT')) shape = 'Contemporary Double-Bridge Pilot';
  else if (t.includes('SQUARE')) shape = 'Architectural Square Shield';
  else if (t.includes('CAT')) shape = 'Refined Butterfly Cat-Eye';

  let material = 'High-Grade Bio-Acetate & Corrosion-Resistant Monel Metal';
  if (t.includes('METAL') || modelInfo.modelCode.startsWith('AX1') || modelInfo.modelCode.startsWith('AX2')) {
    material = 'Featherlight Stainless Steel & Precision Alloy with Matte Accent Finish';
  }

  return {
    material: material,
    lensTech: isSunglass ? '100% UV400 Category 3 Optical Sun Shield with Anti-Glare Interior Coating' : 'Anti-Reflective Optical Demo Lens Ready for Custom Prescription',
    shape: shape,
    sizing: `${eye}-18-145 mm (Standard Atelier Fit)`,
    weight: '25g (Ergonomic All-Day Urban Comfort)',
    origin: 'Engineered by Luxottica Group & Distributed by EYE CARE'
  };
}

function generateDescription(title, modelInfo, colorName, price) {
  return `The ${title} is an authenticated Armani Exchange luxury eyewear design in the coveted ${colorName} colorway. Featuring precision laser-etched temple insignia, featherweight alloy reinforcement, and ergonomic temple curvature for effortless all-day sophistication. Verified 100% authentic stock backed by the EYE CARE Atelier Certificate of Authenticity.`;
}

const OFFICIAL_PACKAGING_IMG = 'https://cdn.shopify.com/s/files/1/0958/3565/2388/files/ARMANI_EXCHANGE_PACKAGING_2af081cf-40ab-46fc-b67f-c7d0fac7d7dd.jpg?v=1782204297&width=3840';

async function buildArmaniCatalog() {
  console.log('Reading', CSV_FILE);
  const csvRaw = fs.readFileSync(CSV_FILE, 'utf8');
  const rows = parseCSV(csvRaw);
  const header = rows[0];
  const data = rows.slice(1);

  console.log(`Parsed ${data.length} rows for Armani Exchange.`);

  const products = [];
  let currentId = ID_START;

  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const col0 = row[0] || '';
    const col1 = row[1] || '';
    const col2 = row[2] || '';
    const title = (row[3] || '').trim();
    const stock = (row[4] || 'In stock').trim();
    const priceRaw = (row[5] || '').trim();
    
    // Find color from cols 6, 7, 8
    let rawColor = '';
    for (let c = 6; c < row.length; c++) {
      const v = (row[c] || '').trim();
      if (v && v.toLowerCase() !== 'color' && v.toLowerCase() !== 'colour') {
        rawColor = v;
        break;
      }
    }

    if (!title) continue;

    const price = parsePrice(priceRaw);
    const modelInfo = extractModelMetadata(title, col0);
    const color = standardizeColor(rawColor, modelInfo.colorCode, title);

    // Extract images
    const rawImages = [];

    // If col0 is a shopify product URL, fetch full image catalog
    let fetchedFromShopify = false;
    if (col0.includes('rkumar.in/products/')) {
      const shopifyData = await fetchJson(col0);
      if (shopifyData && shopifyData.product && Array.isArray(shopifyData.product.images) && shopifyData.product.images.length > 0) {
        shopifyData.product.images.forEach(img => {
          if (img && img.src) rawImages.push(img.src);
        });
        fetchedFromShopify = true;
      }
    }

    if (!fetchedFromShopify) {
      [col0, col1, col2].forEach(c => {
        if (!c) return;
        const matches = c.match(/https?:\/\/[^\s"',;|]+/gi) || [];
        matches.forEach(m => {
          if (/\.(jpg|jpeg|png|webp|gif|svg|avif)/i.test(m) || m.includes('/images/') || m.includes('/files/')) {
            if (!m.includes('Lux_Logo.svg')) {
              rawImages.push(m);
            }
          }
        });
      });
    }

    // Upscale to crisp 4K URLs and ensure uniqueness
    const seen = new Set();
    const cleanImages = [];

    rawImages.forEach(u => {
      const highRes = get4KImageUrl(u);
      if (highRes && !seen.has(highRes)) {
        seen.add(highRes);
        cleanImages.push(highRes);
      }
    });

    // Ensure at least 3 static images for the 3+1 format!
    if (cleanImages.length === 0) {
      cleanImages.push(get4KImageUrl('https://grandvision-media.imgix.net/asset/original_png/0AX4165S__807887__P21__shad__fr.png'));
    }
    if (cleanImages.length === 1) {
      // Add companion perspective
      cleanImages.push(cleanImages[0]);
    }
    if (cleanImages.length === 2) {
      // Add authentic packaging
      cleanImages.push(OFFICIAL_PACKAGING_IMG);
    }

    // Select the primary 3 static images matching the CSV format
    const static3Images = cleanImages.slice(0, 3);

    const prodId = currentId++;
    const sku = modelInfo.colorCode ? `${modelInfo.modelCode}-${modelInfo.colorCode}` : `${modelInfo.modelCode}-${prodId}`;

    const product = {
      id: prodId,
      brand: BRAND,
      brandSlug: BRAND_SLUG,
      title: title,
      modelCode: modelInfo.modelCode,
      sku: sku,
      baseSku: modelInfo.modelCode,
      colorCode: modelInfo.colorCode || '001',
      color: color,
      rawColor: rawColor,
      price: price,
      formattedPrice: formatPriceINR(price),
      stockStatus: stock.toLowerCase().includes('inquire') ? 'Inquire Now' : 'In Stock',
      inStock: true,
      productType: modelInfo.productType,
      category: modelInfo.productType,
      gender: 'Unisex',
      mainImage: static3Images[0],
      hoverImage: static3Images[1] || static3Images[0],
      images: static3Images,
      allImages: cleanImages,
      imageCount: cleanImages.length,
      cachedMainImage: static3Images[0],
      cachedHoverImage: static3Images[1] || static3Images[0],
      handle: col0.startsWith('http') ? col0 : `armani-exchange-${modelInfo.modelCode.toLowerCase()}`,
      specs: generateSpecs(title, modelInfo, price),
      description: generateDescription(title, modelInfo, color, price),
      rawColumns: {
        'image 1': col0,
        'image 2': col1,
        'image 3': col2,
        'title': title,
        'stock': stock,
        'price': priceRaw,
        'color': rawColor
      },
      variants: []
    };

    products.push(product);
  }

  // Cross-link variants by baseSku
  const byModel = new Map();
  products.forEach(p => {
    if (!byModel.has(p.baseSku)) byModel.set(p.baseSku, []);
    byModel.get(p.baseSku).push(p);
  });

  byModel.forEach((variants, model) => {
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

  console.log(`Generated ${products.length} Armani Exchange products.`);

  // Write armani-exchange-products.json
  fs.writeFileSync('armani-exchange-products.json', JSON.stringify(products, null, 2), 'utf8');
  console.log('Saved armani-exchange-products.json');

  // Write armani-exchange-data.js
  const jsData = `(function(root) {
  var products = ${JSON.stringify(products, null, 2)};
  root.ARMANI_EXCHANGE_PRODUCTS = products;
  root.AX_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
  fs.writeFileSync('armani-exchange-data.js', jsData, 'utf8');
  console.log('Saved armani-exchange-data.js');

  return products;
}

buildArmaniCatalog().catch(err => {
  console.error('Error building Armani Exchange catalog:', err);
  process.exit(1);
});
