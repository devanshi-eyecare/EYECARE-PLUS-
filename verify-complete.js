const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');

async function testViewport(width, height, isMobile) {
  console.log(`\n======================================================`);
  console.log(`TESTING VIEWPORT: ${width}x${height} (Mobile: ${isMobile})`);
  console.log(`======================================================`);

  const port = isMobile ? 9711 : 9710;
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    `--window-size=${width},${height}`,
    'about:blank'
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

  const pageTab = tabs.find(t => t.type === 'page') || tabs[0];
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

  const errors = [];
  return new Promise(resolve => {
    ws.addEventListener('open', async () => {
      ws.addEventListener('message', (evt) => {
        const msg = JSON.parse(evt.data);
        if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
          errors.push(msg.params.args.map(a => a.value || a.description).join(' '));
        }
        if (msg.method === 'Runtime.exceptionThrown') {
          errors.push(JSON.stringify(msg.params.exceptionDetails));
        }
      });

      await send('Page.enable');
      await send('Runtime.enable');

      // Navigate to index.html and wait for load
      const navPromise = new Promise(r => {
        const h = (evt) => {
          const msg = JSON.parse(evt.data);
          if (msg.method === 'Page.loadEventFired') {
            ws.removeEventListener('message', h);
            r();
          }
        };
        ws.addEventListener('message', h);
        setTimeout(r, 6000);
      });

      await send('Page.navigate', { url: 'http://localhost:8080/index.html' });
      await navPromise;
      // Allow extra 2.5s for Swiper, Three.js and GSAP to fully mount
      await new Promise(r => setTimeout(r, 2500));

      // 1. Check Hero Canvas State
      const heroCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const canvas = document.getElementById('animation-canvas');
          const hero = document.getElementById('hero');
          return JSON.stringify({
            canvasWidth: canvas ? canvas.width : null,
            canvasHeight: canvas ? canvas.height : null,
            canvasClientWidth: canvas ? canvas.clientWidth : null,
            canvasClientHeight: canvas ? canvas.clientHeight : null,
            heroHeight: hero ? hero.offsetHeight : null,
            bodyScrollHeight: document.body.scrollHeight
          });
        })()`
      });
      const heroVal = JSON.parse(heroCheck?.result?.value || '{}');
      console.log('1. HERO / CANVAS STATE:', heroVal);

      // 2. Scrub through Hero Canvas Sequence (25%, 50%, 75%, 100%)
      const heroH = heroVal.heroHeight || (height * 4.5);
      const heroMaxScroll = heroH - height;
      for (const p of [0.25, 0.50, 0.75, 1.0]) {
        const targetScrollY = Math.round(heroMaxScroll * p);
        await send('Runtime.evaluate', {
          expression: `window.scrollTo(0, ${targetScrollY});`
        });
        await new Promise(r => setTimeout(r, 300));
        const scrubCheck = await send('Runtime.evaluate', {
          expression: `(() => {
            const stage = document.getElementById('viewportStage');
            return JSON.stringify({
              targetScrollY: ${targetScrollY},
              actualScrollY: window.scrollY,
              stagePosition: stage ? window.getComputedStyle(stage).position : null,
              stageVisibility: stage ? window.getComputedStyle(stage).visibility : null,
              stageOpacity: stage ? window.getComputedStyle(stage).opacity : null
            });
          })()`
        });
        console.log(`Hero Scrub at ${(p * 100)}%:`, scrubCheck?.result?.value);
      }

      // 3. Check 3D Grid Showcase (Swiper 3D V-Shape Coverflow)
      const gridTop = heroH;
      await send('Runtime.evaluate', {
        expression: `window.scrollTo(0, ${gridTop + 50});`
      });
      await new Promise(r => setTimeout(r, 400));

      const gridCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const swiperEl = document.querySelector('.v-coverflow-swiper');
          const swiper = swiperEl ? swiperEl.swiper : null;
          const slides = swiperEl ? Array.from(swiperEl.querySelectorAll('.swiper-slide')) : [];
          return JSON.stringify({
            hasSwiper: !!swiper,
            slideCount: slides.length,
            firstSlideWidth: slides[0] ? slides[0].offsetWidth : null,
            firstSlideHeight: slides[0] ? slides[0].offsetHeight : null,
            firstSlideTransform: slides[0] ? slides[0].style.transform : null,
            centerSlideTransform: slides[Math.floor(slides.length / 2)] ? slides[Math.floor(slides.length / 2)].style.transform : null,
            activeSlideIdx: swiper ? swiper.activeIndex : null
          });
        })()`
      });
      console.log('2. 3D GRID SWIPER STATE:', gridCheck?.result?.value);

      // 4. Check Wayfarer Master Sequence State
      const wayfarerCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const sec = document.getElementById('showcase-skyler');
          const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
          const skylerTrig = triggers.find(t => t.trigger === sec);
          return JSON.stringify({
            hasSec: !!sec,
            secHeight: sec ? sec.offsetHeight : null,
            hasTrigger: !!skylerTrig,
            triggerStart: skylerTrig ? skylerTrig.start : null,
            triggerEnd: skylerTrig ? skylerTrig.end : null
          });
        })()`
      });
      const wayfarerVal = JSON.parse(wayfarerCheck?.result?.value || '{}');
      console.log('3. WAYFARER / META INITIAL INFO:', wayfarerVal);

      if (wayfarerVal.hasTrigger) {
        const { triggerStart, triggerEnd } = wayfarerVal;
        for (const wp of [0.0, 0.33, 0.66, 1.0]) {
          const wScrollY = Math.round(triggerStart + (triggerEnd - triggerStart) * wp);
          await send('Runtime.evaluate', {
            expression: `
              window.scrollTo(0, ${wScrollY});
              if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.update();
            `
          });
          await new Promise(r => setTimeout(r, 300));
          const wScrubCheck = await send('Runtime.evaluate', {
            expression: `(() => {
              const sec = document.getElementById('showcase-skyler');
              const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
              const skylerTrig = triggers.find(t => t.trigger === sec);
              const s1 = sec ? sec.querySelector('.scene1-glasses-img') : null;
              const s2 = sec ? sec.querySelector('.scene2-glasses-img') : null;
              const s3 = sec ? sec.querySelector('.scene3-glasses-img') : null;
              const s4 = sec ? sec.querySelector('.scene4-glasses-img') : null;
              return JSON.stringify({
                scrollY: window.scrollY,
                progress: skylerTrig ? skylerTrig.progress.toFixed(2) : null,
                scene1GlassesOp: s1 ? window.getComputedStyle(s1).opacity : null,
                scene2GlassesOp: s2 ? window.getComputedStyle(s2).opacity : null,
                scene3GlassesOp: s3 ? window.getComputedStyle(s3).opacity : null,
                scene4GlassesOp: s4 ? window.getComputedStyle(s4).opacity : null,
              });
            })()`
          });
          console.log(`Wayfarer Scene Scrub at ${(wp * 100).toFixed(0)}%:`, wScrubCheck?.result?.value);
        }
      }

      console.log('ERRORS ENCOUNTERED:', errors.length ? errors : 'NONE (0 errors)');
      p.kill();
      resolve();
    });
  });
}

async function start() {
  await testViewport(1440, 900, false);
  await new Promise(r => setTimeout(r, 1200));
  await testViewport(390, 844, true);
  process.exit(0);
}

start().catch(console.error);
