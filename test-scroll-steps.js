const http = require('http');
const { spawn } = require('child_process');
const os = require('os');
const path = require('path');

async function testScroll() {
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9695',
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--window-size=1440,900',
    'http://localhost:8080/index.html'
  ]);

  await new Promise(r => setTimeout(r, 2000));
  const tabs = await new Promise(res => {
    http.get('http://127.0.0.1:9695/json', r => {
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
    await new Promise(r => setTimeout(r, 4000));

    // Check scrollHeight and triggers
    const step1 = await send('Runtime.evaluate', {
      expression: `(() => {
        const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
        return {
          bodyScrollHeight: document.body.scrollHeight,
          docScrollHeight: document.documentElement.scrollHeight,
          windowHeight: window.innerHeight,
          heroHeight: document.getElementById('hero').offsetHeight,
          gridHeight: document.getElementById('grid-showcase')?.offsetHeight,
          skylerHeight: document.getElementById('showcase-skyler')?.offsetHeight,
          triggers: triggers.map(t => ({
            trigger: t.trigger?.id,
            start: t.start,
            end: t.end,
            progress: t.progress,
            pinned: !!t.pin
          }))
        };
      })()`,
      returnByValue: true
    });
    console.log('STEP 1 Info:', JSON.stringify(step1.result.value, null, 2));

    // Scroll to 1000
    const step2 = await send('Runtime.evaluate', {
      expression: `(() => {
        window.scrollTo(0, 1000);
        return { scrollY: window.scrollY };
      })()`,
      returnByValue: true
    });
    console.log('STEP 2 scrollTo 1000:', step2.result.value);

    // Scroll to Wayfarer section start
    const triggerStart = step1.result.value.triggers?.[0]?.start || 4422;
    const triggerEnd = step1.result.value.triggers?.[0]?.end || 8844;
    console.log(`Testing Wayfarer trigger from ${triggerStart} to ${triggerEnd}`);

    for (let p = 0; p <= 1; p += 0.25) {
      const scrollTarget = triggerStart + (triggerEnd - triggerStart) * p;
      const res = await send('Runtime.evaluate', {
        expression: `(() => {
          window.scrollTo(0, ${scrollTarget});
          if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.update();
          const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
          const skylerTrig = triggers.find(t => t.trigger === document.getElementById('showcase-skyler'));
          const sec = document.getElementById('showcase-skyler');
          const s1 = sec ? sec.querySelector('.scene1-glasses-img') : null;
          const s2 = sec ? sec.querySelector('.scene2-glasses-img') : null;
          const s3 = sec ? sec.querySelector('.scene3-glasses-img') : null;
          return {
            scrollY: window.scrollY,
            skylerProgress: skylerTrig ? skylerTrig.progress.toFixed(3) : null,
            s1Opacity: s1 ? window.getComputedStyle(s1).opacity : null,
            s2Opacity: s2 ? window.getComputedStyle(s2).opacity : null,
            s3Opacity: s3 ? window.getComputedStyle(s3).opacity : null
          };
        })()`,
        returnByValue: true
      });
      console.log(`Wayfarer at ${(p * 100)}%:`, res.result.value);
    }

    p.kill();
    process.exit(0);
  });
}

testScroll().catch(console.error);
