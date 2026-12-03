const http = require('http');
const { spawn } = require('child_process');
const os = require('os');
const path = require('path');

async function main() {
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9690',
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    '--window-size=1440,900',
    'http://localhost:8080/index.html'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  const tabs = await new Promise(res => {
    http.get('http://127.0.0.1:9690/json', r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
    });
  });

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
    await send('Page.enable');
    await send('Runtime.enable');
    await new Promise(res => {
      ws.addEventListener('message', (evt) => {
        const msg = JSON.parse(evt.data);
        if (msg.method === 'Page.loadEventFired' || msg.method === 'Page.domContentEventFired') {
          res();
        }
      });
      setTimeout(res, 5000);
    });
    // Extra 1s for layout
    await new Promise(r => setTimeout(r, 1000));
    const res = await send('Runtime.evaluate', {
      expression: `(() => {
        const sections = Array.from(document.querySelectorAll('section')).map(s => s.id);
        const main = document.getElementById('mainContent');
        const mainSections = main ? Array.from(main.querySelectorAll('section')).map(s => s.id) : [];
        return {
          readyState: document.readyState,
          url: location.href,
          htmlLength: document.documentElement.outerHTML.length,
          allSections: sections,
          mainSections: mainSections,
          hasHero: !!document.getElementById('hero'),
          hasGrid: !!document.getElementById('grid-showcase'),
          hasSkyler: !!document.getElementById('showcase-skyler'),
          hasRotunda: !!document.getElementById('about-showroom-section')
        };
      })()`,
      returnByValue: true
    });
    console.log('DOM INSPECT:', JSON.stringify(res.result.value, null, 2));
    p.kill();
    process.exit(0);
  });
}

main().catch(console.error);
