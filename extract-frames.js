const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = 8089;
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(`<!DOCTYPE html>
<html>
<head><title>Extract Frames</title></head>
<body>
<video id="vid" src="http://localhost:8080/assets/curved-grid/curved-grid-loop.mp4" crossorigin="anonymous" muted playsinline></video>
<canvas id="canv"></canvas>
<script>
async function extract() {
  const vid = document.getElementById('vid');
  const canv = document.getElementById('canv');
  const ctx = canv.getContext('2d');
  
  await new Promise(r => {
    vid.onloadedmetadata = r;
  });

  canv.width = vid.videoWidth;
  canv.height = vid.videoHeight;
  console.log('Video dimensions:', vid.videoWidth, vid.videoHeight, vid.duration);

  // Time stamps across the video loop
  const timestamps = [
    { time: 0.2, name: 'frame-car.png' },
    { time: 1.2, name: 'frame-model.png' },
    { time: 2.5, name: 'frame-case.png' },
    { time: 4.8, name: 'frame-dope.png' },
    { time: 6.2, name: 'frame-a.png' }
  ];

  for (const item of timestamps) {
    vid.currentTime = item.time;
    await new Promise(r => {
      vid.onseeked = r;
    });
    ctx.drawImage(vid, 0, 0);
    const dataUrl = canv.toDataURL('image/png');
    await fetch('/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: item.name, data: dataUrl })
    });
  }

  fetch('/done');
}
extract();
</script>
</body>
</html>`);
    return;
  }

  if (req.method === 'POST' && req.url === '/save') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      const { name, data } = JSON.parse(body);
      const base64Data = data.replace(/^data:image\/png;base64,/, '');
      const outPath = path.join(__dirname, 'assets', 'curved-grid', name);
      fs.writeFileSync(outPath, base64Data, 'base64');
      console.log('Saved:', name);
      res.writeHead(200);
      res.end('OK');
    });
    return;
  }

  if (req.url === '/done') {
    res.writeHead(200);
    res.end('DONE');
    console.log('All frames extracted successfully!');
    setTimeout(() => {
      server.close();
      process.exit(0);
    }, 500);
    return;
  }

  res.writeHead(404);
  res.end();
});

server.listen(PORT, () => {
  console.log('Extractor server listening on port', PORT);
  const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
  exec(`"${chromePath}" --headless --disable-gpu --remote-allow-origins=* http://localhost:${PORT}/`, (err) => {
    if (err) console.error('Chrome exec error:', err);
  });
});
