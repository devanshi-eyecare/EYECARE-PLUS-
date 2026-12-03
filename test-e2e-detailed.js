const { spawn } = require('child_process');
const http = require('http');
const os = require('os');
const path = require('path');

async function runTest(width, height, isMobile) {
  console.log(`\n======================================================`);
  console.log(`TESTING VIEWPORT: ${width}x${height} (Mobile: ${isMobile})`);
  console.log(`======================================================`);

  const port = isMobile ? 9701 : 9700;
  const p = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
    '--headless=new',
    `--remote-debugging-port=${port}`,
    '--user-data-dir=' + path.join(os.tmpdir(), 'chrome_diag_' + Date.now()),
    '--disable-gpu',
    `--window-size=${width},${height}`,
    'http://localhost:8080/index.html'
  ]);

  let tabs = null;
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(r => setTimeout(r, 500));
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

      // Wait 3.5s for initial assets and libraries
      await new Promise(r => setTimeout(r, 3500));

      // 1. Check Hero Canvas State
      const heroCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const canvas = document.getElementById('animation-canvas');
          const hero = document.getElementById('hero');
          return {
            canvasWidth: canvas ? canvas.width : null,
            canvasHeight: canvas ? canvas.height : null,
            canvasClientWidth: canvas ? canvas.clientWidth : null,
            canvasClientHeight: canvas ? canvas.clientHeight : null,
            heroHeight: hero ? hero.offsetHeight : null,
            bodyScrollHeight: document.body.scrollHeight
          };
        })()`,
        returnByValue: true
      });
      console.log('1. HERO / CANVAS INITIAL STATE:', heroCheck.result.value);

      // 2. Scroll through Hero Sequence: 25%, 50%, 75%, 100%
      const heroH = heroCheck.result.value.heroHeight || (height * 4.5);
      const heroMaxScroll = heroH - height;
      for (const p of [0.25, 0.50, 0.75, 1.0]) {
        const targetScrollY = Math.round(heroMaxScroll * p);
        await send('Runtime.evaluate', {
          expression: `window.scrollTo(0, ${targetScrollY});`
        });
        await new Promise(r => setTimeout(r, 350));
        const scrubCheck = await send('Runtime.evaluate', {
          expression: `(() => {
            const stage = document.getElementById('viewportStage');
            return {
              targetScrollY: ${targetScrollY},
              actualScrollY: window.scrollY,
              stagePosition: stage ? window.getComputedStyle(stage).position : null,
              stageVisibility: stage ? window.getComputedStyle(stage).visibility : null,
              stageOpacity: stage ? window.getComputedStyle(stage).opacity : null
            };
          })()`,
          returnByValue: true
        });
        console.log(`Hero Scrub at ${(p * 100)}%:`, scrubCheck.result.value);
      }

      // 3. Check 3D Grid Showcase State
      const gridTop = heroH;
      await send('Runtime.evaluate', {
        expression: `window.scrollTo(0, ${gridTop + 50});`
      });
      await new Promise(r => setTimeout(r, 500));

      const gridCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const swiperEl = document.querySelector('.v-coverflow-swiper');
          const swiper = swiperEl ? swiperEl.swiper : null;
          const slides = swiperEl ? Array.from(swiperEl.querySelectorAll('.swiper-slide')) : [];
          return {
            hasSwiper: !!swiper,
            slideCount: slides.length,
            firstSlideWidth: slides[0] ? slides[0].offsetWidth : null,
            firstSlideHeight: slides[0] ? slides[0].offsetHeight : null,
            firstSlideTransform: slides[0] ? slides[0].style.transform : null,
            activeSlideIdx: swiper ? swiper.activeIndex : null
          };
        })()`,
        returnByValue: true
      });
      console.log('2. 3D GRID SWIPER STATE:', gridCheck.result.value);

      // 4. Check Wayfarer Master Sequence State
      const wayfarerCheck = await send('Runtime.evaluate', {
        expression: `(() => {
          const sec = document.getElementById('showcase-skyler');
          const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
          const skylerTrig = triggers.find(t => t.trigger === sec);
          return {
            hasSec: !!sec,
            secHeight: sec ? sec.offsetHeight : null,
            hasTrigger: !!skylerTrig,
            triggerStart: skylerTrig ? skylerTrig.start : null,
            triggerEnd: skylerTrig ? skylerTrig.end : null
          };
        })()`,
        returnByValue: true
      });
      console.log('3. WAYFARER / META INITIAL INFO:', wayfarerCheck.result.value);

      if (wayfarerCheck.result.value.hasTrigger) {
        const { triggerStart, triggerEnd } = wayfarerCheck.result.value;
        for (const wp of [0.0, 0.33, 0.66, 1.0]) {
          const wScrollY = Math.round(triggerStart + (triggerEnd - triggerStart) * wp);
          await send('Runtime.evaluate', {
            expression: `
              window.scrollTo(0, ${wScrollY});
              if (typeof ScrollTrigger !== 'undefined') ScrollTrigger.update();
            `
          });
          await new Promise(r => setTimeout(r, 350));
          const wScrubCheck = await send('Runtime.evaluate', {
            expression: `(() => {
              const sec = document.getElementById('showcase-skyler');
              const triggers = typeof ScrollTrigger !== 'undefined' ? ScrollTrigger.getAll() : [];
              const skylerTrig = triggers.find(t => t.trigger === sec);
              const s1 = sec ? sec.querySelector('.scene1-glasses-img') : null;
              const s2 = sec ? sec.querySelector('.scene2-glasses-img') : null;
              const s3 = sec ? sec.querySelector('.scene3-glasses-img') : null;
              const s4 = sec ? sec.querySelector('.scene4-glasses-img') : null;
              return {
                scrollY: window.scrollY,
                progress: skylerTrig ? skylerTrig.progress.toFixed(2) : null,
                scene1GlassesOp: s1 ? window.getComputedStyle(s1).opacity : null,
                scene2GlassesOp: s2 ? window.getComputedStyle(s2).opacity : null,
                scene3GlassesOp: s3 ? window.getComputedStyle(s3).opacity : null,
                scene4GlassesOp: s4 ? window.getComputedStyle(s4).opacity : null,
              };
            })()`,
            returnByValue: true
          });
          console.log(`Wayfarer Scene Scrub at ${(wp * 100).toFixed(0)}%:`, wScrubCheck.result.value);
        }
      }

      console.log('ERRORS ENCOUNTERED:', errors.length ? errors : 'NONE (0 errors)');
      p.kill();
      resolve();
    });
  });
}

async function start() {
  await runTest(1440, 900, false);
  await new Promise(r => setTimeout(r, 1000));
  await runTest(390, 844, true);
  process.exit(0);
}

start().catch(console.error);
