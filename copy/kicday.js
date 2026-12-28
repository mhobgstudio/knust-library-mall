'use strict';
/* A normal day at the Islamic Centre. Seven people who know a lot sit where visitors look for help: the Imam's office, the GMSA office, the library,
   the lobby and the sisters' floor. Eight others, four men and four women, come and go: they walk in from the road, take off their shoes, use the
   washroom, make wudu, pray two rakahs, say dhikr, read the Quran and leave again. Their rounds are spread evenly, so somebody is always busy with one of these.
   During Jummah none of them is there. All of them are made up. Their words and lives stand in KICFOLK (kicminds.js) under q0 to q14. */
const DAY_SIT = [ // who, x, z, floor, facing (0 looks at the front doors), pose, where that is
  [0, 3.9, -13.33, 'B', 0, 9, 'in the Imam’s office in the basement'], [1, 1.55, -13.33, 'B', 0, 9, 'in the GMSA office in the basement'],
  [2, -3.05, -10.9, 'B', Math.PI, 9, 'in the library in the basement'], [3, -2.15, -14.5, 'B', 0, 9, 'in the library in the basement'],
  [4, -6.8, -12.28, 'B', -Math.PI / 2, 9, 'at the long table in the basement'], [5, 5.6, .4, 'F2', -Math.PI / 2, 5, 'on the sisters’ floor, behind the glass'], [6, 1.2, 10.6, 'G', 0, 0, 'in the lobby, by the front doors']
];
/* the ways, in the building's own frame [x, z, height]; checked against the walls with tools/daycheck.json */
const DAY_G = .72, DAY_F = 4.22, DAY_WC = { m: [[6.2, 12.4, DAY_G], [6.2, 4.4, DAY_G], [6.4, -3.6, DAY_G], [11, -8.2, DAY_G], [12.8, -8.6, DAY_G], [13.4, -9.4, DAY_G]], f: [[6.2, 12.4, DAY_G], [6.2, 4.4, DAY_G], [6.4, -3.6, DAY_G], [8.8, -9.6, DAY_G], [9.6, -12.6, 2.47], [10.2, -12.6, 2.47], [10.2, -9.2, DAY_F], [11, -8.6, DAY_F], [12.6, -8.4, DAY_F], [13.4, -9.4, DAY_F]] };
const DAY_TAP = [[2, [14, -5.8]], [3, [14, -5.2]], [4, [13.6, -5.6]], [6, [11.6, -6.4], [11.8, -5.4]]]; // the tap and the last steps to it
const DAY_PRAY = { m: [[[11.2, -6.6], [5.4, -5.4], [-2.6, -6.4], [-3.4, -7.2]], [[11.4, -6.6], [7, -6.2], [6, -5.4], [-.8, -6.4], [-1.6, -7.2]], [[11.2, -6.6], [5.4, -5.4], [.8, -6.6], [.2, -7.2]], [[11.4, -6.6], [7, -6.2], [6, -5.4], [3.6, -5.6], [2, -7.2]]],
  f: [[-3.9, .2], [-2, .2], [.8, .2], [3.4, .2]].map((q, k) => [[11.3, -6.6], [10.8, -6.6], [10.8, 1.4], [9.8, 2.2], ...(k < 2 ? [[1.8, 2.2], [q[0] + 1, 1.2]] : [[q[0] + 1, 1.2]]), q]) };
const DAY_OUT = { m: [[[-3.4, .8], [-2.4, 3.8], [5.6, 11.8]], [[-1.2, .8], [-.4, 5.8]], [[-1, .2], [-.8, 5.4]], [[.4, -1.6], [-1, .2], [-.8, 5.4]]].map(l => l.map(q => [...q, DAY_G])), f: q => [[q[0], 1.2, DAY_F], [-7.6, 1.2, DAY_F], [-10.8, 3.4, DAY_F], [-10.8, 11.4, DAY_F], [-9.8, 12.6, 3.52], [-7.8, 12.6, 3.34], [-5, 12.6, 1.77], [-4, 10.2, DAY_G], [4, 10.2, DAY_G]] };
const DAY_SALAH = [ // two rakahs, each movement on its own: pose, seconds, what
  ['up', 3], [8, 13], [11, 5], [0, 3], [6, 5], [12, 3], [6, 5], [0, 2], [8, 10], [11, 5], [0, 3], [6, 5], [12, 3], [6, 5], [12, 15], ['right', 3], ['left', 3]
];
const DAY = { t: null, l: [], sit: [], env: null, len: 0, props: null, sp: 1.2 };

function dayPlan(k) { // one person's round as a list of stretches with their lengths in seconds
  const fem = k > 3, j = k % 4, s = fem ? 'f' : 'm', fl = fem ? DAY_F : DAY_G, up = q => [q[0], q[1], q[2] ?? fl], side = j % 2 ? 1 : -1, tap = DAY_TAP[j], pray = DAY_PRAY[s][j].map(up), spot = pray[pray.length - 1];
  const gate = [side * 1.6 + (fem ? .5 : 0), 52, 0], step = [side > 0 ? 3 : 1.4, 17.6, 0], porch = [step[0], 16, DAY_G], inner = [3.2, 12.4, DAY_G], rack = [5.3 + j * .7 + (fem ? .35 : 0), 12.4, DAY_G], wc = [rack, ...DAY_WC[s].slice(1)], end = wc[wc.length - 1];
  const toTap = [end, up([12.4, -8.4]), up([10.8, -8.2]), up([10.8, -7]), ...tap.slice(1).map(up)], out = (fem ? DAY_OUT.f(spot) : DAY_OUT.m[j]);
  const walk = (p, o) => { const at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return { k: 'walk', p, at, s: at[at.length - 1] / DAY.sp, ...o }; };
  return [walk([gate, step, porch, inner, rack], { say: 'I am on my way in. Shall we talk for a moment?' }), { k: 'shoes', s: 7, rack, say: 'One moment, I am only taking off my shoes.' }, walk(wc, { bare: 1, say: 'I am going to get ready for the prayer.' }), { k: 'away', s: 16, bare: 1 }, walk(toTap, { bare: 1, say: 'I am on my way to make wudu.' }),
    { k: 'wudu', s: wuduLen, bare: 1, tap: tap[0], say: 'I am going to get ready for the prayer.' }, walk([toTap[toTap.length - 1], ...pray], { bare: 1, say: 'My wudu is done, and I am going to pray.' }), { k: 'salah', s: DAY_SALAH.reduce((a, b) => a + b[1], 0), bare: 1, at: spot }, { k: 'dhikr', s: 48, bare: 1, at: spot, say: 'I was saying Subhanallah, Alhamdulillah and Allahu Akbar, thirty-three times each.' },
    { k: 'quran', s: 90, bare: 1, at: spot, say: 'I was reading a page of the Quran. Sit with me.' }, walk([spot, ...out, rack], { bare: 1, say: 'I have prayed and read, and now I am on my way out.' }), { k: 'shoes', s: 6, bare: 1, rack, say: 'I am only looking for my shoes.' }, walk([rack, inner, porch, step, gate], { say: 'I am leaving, but I have a minute for you.' }), { k: 'gone', s: 12 }];
}
function dayInit(e) { // e: rigs, dress and pose functions of the game, the first free figure (i0) and who is looking (P)
  DAY.env = e; DAY.sit = DAY_SIT.map(([k, x, z, f, a, pose, place]) => ({ k, key: 'q' + k, i: e.i0 + k, lx: x, lz: z, f, a, pose, place, on: false }));
  DAY.l = Array.from({ length: 8 }, (_, k) => ({ k, key: 'q' + (k + 7), i: e.i0 + 7 + k, plan: dayPlan(k), fem: k > 3, pts: true, talk: 0, late: 0, x: 0, z: 0, y: 0, ph: 0, wear: '', seg: null }));
  DAY.len = Math.max(...DAY.l.map(v => v.plan.reduce((a, s) => a + s.s, 0))); for (const v of DAY.l) { v.plan[v.plan.length - 1].s += DAY.len - v.plan.reduce((a, s) => a + s.s, 0); v.off = DAY.len * ((v.k % 4) / 4 + (v.fem ? .125 : 0)); }
}
function dayClothes(v, how) { // out: shoes on, in: barefoot, wudu: a man's outer robe off and sleeves up
  if (v.wear === how) return; v.wear = how; const e = DAY.env, k = v.k, skin = SKIN[(k * 2 + 1) % 5], c = [0xe9e4d6, 0x3b4a66, 0xf1ede2, 0x7d6a52][k % 4];
  let d = v.fem ? { fem: true, sk: false, hs: 1, face: 0, cut: 0, h: .93 + k % 3 * .01, skin, shirt: KIC_ROBE[k % 5], legs: KIC_ROBE[k % 5], hair: KIC_SCARF[(k + 2) % 5], bag: 0, hasBag: false, robe: 'abaya', robeC: KIC_ROBE[k % 5], scarfC: KIC_SCARF[(k + 2) % 5] } : { fem: false, sk: false, hs: 0, face: k % 2, cut: 0, h: .98 + k * .012, skin, shirt: c, legs: k % 2 ? 0x24262c : c, hair: 0x17120f, bag: 0, hasBag: false, robe: k % 2 ? 0 : 'thobe', robeC: c, scarfC: 0xf6f3ea };
  d.shoe = how === 'out' ? [0x2a221c, 0x5a3a22, 0x23252b, 0x6a4128][k % 4] : skin; if (how === 'wudu' && !v.fem) d = { ...wuduWear(d), shirt: k % 2 ? c : 0xf4f1ea }; e.dress(v.i, d);
}
function dayDress(w) { const k = w.k, f = k === 1 ? 0 : [2, 5].includes(k), skin = SKIN[(k * 2 + 2) % 5], c = [0xf6f3ea, 0x2f5f8a, 0, 0xe9e4d6, 0xb9b4a6, 0, 0xf1ede2][k];
  DAY.env.dress(w.i, f ? { fem: true, sk: false, hs: 1, face: 0, cut: 0, h: .95, skin, shirt: KIC_ROBE[k === 2 ? 0 : 2], legs: KIC_ROBE[k === 2 ? 0 : 2], shoe: skin, hair: KIC_SCARF[k === 2 ? 4 : 1], bag: 0, hasBag: false, robe: 'abaya', robeC: KIC_ROBE[k === 2 ? 0 : 2], scarfC: KIC_SCARF[k === 2 ? 4 : 1] } : { fem: false, sk: false, hs: 0, face: k === 1 ? 0 : 1, cut: 0, h: 1.0, skin, shirt: c, legs: k === 1 || k === 4 ? 0x2b2f3a : c, shoe: skin, hair: k === 4 ? 0x6f6c68 : 0x17120f, bag: 0, hasBag: false, robe: k === 1 || k === 4 ? 0 : 'thobe', robeC: c, scarfC: 0xf6f3ea }); }
function dayProps(scene) { // eight pairs of shoes on the rack and eight open Qurans on their stands
  const g = new THREE.Group(), box = (a, b, c, col) => new THREE.Mesh(new THREE.BoxGeometry(a, b, c), new THREE.MeshStandardMaterial({ color: col, roughness: .9 })), shoes = [], books = [], S = KIC.S; g.name = 'day';
  for (let k = 0; k < 8; k++) { const s = new THREE.Group(); for (const e of [-1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 7).scale(1, .8, 2.5), new THREE.MeshStandardMaterial({ color: [0x2a221c, 0x5a3a22, 0x23252b, 0x6a4128][k % 4], roughness: .8 })); m.position.set(e * .055, .04, 0); s.add(m); } const [x, z] = S.w(8.6 + k * .37, KIC.F - .54); s.position.set(x, KIC.G + 1.345, z); s.rotation.y = S.rot; s.visible = false; shoes.push(s); g.add(s);
    const b = new THREE.Group(); for (const e of [-1, 1]) { const w = box(.3, .02, .26, 0x6b4a2f), p = box(.15, .012, .22, 0xf3efe4); w.rotation.x = e * .75; w.position.y = .12; p.rotation.z = e * .12; p.position.set(e * .076, .235, 0); b.add(w, p); } b.visible = false; books.push(b); g.add(b); }
  scene.add(g); DAY.props = { g, shoes, books };
}
function dayBlend(v, R, dt) { // one position flows into the next
  const J = [R.hip, R.torso, R.head, R.uaL, R.faL, R.uaR, R.faR, R.thL, R.shL, R.thR, R.shR], B = v.bl; if (!B || v.jump) { v.jump = 0; v.bl = { q: J.map(j => j.quaternion.clone()), h: R.hip.position.clone(), r: R.root.position.clone(), R }; return; }
  const a = 1 - Math.exp(-dt * 5.5), c = 1 - Math.exp(-dt * 9); J.forEach((j, n) => j.quaternion.copy(B.q[n].slerp(j.quaternion, a))); R.hip.position.copy(B.h.lerp(R.hip.position, a)); R.root.position.copy(B.r.lerp(R.root.position, c));
}
const dayWhere = (v, t) => { t = ((t % DAY.len) + DAY.len) % DAY.len; for (const s of v.plan) { if (t < s.s) return [s, t]; t -= s.s; } return [v.plan[v.plan.length - 1], 0]; };
const dayTask = s => ['shoes', 'away', 'wudu', 'salah', 'dhikr', 'quran'].includes(s.k); // walking is not a task
function dayTaken(x, z, y) { return DAY.sit.some(w => w.on && Math.abs(w.y - y) < 1 && Math.hypot(w.x - x, w.z - z) < .4); } // these chairs are in use
function kicDayTick(dt) {
  const e = DAY.env, S = KIC.S; if (!e || !S) return; const P = e.P; DAY.t = (DAY.t ?? Date.now() / 1000 % DAY.len) + dt; const far = Math.hypot(S.x - P.x, S.z - P.z) > 85, off = far || e.jummah();
  DAY.wet = []; if (off) { if (DAY.on) { DAY.on = false; for (const v of [...DAY.l, ...DAY.sit]) { e.hide(v.i); v.on = false; v.jump = 1; } if (DAY.props) DAY.props.g.visible = false; } return; }
  if (!DAY.on) { DAY.on = true; if (!DAY.props) { dayProps(e.scene); DAY.sit.forEach(dayDress); } DAY.props.g.visible = true; }
  const T = DAY.t, busy = e.dlg();
  for (const w of DAY.sit) { w.on = true; if (w.x === undefined) { [w.x, w.z] = S.w(w.lx, w.lz); w.y = KIC[w.f] + (w.pose === 5 ? .014 : 0); w.yaw = w.yaw0 = S.rot + w.a; } const d = Math.hypot(w.x - P.x, w.z - P.z); if (d > 45) { e.hide(w.i); w.hid = 1; continue; } w.hid = 0; const R = e.rigs[w.i], near = d < 4 && Math.abs(P.y - w.y) < 1.2, to = Math.atan2(P.x - w.x, P.z - w.z);
    if (!w.pose) w.yaw += e.angd(w.yaw, near ? to : w.yaw0) * Math.min(1, dt * 4); e.pose(R, w.x, w.y + (w.pose === 9 ? .075 : 0), w.z, w.yaw, 0, 0, w.pose); if (near && w.pose) R.head.rotation.y = Math.max(-1.1, Math.min(1.1, e.angd(w.yaw, to))); else if (w.pose === 9) R.head.rotation.x = .3; if (near && busy) R.uaR.rotation.x = -.7 + Math.sin(T * 2.6) * .13; e.commit(w.i); }
  for (const v of DAY.l) {
    let [s, t] = dayWhere(v, T - v.late + v.off); v.talk = Math.max(0, v.talk - dt); if (v.talk > 0 && busy) v.talk = Math.max(v.talk, 2.5); const hold = v.talk > 0 && s.say; if (hold) v.late += dt; else if (s.k === 'walk' && v.late > 0) { const c = Math.min(v.late, dt * .25); v.late -= c; } // whoever stopped to talk walks a little faster afterwards
    v.seg = s; v.sit = s.k === 'dhikr' || s.k === 'quran'; DAY.props.shoes[v.k].visible = !!s.bare; const bk = DAY.props.books[v.k]; bk.visible = false; if (s.k === 'away' || s.k === 'gone') { e.hide(v.i); v.jump = 1; v.on = false; continue; }
    let x, z, y, yaw = v.yaw ?? 0, pose = 0, sp = 0, R; if (s.k === 'walk') { const m = t * DAY.sp; let i = 1; while (i < s.p.length - 1 && s.at[i] < m) i++; const a = s.p[i - 1], b = s.p[i], q = Math.min(1, (m - s.at[i - 1]) / (s.at[i] - s.at[i - 1] || 1)); [x, z] = S.w(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q); y = a[2] + (b[2] - a[2]) * q; yaw = S.rot + Math.atan2(b[0] - a[0], b[1] - a[1]); sp = hold ? 0 : DAY.sp; }
    else if (s.k === 'shoes') { [x, z] = S.w(...s.rack); y = DAY_G; yaw = S.rot; pose = 11; } else if (s.at) { [x, z] = S.w(...s.at); y = s.at[2] + .016; yaw = S.rot + Math.PI; }
    const T0 = s.k === 'wudu' && KIC.taps?.filter(q => q.fem === v.fem && (v.fem || Math.abs(q.fl - DAY_G) < .1))[s.tap]; if (T0) { x = T0.sx; z = T0.sz; y = T0.sy; yaw = T0.yaw; pose = 10; }
    v.x = x; v.z = z; const see = Math.hypot(x - P.x, z - P.z) < 60; if (!see) { e.hide(v.i); v.jump = 1; v.on = false; v.y = y; continue; } v.on = true; if (s.k === 'walk') { const g = e.floorAt(x, z, y + .1); if (Math.abs(g - y) < .6) y = g; } v.y = y; dayClothes(v, s.k === 'wudu' ? 'wudu' : s.bare ? 'in' : 'out'); R = e.rigs[v.i];
    const close = hold && !v.sit && s.k !== 'wudu'; if (close) { yaw = Math.atan2(P.x - x, P.z - z); if (s.k === 'shoes') pose = 0; } v.yaw = v.jump || v.yaw === undefined ? yaw : v.yaw + e.angd(v.yaw, yaw) * (1 - Math.exp(-dt * 7)); v.ph += sp * dt * e.stride(sp);
    let up = 0, turn = 0; if (s.k === 'salah') { let q = t; const m = DAY_SALAH.find(m => q < m[1] || (q -= m[1], false)) || DAY_SALAH[DAY_SALAH.length - 1]; pose = typeof m[0] === 'number' ? m[0] : m[0] === 'up' ? 0 : 12; if (m[0] === 'up') up = Math.sin(Math.min(1, q / m[1]) * Math.PI); if (m[0] === 'right') turn = -1.05; if (m[0] === 'left') turn = 1.05; v.act = m[0]; } else if (s.k === 'dhikr') pose = 12; else if (s.k === 'quran') pose = 4;
    if (pose === 10) { if (R.wu?.tap !== T0) wuduStart(R, T0); const [st, p] = wuduAt(Math.min(t, wuduLen - .01)); wuduMove(R, WUDU_STEPS[st].id, p, T, dt); DAY.wet.push(R); if (R.wu.on && (DAY.snd = (DAY.snd || 0) - dt) <= 0 && Math.hypot(x - P.x, z - P.z) < 9) { DAY.snd = .2; e.hiss(1500 + Math.random() * 1200, .7, .05, .4); } }
    e.pose(R, x, y, z, v.yaw, v.ph, sp, pose); if (up) for (const [q, n] of [['L', 1], ['R', -1]]) { R['ua' + q].rotation.set(-.55 * up, 0, .75 * n * up); R['fa' + q].rotation.set(-2.35 * up, 0, 0); } if (turn) R.head.rotation.set(.1, turn, 0); if (s.k === 'dhikr') R.faR.rotation.x = -.75 + Math.sin(T * 3.1) * .05; if (s.k === 'shoes' && pose) { R.torso.rotation.x = 1.02; for (const [q, n] of [['L', 1], ['R', -1]]) { R['ua' + q].rotation.set(-1.0 + Math.sin(T * 2.4 + n) * .1, 0, .06 * n); R['fa' + q].rotation.set(-.12, 0, 0); } } if (v.sit && hold) R.head.rotation.set(-.12, Math.max(-1.1, Math.min(1.1, e.angd(v.yaw, Math.atan2(P.x - x, P.z - z)))), 0);
    if (s.k === 'quran') { const f = .62; bk.visible = true; bk.position.set(x + Math.sin(S.rot + Math.PI) * f, y, z + Math.cos(S.rot + Math.PI) * f); bk.rotation.y = S.rot; } if (v.bl && v.bl.R !== R) v.bl.R = R; dayBlend(v, R, dt); e.commit(v.i);
  }
}
function dayNearby(r) { // the nearest of them who can be spoken to: everybody but those in the washroom or in prayer
  const e = DAY.env; if (!e || !DAY.on) return null; const P = e.P; let b = null; for (const o of [...DAY.sit, ...DAY.l]) { if (!o.on || o.hid || o.seg && !o.seg.say || Math.abs(o.y - P.y) > 1.1) continue; const d = Math.hypot(o.x - P.x, o.z - P.z); if (d < (o.pts ? r : Math.max(r, 2.1))) { r = d; b = o; } }
  if (!b) return null; const p = KICFOLK[b.key]; p.now = b.seg?.say || ''; p.place = b.place || (b.sit ? b.fem ? 'upstairs, behind the glass, after the prayer' : 'on the carpet of the prayer hall, after the prayer' : ''); return { o: b, key: b.key, i: b.i, d: r, h: b.pose === 9 || b.sit ? .72 : 1 };
}

/* The people at the stands. Every stand with free Qurans has somebody of its own who knows a lot and has time: eleven at the Islamic Centre (t0 to t10,
   on a normal day only, because nobody talks during the khutbah) and one at every stand on the campus (t11 to t25, always). Only the nearest eight are drawn. */
const STAND = { l: null, use: Array(8).fill(null), env: null, t: 0 }, STAND_FEM = [1, 3, 7, 10, 11, 13, 15, 17, 19, 21, 23, 25], STAND_OLD = [2, 7, 12, 15, 24];
const STAND_AT = [[.84, -.5], [1.52, .06], [-.82, .2], [.84, .62], [-.82, -.3], [1.7, .5], [-1.2, .5], [0, .75]]; // beside the board, best place first: behind the small table
function standInit(e) { // as dayInit; free(x, z, y): nothing stands there; far(x, z): where that is on the campus
  STAND.env = e; let near = 0, far = 11; STAND.l = (KIC.posts || []).map(s => ({ s, far: s.far, k: s.far ? far++ : near++ })).filter(w => KICFOLK['t' + w.k] && (w.far || w.k < 11)).map(w => {
    const { S, x, z, f } = w.s, at = (u, d) => S.w(...(f ? [x + f * d, z - f * u] : [x + u, z + d])); return { ...w, st: 1, key: 't' + w.k, at, p0: at(.4, 0), yaw0: S.rot + f * Math.PI / 2, on: false, h: 1, calls: 0 }; });
  for (const w of STAND.l) { [w.x, w.z] = w.at(...STAND_AT[0]); w.y = w.s.y; w.yaw = w.yaw0; }
}
function standDress(i, k) {
  const f = STAND_FEM.includes(k), old = STAND_OLD.includes(k), skin = SKIN[(k * 3 + 1) % 5], c = [0xf6f3ea, 0x2f5f8a, 0x7d6a52, 0x3f6b4f, 0xe9e4d6, 0x8a3b32, 0xf1ede2, 0x3b4a66][k % 8], thobe = k % 3 !== 1, in3 = k > 7 && k < 11; // the last three stands of the centre are indoors, where nobody wears shoes
  STAND.env.dress(i, f ? { fem: true, sk: false, hs: 1, face: 0, cut: 0, h: .93 + k % 4 * .01, skin, shirt: KIC_ROBE[(k + 1) % 5], legs: KIC_ROBE[(k + 1) % 5], shoe: in3 ? skin : 0x2a221c, hair: KIC_SCARF[(k >> 1) % 5], bag: 0, hasBag: false, robe: 'abaya', robeC: KIC_ROBE[(k + 1) % 5], scarfC: KIC_SCARF[(k >> 1) % 5] }
    : { fem: false, sk: false, hs: 0, face: old || k % 2 ? 1 : 0, cut: k % 3, h: .97 + k % 5 * .014, skin, shirt: c, legs: thobe ? c : 0x24262c, shoe: in3 ? skin : 0x3a2a1e, hair: old ? 0x8a8886 : 0x17120f, bag: 0, hasBag: false, robe: thobe ? 'thobe' : 0, robeC: c, scarfC: 0xf6f3ea });
}
const standOpen = (w, e) => !e.jummah() || w.far && STAND_FEM.includes(w.k); // at Jummah the men are at the prayer: only sisters stay at the stands across the campus
/* They call out to people, too: to the player who comes near on foot (first line), once more to somebody who walks past without stopping (second), and to others on the path (third). One voice at a time, and each of them only now and then. The three stands indoors speak softly. */
const STAND_SAY = {
  t0: ['Peace be upon you! Come and see, the Qurans here are free.', 'Go well. The stand is here tomorrow as well.', 'Welcome! There is a Quran here in your language.'],
  t1: ['Hello! Yes, you. Come and ask me something difficult.', 'Leaving already? Then bring me the hard question next time.', 'Free Qurans here, and free answers!'],
  t2: ['Good day, young one! Come, sit your mind down for a minute.', 'Off you go, then. I marked you present.', 'Come and take a book. There is no test at the end.'],
  t3: ['You are welcome. Take your time, I am in no hurry.', 'Take care of yourself, please. Peace be with you.'],
  t4: ['Hi there! Free Qurans, nine languages, no queue.', 'All right, next time. I am usually here.', 'Hello! Have a look at the board, it takes a minute.'],
  t5: ['My friend! Come, I also came here with questions.', 'No problem, my friend. Greet your people.', 'Welcome, welcome! You do not have to be a Muslim to stand here.'],
  t6: ['Peace. Come and rest here a moment, there is something to read.', 'Go gently.', 'The books are free, if you would like one.'],
  t7: ['My child! Come and greet your grandmother before you go.', 'Go safely, my child. Eat something.', 'Come, my children, take a book with you.'],
  t8: ['Good day! Have you ever read the Quran for yourself? Here is a copy.', 'Another time, then. The books are patient.', 'Come and look. The Quran, in the language you speak at home.'],
  t9: ['Assalamu alaikum! I am new here, but the answers are old, so relax.', 'Go in peace. Check that the slippers are yours.'],
  t10: ['Welcome. Is there anything you would like to ask?', 'Go in peace.', 'Come closer, there is a book for you here.'],
  t11: ['Hello there! The books are free, and so are the answers.', 'Go well! Come again soon.'],
  t12: ['Hello, my friend! Free Quran, free answers, and no taxi fare!', 'Safe journey! Mind the road.', 'Come, come! One minute only, I am not charging.'],
  t13: ['Good day. I like precise questions, but the other kind is welcome too.', 'Use your time well. Peace be with you.'],
  t14: ['You there! Give me one minute, and disagree with me.', 'Running away? That counts as a point for me.', 'Good question, free book! Who is first?'],
  t15: ['Welcome, welcome. Stand here, the sun is kinder on this side.', 'Go well, and greet your people at home.'],
  t16: ['Hi! Free Quran? You can also have it on your phone.', 'No problem. See you after your lecture.', 'Hello! Free Qurans here, in paper or for your phone.'],
  t17: ['Hello! Would you like a free Quran?', 'It is all right. Have a good day.', 'Good day! Come and have a look, nobody will keep you.'],
  t18: ['Peace be upon you, friend. Come and take a Quran, it is a gift.', 'Go in peace, friend.', 'A free Quran for anybody who wants to read it.'],
  t19: ['Oh, hello! Hold on, let me close my sketchbook.', 'Tell me what you find out!'],
  t20: ['Good day! One question for you. Have you read the Quran yourself?', 'Think about it on the way. I will be here.', 'Come and ask. I like the ones I cannot answer at once.'],
  t21: ['Um, hello! Would you like a free Quran?', 'That is fine! Thank you for looking.', 'Hello! The Qurans are free. I should say that louder.'],
  t22: ['Hey, champion! Come here, free Quran, no training needed!', 'Good run! Come back at half time.', 'Come on, team! Free books here!'],
  t23: ['Good day! Here is something on this campus that costs nothing.', 'Until next time. My price will still be nothing.', 'Free Qurans, please take one!'],
  t24: ['Good to see somebody awake. Come and take a free Quran.', 'Walk well. I keep an eye on this road.', 'Come and see. The books are free, day and night.'],
  t25: ['Hello, and welcome. Have you seen how the light falls through that tree?', 'Take care of yourself, please. Peace be with you.']
};
function standCall(w, d, P, e, dt) {
  const [a, b, c = a] = STAND_SAY[w.key], t = STAND.t, soft = w.k > 7 && w.k < 11, level = Math.abs(P.y - w.y) < (w.far ? 2 : 1.3), R = soft ? 5.5 : 11, vol = q => (soft ? .5 : 1) * Math.max(.2, 1 - q / 22); w.arm = Math.max(0, (w.arm || 0) - dt); if (w.arm <= 0) w.to = null;
  if (e.dlg()) { if (d < 3) { w.met = 1; w.past = 0; w.next = t + 90; } STAND.gap = Math.max(STAND.gap || 0, t + 4); return; } if (P.car || !level || t < (STAND.gap || 0)) return;
  const call = (x, to, q) => { if (!e.call(w, x, vol(q))) return false; w.to = to; w.arm = 2.8; w.hi = 1; STAND.gap = t + 9; return true; };
  if (d > 1.2 && d < R && t > (w.next || 0)) { if (call(w.calls++ % 2 ? c : a, P, d)) { w.next = t + 80; w.past = 1; w.since = t; w.met = 0; w.min = d; } return; }
  if (w.past) { w.min = Math.min(w.min, d); if (w.met || d > 16 || t > w.since + 25) w.past = 0; else if (w.min < R * .7 && d > w.min + 2.5 && d > 4) { if (call(b, P, d)) w.past = 0; } return; }
  if (!soft && d < 14 && t > (w.ask || 0)) { const n = e.passer(w); w.ask = t + 1.5; if (n && call(c, n, d)) { w.ask = t + 45 + (w.k * 7) % 30; w.next = Math.max(w.next || 0, t + 12); if (n.wave !== undefined || n.r) n.wave = 2.5; } }
}
function standTick(dt) {
  const e = STAND.env; if (!e || !STAND.l) return; const P = e.P, busy = e.dlg(); STAND.t += dt;
  const want = STAND.l.map(w => [w, Math.hypot(w.p0[0] - P.x, w.p0[1] - P.z) + Math.abs(w.s.y - P.y) * 2]).filter(q => q[1] < 45 && standOpen(q[0], e)).sort((a, b) => a[1] - b[1]).slice(0, 8).map(q => q[0]);
  STAND.use.forEach((w, n) => { if (w && !want.includes(w)) { e.hide(e.i0 + n); w.on = false; STAND.use[n] = null; } });
  for (const w of want) {
    let n = STAND.use.indexOf(w); if (n < 0) { n = STAND.use.indexOf(null); STAND.use[n] = w; w.i = e.i0 + n; standDress(w.i, w.k); w.on = true; }
    if (!w.set && Math.hypot(w.p0[0] - P.x, w.p0[1] - P.z) < 30) { w.set = 1; const a = STAND_AT.find(a => e.free(...w.at(...a), w.s.y)) || STAND_AT[0]; [w.x, w.z] = w.at(...a); w.spot = STAND_AT.indexOf(a); const g = e.floorAt(w.x, w.z, w.s.y + .1); if (Math.abs(g - w.s.y) < .4) w.y = g; }
    const R = e.rigs[w.i], d = Math.hypot(w.x - P.x, w.z - P.z), near = d < 5 && Math.abs(P.y - w.y) < 1.3, T = STAND.t + w.k * 1.7; standCall(w, d, P, e, dt); w.yaw += e.angd(w.yaw, w.to && !busy ? Math.atan2(w.to.x - w.x, w.to.z - w.z) : near ? Math.atan2(P.x - w.x, P.z - w.z) : w.yaw0 + Math.sin(T * .21) * .5) * Math.min(1, dt * 4);
    e.pose(R, w.x, w.y, w.z, w.yaw, 0, 0, 0); R.torso.rotation.x += Math.sin(T * 1.3) * .012; if (near && busy) { R.uaR.rotation.x = -.62 + Math.sin(T * 2.6) * .15; R.faR.rotation.x = -.8; R.head.rotation.x = .05 + Math.sin(T * 1.9) * .05; } else if (w.arm > 0) { R.uaL.rotation.set(-.35, 0, 2.45); R.faL.rotation.set(0, 0, .3 + Math.sin(T * 9) * .42); R.uaR.rotation.x = -.25; R.head.rotation.x = -.06; } else if (near && d < 3.6 && !w.hi) { const t = w.wave = (w.wave || 0) + dt; R.uaR.rotation.set(-.4, 0, -2.3); R.faR.rotation.set(0, 0, -.35 + Math.sin(t * 9) * .3); if (t > 1.7) w.hi = 1; } if (d > 14 && !w.arm) w.hi = w.wave = 0; e.commit(w.i); } // a wave for whoever comes up to the stand
}
function standNearby(r) { // who is at the stand beside the player
  const P = STAND.env?.P; let b = null; if (P) for (const w of STAND.use) if (w?.on && Math.abs(w.y - P.y) < 1.2 && standOpen(w, STAND.env)) { const d = Math.min(Math.hypot(w.x - P.x, w.z - P.z), Math.hypot(w.p0[0] - P.x, w.p0[1] - P.z)); if (d < Math.max(r, 2.1)) { r = d; b = w; } }
  if (!b) return null; const p = KICFOLK[b.key]; p.now = ''; p.place = 'standing at the stand with free Qurans, ' + (b.far ? 'on the KNUST campus, ' + STAND.env.where(b.x, b.z) : ['outside, at the front of the centre', 'inside the centre'][+(b.k > 7)]); return { o: b, key: b.key, i: b.i, d: r, h: 1 };
}
function standNear(r) { const q = standNearby(r); return q && { name: KICFOLK[q.key].name, meet: () => STAND.env.meet(q) }; }

/* Nobody walks across in front of somebody in prayer. The place from their feet to where the forehead comes down is closed to the player, who can pass behind them or farther ahead.
   Whoever already stood there when the prayer began may walk out. */
const SALAH = { on: new Set(), free: new Set(), told: -99, x: 0, z: 0 };
function salahNow(more) { // everybody in prayer now: visitors of the day, and those the game adds (N Block, friends)
  const l = more || []; if (DAY.on) for (const v of DAY.l) if (v.on && v.seg?.k === 'salah') l.push({ id: v.key, x: v.x, z: v.z, y: v.y, yaw: v.yaw }); return l;
}
function salahKeep(P, l, T, toast) { // moves the player back out of the closed places; true if it did
  const jump = Math.hypot(P.x - SALAH.x, P.z - SALAH.z) > 2, now = new Set(); let hit = 0;
  for (let k = 0; k < 2; k++) for (const w of l) {
    now.add(w.id); if (Math.abs(P.y - w.y) > 1.6) continue; const c = Math.cos(w.yaw), s = Math.sin(w.yaw), dx = P.x - w.x - s * .8, dz = P.z - w.z - c * .8, a = dx * c - dz * s, b = dx * s + dz * c, u = .62 - Math.abs(a), v = .75 - Math.abs(b); // a: to the side, b: ahead
    if (u <= 0 || v <= 0) SALAH.free.delete(w.id); else if (jump || !SALAH.on.has(w.id) || SALAH.free.has(w.id)) SALAH.free.add(w.id); else { const m = u < v ? u * Math.sign(a) : 0, n = m ? 0 : v * Math.sign(b); P.x += c * m + s * n; P.z += c * n - s * m; hit = 1; }
  }
  SALAH.on = now; SALAH.x = P.x; SALAH.z = P.z; if (hit && T - SALAH.told > 12) { SALAH.told = T; toast('Someone is praying', 'Please walk behind them, not in front.', 4); } return !!hit;
}
