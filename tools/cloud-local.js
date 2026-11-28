'use strict';
// Runs the Cloudflare handler on this PC, with SQLite standing in for D1, so it can be tested before deploying.
// It does NOT reproduce Cloudflare's build or its computing-time limit.   node tools/cloud-local.js [db file]
const http = require('http');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const handle = require('../cloud/handler');

const sqlite = new DatabaseSync(process.argv[2] || ':memory:');
const statement = (sql, args = []) => ({
  bind: (...a) => statement(sql, a),
  all: async () => ({ results: sqlite.prepare(sql).all(...args) }),
  run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...args).changes) } }),
  runNow: () => sqlite.prepare(sql).run(...args),
});
const DB = {
  prepare: sql => statement(sql),
  batch: async list => {
    sqlite.exec('BEGIN');
    try { const out = list.map(s => ({ meta: { changes: Number(s.runNow().changes) } })); sqlite.exec('COMMIT'); return out; } catch (e) { sqlite.exec('ROLLBACK'); throw e; }
  },
};

const PUBLIC = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.ogg': 'audio/ogg' };
const PORT = Number(process.env.PORT) || 3000;

http.createServer((req, res) => {
  if (!req.url.startsWith('/api/')) {
    let file = path.join(PUBLIC, path.normalize(decodeURIComponent(req.url.split('?')[0])));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC, 'index.html');
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    return fs.createReadStream(file).pipe(res);
  }
  const chunks = [];
  req.on('data', c => chunks.push(c));
  req.on('end', async () => {
    const request = new Request('http://localhost' + req.url, { method: req.method, headers: req.headers, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined });
    const out = await handle(request, { DB });
    res.writeHead(out.status, Object.fromEntries(out.headers));
    res.end(await out.text());
  });
}).listen(PORT, '127.0.0.1', () => console.log('Cloudflare handler running locally on http://localhost:' + PORT));
