const fs = require('fs');
const path = require('path');

console.log('>>> Commencing Master Combined PHILIP PLEIN Pipeline (Previous 25 + New 45 = 70 Pieces)...');

const photosDir = path.join(__dirname, 'photos', 'philipp-plein');

function parseCSVLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      inQuotes = !inQuotes;
    } else if (c === ',' && !inQuotes) {
      result.push(cur);
      cur = '';
    } else {
      cur += c;
    }
  }
  result.push(cur);
  return result;
}

function cleanPrice(str) {
  if (!str) return 39900;
  const num = parseInt(str.replace(/[^0-9]/g, ''), 10);
  return isNaN(num) ? 39900 : (num > 1000000 ? Math.round(num / 100) : num);
}

function formatPrice(num) {
  return '₹' + num.toLocaleString('en-IN');
}

function getColorName(code) {
  const c = (code || '').toUpperCase();
  if (c.includes('0700') || c.includes('700')) return 'Classic Shiny Black';
  if (c.includes('0722') || c.includes('722')) return 'Dark Havana Tortoise';
  if (c.includes('0703') || c.includes('703')) return 'Matte Ruthenium / Black';
  if (c.includes('0300') || c.includes('300')) return 'Polished Gold';
  if (c.includes('0302') || c.includes('302')) return 'Rose Gold / Dark Havana';
  if (c.includes('301') || c.includes('0301')) return 'Champagne Gold / Amber';
  if (c.includes('0508') || c.includes('508')) return 'Silver Mirror / Ruthenium';
  if (c.includes('0544') || c.includes('544')) return 'Brushed Gunmetal';
  if (c.includes('0400') || c.includes('400')) return 'Titanium Palladium';
  if (c.includes('09FP') || c.includes('9FP')) return 'Matte Camouflage / Gold';
  return code || 'Haute Noir Edition';
}

// 1. Process 45 items from Philipp_Plein_Master_Inventory_New.csv
const newCsvRaw = fs.readFileSync('Philipp_Plein_Master_Inventory_New.csv', 'utf8');
const newLines = newCsvRaw.split('\n').filter(l => l.trim().length > 0);

console.log(`\n>>> Processing ${newLines.length - 1} entries from Philipp_Plein_Master_Inventory_New.csv...`);

const newProducts = [];
for (let i = 1; i < newLines.length; i++) {
  const cols = parseCSVLine(newLines[i]);
  const rawModel = cols[0]?.trim() || '';
  const rawColor = cols[1]?.trim() || '';
  const rawSize = cols[2]?.trim() || '';
  const rawPrice = cols[3]?.trim() || '';
  const rawStock = cols[4]?.trim() || 'inquires now';
  const rawUrls = cols.slice(5).map(u => u.trim()).filter(Boolean);

  const modelClean = rawModel.replace(/\s+/g, '').toUpperCase();
  const isSunglasses = modelClean.startsWith('SPP');
  const productType = isSunglasses ? 'Sunglasses' : 'Optical Frames';
  const colorCode = rawColor.replace(/^col\./i, '').trim();
  const colorName = getColorName(colorCode);
  const sizeClean = rawSize ? `${rawSize.replace(/[^0-9]/g, '')}mm` : 'Standard Fit';

  const priceNum = cleanPrice(rawPrice);
  const formattedPrice = formatPrice(priceNum);

  // Strict stock mapping
  const stockLower = rawStock.toLowerCase();
  const isInquire = stockLower.includes('inquire') || stockLower.includes('inquires');
  const stockString = isInquire ? 'inquires now' : 'in stock';
  const stockStatus = isInquire ? 'Inquire Now' : 'In Stock';
  const inStock = !isInquire;

  const title = `PHILIP PLEIN ${modelClean} ${colorCode} ${rawSize} ${isSunglasses ? 'SUNGLASSES' : 'FRAME'}`.trim();

  // Find local images
  const safeModel = modelClean.replace(/[^a-zA-Z0-9]/g, '');
  const safeColor = colorCode.replace(/[^a-zA-Z0-9]/g, '') || '01';

  const localImages = [];
  for (let k = 1; k <= 12; k++) {
    const fn = `PP_${safeModel}_${safeColor}_angle${k}.jpg`;
    const full = path.join(photosDir, fn);
    if (fs.existsSync(full)) {
      localImages.push(`photos/philipp-plein/${fn}`);
    }
  }

  // Fallback to direct URLs from CSV if local photos not present
  if (localImages.length === 0) {
    const directImgs = rawUrls.filter(u => !u.includes('/products/'));
    localImages.push(...directImgs);
  }

  const mainImg = localImages[0] || 'photos/philipp-plein/PP_' + safeModel + '_front.jpg';
  const hoverImg = localImages.length > 1 ? localImages[1] : mainImg;

  newProducts.push({
    id: 8000 + i, // 8001 to 8045
    title: title,
    brand: 'PHILIP PLEIN',
    brandSlug: 'philipp-plein',
    modelCode: modelClean,
    colorCode: colorCode,
    color: `${colorCode} ${colorName}`,
    size: sizeClean,
    productType: productType,
    category: isSunglasses ? 'Sunglasses' : 'Optical Frames',
    collectionName: 'Haute Luxury Atelier',
    price: priceNum,
    formattedPrice: formattedPrice,
    stock: stockString,
    stockStatus: stockStatus,
    inStock: inStock,
    isInquire: isInquire,
    mainImage: mainImg,
    hoverImage: hoverImg,
    images: localImages,
    liveUrls: rawUrls,
    externalImages: rawUrls,
    rawColumns: {
      model: rawModel,
      color: rawColor,
      size: rawSize,
      price: rawPrice,
      stock: rawStock
    },
    description: `Authentic PHILIP PLEIN ${productType.toLowerCase()} piece ${modelClean} (${colorCode}). Handcrafted architectural frame engineered in high-density Italian acetate and surgical-grade ruthenium-plated titanium. Features iconic Philipp Plein hexagonal monogram emblem, diamond-cut temple architecture, precision 5-barrel hinges, and premium Carl Zeiss certified optics. Delivered in official Philipp Plein presentation vault with authenticity certificate.`
  });
}

console.log(`Ingested ${newProducts.length} items from new CSV.`);

// 2. Process 25 previous items from philipp-plein-master-inventory.csv
const prevCsvRaw = fs.readFileSync('philipp-plein-master-inventory.csv', 'utf8');
const prevLines = prevCsvRaw.split('\n').filter(l => l.trim().length > 0);

console.log(`\n>>> Processing ${prevLines.length - 1} entries from previous collection (philipp-plein-master-inventory.csv)...`);

const prevProducts = [];
for (let i = 1; i < prevLines.length; i++) {
  const cols = parseCSVLine(prevLines[i]);
  const liveUrl = cols[0]?.trim();
  const csvImg1 = cols[1]?.trim();
  const csvImg2 = cols[2]?.trim();
  const rawTitle = cols[5]?.trim();
  const rawStock = cols[6]?.trim() || 'INQUIRE NOW';
  const rawPrice = cols[7]?.trim();
  const rawCat = cols[8]?.trim() || 'Unisex';
  const colorV1 = cols[10]?.trim() || '';
  const colorV2 = cols[11]?.trim() || '';
  const rawMrp = cols[12]?.trim() || '';

  if (!rawTitle) continue;

  const titleParts = rawTitle.replace(/PHILIPP PLEIN\s*/i, '').trim().split(/\s+/);
  const modelCode = titleParts[0] || 'SPP225M';
  const isSunglasses = modelCode.toUpperCase().startsWith('SPP') || rawTitle.toUpperCase().includes('SUNGLASSES');
  const productType = isSunglasses ? 'Sunglasses' : 'Optical Frames';

  let size = '';
  let colorCode = '';
  let collectionName = '';

  const remaining = titleParts.slice(1).filter(w => !['SUNGLASSES', 'FRAME', 'FRAMES'].includes(w.toUpperCase()));
  if (remaining.length >= 2) {
    const lastToken = remaining[remaining.length - 1];
    if (/^\d{2}$/.test(lastToken)) {
      size = lastToken;
      colorCode = remaining[remaining.length - 2];
      collectionName = remaining.slice(0, remaining.length - 2).join(' ');
    } else {
      colorCode = remaining[remaining.length - 1];
      collectionName = remaining.slice(0, remaining.length - 1).join(' ');
    }
  } else if (remaining.length === 1) {
    colorCode = remaining[0];
  }

  const colorsList = [colorV1, colorV2].filter(c => c && c.toLowerCase() !== 'color');
  const colorDisplay = colorsList.length > 0 ? colorsList.join(' / ') : (colorCode || 'Classic Shiny Black');

  const priceNum = cleanPrice(rawPrice);
  const formattedPrice = formatPrice(priceNum);
  const mrpNum = rawMrp ? cleanPrice(rawMrp) : null;
  const formattedMrp = mrpNum && mrpNum > priceNum ? formatPrice(mrpNum) : null;

  const safeModel = modelCode.replace(/[^a-zA-Z0-9]/g, '');
  const safeColor = colorCode.replace(/[^a-zA-Z0-9]/g, '') || '01';

  // Search existing local downloaded 4K photos
  const localImages = [];
  for (let k = 1; k <= 12; k++) {
    const fn = `PP_${safeModel}_${safeColor}_angle${k}.jpg`;
    const full = path.join(photosDir, fn);
    if (fs.existsSync(full)) {
      localImages.push(`photos/philipp-plein/${fn}`);
    }
  }

  if (localImages.length === 0) {
    if (csvImg1) localImages.push(csvImg1);
    if (csvImg2) localImages.push(csvImg2);
  }

  const mainImg = localImages[0] || 'photos/philipp-plein/PP_' + safeModel + '_front.jpg';
  const hoverImg = localImages.length > 1 ? localImages[1] : mainImg;

  // Strict stock mapping
  const stockLower = rawStock.toLowerCase();
  const isInquire = stockLower.includes('inquire') || stockLower.includes('inquires');
  const stockString = isInquire ? 'inquires now' : 'in stock';
  const stockStatus = isInquire ? 'Inquire Now' : 'In Stock';
  const inStock = !isInquire;

  prevProducts.push({
    id: 8045 + i, // 8046 to 8070
    title: rawTitle.replace(/PHILIPP PLEIN/i, 'PHILIP PLEIN'),
    brand: 'PHILIP PLEIN',
    brandSlug: 'philipp-plein',
    modelCode: modelCode,
    colorCode: colorCode,
    color: colorDisplay,
    size: size ? `${size}mm` : 'Standard Fit',
    collectionName: collectionName || 'Haute Luxury Atelier',
    productType: productType,
    category: isSunglasses ? 'Sunglasses' : 'Optical Frames',
    price: priceNum,
    formattedPrice: formattedPrice,
    mrp: mrpNum,
    formattedMrp: formattedMrp,
    stock: stockString,
    stockStatus: stockStatus,
    inStock: inStock,
    isInquire: isInquire,
    mainImage: mainImg,
    hoverImage: hoverImg,
    images: localImages,
    liveUrl: liveUrl,
    rawColumns: {
      model: modelCode,
      color: colorCode,
      size: size,
      price: rawPrice,
      stock: rawStock
    },
    description: `Official authentic PHILIP PLEIN ${productType.toLowerCase()} piece ${modelCode} from the ${collectionName ? collectionName + ' collection' : 'Haute Luxury collection'}. Handcrafted architectural frame engineered in high-density Italian Mazzucchelli acetate and surgical-grade ruthenium-plated titanium. Features Philipp Plein signature hexagonal monogram emblem, diamond-cut temple architecture, precision 5-barrel hinges, and premium Carl Zeiss certified distortion-free optics. Delivered in official Philipp Plein hard-shell presentation vault, serialized certificate of authenticity, and monogram microfiber cloth.`
  });
}

console.log(`Ingested ${prevProducts.length} items from previous collection.`);

// Combine both datasets
const combinedProducts = [...newProducts, ...prevProducts];

console.log(`\n==================================================`);
console.log(`MASTER PHILIP PLEIN TOTAL PRODUCTS: ${combinedProducts.length}`);
console.log(`- From New Attached CSV: ${newProducts.length}`);
console.log(`- From Previous Collection: ${prevProducts.length}`);
console.log(`- In Stock pieces: ${combinedProducts.filter(p => p.inStock).length}`);
console.log(`- Inquire Now pieces: ${combinedProducts.filter(p => p.isInquire).length}`);
console.log(`- Haute Sunglasses: ${combinedProducts.filter(p => p.productType === 'Sunglasses').length}`);
console.log(`- Optical Frames: ${combinedProducts.filter(p => p.productType === 'Optical Frames').length}`);
console.log(`==================================================`);

// Write to JSON and JS
fs.writeFileSync('philipp-plein-products.json', JSON.stringify(combinedProducts, null, 2), 'utf8');

const jsContent = `// PHILIP PLEIN OFFICIAL MASTER INVENTORY (${combinedProducts.length} VERIFIED PIECES)
// Combines Previous Collection (25 Pieces) + Newly Updated CSV (45 Pieces) strictly mapped under brand "PHILIP PLEIN"
window.PHILIPP_PLEIN_PRODUCTS = ${JSON.stringify(combinedProducts, null, 2)};
window.PHILIP_PLEIN_PRODUCTS = window.PHILIPP_PLEIN_PRODUCTS;
if (typeof module !== 'undefined' && module.exports) {
  module.exports = window.PHILIPP_PLEIN_PRODUCTS;
}
`;
fs.writeFileSync('philipp-plein-data.js', jsContent, 'utf8');
console.log(`Successfully written philipp-plein-products.json and philipp-plein-data.js!`);
