/* Games with friends in the same room: a car race, hide and seek, and football at Paa Joe. Each player sends a small "gm" part along with their position
   (netTick in game.js). The player who starts a game keeps its clock, the ball and the score; the others follow what that player sends. A race can be run alone. */
const GAMES = { me: null, e: null, seen: {}, ball: null }, GNAME = { race: 'Car race', hide: 'Hide and seek', ball: 'Football' };
const GSTOPS = ['Unity Bus Stop', 'Indece Bus Stop', 'Peace Junction Bus Stop A', 'Paa Joe Bus Stop', 'SRC Bus Stop', 'CCB Bus Stop', 'Church of Pentecost Bus Stop', 'Otumfuo Opoku Ware II Hall Bus Stop', 'Brunei Bus Stop'];
const gRnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647, gIn = v => typeof v === 'number' && isFinite(v);
const gPeers = id => [...GAMES.e.peers().values()].filter(o => o.s?.gm && o.s.gm.id === id), gHost = g => g.h === GAMES.e.id ? null : gPeers(g.id).find(o => o.s.i === g.h);
function gamesInit(e) { GAMES.e = e; }
function gStart(k) {
  const e = GAMES.e, P = e.c.P; if (GAMES.me) gStop(); e.c.close(); if (k !== 'race' && !e.peers().size) return e.c.toast('Invite a friend first', 'Open Menu, Friends, and send them your room link.', 5); GAMES.me = { k, id: Math.random().toString(36).slice(2, 8), h: e.id, ph: 'join', t: 0, sd: 1 + Math.floor(Math.random() * 1e6), p: 0, o: [Math.round(P.x), Math.round(P.z)] }; if (k === 'ball') GAMES.me.sc = [0, 0];
  e.c.toast(GNAME[k], k === 'race' ? 'Get into a car. It starts in ' + (e.peers().size ? 25 : 10) + ' seconds.' : 'Starting in 25 seconds. Your friends see an invitation.', 5); e.sync();
}
function gJoin(o) { const g = o.s.gm; GAMES.me = { k: g.k, id: g.id, h: g.h, ph: g.ph, t: +g.t || 0, sd: g.sd | 0, p: 0, o: g.o }; GAMES.e.c.toast(GNAME[g.k], g.k === 'race' ? 'You are in. Get into a car.' : 'You are in.', 4); GAMES.e.sync(); }
function gStop(why) { const g = GAMES.me; GAMES.me = null; if (GAMES.ball) GAMES.ball.visible = false; GAMES.e.c.stopNav(); gBlind(0); gText(''); if (why) GAMES.e.c.toast(GNAME[g.k] + ' is over', why, 8); GAMES.e.sync(); }
function gText(t) { let u = GAMES.ui; if (!u) { if (!t) return; u = GAMES.ui = document.createElement('div'); u.id = 'gm'; u.setAttribute('role', 'status'); document.querySelector('#hud').append(u); } if (u.textContent !== t) u.textContent = t; u.hidden = !t; }
function gBlind(on) { let b = GAMES.dark; if (!b) { if (!on) return; b = GAMES.dark = document.createElement('div'); b.style.cssText = 'position:fixed;inset:0;z-index:4;background:#0a1a12;pointer-events:none'; document.body.append(b); } b.hidden = !on; }
const gRoster = g => [{ i: GAMES.e.id, n: 'You', gm: g }, ...gPeers(g.id).map(o => ({ i: o.s.i, n: GAMES.e.name(o), gm: o.s.gm, o }))].sort((a, b) => a.i < b.i ? -1 : 1);
const gRoute = g => { if (g.pts) return g.pts; if (ONE) return g.pts = ONE.race(); const r = gRnd(g.sd), l = GSTOPS.map(n => GAMES.e.c.stops.find(s => s.name === n)).filter(Boolean); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return g.pts = l.slice(0, 5); };
const gSeeker = g => { const l = gRoster(g); return l[g.sd % l.length].i; };
const gPlain = g => { if (!g) return null; const { pts, was, pitch, team, bv, nav, ...o } = g; return { ...o, t: Math.floor(o.t) }; };
function gMark(p, name) { GAMES.e.c.mark(p, name); }
function gamesTick(dt) {
  const e = GAMES.e, g = GAMES.me; if (!e) return; if (!g) { gText(''); return; } const c = e.c, P = c.P, own = g.h === e.id, H = gHost(g); g.t += dt; g.pitch ||= null;
  if (!own) { if (!H) { if ((g.lost = (g.lost || 0) + dt) > 6) return gStop('The player who started it has left.'); } else { g.lost = 0; const q = H.s.gm; if (q.ph !== g.ph) { g.ph = q.ph; g.t = +q.t || 0; } else if (Math.abs((+q.t || 0) - g.t) > 2) g.t = +q.t || 0; } }
  const turn = (ph) => { g.ph = ph; g.t = 0; e.sync(); }, n = gRoster(g).length, left = Math.max(0, Math.ceil((n > 1 || e.peers().size ? 25 : 10) - g.t));
  if (g.ph === 'join') { gText(GNAME[g.k] + ' starts in ' + left + ' s. ' + n + (n === 1 ? ' player' : ' players')); if (own && left === 0) { if (g.k !== 'race' && n < 2) return gStop('Nobody joined this time.'); turn(g.k === 'hide' ? 'hide' : 'go'); } return; }
  if (g.ph !== g.was) { g.was = g.ph; if (g.ph === 'go' || g.ph === 'hide') c.chime(); }
  if (g.k === 'race') return gRace(g, c, P, own); if (g.k === 'hide') return gHide(g, c, P, own, turn); gBall(g, c, P, own, dt);
}
function gRace(g, c, P, own) {
  const L = gRoute(g), all = gRoster(g); if (g.p < L.length && g.nav !== g.p) { g.nav = g.p; gMark(L[g.p], L[g.p].name); }
  if (g.p < L.length) { const m = P.car || P; if (Math.hypot(m.x - L[g.p].x, m.z - L[g.p].z) < 13) { g.p++; c.beep(784, .2, 'triangle', .16); if (g.p === L.length) { g.f = Math.round(g.t * 10) / 10; c.stopNav(); const place = 1 + all.filter(q => q.i !== GAMES.e.id && gIn(q.gm.f) && q.gm.f < g.f).length; c.chime(); c.toast('Finished in ' + g.f + ' s', all.length > 1 ? 'You are number ' + place + ' of ' + all.length + '.' : 'Race a friend next time.', 6); if (place === 1 && all.length > 1) c.pay(40, 'You won the race'); } GAMES.e.sync(); } }
  const rank = all.slice().sort((a, b) => (gIn(a.gm.f) ? a.gm.f - 1e6 : -a.gm.p) - (gIn(b.gm.f) ? b.gm.f - 1e6 : -b.gm.p)); gText(Math.floor(g.t) + ' s.  ' + (all.length > 1 ? rank.map((q, i) => (i + 1) + '. ' + q.n + ' ' + (gIn(q.gm.f) ? q.gm.f + ' s' : q.gm.p + '/' + L.length)).join('   ') : 'Checkpoint ' + Math.min(g.p + 1, L.length) + ' of ' + L.length));
  if (own && (all.every(q => gIn(q.gm.f)) || g.t > 600)) { if ((g.end = g.end || g.t) && g.t > g.end + 8) gStop(gIn(rank[0].gm.f) ? rank[0].n + (rank[0].n === 'You' ? ' won.' : ' won.') : 'Nobody finished.'); }
}
function gHide(g, c, P, own, turn) {
  const S = g.sk && g.ph !== 'hide' ? g.sk : g.sk = gSeeker(g), me = S === GAMES.e.id, all = gRoster(g), sk = all.find(q => q.i === S), found = Array.isArray(sk?.gm.fd) ? sk.gm.fd : [], hid = all.filter(q => q.i !== S && !found.includes(q.i)); if (!sk) { if (own) gStop('The seeker has left.'); return; }
  if (g.ph === 'hide') { gBlind(me); if (me) { P.v = 0; c.keys.KeyW = 0; P.x = g.o?.[0] ?? P.x; P.z = g.o?.[1] ?? P.z; } gText(me ? 'You are looking for the others. Eyes closed: ' + Math.max(0, 40 - Math.floor(g.t)) : 'Hide! ' + sk.n + ' starts looking in ' + Math.max(0, 40 - Math.floor(g.t)) + ' s'); if (own && g.t > 40) turn('seek'); return; }
  gBlind(0); if (g.ph !== 'seek') return; const mine = found.includes(GAMES.e.id); if (mine && !g.got) { g.got = 1; c.toast('Found!', sk.n + ' saw you. Walk around until the end.', 5); c.beep(300, .4, 'triangle', .15, 180); }
  const far = Math.hypot(P.x - (g.o?.[0] || 0), P.z - (g.o?.[1] || 0)); gText((me ? 'Find them. ' : mine ? 'You were found. ' : 'Stay hidden. ') + hid.length + ' still hidden, ' + Math.max(0, 240 - Math.floor(g.t)) + ' s left' + (far > 160 && !me ? '. Too far away: come back' : ''));
  if (own && (!hid.length || g.t > 240)) { g.res = hid.length ? 'Not everybody was found. The hidden ones win.' : 'Everybody was found.'; turn('end'); } if (own && g.ph === 'end') setTimeout(() => GAMES.me === g && gStop(g.res), 2500);
}
function gBall(g, c, P, own, dt) {
  const st = c.G.stadium, S = Math.sin(st.rot), C1 = Math.cos(st.rot), all = gRoster(g), team = all.findIndex(q => q.i === GAMES.e.id) % 2; if (!GAMES.ball) { GAMES.ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .5 })); GAMES.ball.castShadow = true; c.scene.add(GAMES.ball); }
  if (!g.bv) { g.bv = { x: 0, z: 0, a: 0, c: 0 }; const w = st.w(team ? 14 : -14, all.findIndex(q => q.i === GAMES.e.id) * 2 - 2); c.warp(w[0], w[1], st.rot + (team ? -1.57 : 1.57)); c.toast('Football', 'You play for the ' + (team ? 'red' : 'yellow') + ' side. Score at the ' + (team ? 'far left' : 'far right') + ' goal as you came in. Run into the ball to kick it, Shift for a hard shot.', 7); g.kn = 0; }
  const b = g.bv, dx = P.x - st.x, dz = P.z - st.z, mx = dx * C1 - dz * S, mz = dx * S + dz * C1; let H = null;
  if (own) { g.done ||= {}; for (const q of all) if (q.i !== GAMES.e.id && Array.isArray(q.gm.kick) && q.gm.kick[0] !== g.done[q.i]) { g.done[q.i] = q.gm.kick[0]; const [, a, k] = q.gm.kick; if (gIn(a) && gIn(k)) { const l = Math.hypot(a, k), m = l > 26 ? 26 / l : 1; b.a = a * m; b.c = k * m; } } }
  else { H = gHost(g)?.s.gm; if (Array.isArray(H?.b) && H.b.every(gIn)) { const [x, z, a, k, s] = H.b; if (s !== g.bs) { g.bs = s; if (Math.hypot(x - b.x, z - b.z) > 3) { b.x = x; b.z = z; } else { b.x += (x - b.x) * .4; b.z += (z - b.z) * .4; } b.a = a; b.c = k; } } }
  const f = Math.exp(-dt * .7); b.a *= f; b.c *= f; b.x += b.a * dt; b.z += b.c * dt; if (g.sc && (g.wait = (g.wait || 0) - dt) > 0) { b.x = b.z = b.a = b.c = 0; }
  const d = Math.hypot(mx - b.x, mz - b.z); g.cd = (g.cd || 0) - dt; if (d < .95 && g.cd < 0 && !P.car && P.v > .4) { g.cd = .35; const a = P.yaw - st.rot, v = c.keys.ShiftLeft ? 21 : 7 + P.v * 1.6; b.a = Math.sin(a) * v; b.c = Math.cos(a) * v; c.beep(150, .07, 'sine', .16, 70); if (!own) { g.kn++; g.kick = [g.kn, Math.round(b.a * 10) / 10, Math.round(b.c * 10) / 10]; GAMES.e.sync(); } }
  if (Math.abs(b.z) > 29.6) { b.z = Math.sign(b.z) * 29.5; b.c *= -.4; } if (Math.abs(b.x) > 52.9) { if (Math.abs(b.z) < 3.7) { if (own && !(g.wait > 0)) { g.sc[b.x > 0 ? 0 : 1]++; g.wait = 2; b.x = b.z = b.a = b.c = 0; } } else { b.x = Math.sign(b.x) * 52.6; b.a *= -.4; } }
  const sc = own ? g.sc : H?.sc || [0, 0], k = sc.join(); if (g.scK !== undefined && g.scK !== k) { c.toast('GOAL!', 'Yellow ' + sc[0] + ', Red ' + sc[1], 4); c.cheer(1); c.chime(); } g.scK = k; const [X, Z] = st.w(b.x, b.z); GAMES.ball.visible = true; GAMES.ball.position.set(X, .3 + c.hillH(X, Z), Z); GAMES.ball.rotation.x += b.a * dt * 4; GAMES.ball.rotation.z -= b.c * dt * 4;
  if (own) { g.bn = (g.bn || 0) + dt; const moving = Math.hypot(b.a, b.c) > .1; if (g.bn > (moving ? .2 : 1)) { g.bn = 0; const r = n => Math.round(n * 100) / 100; g.b = [r(b.x), r(b.z), r(b.a), r(b.c), (g.b?.[4] || 0) + 1]; } }
  gText('Yellow ' + sc[0] + ' : ' + sc[1] + ' Red.  ' + Math.max(0, Math.floor((300 - g.t) / 60)) + ':' + String(Math.max(0, Math.floor(300 - g.t)) % 60).padStart(2, '0') + '.  You are ' + (team ? 'Red' : 'Yellow')); if (own && g.t > 300) gStop('Yellow ' + sc[0] + ', Red ' + sc[1] + '.'); else if (own && !gPeers(g.id).length) gStop('The others have left.');
}
function gameActs(acts) {
  const e = GAMES.e, g = GAMES.me; if (!e) return; if (!g) { const o = [...e.peers().values()].find(o => o.s?.gm && GNAME[o.s.gm.k] && !(ONE && o.s.gm.k !== 'hide') && o.s.gm.h === o.s.i && (o.s.gm.ph === 'join' || o.s.gm.k === 'ball') && GAMES.no !== o.s.gm.id); if (o) acts.push(['Z', 'Join: ' + GNAME[o.s.gm.k] + ' with ' + e.name(o), () => gJoin(o)]); return; }
  if (g.k === 'hide' && g.ph === 'seek' && g.sk === e.id) { const o = gPeers(g.id).find(o => !(g.fd || []).includes(o.s.i) && Math.hypot(o.x - e.c.P.x, o.z - e.c.P.z) < 3 && Math.abs(o.y - e.c.P.y) < 2); if (o) acts.push(['E', 'Found you, ' + e.name(o) + '!', () => { (g.fd ||= []).push(o.s.i); e.c.beep(880, .2, 'triangle', .15); e.sync(); }]); }
}
const gSecret = o => { const g = GAMES.me; return !!g && g.k === 'hide' && g.ph !== 'join' && !!o.s?.gm && o.s.gm.id === g.id; }; // nobody taking part is shown on the map or with a name during hide and seek
