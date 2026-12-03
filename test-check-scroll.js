const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');

async function main() {
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9688',
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    '--window-size=1440,900',
    'http://localhost:8080/index.html'
  ]);

  await new Promise(r => setTimeout(r, 2500));

  const tabs = await new Promise(res => {
    http.get('http://127.0.0.1:9688/json', r => {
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
      if (msg.id === curId) {
        ws.removeEventListener('message', handler);
        res(msg.result);
      }
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ id: curId, method, params }));
  });

  ws.addEventListener('open', async () => {
    await send('Runtime.enable');
    await new Promise(r => setTimeout(r, 3000));

    const pageHeights = await send('Runtime.evaluate', {
      expression: `(() => {
        const body = document.body;
        const html = document.documentElement;
        const hero = document.getElementById('hero');
        const grid = document.getElementById('grid-showcase');
        const skyler = document.getElementById('showcase-skyler');
        const pinSpacer = skyler ? skyler.closest('.pin-spacer') : null;
        return JSON.stringify({
          bodyScrollHeight: body ? body.scrollHeight : null,
          bodyOffsetHeight: body ? body.offsetHeight : null,
          bodyOverflow: body ? window.getComputedStyle(body).overflow : null,
          htmlScrollHeight: html ? html.scrollHeight : null,
          htmlOverflow: html ? window.getComputedStyle(html).overflow : null,
          heroOffsetHeight: hero ? hero.offsetHeight : null,
          heroStyleHeight: hero ? hero.style.height : null,
          gridOffsetHeight: grid ? grid.offsetHeight : null,
          skylerOffsetHeight: skyler ? skyler.offsetHeight : null,
          pinSpacerHeight: pinSpacer ? pinSpacer.offsetHeight : null,
          windowInnerHeight: window.innerHeight
        });
      })()`
    });
    console.log('PAGE HEIGHTS:', pageHeights?.result?.value);

    // Test scrolling to 2000
    const scrollTest = await send('Runtime.evaluate', {
      expression: `(() => {
        window.scrollTo(0, 2000);
        return {
          scrollY: window.scrollY,
          pageYOffset: window.pageYOffset,
          bodyScrollTop: document.body.scrollTop,
          docScrollTop: document.documentElement.scrollTop
        };
      })()`,
      returnByValue: true
    });
    console.log('SCROLL TEST to 2000:', scrollTest?.result?.value);

    p.kill();
    process.exit(0);
  });
}

main().catch(console.error);
