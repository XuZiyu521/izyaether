/**
 * izyAether Web — 单端口 HTTP 服务
 * 1) 托管静态站点（index.html / assets / data）
 *
 * 2026-10-18：/api/balance 余额代理已移除。DeepSeek / Moonshot / 智谱三家实测允许浏览器跨域直连，
 * 余额改由前端 assets/app.js queryBalance() 直接查询 —— API Key 不再经过本服务器。
 */
const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 3000;

/* ── 静态文件 ── */
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

async function serveStatic(req, res, pathname) {
  let rel = decodeURIComponent(pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  let abs = path.normalize(path.join(ROOT, rel));
  if (!abs.startsWith(ROOT)) { res.writeHead(403).end('forbidden'); return; }
  try {
    let st = await fsp.stat(abs);
    /* 目录首页：/v2/ → v2/index.html（旧服务只处理了 /，v2 链接会 404）。 */
    if (st.isDirectory()) {
      abs = path.join(abs, 'index.html');
      st = await fsp.stat(abs);
    }
    const buf = await fsp.readFile(abs);
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(abs).toLowerCase()] || 'application/octet-stream',
      'Content-Length': buf.length,
      'Cache-Control': 'no-cache'
    });
    res.end(buf);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('not found');
  }
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));

  if (u.pathname === '/api/health') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, proxy: false }));
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  await serveStatic(req, res, u.pathname);
});

server.listen(PORT, process.env.HOST || '0.0.0.0', () => {
  console.log('izyAether web listening on ' + (process.env.HOST || '0.0.0.0') + ':' + PORT);
});
