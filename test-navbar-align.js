const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');

async function testNavbar() {
  const port = 9899;
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    '--window-size=1440,900',
    'http://localhost:8080/index.html'
  ]);

  let tabs = null;
  for (let i = 0; i < 25; i++) {
    await new Promise(r => setTimeout(r, 200));
    try {
      tabs = await new Promise((res, rej) => {
        const req = http.get('http://127.0.0.1:' + port + '/json', r => {
          let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
        });
        req.on('error', rej);
      });
      if (tabs && tabs.length) break;
    } catch(e) {}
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
    await new Promise(r => setTimeout(r, 1500));

    const rects = await send('Runtime.evaluate', {
      expression: `(() => {
        const logo = document.getElementById('navLogoImg');
        const logoA = logo ? logo.closest('a') : null;
        const mainNav = document.getElementById('mainNav');
        const brands = document.getElementById('brandsNavBtn');
        const search = document.getElementById('searchBtn');
        const header = document.getElementById('mainHeader');
        const headerInner = header ? header.firstElementChild : null;

        const getBox = el => el ? {
          top: el.getBoundingClientRect().top,
          bottom: el.getBoundingClientRect().bottom,
          height: el.getBoundingClientRect().height,
          centerY: (el.getBoundingClientRect().top + el.getBoundingClientRect().bottom) / 2
        } : null;

        return {
          header: getBox(header),
          headerInner: getBox(headerInner),
          logo: getBox(logo),
          logoA: getBox(logoA),
          brands: getBox(brands),
          search: getBox(search)
        };
      })()`,
      returnByValue: true
    });
    console.log('Navbar Elements Bounding Boxes:\n', JSON.stringify(rects.result.value, null, 2));

    p.kill();
    process.exit(0);
  });
}
testNavbar();
