const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');

async function testCanvas() {
  const port = 9720;
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    '--window-size=1440,900',
    'http://localhost:8080/index.html'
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

  const pageTab = tabs.find(t => t.url.includes('index.html') && t.type === 'page');
  const ws = new globalThis.WebSocket(pageTab.webSocketDebuggerUrl);
  let id = 1;
  const send = (method, params = {}) => new Promise(res => {
    const curId = id++;
    const handler = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id === curId) { ws.removeEventListener('message', handler); res(msg.result); }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: curId, method, params }));
  });

  ws.addEventListener('open', async () => {
    await send('Runtime.enable');
    await new Promise(r => setTimeout(r, 3500));

    // Check canvas sizing and frame drawing at scroll 0, 1000, 2000, 3000
    for (const sy of [0, 800, 1600, 2400, 3200]) {
      await send('Runtime.evaluate', {
        expression: `window.scrollTo(0, ${sy});`
      });
      await new Promise(r => setTimeout(r, 300));
      const res = await send('Runtime.evaluate', {
        expression: `(() => {
          const canvas = document.getElementById('animation-canvas');
          const hero = document.getElementById('hero');
          return JSON.stringify({
            scrollY: window.scrollY,
            heroHeight: hero ? hero.offsetHeight : null,
            canvasW: canvas ? canvas.width : null,
            canvasH: canvas ? canvas.height : null,
            stageVis: document.getElementById('viewportStage')?.style.visibility,
            stagePos: document.getElementById('viewportStage')?.style.position
          });
        })()`
      });
      console.log(`Scroll ${sy}px:`, res.result.value);
    }

    p.kill();
    process.exit(0);
  });
}

testCanvas().catch(console.error);
