const fs = require('fs');
const https = require('https');

const content = fs.readFileSync('balmain.csv', 'utf8');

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

function getFullResImageUrl(u) {
  if (!u || typeof u !== 'string') return '';
  let res = u.trim();
  if (res.startsWith('//')) {
    res = 'https:' + res;
  }
  res = res.replace(/([?&])(width|w)=[0-9]+/gi, '');
  res = res.replace(/([?&])(height|h)=[0-9]+/gi, '');
  res = res.replace(/\?&/g, '?').replace(/&&/g, '&').replace(/[?&]$/, '');
  return res;
}

function fetchJson(url) {
  return new Promise((resolve) => {
    const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 8000 }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          resolve(null);
        }
      });
    });
    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
  });
}

function extractModelCode(title, handle) {
  if (title) {
    const match = title.match(/\b(BP[SX]\s*[0-9]+[A-Z]?)\b/i);
    if (match) return match[1].toUpperCase().replace(/\s+/g, '');
  }
  if (handle) {
    const match = handle.match(/(bp[sx][0-9]+[a-z]?)/i);
    if (match) return match[1].toUpperCase();
  }
  return 'BALMAIN-PARIS';
}

function generateBalmainSpecs(title, modelCode, isOptical) {
  let material = 'Sculpted Japanese High-Density Block Acetate & 18K Gold-Plated Titanium';
  let lensTech = '100% UV400 Anti-Reflective Mineral Glass with Signature Flash Gold Mirror';
  let weight = '36 grams';
  let shape = 'Bold Parisian Architectural Shield / Geometric';

  const t = title.toUpperCase();
  if (t.includes('TITANIUM') || t.includes('MAJOR') || t.includes('TITAN')) {
    material = 'Aerospace Japanese Beta Titanium with Precision Filigree Coin-Edge Rim';
    weight = '24 grams';
  } else if (t.includes('MONSIEUR') || t.includes('RIMLESS')) {
    material = 'Ultra-Lightweight Rimless Floating Optics with Diamond-Cut Beveled Lenses';
    weight = '22 grams';
  } else if (isOptical) {
    lensTech = 'Demo Clear Blue-Light Blocking Optical Lenses';
    shape = 'Architectural Square / Rounded Hexagon';
    weight = '29 grams';
  }

  return {
    modelCode: modelCode,
    brand: 'Balmain Paris',
    material: material,
    lensTech: lensTech,
    sizing: '54-18-145 mm (Luxury Ergonomic Fit)',
    weight: weight,
    shape: shape,
    hinges: 'Signature Balmain Paris B-Medallion Monogram Temples',
    uvProtection: '100% UVA/UVB Protection (UV400)',
    origin: 'Crafted in Japan & Switzerland under Akoni Group',
    warranty: '2-Year Official Balmain Haute Optics Warranty'
  };
}

function generateBalmainDescription(title, modelCode, isOptical) {
  const t = title.toUpperCase();
  if (isOptical) {
    return `The ${modelCode} optical masterpiece from Balmain Paris expresses Olivier Rousteing's architectural luxury vision. Milled from Japanese block acetate and reinforced with engraved gold-tone titanium hardware, it delivers uncompromising elegance for refined prescription wear.`;
  }
  return `An arresting luxury statement from Balmain Paris Eyewear, the ${modelCode} commands attention with sculptural contours, signature gold-finished B-medallion hinges, and precision optical mineral glass engineered to exude runway-level Parisian power.`;
}

async function run() {
  const rows = parseCSV(content);
  console.log(`Parsed ${rows.length} rows from balmain.csv`);

  const headers = rows[0].map(h => (h || '').trim().toLowerCase());
  console.log('Headers:', headers);

  const products = [];
  let currentId = 2001; // Balmain starts at 2001

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 4) continue;

    const handleUrl = (r[0] || '').trim();
    const csvImg1 = (r[1] || '').trim();
    const csvImg2 = (r[2] || '').trim();
    const title = (r[3] || '').trim();
    const stock = (r[4] || '').trim() || 'In Stock';
    const origPriceStr = (r[5] || '').trim();
    const catStr = (r[6] || '').trim();
    const colorStr = (r[8] || '').trim();
    const offerPriceStr = (r[12] || '').trim();

    if (!title || !handleUrl) continue;

    const modelCode = extractModelCode(title, handleUrl);
    const isOptical = title.toUpperCase().includes('FRAME') || modelCode.startsWith('BPX');

    // Parse price
    let rawPriceNum = 0;
    const priceSource = offerPriceStr || origPriceStr || '88,000';
    const cleanNumStr = priceSource.replace(/[^0-9.]/g, '');
    rawPriceNum = parseFloat(cleanNumStr) || 88000;

    // Attached images initial set
    const attachedImages = [];
    if (csvImg1) attachedImages.push(getFullResImageUrl(csvImg1));
    if (csvImg2 && csvImg2 !== csvImg1) attachedImages.push(getFullResImageUrl(csvImg2));

    // Live Shopify .js fetch to retrieve all pictures rendered from .json files
    console.log(`[${i}/${rows.length - 1}] Fetching JSON for: ${modelCode} (${handleUrl})...`);
    let shopifyData = null;
    if (handleUrl.startsWith('http')) {
      const jsonUrl = handleUrl.split('?')[0] + '.js';
      shopifyData = await fetchJson(jsonUrl);
    }

    if (shopifyData && Array.isArray(shopifyData.images) && shopifyData.images.length > 0) {
      shopifyData.images.forEach(imgUrl => {
        const full = getFullResImageUrl(imgUrl);
        if (full && !attachedImages.includes(full)) {
          attachedImages.push(full);
        }
      });
      console.log(` -> Retrieved ${attachedImages.length} images from Shopify JSON!`);
    } else {
      console.log(` -> Kept ${attachedImages.length} images from CSV.`);
    }

    // Determine category
    let category = isOptical ? 'Optical Frames' : 'Sunglasses';
    if (title.toUpperCase().includes('SHIELD') || title.toUpperCase().includes('MAJOR')) {
      category = 'Architectural Shield';
    }

    const mainImage = attachedImages[0] || 'eyewear-product.jpg';
    const hoverImage = attachedImages[1] || attachedImages[0] || 'eyewear-product.jpg';

    const productObj = {
      id: currentId++,
      brand: 'BALMAIN',
      brandName: 'Balmain Paris',
      title: title,
      modelCode: modelCode,
      family: 'Balmain Atelier',
      color: colorStr || 'Gold / Black Noir',
      colorVariant: colorStr || 'Classic',
      price: rawPriceNum,
      formattedPrice: `₹${Math.round(rawPriceNum).toLocaleString('en-IN')}`,
      stockStatus: stock,
      inStock: !stock.toLowerCase().includes('sold out'),
      productType: isOptical ? 'Optical Frames' : 'Sunglasses',
      collection: 'Balmain Paris Eyewear Atelier',
      category: category,
      categoryTag: isOptical ? 'Optical Eyeglasses' : 'Haute Sunglasses',
      gender: 'Unisex',
      isNew: true,
      isPolarized: !isOptical,
      isPhotochromatic: false,
      mainImage: mainImage,
      hoverImage: hoverImage,
      images: attachedImages,
      allImages: attachedImages,
      imageCount: attachedImages.length,
      cachedMainImage: mainImage,
      cachedHoverImage: hoverImage,
      handle: handleUrl,
      specs: generateBalmainSpecs(title, modelCode, isOptical),
      description: generateBalmainDescription(title, modelCode, isOptical),
      variants: [
        {
          id: currentId - 1,
          color: colorStr || 'Standard',
          price: rawPriceNum,
          formattedPrice: `₹${Math.round(rawPriceNum).toLocaleString('en-IN')}`,
          image: mainImage
        }
      ]
    };

    products.push(productObj);
  }

  console.log(`\nSuccessfully compiled ${products.length} Balmain products!`);

  // 1. Write balmain-products.json
  fs.writeFileSync('balmain-products.json', JSON.stringify(products, null, 2), 'utf8');
  console.log('Wrote balmain-products.json');

  // 2. Write balmain-data.js
  const jsData = `(function(root) {
  var balmain = ${JSON.stringify(products, null, 2)};
  if (typeof window !== 'undefined') {
    window.BALMAIN_PRODUCTS = balmain;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = balmain;
  }
})(this);`;
  fs.writeFileSync('balmain-data.js', jsData, 'utf8');
  console.log('Wrote balmain-data.js');

  // 3. Update store-products.json & store-data.js
  const rayban = JSON.parse(fs.readFileSync('rayban-products.json', 'utf8'));
  const tomford = JSON.parse(fs.readFileSync('tomford-products.json', 'utf8'));
  const allStoreProducts = rayban.concat(tomford).concat(products);

  fs.writeFileSync('store-products.json', JSON.stringify(allStoreProducts, null, 2), 'utf8');
  console.log(`Wrote store-products.json (${allStoreProducts.length} total products: RB ${rayban.length}, TF ${tomford.length}, Balmain ${products.length})`);

  const storeJsData = `(function(root) {
  var rayban = ${JSON.stringify(rayban, null, 2)};
  var tomford = ${JSON.stringify(tomford, null, 2)};
  var balmain = ${JSON.stringify(products, null, 2)};
  var allProducts = rayban.concat(tomford).concat(balmain);

  if (typeof window !== 'undefined') {
    window.RAYBAN_PRODUCTS = rayban;
    window.TOMFORD_PRODUCTS = tomford;
    window.BALMAIN_PRODUCTS = balmain;
    window.STORE_PRODUCTS = allProducts;
    window.ALL_PRODUCTS = allProducts;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      rayban: rayban,
      tomford: tomford,
      balmain: balmain,
      all: allProducts
    };
  }
})(this);`;
  fs.writeFileSync('store-data.js', storeJsData, 'utf8');
  console.log('Wrote store-data.js with all 3 brands');
}

run().catch(err => {
  console.error('Error compiling Balmain products:', err);
});
