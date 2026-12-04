// Avalon Quest game server (Supabase Edge Function).
// Every player action comes here; the game engine runs here; each player receives only their own view.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { newRoom, join, leave, close, allLeft, act, tick, touch, prune, viewFor, GameError, expired } from '../_shared/core.js';

function serverKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'); if (legacy) return legacy;
  try { const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}'); return k.default || Object.values(k)[0] as string; } catch { return ''; }
}
const sb = createClient(Deno.env.get('SUPABASE_URL')!, serverKey(), { auth: { persistSession: false } });
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'content-type': 'application/json' } });

const userCache = new Map<string, { uid: string; exp: number }>();
async function userOf(req: Request): Promise<string | null> {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok) return null;
  const c = userCache.get(tok); if (c && c.exp > Date.now()) return c.uid;
  const { data, error } = await sb.auth.getUser(tok);
  if (error || !data.user) return null;
  userCache.set(tok, { uid: data.user.id, exp: Date.now() + 5 * 60 * 1000 });
  if (userCache.size > 5000) userCache.clear();
  return data.user.id;
}
async function load(code: string) {
  const { data, error } = await sb.from('rooms').select('data').eq('code', code).maybeSingle();
  if (error) throw error;
  return data ? data.data : null;
}
async function save(room: any, prevVer: number | null) {
  if (prevVer == null) { const { error } = await sb.from('rooms').insert({ code: room.code, data: room, ver: room.ver }); if (error && error.code !== '23505') throw error; return !error; }
  const { data, error } = await sb.from('rooms').update({ data: room, ver: room.ver, touched: new Date().toISOString() }).eq('code', room.code).eq('ver', prevVer).select('code');
  if (error) throw error;
  return data.length === 1;
}
async function publish(room: any, gone: string[] = []) {
  const now = Date.now();
  const rows = room.members.map((m: any) => ({ code: room.code, uid: m.uid, ver: room.ver, view: viewFor(room, m.uid, now) }));
  if (rows.length) { const { error } = await sb.from('views').upsert(rows); if (error) throw error; }
  for (const uid of gone) await sb.from('views').delete().eq('code', room.code).eq('uid', uid);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, err: 'badOp' }, 405);
  const uid = await userOf(req);
  if (!uid) return json({ ok: false, err: 'auth' }, 401);
  let b: any; try { b = await req.json(); } catch { return json({ ok: false, err: 'badOp' }, 400); }
  const now = () => Date.now();
  try {
    if (b.op === 'create') {
      await sb.from('rooms').delete().lt('touched', new Date(Date.now() - 8 * 3600e3).toISOString());
      for (let k = 0; k < 8; k++) {
        const code = String(1000 + Math.floor(Math.random() * 9000));
        const room = newRoom(code, uid, b.name, now());
        // on success: clear leftover views of an old closed room with this code
        if (await save(room, null)) { await sb.from('views').delete().eq('code', code); await publish(room); return json({ ok: true, view: viewFor(room, uid, now()) }); }
      }
      return json({ ok: false, err: 'busy' });
    }
    const code = String(b.code || '').replace(/\D/g, '').slice(0, 4);
    for (let attempt = 0; attempt < 6; attempt++) {
      const room = await load(code);
      if (!room || expired(room, now())) return json({ ok: false, err: 'notFound' });
      const prev = room.ver;
      touch(room, uid, now());
      let gone: string[] = prune(room, now());              // lobby: drop phones that went silent
      const isMember = room.members.some((m: any) => m.uid === uid);
      let quiet = false;                                   // true: only the heartbeat changed, nobody's screen needs an update
      switch (b.op) {
        case 'peek':
          if (isMember) return json({ ok: true });
          if (room.G.phase !== 'lobby') throw new GameError('started');
          if (room.members.length >= 10) throw new GameError('full');
          return json({ ok: true });
        case 'join': join(room, uid, b.name, now()); break;
        case 'leave': leave(room, uid, now()); gone.push(uid); break;
        case 'ping': if (!isMember) return json({ ok: false, err: 'notMember' }); quiet = !gone.length; break;
        case 'close':
          close(room, uid, now());
          if (!(await save(room, prev))) continue;
          await publish(room);                             // every phone gets {closed:true} and returns to the start screen
          // the closed views stay (deleting them at once can drop the realtime update); a new room with this code clears them
          await sb.from('rooms').delete().eq('code', code);
          return json({ ok: true });
        case 'act': act(room, uid, b.a, b.d, now()); break;
        case 'sync': case 'tick':
          if (!isMember) return json({ ok: false, err: 'notMember' });
          if (!tick(room, now()) && !gone.length) quiet = true; break;
        default: return json({ ok: false, err: 'badOp' }, 400);
      }
      if (room.ver !== prev) {
        if (allLeft(room)) { await sb.from('rooms').delete().eq('code', code).eq('ver', prev); await publish(room, gone); await sb.from('views').delete().eq('code', code); return json({ ok: true }); }
        if (!(await save(room, prev))) continue;          // someone else changed the room meanwhile: retry on fresh state
        if (!quiet) await publish(room, gone);
      }
      if (b.op === 'leave' || b.op === 'ping') return json({ ok: true });
      return json({ ok: true, view: viewFor(room, uid, now()) });
    }
    return json({ ok: false, err: 'busy' });
  } catch (e) {
    if (e instanceof GameError) return json({ ok: false, err: e.code });
    console.error(e);
    const msg = (e && (e.message || e.code)) ? String(e.message || e.code).slice(0, 200) : 'unknown';
    return json({ ok: false, err: 'server', msg, key: serverKey() ? 'set' : 'missing' }, 500);
  }
});
