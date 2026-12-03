import { newRoom, join, act, tick, viewFor, GameError } from '../supabase/functions/_shared/core.js';
import { createEngine } from '../supabase/functions/_shared/engine.gen.js';
const B = createEngine();          // a second engine used only to pick bot moves from a player's view
let now = 1e12; const step = ms => now += ms;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
for (const n of [4, 5, 6, 7, 8, 10]) for (let rep = 0; rep < 12; rep++) {
  const r = newRoom('1234', 'u0', 'فرشاد', now);
  for (let k = 1; k < n; k++) join(r, 'u' + k, 'p' + k, now);
  join(r, 'u1', 'again', now); ok(r.members.length === n, 'rejoin dup');
  try { act(r, 'u1', 'start', {}, now); ok(false, 'non-host start'); } catch (e) { ok(e.code === 'hostOnly', 'hostOnly'); }
  if (rep % 2) { act(r, 'u0', 'optTog', { v: 'hunter' }, now); }
  act(r, 'u0', 'rolesOk', {}, now); act(r, 'u0', 'start', {}, now);
  ok(r.G.phase === 'lvote', 'started');
  let g = 0;
  while (r.G.phase !== 'end' && g++ < 2000) {
    step(400); if (tick(r, now)) continue;
    // leak checks on every view
    for (const m of r.members) {
      const v = viewFor(r, m.uid, now), me = v.you;
      v.G.players.forEach(p => { if (p.id !== me && !['huntRes', 'lcShow', 'end'].includes(v.G.phase) && p.role !== 'hidden' && !(p.role === 'revealer' && v.G.revealed) && !(p.role === 'hunter' && v.G.hd && v.G.hd.hunt) && !(r.G.players[me].role === 'arthur' && p.role === 'morgana')) ok(false, 'role leak ' + v.G.phase + p.role); });
      if (v.G.plays) Object.entries(v.G.plays).forEach(([k, c]) => { if (+k !== me) ok(c === 'x', 'play leak'); });
    }
    // choose a bot move: use the real engine's bot on a copy, then translate to an action
    const E2 = B; E2.G = JSON.parse(JSON.stringify(r.G));
    const pd = E2.pending(); const ph = r.G.phase;
    if (!pd.length) { if (r.deadline == null && ph === 'discuss') { act(r, r.members[r.G.leader].uid, 'discussOk', {}, now); } else if (r.deadline != null) { step(Math.max(0, r.deadline - now)); } else { ok(false, 'stuck ' + ph); break; } continue; }
    const who = pd[0], uid = r.members[who].uid, G = r.G;
    const A = (a, d) => act(r, uid, a, d, now);
    if (ph === 'lvote') A('lvote', { v: (who + 1) % n });
    else if (ph === 'crown') A('nightGo');
    else if (ph === 'reveal') A('ready');
    else if (ph === 'talk') A('talkDone');
    else if (ph === 'team') { const t = G.players.map(p => p.id).sort(() => Math.random() - .5).slice(0, E2.sizes()[G.qi]); A('qbSend', { team: t, mag: t[0] }); }
    else if (ph === 'quest') { const o = E2.cardOptions(who), cs = ['s','f'].filter(c => o[c]); A('play', { c: cs[Math.floor(Math.random() * cs.length)] }); }
    else if (ph === 'result') { step(500); }
    else if (ph === 'transition') { const c = G.players.map(p => p.id).filter(E2.canLead); A('qbTransTap', { i: c[0] }); if (G.amuNow) { const a2 = G.players.map(p => p.id).filter(E2.canAmu).filter(x => x !== c[0]); if (a2.length) A('qbTransTap', { i: a2[0] }); } A('transOk'); }
    else if (ph === 'amuPick') { const c = G.players.map(p => p.id).filter(E2.canCheck); A('qbCheckOk', { t: c[0] }); }
    else if (ph === 'amuCard') A('qbLoyOk', { c: E2.cardChoices(who)[0] });
    else if (ph === 'amuSee') A('seeOk');
    else if (ph === 'newRound') A('qbNewRound');
    else if (ph === 'discuss') A('discussOk');
    else if (ph === 'huntDecide') A('hdTap', { v: G.players[who].role === 'hunter' ? (Math.random() < .5 ? 'y' : 'n') : 'r' });
    else if (ph === 'hunt') { const c = G.players.filter(p => p.id !== who); A('huntAdd', { p: c[0].id, r: 'cleric' }); A('huntAdd', { p: c[1].id, r: 'servant' }); A('qbHuntFire'); if (G.phase === 'hunt') { G.hunt.picks = []; A('huntAdd', { p: c[0].id, r: 'servant' }); A('huntAdd', { p: c[1].id, r: 'servant' }); A('qbHuntFire'); } }
    else if (ph === 'lc') { const L = E2.lcList(who); A('lcOk', { sel: L.slice(0, E2.lcNeed(who)) }); }
    else if (ph === 'lcShow') A('lcGo');
    else { ok(false, 'unknown phase ' + ph); break; }
  }
  ok(r.G.phase === 'end', `n${n} ended (${r.G.phase})`);
  process.stdout.write(n + (r.G.winner || '?') + ' ');
}
console.log('\nfails', fails);
