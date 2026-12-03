const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');

async function main() {
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    '--remote-debugging-port=9666',
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    '--window-size=1440,900',
    'http://localhost:8080/index.html'
  ]);

  await new Promise(r => setTimeout(r, 2500));

  const tabs = await new Promise(res => {
    http.get('http://127.0.0.1:9666/json', r => {
      let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d)));
    });
  });

  const pageTab = tabs.find(t => t.url.includes('index.html') && t.type === 'page');
  if (!pageTab) {
    console.error('No page tab found!', tabs);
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

  ws.addEventListener('open', async () => {
    ws.addEventListener('message', (evt) => {
      const msg = JSON.parse(evt.data);
      if (msg.method === 'Runtime.consoleAPICalled') {
        console.log('BROWSER LOG:', msg.params.type, msg.params.args.map(a => a.value || a.description));
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        console.error('BROWSER EXCEPTION:', JSON.stringify(msg.params.exceptionDetails));
      }
    });

    await send('Runtime.enable');
    await send('Page.enable');

    // Wait 3s for all libraries (Swiper, GSAP, Three.js) to load and init
    await new Promise(r => setTimeout(r, 3000));

    // Check 1: Canvas sequence renderer state
    const canvasCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const canvas = document.getElementById('animation-canvas');
        return JSON.stringify({
          width: canvas ? canvas.width : null,
          height: canvas ? canvas.height : null,
          clientWidth: canvas ? canvas.clientWidth : null,
          clientHeight: canvas ? canvas.clientHeight : null
        });
      })()`
    });
    console.log('1. CANVAS CHECK:', canvasCheck?.result?.value);

    // Check 2: 3D Grid Swiper state
    const swiperCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const swiperEl = document.querySelector('.v-coverflow-swiper');
        const hasSwiperInstance = !!(swiperEl && swiperEl.swiper);
        return JSON.stringify({
          hasSwiper: hasSwiperInstance,
          slidesCount: swiperEl ? swiperEl.querySelectorAll('.swiper-slide').length : 0,
          activeIndex: hasSwiperInstance ? swiperEl.swiper.activeIndex : null
        });
      })()`
    });
    console.log('2. 3D GRID SWIPER CHECK:', swiperCheck?.result?.value);

    // Check 3: Wayfarer / Meta showcase ScrollTrigger state
    const wayfarerCheck = await send('Runtime.evaluate', {
      expression: `(() => {
        const skylerSec = document.getElementById('showcase-skyler');
        const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
        const skylerTrigger = triggers.find(t => t.trigger === skylerSec);
        return JSON.stringify({
          hasSec: !!skylerSec,
          secTop: skylerSec ? skylerSec.offsetTop : null,
          totalScrollTriggers: triggers.length,
          hasSkylerTrigger: !!skylerTrigger,
          skylerProgress: skylerTrigger ? skylerTrigger.progress : null
        });
      })()`
    });
    console.log('3. WAYFARER SECTION CHECK:', wayfarerCheck?.result?.value);

    p.kill();
    process.exit(0);
  });
}

main().catch(console.error);
