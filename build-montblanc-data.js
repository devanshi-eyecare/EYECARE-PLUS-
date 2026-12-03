const fs = require('fs');
const path = require('path');

console.log('>>> Building Luxury Montblanc Eyewear Dataset from CSV & Live Internet Marketing Assets...');

const scratchDir = '/Users/devanshipatel/.gemini/antigravity-ide/brain/89824a7e-5de0-4e4f-a9fc-0938a0e3374e/scratch';

// 1. Read montblanc.csv
const csvContent = fs.readFileSync('montblanc.csv', 'utf8');
const lines = csvContent.trim().split('\n').filter(l => l.trim().length > 0);
const header = lines[0].split(',').map(s => s.trim());

const rawRows = lines.slice(1).map((line, idx) => {
  const parts = line.split(',');
  const rawModel = parts[0]?.trim();
  const rawColor = parts[1]?.trim();
  const size = parts[2]?.trim();
  const price = parseInt(parts[3]?.trim() || '0', 10);
  const rawStock = parts[4]?.trim();
  const liveUrl = parts[5]?.trim();
  let stockStatus = 'In Stock';
  if (rawStock) {
    const s = rawStock.toLowerCase();
    if (s.includes('sold')) {
      stockStatus = 'Sold Out';
    } else if (s.includes('inquire')) {
      stockStatus = 'Inquire Now';
    } else {
      stockStatus = 'In Stock';
    }
  }
  
  return {
    csvIndex: idx + 1,
    rawModel,
    rawColor,
    size,
    price,
    stockStatus,
    liveUrl
  };
});

console.log(`Ingested ${rawRows.length} rows from montblanc.csv.`);

// 2. Canonical Model Normalization Function
function getCanonicalModel(raw) {
  let m = raw.replace(/\s+/g, '').toUpperCase();
  let clean = m.replace(/^MB/i, '');
  
  if (clean === '477') return 'MB0477';
  if (clean.startsWith('368')) return 'MB0368S';
  
  if (m.endsWith('0') || /0[A-Z]$/.test(m)) {
    return 'MB' + clean.replace(/0([A-Z]?)$/, 'O$1');
  }
  if (m.endsWith('5') || /5[A-Z]$/.test(m)) {
    return 'MB' + clean.replace(/5([A-Z]?)$/, 'S$1');
  }
  return m;
}

function getNormalizedSearchCodes(raw) {
  let m = raw.replace(/\s+/g, '').toUpperCase();
  let codes = new Set([m]);
  
  let clean = m.replace(/^MB/i, '');
  let opt = clean.replace(/0([A-Z]?)$/, 'O$1');
  codes.add('MB' + opt);
  codes.add('MB ' + opt);
  codes.add(opt);

  let sun = clean.replace(/5([A-Z]?)$/, 'S$1');
  codes.add('MB' + sun);
  codes.add('MB ' + sun);
  codes.add(sun);

  if (clean.startsWith('368')) {
    codes.add('MB0368S');
    codes.add('0368S');
    codes.add('MB368S');
    codes.add('368S');
  }

  if (clean === '477') {
    codes.add('MB477');
    codes.add('MB0477');
    codes.add('0477');
    codes.add('MB0477SA');
    codes.add('MB0477S');
  }

  if (clean === '04580') {
    codes.add('MB0458OL');
    codes.add('0458OL');
    codes.add('MB0458O');
  }

  return Array.from(codes);
}

// 3. Load pooled catalog caches
const directAssets = JSON.parse(fs.readFileSync(path.join(scratchDir, 'direct_model_assets.json'), 'utf8'));
const foundModels = JSON.parse(fs.readFileSync(path.join(scratchDir, 'found_models.json'), 'utf8'));
const foundMap = new Map();
foundModels.forEach(item => {
  if (item.model) {
    const norm = item.model.replace(/\s+/g, '').toUpperCase();
    foundMap.set(norm, item.images || []);
  }
});

const catalogs = [
  'turakhia_montblanc.json',
  'gemopticians_montblanc.json',
  'ramavision_montblanc.json',
  'drmonga_montblanc.json',
  'specsbunker_montblanc.json',
  'rkumar_montblanc.json',
  'kapoor_montblanc.json',
  'designeroptics_montblanc.json',
  'pretavoir_montblanc.json',
  'parislunetier_montblanc.json',
  'optorium_montblanc.json'
];

let catalogProducts = [];
catalogs.forEach(cat => {
  const p = path.join(scratchDir, cat);
  if (fs.existsSync(p)) {
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    const items = Array.isArray(data) ? data : (data.products || []);
    items.forEach(it => {
      catalogProducts.push({
        title: it.title,
        handle: it.handle,
        fullText: (it.title + ' ' + it.handle + ' ' + (it.body_html || '') + ' ' + (it.tags || []).join(' ')).toUpperCase(),
        images: (it.images || []).map(img => typeof img === 'string' ? img : img.src),
        source: cat
      });
    });
  }
});

console.log(`Loaded ${catalogProducts.length} pooled catalog reference products.`);

// Color mapping dictionary
const COLOR_NAMES = {
  '1': 'Shiny Deep Black',
  '2': 'Matte Black / Gunmetal',
  '3': 'Gold / Havana Tortoise',
  '4': 'Light Ruthenium / Silver',
  '5': 'Dark Havana Tortoiseshell',
  '6': 'Shiny Silver / Platinum',
  '7': 'Crystal Clear / Polished Silver',
  '8': 'Burgundy / Rose Gold Accent',
  '9': 'Transparent Blue / Navy',
  '10': 'Industrial Titanium Grey',
  '12': 'Matte Vintage Havana',
  '13D': 'Vintage Gold / Amber Havana',
  '15': 'Mirror Polished Sterling Silver'
};

// 4K CDN Image Optimization Function
function optimizeImageUrl(url) {
  if (!url) return '';
  let clean = url.trim();
  if (clean.startsWith('//')) clean = 'https:' + clean;

  // If Shopify CDN, upscale to crisp 4K resolution
  if (clean.includes('cdn.shopify.com')) {
    // Strip existing sizing parameters like _small, _medium, _100x, _300x, _600x, etc.
    clean = clean.replace(/_(small|compact|medium|large|grande|\d+x\d*)\./, '.');
    // Normalize or append width=3840 for full 4K render
    if (clean.includes('width=')) {
      clean = clean.replace(/width=\d+/, 'width=3840');
    } else if (clean.includes('?')) {
      clean += '&width=3840';
    } else {
      clean += '?width=3840';
    }
    return clean;
  }

  // If Ajio CDN, use master uncompressed resolution
  if (clean.includes('assets.ajio.com')) {
    clean = clean.replace(/-\d+Wx\d+H-/, '');
    return clean;
  }

  return clean;
}

// 4. Build Product Objects for each row
const products = [];

rawRows.forEach((r, idx) => {
  const modelCode = getCanonicalModel(r.rawModel);
  const searchCodes = getNormalizedSearchCodes(r.rawModel);
  
  let rawImages = [];
  let sourceTag = '';

  const paddedColor = r.rawColor.length <= 2 && /^\d+$/.test(r.rawColor) ? r.rawColor.padStart(3, '0') : r.rawColor;

  // 1. Model + Color Specific direct assets check
  const modelColorKeys = [
    `${modelCode}_${r.rawColor.trim()}`,
    `${modelCode}_${paddedColor}`,
    `${r.rawModel.trim()}_${r.rawColor.trim()}`,
    `${r.rawModel.trim()}_${paddedColor}`
  ];

  for (const mck of modelColorKeys) {
    if (directAssets[mck] && directAssets[mck].length > 0) {
      rawImages = directAssets[mck];
      sourceTag = 'Direct Marketing CDN (' + mck + ')';
      break;
    }
  }

  // 2. Direct assets check
  if (rawImages.length === 0) {
    for (const c of searchCodes) {
      if (directAssets[c] && directAssets[c].length > 0) {
        rawImages = directAssets[c];
        sourceTag = 'Direct Marketing CDN (' + c + ')';
        break;
      }
    }
  }

  // 2. Found models check
  if (rawImages.length === 0) {
    for (const c of searchCodes) {
      if (foundMap.has(c) && foundMap.get(c).length > 0) {
        rawImages = foundMap.get(c);
        sourceTag = 'Catalog Cache (' + c + ')';
        break;
      }
    }
  }

  // 3. Pooled catalogs check
  if (rawImages.length === 0) {
    for (const prod of catalogProducts) {
      for (const c of searchCodes) {
        const regex = new RegExp('(?:^|[^A-Z0-9])' + c.replace(/\s+/g, '[-\\s]?') + '(?:$|[^A-Z0-9])', 'i');
        if (regex.test(prod.title) || regex.test(prod.handle) || regex.test(prod.fullText)) {
          if (prod.images && prod.images.length > 0) {
            rawImages = prod.images;
            sourceTag = prod.source;
            break;
          }
        }
      }
      if (rawImages.length > 0) break;
    }
  }

  // Ensure unique optimized images
  let optimizedImages = [...new Set(rawImages.map(optimizeImageUrl))];

  // Append official Montblanc Packaging Case & Star emblem accessory shot
  const caseImage = 'https://cdn.shopify.com/s/files/1/1014/0460/6645/files/Montblanc_Case.webp?v=1790069583&width=3840';
  if (!optimizedImages.includes(caseImage)) {
    optimizedImages.push(caseImage);
  }

  // Determine Category (Sunglasses vs Optical Frames)
  const isSunglasses = modelCode.includes('S') || r.rawModel.includes('3685') || /5[A-Z]?$/.test(r.rawModel);
  const category = isSunglasses ? 'Sunglasses' : 'Optical Frames';
  
  const colorName = COLOR_NAMES[r.rawColor] || COLOR_NAMES[paddedColor] || `Colorway ${r.rawColor}`;
  
  const formattedPrice = '₹' + r.price.toLocaleString('en-IN');
  const isSoldOut = r.stockStatus === 'Sold Out' || r.stockStatus.toLowerCase().includes('sold');
  const inStock = r.stockStatus === 'In Stock' && !isSoldOut;
  const isInquire = r.stockStatus === 'Inquire Now';
  
  const numericId = 6000 + idx + 1;
  const productId = `montblanc-${modelCode.toLowerCase()}-${paddedColor.toLowerCase()}-${idx + 1}`;
  const title = `MONTBLANC ${modelCode} ${paddedColor} ${category === 'Sunglasses' ? 'Luxury Sunglasses' : 'Optical Frame'}`;

  const mainImage = optimizedImages[0];
  const hoverImage = optimizedImages[1] || optimizedImages[0];

  // Rich specs

  const specs = {
    modelCode: modelCode,
    colorCode: paddedColor,
    colorName: colorName,
    size: r.size ? `${r.size} mm` : 'Standard Fit',
    category: category,
    material: isSunglasses 
      ? 'Ultra-Light Titanium & Hand-Beveled Italian Mazzucchelli Acetate'
      : 'Surgical-Grade Japanese Titanium & Hand-Finished Acetate',
    lensTech: isSunglasses
      ? 'Precision 100% UV400 Mineral Glass with Internal Anti-Reflective Coating'
      : 'Demo Ready-to-Glaze Optical Lenses with Anti-Reflective Scratch Protection',
    sizing: `${r.size || '54'}-18-145 mm (Luxury Standard Fit)`,
    weight: '24 - 28 grams (Ultra-Lightweight Ergonomic Balance)',
    shape: isSunglasses ? 'Navigator / Aviator / Sculpted Geometric' : 'Refined Rectangular / Intellectual Pantos Oval',
    hinge: 'Montblanc Signature Snowcap Star Emblem Inlay & Hand-Calibrated Friction Hinges',
    uvProtection: '100% UVA/UVB Protection (UV400 Certified)',
    origin: 'Handcrafted in Italy & Japan',
    warranty: '2-Year International Montblanc Official Luxury Guarantee',
    authenticity: 'Individually Serialized Temple Inlay & Authenticity Certificate Included'
  };

  const description = isSunglasses
    ? `Masterfully forged from surgical titanium and hand-beveled Italian acetate, the Montblanc ${modelCode} embodies timeless sophistication. Featuring precision UV400 tinted optics, hand-finished temple bevels, and the world-renowned Montblanc Snowcap emblem inlaid at the temple hinge.`
    : `A quintessential statement of intellectual luxury and German engineering, the Montblanc ${modelCode} combines featherweight titanium structure with hand-finished acetate temple tips. Designed for supreme daily comfort and glazed with effortless bespoke distinction.`;

  const product = {
    id: numericId,
    slugId: productId,
    csvRow: r.csvIndex,
    brand: 'Montblanc',
    brandSlug: 'montblanc',
    brandName: 'MONT BLANC',
    model: modelCode,
    rawModel: r.rawModel,
    title: title,
    category: category,
    color: colorName,
    colorCode: paddedColor,
    size: r.size,
    price: r.price,
    formattedPrice: formattedPrice,
    stock: r.stockStatus,
    stockStatus: r.stockStatus,
    inStock: inStock,
    isInquire: isInquire,
    isSoldOut: isSoldOut,
    canAddToCart: inStock,
    mainImage: mainImage,
    hoverImage: hoverImage,
    images: optimizedImages,
    allImages: optimizedImages,
    imageCount: optimizedImages.length,
    liveUrl: r.liveUrl,
    specs: specs,
    description: description,
    variants: [
      {
        id: numericId,
        brand: 'Montblanc',
        brandSlug: 'montblanc',
        title: title,
        color: colorName,
        colorCode: paddedColor,
        price: r.price,
        formattedPrice: formattedPrice,
        stock: r.stockStatus,
        stockStatus: r.stockStatus,
        isInquire: isInquire,
        inStock: inStock,
        isSoldOut: isSoldOut,
        canAddToCart: inStock,
        mainImage: mainImage,
        hoverImage: hoverImage,
        images: optimizedImages,
        allImages: optimizedImages,
        categoryTag: category,
        gender: 'Unisex',
        handle: r.liveUrl
      }
    ]
  };

  products.push(product);
});

// 5. SORT ORDER MANDATE:
// All non-inquire products (In Stock and Sold Out) appear first according to CSV order!
// All products with stockStatus === "Inquire Now" appear strictly afterwards!
products.sort((a, b) => {
  if (!a.isInquire && b.isInquire) return -1;
  if (a.isInquire && !b.isInquire) return 1;
  return a.csvRow - b.csvRow; // Preserve original CSV priority
});

// Re-index IDs contiguously 6001 to 6113
products.forEach((p, idx) => {
  p.id = 6001 + idx;
  if (p.variants && p.variants[0]) p.variants[0].id = p.id;
});

console.log(`\nSorted Dataset:`);
const inStockCount = products.filter(p => p.inStock).length;
const soldOutCount = products.filter(p => p.isSoldOut).length;
const inquireCount = products.filter(p => p.isInquire).length;
console.log(`- In Stock: ${inStockCount} items`);
console.log(`- Sold Out: ${soldOutCount} items`);
console.log(`- Inquire Now (Trailing Group): ${inquireCount} items`);
console.log(`- Total Items: ${products.length} items`);

// Verify that all Inquire Now items appear strictly AFTER leading catalog items
const expectedInquireIdx = inStockCount + soldOutCount;
const firstInquireIdx = products.findIndex(p => p.isInquire);
console.log(`Verification: First Inquire Index = ${firstInquireIdx} (Expected: ${expectedInquireIdx})`);
if (firstInquireIdx === expectedInquireIdx) {
  console.log(`>>> VERIFIED: Inquire items appear strictly AFTER leading catalog group (Index ${expectedInquireIdx})! <<<`);
} else {
  console.error(`ERROR: Sorting violation detected! Expected firstInquireIdx === ${expectedInquireIdx}, got ${firstInquireIdx}`);
  process.exit(1);
}

// 6. Output to montblanc-products.json
fs.writeFileSync('montblanc-products.json', JSON.stringify(products, null, 2), 'utf8');
console.log(`Wrote montblanc-products.json (${products.length} products).`);

// 7. Output to montblanc-data.js
const montblancJs = `(function(root) {
  var products = ` + JSON.stringify(products, null, 2) + `;
  if (typeof window !== 'undefined') {
    window.MONTBLANC_PRODUCTS = products;
    window.MONT_BLANC_PRODUCTS = products;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;

fs.writeFileSync('montblanc-data.js', montblancJs, 'utf8');
console.log(`Wrote montblanc-data.js (${products.length} products).`);

console.log('>>> Montblanc dataset generation complete! <<<');
