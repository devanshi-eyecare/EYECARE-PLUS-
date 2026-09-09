const http = require('http');
const fs = require('fs');
const path = require('path');

const PORTS = [3000, 5000, 8080, 5500];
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
  '.mp4': 'video/mp4'
};

function serveFile(reqPath, res) {
  let decodedPath = decodeURIComponent(reqPath.split('?')[0]);
  if (decodedPath === '/') decodedPath = '/index.html';

  let filePath = path.join(PUBLIC_DIR, decodedPath);

  fs.stat(filePath, (err, stats) => {
    if (err || (!stats.isFile() && !stats.isDirectory())) {
      if (!path.extname(filePath)) {
        const htmlPath = filePath + '.html';
        fs.stat(htmlPath, (err2, stats2) => {
          if (!err2 && stats2.isFile()) {
            return sendFile(htmlPath, res);
          }
          send404(res);
        });
        return;
      }
      send404(res);
      return;
    }

    if (stats.isDirectory()) {
      filePath = path.join(filePath, 'index.html');
      fs.stat(filePath, (err2, stats2) => {
        if (!err2 && stats2.isFile()) {
          return sendFile(filePath, res);
        }
        send404(res);
      });
      return;
    }

    sendFile(filePath, res);
  });
}

function sendFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  const headers = {
    'Content-Type': contentType,
    'Access-Control-Allow-Origin': '*'
  };

  if (['.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp4'].includes(ext)) {
    headers['Cache-Control'] = 'public, max-age=3600';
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

PORTS.forEach((port) => {
  const server = http.createServer((req, res) => {
    serveFile(req.url, res);
  });

  server.on('error', (err) => {
    // Ignore port conflict errors gracefully
  });

  server.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}/ and http://127.0.0.1:${port}/`);
  });
});
