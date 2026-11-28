'use strict';
// EISA Learning Platform server - zero dependencies (Node 18+).
const http = require('http');
const fs = require('fs');
const path = require('path');
const store = require('./lib/store');
const routes = require('./lib/routes');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.wasm': 'application/wasm', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8' };

function send(res, code, body, headers) {
  const h = Object.assign({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store' }, headers || {});
  if (typeof body === 'object' && !Buffer.isBuffer(body)) { body = JSON.stringify(body); h['Content-Type'] = 'application/json; charset=utf-8'; }
  res.writeHead(code, h);
  res.end(body);
}
const fail = (res, code, msg) => send(res, code, { error: msg });

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 2e6) { reject(Object.assign(new Error('Body too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(Object.assign(new Error('Bad JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}

function cookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}

function clientIp(req) { return (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); }
const isHttps = req => req.headers['x-forwarded-proto'] === 'https';

// ---------------------------------------------------------------- API
async function api(req, res, url) {
  const body = req.method === 'POST' ? await readBody(req) : {};
  const out = routes.handle({ method: req.method, path: url.pathname, query: url.searchParams, body, token: cookies(req).sid, ip: clientIp(req), secure: isHttps(req), contentType: req.headers['content-type'] });
  return send(res, out.status, out.data, out.headers);
}

// ---------------------------------------------------------------- static files
// Whatever audio files are in public/audio/<kind>/ are offered to the browser, so no list has to be kept by hand.
function soundList() {
  const out = {};
  ['good', 'bad', 'click', 'win'].forEach(kind => {
    let files = [];
    try { files = fs.readdirSync(path.join(PUBLIC, 'audio', kind)).filter(f => /\.(ogg|mp3|wav)$/i.test(f)); } catch (e) { /* no folder yet */ }
    out[kind] = files.map(f => '/audio/' + kind + '/' + encodeURIComponent(f));
  });
  return out;
}

function serveStatic(req, res, url) {
  let p = decodeURIComponent(url.pathname);
  if (p === '/audio/manifest.json') return send(res, 200, soundList());
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep) && file !== PUBLIC) return fail(res, 403, 'Forbidden');
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      // SPA fallback only for extension-less paths
      if (!path.extname(p)) return fs.readFile(path.join(PUBLIC, 'index.html'), (e, d) => e ? fail(res, 404, 'Not found') : send(res, 200, d, { 'Content-Type': MIME['.html'] }));
      return fail(res, 404, 'Not found');
    }
    const ext = path.extname(file).toLowerCase();
    fs.readFile(file, (e, d) => e ? fail(res, 500, 'Read error') : send(res, 200, d, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.wasm' ? 'public, max-age=86400' : 'no-cache' }));
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 405, 'Method not allowed');
    // developer-only self-test of lab solutions (never enabled in production)
    if (process.env.SELFTEST === '1' && url.pathname.startsWith('/__selftest')) {
      const f = url.pathname.endsWith('solutions.json') ? path.join(__dirname, 'tools', '.web-solutions.json') : path.join(__dirname, 'tools', 'web-selftest.html');
      return fs.readFile(f, (e, d) => e ? fail(res, 404, 'run tools/validate-content.js first') : send(res, 200, d, { 'Content-Type': f.endsWith('.json') ? MIME['.json'] : MIME['.html'] }));
    }
    return serveStatic(req, res, url);
  } catch (e) {
    const code = e.status || (e.message && /^(Unknown|Bad|No |Attempt|Item|Password|Username|That |You )/.test(e.message) ? 400 : 500);
    if (code === 500) console.error(e);
    if (!res.headersSent) fail(res, code, e.message || 'Server error');
  }
});

server.listen(PORT, HOST, () => {
  const n = store.get('users').users.length;
  console.log(`\n  EISA Learning Platform running on http://localhost:${PORT}`);
  console.log(`  ${n} user(s) in the system.${n ? '' : '  Create one:  node scripts/add-user.js admin "Your Name" YourPassword admin'}\n`);
});
