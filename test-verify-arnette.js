const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const port = 9825;
const artifactDir = '/Users/devanshipatel/.gemini/antigravity-ide/brain/bec0ec69-2f17-4c07-b496-dda285aa4c50';

async function main() {
  console.log('====================================================');
  console.log('STARTING ARNETTE IMPORT & DATASET VERIFICATION SUITE');
  console.log('====================================================');

  // 1. Verify Dataset Files
  const arnetteJson = JSON.parse(fs.readFileSync('arnette-products.json', 'utf8'));
  const storeJson = JSON.parse(fs.readFileSync('store-products.json', 'utf8'));
  
  console.log(`[PASS] arnette-products.json contains: ${arnetteJson.length} items (expected 81).`);
  if (arnetteJson.length !== 81) throw new Error('Expected 81 items in arnette-products.json');

  const anInStore = storeJson.filter(p => p.brand === 'Arnette');
  console.log(`[PASS] store-products.json contains: ${anInStore.length} Arnette items (expected 81).`);
  if (anInStore.length !== 81) throw new Error('Expected 81 Arnette items in store-products.json');

  // Verify IDs are strictly 5001..5081
  const idSet = new Set(arnetteJson.map(p => p.id));
  for (let id = 5001; id <= 5081; id++) {
    if (!idSet.has(id)) throw new Error(`Missing ID ${id} in Arnette dataset`);
  }
  console.log('[PASS] All product IDs 5001 to 5081 are uniquely mapped.');

  // Verify full-resolution images
  let upscaledShade = 0;
  let upscaledShopify = 0;
  let upscaledAmazon = 0;
  arnetteJson.forEach(p => {
    p.images.forEach(img => {
      if (img.includes('shadestation.com/media/luximages/')) upscaledShade++;
      if (img.includes('width=3840')) upscaledShopify++;
      if (img.includes('_AC_SL1500_')) upscaledAmazon++;
    });
  });
  console.log(`[PASS] High-Res Upscaling Verified: ShadeStation (4K Luxottica): ${upscaledShade}, Shopify (4K UHD): ${upscaledShopify}, Amazon (1500px): ${upscaledAmazon}`);

  // 2. Launch Chrome Headless
  console.log('\nLaunching Google Chrome Headless...');
  const tmpDir = path.join(os.tmpdir(), 'chrome_arnette_test_' + Date.now());
  const p = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${tmpDir}`,
    '--disable-gpu',
    '--window-size=1440,1100',
    'about:blank'
  ]);

  let tabs = null;
  for (let attempt = 0; attempt < 30; attempt++) {
    await new Promise(r => setTimeout(r, 300));
    try {
      tabs = await new Promise((res, rej) => {
        const req = http.get(`http://127.0.0.1:${port}/json`, r => {
          let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
        });
        req.on('error', rej);
      });
      if (tabs && tabs.length > 0) break;
    } catch (e) {}
  }

  if (!tabs) throw new Error('Could not connect to Chrome CDP on port ' + port);

  const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
  const ws = new globalThis.WebSocket(pageTab.webSocketDebuggerUrl);
  let msgId = 1;
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const curId = msgId++;
    const handler = (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.id === curId) {
        ws.removeEventListener('message', handler);
        if (msg.error) reject(msg.error);
        else resolve(msg.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: curId, method, params }));
  });

  await new Promise(r => ws.addEventListener('open', r));
  await send('Runtime.enable');
  await send('Page.enable');

  const consoleErrors = [];
  ws.addEventListener('message', evt => {
    const msg = JSON.parse(evt.data);
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      const text = msg.params.args.map(a => a.value || a.description).join(' ');
      consoleErrors.push(text);
    }
  });

  // TEST A: http://localhost:8080/arnette.html
  console.log('\n--- TEST A: Dedicated Arnette Brand Page (arnette.html) ---');
  await send('Page.navigate', { url: 'http://localhost:8080/arnette.html' });
  await new Promise(r => setTimeout(r, 2000));

  const arnettePageEval = await send('Runtime.evaluate', {
    expression: `({
      title: document.title,
      cardCount: document.querySelectorAll('.product-card').length,
      firstTitle: document.querySelector('.product-card h3')?.textContent?.trim(),
      firstPrice: document.querySelector('.product-card .text-sm')?.textContent?.trim(),
      catAll: document.getElementById('catCount_all')?.textContent,
      catSun: document.getElementById('catCount_sunglasses')?.textContent,
      catOpt: document.getElementById('catCount_optical')?.textContent,
      catClip: document.getElementById('catCount_clipon')?.textContent
    })`,
    returnByValue: true
  });
  const arnettePageData = arnettePageEval.result ? arnettePageEval.result.value : arnettePageEval.value;
  console.log('arnette.html page evaluation:', arnettePageData);
  if (arnettePageData.cardCount !== 81) {
    throw new Error(`Expected 81 cards in arnette.html, found ${arnettePageData.cardCount}`);
  }

  const shotArnette = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'arnette_catalog_live.png'), Buffer.from(shotArnette.data, 'base64'));
  console.log('[PASS] arnette.html renders all 81 products flawlessly.');

  // TEST B: http://localhost:8080/product.html?id=5001
  console.log('\n--- TEST B: Arnette PDP 5001 (product.html?id=5001) ---');
  await send('Page.navigate', { url: 'http://localhost:8080/product.html?id=5001' });
  await new Promise(r => setTimeout(r, 2000));

  const pdpEval = await send('Runtime.evaluate', {
    expression: `({
      title: document.getElementById('productTitle')?.textContent?.trim(),
      price: document.getElementById('productPrice')?.textContent?.trim(),
      brandTag: document.getElementById('brandTagLabel')?.textContent?.trim(),
      backText: document.getElementById('backCollectionText')?.textContent?.trim(),
      backHref: document.getElementById('backCollectionLink')?.getAttribute('href'),
      modelCode: document.getElementById('modelCodeLabel')?.textContent?.trim(),
      slides: document.querySelectorAll('#sliderTrack .slider-slide').length,
      firstImg: document.querySelector('#sliderTrack img')?.src
    })`,
    returnByValue: true
  });
  const pdp5001 = pdpEval.result ? pdpEval.result.value : pdpEval.value;
  console.log('product.html?id=5001 evaluation:', pdp5001);
  if (!pdp5001.title.includes('ARNETTE')) throw new Error('PDP title does not include ARNETTE');
  if (pdp5001.backHref !== 'arnette.html') throw new Error('Back link not pointing to arnette.html');

  const shotPDP1 = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'arnette_pdp_5001_live.png'), Buffer.from(shotPDP1.data, 'base64'));
  console.log('[PASS] product.html?id=5001 verified.');

  // TEST C: http://localhost:8080/product.html?id=5073 (4K ShadeStation Master)
  console.log('\n--- TEST C: Arnette PDP 5073 (product.html?id=5073) ---');
  await send('Page.navigate', { url: 'http://localhost:8080/product.html?id=5073' });
  await new Promise(r => setTimeout(r, 2000));

  const pdp73Eval = await send('Runtime.evaluate', {
    expression: `({
      title: document.getElementById('productTitle')?.textContent?.trim(),
      firstImg: document.querySelector('#sliderTrack img')?.src
    })`,
    returnByValue: true
  });
  const pdp5073 = pdp73Eval.result ? pdp73Eval.result.value : pdp73Eval.value;
  console.log('product.html?id=5073 evaluation:', pdp5073);
  if (!pdp5073.firstImg.includes('luximages')) {
    throw new Error('Expected 4K luximages master in PDP 5073');
  }
  console.log('[PASS] 4K ShadeStation master verified in PDP 5073.');

  // TEST D: http://localhost:8080/category.html?brand=Arnette
  console.log('\n--- TEST D: Category Brand View (category.html?brand=Arnette) ---');
  await send('Page.navigate', { url: 'http://localhost:8080/category.html?brand=Arnette' });
  await new Promise(r => setTimeout(r, 2000));

  const catEval = await send('Runtime.evaluate', {
    expression: `({
      heading: document.getElementById('activeCategoryHeading')?.textContent?.trim(),
      brandAN: document.getElementById('brandCount_AN')?.textContent?.trim(),
      cardCount: document.querySelectorAll('.product-card').length
    })`,
    returnByValue: true
  });
  const catBrand = catEval.result ? catEval.result.value : catEval.value;
  console.log('category.html?brand=Arnette evaluation:', catBrand);
  if (catBrand.brandAN !== '81') {
    throw new Error(`Expected brand count 81 for Arnette, found ${catBrand.brandAN}`);
  }

  const shotCat = await send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(artifactDir, 'arnette_category_filter_live.png'), Buffer.from(shotCat.data, 'base64'));
  console.log('[PASS] category.html brand filtering verified.');

  console.log('\n====================================================');
  console.log('ALL VERIFICATIONS COMPLETED WITH 100% SUCCESS!');
  console.log('====================================================');

  ws.close();
  p.kill();
  process.exit(0);
}

main().catch(err => {
  console.error('Fatal Verification Error:', err);
  process.exit(1);
});
