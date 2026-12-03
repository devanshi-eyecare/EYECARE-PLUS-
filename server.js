const http = require('http');
const fs = require('fs');
const path = require('path');

const os = require('os');

const PORTS = [8080, 5500, 3000, 5000];
const PUBLIC_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.mp4': 'video/mp4',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json'
};

function serveFile(req, res) {
  const reqPath = req.url;
  let decodedPath = decodeURIComponent(reqPath.split('?')[0]);
  if (decodedPath === '/') decodedPath = '/index.html';

  let filePath = path.join(PUBLIC_DIR, decodedPath);

  function trySend(p, onFail) {
    fs.stat(p, (err, stats) => {
      if (!err && stats.isFile()) {
        return sendFile(p, stats, req, res);
      }
      if (!err && stats.isDirectory()) {
        const indexHtml = path.join(p, 'index.html');
        return fs.stat(indexHtml, (err2, stats2) => {
          if (!err2 && stats2.isFile()) {
            return sendFile(indexHtml, stats2, req, res);
          }
          onFail();
        });
      }
      onFail();
    });
  }

  trySend(filePath, () => {
    // If html extension missing
    if (!path.extname(filePath)) {
      const htmlPath = filePath + '.html';
      return trySend(htmlPath, () => send404(res));
    }

    // Smart fallback for new PC scroll animation frames
    if (decodedPath.includes('ezgif-3847965c9e734aea-png-split')) {
      const relPart = decodedPath.split('ezgif-3847965c9e734aea-png-split')[1];
      const alt1 = path.join(PUBLIC_DIR, 'scroll animation final/ezgif-3847965c9e734aea-png-split', relPart);
      return trySend(alt1, () => {
        const alt2 = path.join(PUBLIC_DIR, 'frames/animation/ezgif-3847965c9e734aea-png-split', relPart);
        return trySend(alt2, () => send404(res));
      });
    }

    // Smart fallback for ezgif animation frames (new zip or pc zip)
    if (decodedPath.includes('frames/animation/ezgif-533aaab7e469094f-png-split')) {
      const relPart = decodedPath.split('ezgif-533aaab7e469094f-png-split')[1];
      const alt1 = path.join(PUBLIC_DIR, 'frames/animation/new zip/ezgif-533aaab7e469094f-png-split', relPart);
      return trySend(alt1, () => {
        const alt2 = path.join(PUBLIC_DIR, 'frames/animation/pc zip new videp file', relPart);
        return trySend(alt2, () => send404(res));
      });
    }

    send404(res);
  });
}

function sendFile(filePath, stats, req, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const total = stats.size;
  const range = req.headers.range;

  // Video Streaming with Full HTTP 206 Range Support (Crucial for smooth video scrubbing)
  if (range && ext === '.mp4') {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : total - 1;

    if (start >= total || end >= total || start > end) {
      res.writeHead(416, {
        'Content-Range': `bytes */${total}`,
        'Access-Control-Allow-Origin': '*'
      });
      return res.end();
    }

    const chunksize = (end - start) + 1;
    const fileStream = fs.createReadStream(filePath, { start, end });

    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${total}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=86400'
    });

    fileStream.pipe(res);
    return;
  }

  const headers = {
    'Content-Type': contentType,
    'Content-Length': total,
    'Accept-Ranges': 'bytes',
    'Access-Control-Allow-Origin': '*'
  };

  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp4'].includes(ext)) {
    headers['Cache-Control'] = 'public, max-age=86400';
  } else {
    headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
  }

  res.writeHead(200, headers);
  fs.createReadStream(filePath).pipe(res);
}

function send404(res) {
  res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('404 Not Found');
}

function getLocalIpAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name]) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254')) {
        return net.address;
      }
    }
  }
  return '127.0.0.1';
}

const localIp = getLocalIpAddress();

PORTS.forEach((port) => {
  const server = http.createServer((req, res) => {
    serveFile(req, res);
  });

  server.on('error', (err) => {
    // Ignore port conflict errors gracefully
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`\n========================================`);
    console.log(`EYE CARE Server running on Port ${port}`);
    console.log(`💻 Local:  http://localhost:${port}/`);
    console.log(`📱 Mobile: http://${localIp}:${port}/`);
    console.log(`========================================\n`);
  });
});
