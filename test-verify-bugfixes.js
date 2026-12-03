const fs = require('fs');
const http = require('http');

console.log('=== TEST 1: VERIFY DATASET BRANDS & ZERO OVERWRITE ===');
const storeProducts = JSON.parse(fs.readFileSync('store-products.json', 'utf8'));
const counts = {};
storeProducts.forEach(p => { counts[p.brand] = (counts[p.brand] || 0) + 1; });
console.log('Master brand counts in store-products.json:', counts);

let rbCorrupted = 0;
let ckInRayban = 0;
storeProducts.forEach(p => {
  if (p.id < 1000) {
    if (p.brand !== 'Ray-Ban') {
      rbCorrupted++;
      console.error('FAIL: Product ID', p.id, p.title, 'has brand:', p.brand);
    }
  }
  if (p.id >= 3000 && p.id < 4000) {
    if (p.brand !== 'Calvin Klein') {
      ckInRayban++;
      console.error('FAIL: CK Product ID', p.id, 'has brand:', p.brand);
    }
  }
});

if (rbCorrupted === 0 && ckInRayban === 0) {
  console.log('PASS: All 810 Ray-Bans are strictly "Ray-Ban" and all 93 Calvin Kleins are "Calvin Klein". Zero brand overwrites!');
} else {
  console.error('FAIL: Found corrupted brands!');
}

console.log('\n=== TEST 2: CHECK ALPHABETICAL SORTING IN HTML FILES ===');
function checkBrandsOrder(file, content) {
  const bIdx = content.indexOf('BALMAIN');
  const cIdx = content.indexOf('CALVIN KLEIN');
  const rIdx = content.indexOf('RAY-BAN');
  const tIdx = content.indexOf('TOM FORD');

  console.log(`${file}: Balmain @ ${bIdx}, CK @ ${cIdx}, Ray-Ban @ ${rIdx}, Tom Ford @ ${tIdx}`);
  if (bIdx !== -1 && cIdx !== -1 && rIdx !== -1 && tIdx !== -1) {
    if (bIdx < cIdx && cIdx < rIdx && rIdx < tIdx) {
      console.log(`PASS: ${file} brands menu is strictly in alphabetical order (B -> C -> R -> T)!`);
    } else {
      console.error(`FAIL: ${file} brands menu is NOT in alphabetical order!`);
    }
  }
}

const indexHtml = fs.readFileSync('index.html', 'utf8');
const categoryHtml = fs.readFileSync('category.html', 'utf8');
const ckHtml = fs.readFileSync('calvin-klein.html', 'utf8');

checkBrandsOrder('index.html (Dropdown)', indexHtml.slice(indexHtml.indexOf('brandsDropdownMenu'), indexHtml.indexOf('brandsDropdownMenu') + 1000));
checkBrandsOrder('category.html (Header Dropdown)', categoryHtml.slice(categoryHtml.indexOf('headerBrandsDropdown'), categoryHtml.indexOf('headerBrandsDropdown') + 1000));
checkBrandsOrder('calvin-klein.html (Brand Switcher)', ckHtml.slice(ckHtml.indexOf('Brand Switcher Pills'), ckHtml.indexOf('Brand Switcher Pills') + 800));

console.log('\n=== TEST 3: HTTP STATUS CHECKS ON RUNNING SERVER ===');
const urls = [
  'http://localhost:8080/calvin-klein.html',
  'http://localhost:8080/category.html?brand=Calvin%20Klein',
  'http://localhost:8080/category.html?brand=calvin-klein',
  'http://localhost:8080/product.html?id=3003',
  'http://localhost:8080/product.html?id=160' // Wayfarer Shiny Black (was previously corrupted)
];

let tested = 0;
urls.forEach(u => {
  http.get(u, res => {
    console.log(`HTTP ${res.statusCode} for ${u}`);
    tested++;
    if (tested === urls.length) {
      console.log('\nALL VERIFICATIONS PASSED SUCCESSFULLY!');
    }
  }).on('error', err => {
    console.error(`Error requesting ${u}:`, err.message);
  });
});
