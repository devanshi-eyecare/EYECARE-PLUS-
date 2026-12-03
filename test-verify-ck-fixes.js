const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');

async function testAllFixes() {
  const port = 9710;
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    '--window-size=1280,800',
    'http://localhost:8080/category.html?brand=Calvin%20Klein'
  ]);

  try {
    let tabs = null;
    for (let attempt = 0; attempt < 25; attempt++) {
      await new Promise(r => setTimeout(r, 400));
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

    const pageTab = tabs && tabs.find(t => t.url.includes('category.html') && t.type === 'page');
    if (!pageTab) {
      console.error('No category page tab found!');
      p.kill();
      return;
    }

    const ws = new WebSocket(pageTab.webSocketDebuggerUrl);
    await new Promise((resolve) => ws.addEventListener('open', resolve));

    let msgId = 1;
    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        const handler = (evt) => {
          const data = JSON.parse(evt.data);
          if (data.id === id) {
            ws.removeEventListener('message', handler);
            if (data.error) reject(data.error);
            else resolve(data.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await send('Runtime.enable');

    // Wait for catalog to initialize
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 400));
      const chk = await send('Runtime.evaluate', {
        expression: `Boolean(window.filteredProducts && window.filteredProducts.length > 0)`,
        returnByValue: true
      });
      if (chk.result && chk.result.value) break;
    }

    // 1. Verify Brand Grouping in Category Page
    const brandTest = await send('Runtime.evaluate', {
      expression: `({
        currentBrand: window.currentBrand,
        filteredCount: window.filteredProducts.length,
        firstThreeTitles: window.filteredProducts.slice(0, 3).map(p => p.title),
        ckChipActive: document.querySelector('.brand-chip[data-brand="Calvin Klein"]')?.classList.contains('active'),
        brandBadgeText: document.getElementById('brandCount_CK')?.textContent
      })`,
      returnByValue: true
    });

    console.log('\n======================================================');
    console.log('TEST 1: BRAND GROUPING (category.html?brand=Calvin%20Klein)');
    console.log('======================================================');
    console.log(JSON.stringify(brandTest.result.value, null, 2));

    // 2. Navigate to Product Page to test Multi-Image Carousel & High-Res
    await send('Page.navigate', { url: 'http://localhost:8080/product.html?id=3003' });

    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 400));
      const chk = await send('Runtime.evaluate', {
        expression: `Boolean(window.currentProduct && document.getElementById('productTitle')?.textContent.includes('CK'))`,
        returnByValue: true
      });
      if (chk.result && chk.result.value) break;
    }

    const productTest = await send('Runtime.evaluate', {
      expression: `({
        brand: window.currentProduct.brand,
        title: window.currentProduct.title,
        price: window.currentProduct.formattedPrice,
        color: window.currentProduct.color,
        imagesArrayLength: window.currentProduct.images ? window.currentProduct.images.length : 0,
        imagesSequentialUrls: window.currentProduct.images,
        mainImageSrc: document.getElementById('mainProductView')?.src,
        hasDownscaleParams: (document.getElementById('mainProductView')?.src || '').includes('width='),
        carouselThumbnailsCount: document.querySelectorAll('#productGalleryThumbnails .gallery-carousel-item').length,
        carouselThumbImages: Array.from(document.querySelectorAll('#productGalleryThumbnails img')).map(img => img.src)
      })`,
      returnByValue: true
    });

    console.log('\n======================================================');
    console.log('TEST 2: MULTI-IMAGE CAROUSEL & HIGH-RES MASTER (product.html?id=3003)');
    console.log('======================================================');
    console.log(JSON.stringify(productTest.result.value, null, 2));

    // 3. Switch Variant: Click "Classic Black"
    await send('Runtime.evaluate', {
      expression: `
        const btns = Array.from(document.querySelectorAll('#colorVariantsList button'));
        const blackBtn = btns.find(b => b.textContent.includes('Black'));
        if (blackBtn) blackBtn.click();
      `
    });

    await new Promise(r => setTimeout(r, 600));

    const switchTest = await send('Runtime.evaluate', {
      expression: `({
        switchedTitle: window.currentProduct.title,
        switchedColor: window.currentProduct.color,
        switchedPrice: window.currentProduct.formattedPrice,
        switchedMainImage: document.getElementById('mainProductView')?.src,
        switchedThumbnailsCount: document.querySelectorAll('#productGalleryThumbnails .gallery-carousel-item').length,
        switchedThumbImages: Array.from(document.querySelectorAll('#productGalleryThumbnails img')).map(img => img.src),
        urlAfterSwitch: window.location.href
      })`,
      returnByValue: true
    });

    console.log('\n======================================================');
    console.log('TEST 3: COLOR VARIANT SWITCHING & SEQUENTIAL IMAGE ISOLATION');
    console.log('======================================================');
    console.log(JSON.stringify(switchTest.result.value, null, 2));

    ws.close();
  } catch (err) {
    console.error('Test error:', err);
  } finally {
    p.kill();
  }
}

testAllFixes();
