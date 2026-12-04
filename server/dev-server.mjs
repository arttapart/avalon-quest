// Local stand-in for the Supabase backend: same core, same /api ops, SSE push instead of realtime.
// Usage: node dev-server.mjs <port> <static dir> [latencyMs]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { newRoom, join, leave, close, allLeft, act, tick, touch, prune, viewFor, GameError, expired } from '../supabase/functions/_shared/core.js';
const [port = 8790, dir = '.', lat = 0] = process.argv.slice(2);
const rooms = new Map(), streams = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.css': 'text/css' };
function push(room) { const now = Date.now(); for (const m of room.members) for (const res of streams.get(m.uid) || []) res.write('data: ' + JSON.stringify(viewFor(room, m.uid, now)) + '\n\n'); }
export function handle(uid, b) {
  const now = Date.now(); let room = b.code ? rooms.get(String(b.code)) : null;
  if (room && expired(room, now)) { rooms.delete(room.code); room = null; }
  if (room) { touch(room, uid, now); if (prune(room, now).length) { if (!room.members.length) rooms.delete(room.code); push(room); } }
  switch (b.op) {
    case 'ping': if (!room) throw new GameError('notFound'); if (!room.members.some(m => m.uid === uid)) throw new GameError('notMember'); return { ok: true };
    case 'create': { let code; do code = String(1000 + Math.floor(Math.random() * 9000)); while (rooms.has(code)); room = newRoom(code, uid, b.name, now); rooms.set(code, room); break; }
    case 'peek': if (!room) throw new GameError('notFound'); if (room.members.some(m => m.uid === uid)) return { ok: true }; if (room.G.phase !== 'lobby') throw new GameError('started'); if (room.members.length >= 10) throw new GameError('full'); return { ok: true };
    case 'join': if (!room) throw new GameError('notFound'); join(room, uid, b.name, now); break;
    case 'leave': if (!room) throw new GameError('notFound'); leave(room, uid, now); if (allLeft(room)) rooms.delete(room.code); push(room); return { ok: true };
    case 'close': if (!room) throw new GameError('notFound'); close(room, uid, now); push(room); rooms.delete(room.code); return { ok: true };
    case 'act': if (!room) throw new GameError('notFound'); act(room, uid, b.a, b.d, now); break;
    case 'tick': case 'sync': if (!room) throw new GameError('notFound'); tick(room, now); break;
    default: throw new GameError('badOp');
  }
  if (!room.members.some(m => m.uid === uid)) throw new GameError('notMember');
  push(room); return { ok: true, view: viewFor(room, uid, now) };
}
const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/debug') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify([...rooms.values()].map(r => ({ code: r.code, ver: r.ver, phase: r.G.phase, qi: r.G.qi, talk: r.G.talk, leader: r.G.leader, pend: r.G.players && r.G.players.length, dl: r.deadline, streams: r.members.map(m => (streams.get(m.uid) || new Set()).size) })))); }
  if (u.pathname === '/events') {
    const uid = u.searchParams.get('uid'); res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' }); res.write(': hi\n\n');
    if (!streams.has(uid)) streams.set(uid, new Set()); streams.get(uid).add(res); req.on('close', () => streams.get(uid).delete(res)); return;
  }
  if (u.pathname === '/api' && req.method === 'POST') {
    let body = ''; req.on('data', c => body += c); req.on('end', () => setTimeout(() => {
      let out; try { out = handle(req.headers['x-uid'], JSON.parse(body || '{}')); } catch (e) { out = { ok: false, err: e instanceof GameError ? e.code : 'server' }; if (!(e instanceof GameError)) console.error(e); }
      res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(out));
    }, +lat)); return;
  }
  let f = path.join(dir, decodeURIComponent(u.pathname)); if (f.endsWith('/')) f += 'index.html';
  fs.stat(f, (e, st) => { if (e) { res.writeHead(404); return res.end(); }
    const range = req.headers.range, type = MIME[path.extname(f)] || 'application/octet-stream';
    if (range) { const [s0, e0] = range.replace('bytes=', '').split('-'); const s = +s0, en = e0 ? +e0 : st.size - 1; res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${s}-${en}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': en - s + 1 }); fs.createReadStream(f, { start: s, end: en }).pipe(res); }
    else { res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'cache-control': /\.html$/.test(f) ? 'no-cache' : 'max-age=600' }); fs.createReadStream(f).pipe(res); } });
});
// server-side timer safety net (clients also call tick)
setInterval(() => { const now = Date.now(); for (const r of rooms.values()) { if (prune(r, now).length) { if (!r.members.length) rooms.delete(r.code); push(r); } } for (const r of rooms.values()) if (r.deadline != null && now >= r.deadline && tick(r, now)) push(r); }, 500);
server.listen(+port, () => console.log('dev server on', port));
