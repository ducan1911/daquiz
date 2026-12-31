const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.ico':  'image/x-icon',
};

http.createServer((req, res) => {
  let urlPath = req.url.split('?')[0]; // bỏ query string
  if (urlPath === '/') urlPath = '/index.html';

  if (!/^\/[a-zA-Z0-9_-]+\.(html|css|svg|js|png|jpg|ico)$/.test(urlPath)) {
    res.writeHead(404);
    return res.end();
  }
  const filePath = path.join(__dirname, urlPath);
  const ext = path.extname(filePath);
  const contentType = mimeTypes[ext] || 'text/plain';

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('404 - Không tìm thấy file: ' + urlPath);
      return;
    }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}).listen(PORT, '127.0.0.1', () => {
  console.log(`✅ Server đang chạy tại: http://127.0.0.1:${PORT}`);
  console.log(`   Nhấn Ctrl+C để dừng`);
});