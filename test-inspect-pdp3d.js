const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');
const fs = require('fs');

async function testPdp() {
  const port = 9888;
  const chromePath = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const p = spawn(chromePath, [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_pdp_' + Date.now()),
    '--disable-gpu',
    '--window-size=1200,900',
    'http://localhost:8080/product.html?id=4002'
  ]);

  let tabs = null;
  for (let attempt = 0; attempt < 20; attempt++) {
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

  const pageTab = tabs.find(t => t.url.includes('product.html') && t.type === 'page');
  if (!pageTab) {
    console.error('No page tab found!');
    p.kill();
    return;
  }

  const ws = new globalThis.WebSocket(pageTab.webSocketDebuggerUrl);
  let id = 1;
  const send = (method, params = {}) => new Promise(res => {
    const curId = id++;
    const handler = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id === curId) {
        ws.removeEventListener('message', handler);
        res(msg.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: curId, method, params }));
  });

  await new Promise(r => ws.addEventListener('open', r));
  await send('Page.enable');
  await send('Runtime.enable');

  // Listen to console
  ws.addEventListener('message', (evt) => {
    const msg = JSON.parse(evt.data);
    if (msg.method === 'Runtime.consoleAPICalled') {
      const args = (msg.params.args || []).map(a => a.value || a.description).join(' ');
      console.log('[BROWSER CONSOLE]', msg.params.type, args);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      console.error('[BROWSER EXCEPTION]', msg.params.exceptionDetails);
    }
  });

  await new Promise(r => setTimeout(r, 2000));

  // Select 3D View (Slide 3)
  console.log('Switching to 3D View (slide index 3)...');
  await send('Runtime.evaluate', {
    expression: `selectGalleryIndex(3);`
  });

  await new Promise(r => setTimeout(r, 2500));

  // Check state of 3D viewer
  const viewerState = await send('Runtime.evaluate', {
    expression: `(() => {
      const viewer = window.getPdp3DViewer ? window.getPdp3DViewer() : null;
      if (!viewer) return { error: 'No viewer instance' };
      return {
        hasModelGroup: !!viewer.modelGroup,
        childrenCount: viewer.modelGroup ? viewer.modelGroup.children.length : 0,
        modelUrl: viewer.currentModelUrl,
        isLoading: viewer.isLoading,
        explodedParts: viewer.explodedParts.length,
        canvasW: viewer.canvas ? viewer.canvas.clientWidth : 0,
        canvasH: viewer.canvas ? viewer.canvas.clientHeight : 0,
        containerW: viewer.container ? viewer.container.clientWidth : 0,
        containerH: viewer.container ? viewer.container.clientHeight : 0,
        cameraAspect: viewer.camera ? viewer.camera.aspect : 0,
        cameraPos: viewer.camera ? { x: viewer.camera.position.x, y: viewer.camera.position.y, z: viewer.camera.position.z } : null
      };
    })()`,
    returnByValue: true
  });
  console.log('Viewer state:', viewerState.result.value);

  // Take screenshot
  const screenshot = await send('Page.captureScreenshot', { format: 'png' });
  if (screenshot && screenshot.data) {
    fs.writeFileSync('test_pdp3d_render.png', Buffer.from(screenshot.data, 'base64'));
    console.log('Saved screenshot to test_pdp3d_render.png');
  }

  ws.close();
  p.kill();
}

testPdp().catch(console.error);
