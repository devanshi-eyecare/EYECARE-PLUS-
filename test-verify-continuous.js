const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

async function test() {
  const port = 9882;
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=' + port,
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    '--window-size=1440,960',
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

  const pageTab = tabs.find(t => t.type === 'page');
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
    await send('Page.enable');
    await send('Log.enable');

    ws.addEventListener('message', e => {
      const m = JSON.parse(e.data);
      if (m.method === 'Runtime.exceptionThrown') {
        console.error('EXCEPTION:', JSON.stringify(m.params.exceptionDetails));
      }
    });

    for (let i = 0; i < 20; i++) {
      const state = await send('Runtime.evaluate', { expression: 'document.readyState' });
      if (state.result.value === 'complete') break;
      await new Promise(r => setTimeout(r, 400));
    }

    const diag = await send('Runtime.evaluate', {
      expression: `(() => {
        const sec = document.querySelector('#curved-marquee-section');
        if (!sec) return { err: 'no sec' };
        const stage = sec.querySelector('#curvedStage');
        return {
          secFound: !!sec,
          stageFound: !!stage,
          childrenCount: stage ? stage.children.length : 0,
          firstTransform: stage && stage.children[0] ? stage.children[0].style.transform : null,
          firstOpacity: stage && stage.children[0] ? stage.children[0].style.opacity : null,
          firstVisibility: stage && stage.children[0] ? stage.children[0].style.visibility : null
        };
      })()`,
      returnByValue: true
    });
    console.log('EVAL DIAG:', JSON.stringify(diag));

    // Scroll directly to curved-marquee-section
    await send('Runtime.evaluate', {
      expression: `document.querySelector('#curved-marquee-section')?.scrollIntoView({ block: 'center' })`
    });

    await new Promise(r => setTimeout(r, 1500));

    const shot = await send('Page.captureScreenshot', { format: 'png' });
    if (shot && shot.data) {
      fs.writeFileSync(path.join(__dirname, 'continuous_curved_verified.png'), Buffer.from(shot.data, 'base64'));
      console.log('Saved continuous_curved_verified.png');
    }

    p.kill();
    process.exit(0);
  });
}
test().catch(console.error);
