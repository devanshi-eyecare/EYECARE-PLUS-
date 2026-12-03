const fs = require('fs');

console.log('1. Normalizing Ray-Ban (regular) and AI Glasses (Ray-Ban Meta) datasets...');
const isMetaProduct = p =>
  /\bmeta\b/i.test(p.category || '') ||
  /\bmeta\b/i.test(p.title || '') ||
  /^rw\d/i.test(p.modelCode || '') ||
  /0rw\d/i.test(p.mainImage || '');

const rbRaw = JSON.parse(fs.readFileSync('rayban-products.json', 'utf8'));
const existingAi = fs.existsSync('ai-glasses-products.json')
  ? JSON.parse(fs.readFileSync('ai-glasses-products.json', 'utf8'))
  : [];

const aiMap = new Map();
existingAi.forEach(p => aiMap.set(p.id, p));

const rb = [];
rbRaw.forEach(p => {
  if (isMetaProduct(p)) {
    aiMap.set(p.id, p);
  } else {
    p.brand = 'Ray-Ban';
    p.brandSlug = 'rayban';
    rb.push(p);
  }
});

const ai = Array.from(aiMap.values()).map(p => ({
  ...p,
  brand: 'Ray-Ban | Meta',
  brandSlug: 'ai-glasses',
  category: 'AI Glasses'
}));

fs.writeFileSync('rayban-products.json', JSON.stringify(rb, null, 2), 'utf8');
fs.writeFileSync('ai-glasses-products.json', JSON.stringify(ai, null, 2), 'utf8');

const rbJs = `(function(root) {
  var products = ` + JSON.stringify(rb, null, 2) + `;
  if (typeof window !== 'undefined') {
    window.RAYBAN_PRODUCTS = products;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('rayban-data.js', rbJs, 'utf8');

const aiJs = `(function(root) {
  var products = ` + JSON.stringify(ai, null, 2) + `;
  if (typeof window !== 'undefined') {
    window.AI_GLASSES_PRODUCTS = products;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('ai-glasses-data.js', aiJs, 'utf8');
console.log('Saved Ray-Ban data with ' + rb.length + ' regular pieces and AI Glasses data with ' + ai.length + ' pieces.');

console.log('2. Normalizing Balmain dataset...');
const bm = JSON.parse(fs.readFileSync('balmain-products.json', 'utf8'));
bm.forEach(p => {
  p.brand = 'Balmain';
  p.brandSlug = 'balmain';
});
fs.writeFileSync('balmain-products.json', JSON.stringify(bm, null, 2), 'utf8');

const bmJs = `(function(root) {
  var products = ` + JSON.stringify(bm, null, 2) + `;
  if (typeof window !== 'undefined') {
    window.BALMAIN_PRODUCTS = products;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('balmain-data.js', bmJs, 'utf8');
console.log('Saved Balmain data with ' + bm.length + ' pieces.');

console.log('3. Normalizing Tom Ford dataset...');
const tf = JSON.parse(fs.readFileSync('tomford-products.json', 'utf8'));
tf.forEach(p => {
  p.brand = 'Tom Ford';
  p.brandSlug = 'tomford';
});
fs.writeFileSync('tomford-products.json', JSON.stringify(tf, null, 2), 'utf8');

const tfJs = `(function(root) {
  var products = ` + JSON.stringify(tf, null, 2) + `;
  if (typeof window !== 'undefined') {
    window.TOMFORD_PRODUCTS = products;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('tomford-data.js', tfJs, 'utf8');
console.log('Saved Tom Ford data with ' + tf.length + ' pieces.');

console.log('4. Normalizing Calvin Klein dataset...');
const ck = JSON.parse(fs.readFileSync('calvin-klein-products.json', 'utf8'));
ck.forEach(p => {
  p.brand = 'Calvin Klein';
  p.brandSlug = 'calvin-klein';
});
fs.writeFileSync('calvin-klein-products.json', JSON.stringify(ck, null, 2), 'utf8');

const ckJs = `(function(root) {
  var products = ` + JSON.stringify(ck, null, 2) + `;
  root.CALVIN_KLEIN_PRODUCTS = products;
  root.CK_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('calvin-klein-data.js', ckJs, 'utf8');
console.log('Saved Calvin Klein data with ' + ck.length + ' pieces.');

console.log('5. Normalizing Armani Exchange dataset...');
const ax = JSON.parse(fs.readFileSync('armani-exchange-products.json', 'utf8'));
ax.forEach(p => {
  p.brand = 'Armani Exchange';
  p.brandSlug = 'armani-exchange';
});
fs.writeFileSync('armani-exchange-products.json', JSON.stringify(ax, null, 2), 'utf8');

const axJs = `(function(root) {
  var products = ` + JSON.stringify(ax, null, 2) + `;
  root.ARMANI_EXCHANGE_PRODUCTS = products;
  root.AX_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('armani-exchange-data.js', axJs, 'utf8');
console.log('Saved Armani Exchange data with ' + ax.length + ' pieces.');

console.log('6. Normalizing Arnette dataset...');
const arnette = JSON.parse(fs.readFileSync('arnette-products.json', 'utf8'));
arnette.forEach(p => {
  p.brand = 'Arnette';
  p.brandSlug = 'arnette';
});
fs.writeFileSync('arnette-products.json', JSON.stringify(arnette, null, 2), 'utf8');

const arnetteJs = `(function(root) {
  var products = ` + JSON.stringify(arnette, null, 2) + `;
  root.ARNETTE_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('arnette-data.js', arnetteJs, 'utf8');
console.log('Saved Arnette data with ' + arnette.length + ' pieces.');

console.log('7. Normalizing POLICE dataset...');
const police = JSON.parse(fs.readFileSync('police-products.json', 'utf8'));
police.forEach(p => {
  p.brand = 'POLICE';
  p.brandSlug = 'police';
});
fs.writeFileSync('police-products.json', JSON.stringify(police, null, 2), 'utf8');

const policeJs = `(function(root) {
  var products = ` + JSON.stringify(police, null, 2) + `;
  root.POLICE_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('police-data.js', policeJs, 'utf8');
console.log('Saved POLICE data with ' + police.length + ' pieces.');

console.log('8. Normalizing PHILIP PLEIN dataset...');
const pp = JSON.parse(fs.readFileSync('philipp-plein-products.json', 'utf8'));
pp.forEach(p => {
  p.brand = 'PHILIP PLEIN';
  p.brandSlug = 'philipp-plein';
});
fs.writeFileSync('philipp-plein-products.json', JSON.stringify(pp, null, 2), 'utf8');

const ppJs = `(function(root) {
  var products = ` + JSON.stringify(pp, null, 2) + `;
  root.PHILIPP_PLEIN_PRODUCTS = products;
  root.PHILIP_PLEIN_PRODUCTS = products;
  root.PLEIN_PRODUCTS = products;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = products;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('philipp-plein-data.js', ppJs, 'utf8');
console.log('Saved PHILIP PLEIN data with ' + pp.length + ' pieces.');

console.log('9. Rebuilding Master Unified store-products.json & store-data.js...');
const brandMap = new Map();
rb.forEach(p => brandMap.set(p.id, p));
ai.forEach(p => brandMap.set(p.id, p));
tf.forEach(p => brandMap.set(p.id, p));
bm.forEach(p => brandMap.set(p.id, p));
ax.forEach(p => brandMap.set(p.id, p));
arnette.forEach(p => brandMap.set(p.id, p));
police.forEach(p => brandMap.set(p.id, p));
pp.forEach(p => brandMap.set(p.id, p));

const masterList = Array.from(brandMap.values());
fs.writeFileSync('store-products.json', JSON.stringify(masterList, null, 2), 'utf8');

const storeJs = `(function(root) {
  var allProducts = ` + JSON.stringify(masterList, null, 2) + `;
  root.STORE_PRODUCTS = allProducts;
  root.ALL_PRODUCTS = allProducts;
  root.AI_GLASSES_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Ray-Ban | Meta' || p.brandSlug === 'ai-glasses'; });
  root.ARNETTE_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Arnette'; });
  root.ARMANI_EXCHANGE_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Armani Exchange'; });
  root.AX_PRODUCTS = root.ARMANI_EXCHANGE_PRODUCTS;
  root.RAYBAN_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Ray-Ban' && p.brandSlug !== 'ai-glasses'; });
  root.TOMFORD_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Tom Ford'; });
  root.BALMAIN_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'Balmain'; });
  root.POLICE_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'POLICE' || (p.brand && p.brand.toUpperCase() === 'POLICE'); });
  root.PHILIPP_PLEIN_PRODUCTS = allProducts.filter(function(p) { return p.brand === 'PHILIP PLEIN' || p.brand === 'Philipp Plein' || (p.brand && p.brand.toUpperCase().includes('PLEIN')); });
  root.PHILIP_PLEIN_PRODUCTS = root.PHILIPP_PLEIN_PRODUCTS;
  root.PLEIN_PRODUCTS = root.PHILIPP_PLEIN_PRODUCTS;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = allProducts;
  }
})(typeof window !== 'undefined' ? window : global);`;
fs.writeFileSync('store-data.js', storeJs, 'utf8');
console.log('Master database rebuilt with ' + masterList.length + ' unified products.');

// Verify distribution
const counts = {};
masterList.forEach(p => { counts[p.brand] = (counts[p.brand] || 0) + 1; });
console.log('Verified brand distribution in store-products.json:', counts);



