// Map metres -> game metres: the campus middle (map x = 370) sits at the game origin.
const HALF = 1400, OX = 370, solids = [], circles = [], shapes = [], labels = [], batches = {}, parkSpots = [], stops = [];
const G = {}; // filled with useful places (hall forecourts etc.)

/* ---------- geometry batching: everything static with one material becomes one mesh ---------- */
function push(key, geo, mtx) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (mtx) g.applyMatrix4(mtx);
  if (geo.userData.bend) { const a = g.attributes, [P, N, U] = bendG(a.position.array, a.normal.array, a.uv.array); for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n)); }
  g.computeBoundingBox(); const c = g.boundingBox, id = key + '@' + Math.floor((c.min.x + c.max.x) / 560) + '_' + Math.floor((c.min.z + c.max.z) / 560); (batches[id] ||= []).push(g);
}
// Long pieces (walls, hedges, kerbs, fences) are cut where the land bends under them, so none hangs over a dip or sinks into a rise. Bridge decks stay straight.
function layDown(g) {
  const c = g.boundingBox; if (!c || Math.max(c.max.x - c.min.x, c.max.z - c.min.z) < 5 || c.min.y > 14) return g;
  const P = g.attributes.position.array, bad = []; for (let t = 0; t < P.length; t += 9) { let hit = 0; for (let j = 0; j < 3 && !hit; j++) { const a = t + j * 3, b = t + (j + 1) % 3 * 3, x = P[a], z = P[a + 2], X = P[b] - x, Z = P[b + 2] - z; if (X * X + Z * Z < 25) continue; const h0 = hillH(x, z), h1 = hillH(x + X, z + Z), n = X * X + Z * Z > 900 ? 6 : 4; for (let i = 1; i < n; i++) if (Math.abs(h0 + (h1 - h0) * i / n - hillH(x + X * i / n, z + Z * i / n)) > .05) { hit = 1; break; } } bad.push(hit); }
  if (!bad.includes(1)) return g; const N = g.attributes.normal.array, U = g.attributes.uv.array, k = [[], [], []], q = [[], [], []]; bad.forEach((b, t) => { const o = b ? q : k; for (let i = 0; i < 9; i++) { o[0].push(P[t * 9 + i]); o[1].push(N[t * 9 + i]); } for (let i = 0; i < 6; i++) o[2].push(U[t * 6 + i]); });
  const r = bendG(...q), o = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach((n, i) => { const A = k[i].concat(r[i]); o.setAttribute(n, new THREE.Float32BufferAttribute(A, i < 2 ? 3 : 2)); }); g.dispose(); return o;
}
// Paving, lawns and roads that run under a building are cut away inside its walls, so they never lie on top of the floor indoors.
const UNDER = /^(asphalt|forecourt|paver|paverGrey|slab|lawn|kerb|line|concrete|caPave|h7Court|track|spGreen|rcCourt|stFlGrey|hedge)$/;
function* cutFloors() {
  if (typeof places3D === 'undefined') return; const B = places3D.filter(b => b.w && [roomPlan, openPlan, oneRoom].includes(b.gen)).map(b => ({ x: b.S.x, z: b.S.z, c: Math.cos(b.S.rot), s: Math.sin(b.S.rot), hw: b.w / 2 - .2, hd: b.d / 2 - .2, R: Math.hypot(b.w, b.d) / 2 }));
  for (const [id, list] of Object.entries(batches)) if (UNDER.test(id.split('@')[0])) { yield; list.forEach((g, gi) => {
    const k = g.boundingBox; if (!k || k.max.y > (id.startsWith('hedge') ? 1.3 : .3) || k.min.y < -.3) return; const near = B.filter(b => b.x + b.R > k.min.x && b.x - b.R < k.max.x && b.z + b.R > k.min.z && b.z - b.R < k.max.z); if (!near.length) return;
    { const P = g.attributes.position.array; let any = 0; for (let t = 0; t < P.length && !any; t += 9) { const x0 = Math.min(P[t], P[t + 3], P[t + 6]), x1 = Math.max(P[t], P[t + 3], P[t + 6]), z0 = Math.min(P[t + 2], P[t + 5], P[t + 8]), z1 = Math.max(P[t + 2], P[t + 5], P[t + 8]); for (const b of near) if (b.x + b.R > x0 && b.x - b.R < x1 && b.z + b.R > z0 && b.z - b.R < z1) { any = 1; break; } } if (!any) return; }
    const A = ['position', 'normal', 'uv'].map(n => g.attributes[n].array); let hit = 0, polys = []; for (let t = 0; t < A[0].length / 9; t++) polys.push(t); const P = A[0], open = t => typeof t === 'object' ? t : [0, 1, 2].map(j => { const v = t * 3 + j; return [...A[0].slice(v * 3, v * 3 + 3), ...A[1].slice(v * 3, v * 3 + 3), ...A[2].slice(v * 2, v * 2 + 2)]; });
    for (const b of near) { const next = []; for (const raw of polys) {
      if (typeof raw === 'number') { const t = raw * 9; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let j = 0; j < 9; j += 3) { const x = P[t + j] - b.x, z = P[t + j + 2] - b.z, p = x * b.c - z * b.s, q = x * b.s + z * b.c; if (p < x0) x0 = p; if (p > x1) x1 = p; if (q < z0) z0 = q; if (q > z1) z1 = q; } if (x0 > b.hw || x1 < -b.hw || z0 > b.hd || z1 < -b.hd) { next.push(raw); continue; } } const poly = open(raw);
      { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const v of poly) { if (v[0] < x0) x0 = v[0]; if (v[0] > x1) x1 = v[0]; if (v[2] < z0) z0 = v[2]; if (v[2] > z1) z1 = v[2]; } if (b.x + b.R < x0 || b.x - b.R > x1 || b.z + b.R < z0 || b.z - b.R > z1) { next.push(poly); continue; }
        x0 = z0 = 1e9; x1 = z1 = -1e9; for (const v of poly) { const x = v[0] - b.x, z = v[2] - b.z, p = x * b.c - z * b.s, q = x * b.s + z * b.c; if (p < x0) x0 = p; if (p > x1) x1 = p; if (q < z0) z0 = q; if (q > z1) z1 = q; } if (x0 > b.hw || x1 < -b.hw || z0 > b.hd || z1 < -b.hd) { next.push(poly); continue; } }
      let rest = poly; const out = [], loc = v => { const x = v[0] - b.x, z = v[2] - b.z; return [x * b.c - z * b.s, x * b.s + z * b.c]; };
      for (const f of [v => loc(v)[0] - b.hw, v => -loc(v)[0] - b.hw, v => loc(v)[1] - b.hd, v => -loc(v)[1] - b.hd]) { const o = [], i = []; for (let j = 0; j < rest.length; j++) { const p = rest[j], q = rest[(j + 1) % rest.length], u = f(p), w = f(q); (u > 0 ? o : i).push(p); if (u > 0 !== w > 0) { const m = p.map((e, n) => e + (q[n] - e) * u / (u - w)); o.push(m); i.push(m); } } if (o.length > 2) out.push(o); rest = i; if (rest.length < 3) break; }
      if (rest.length > 2) { hit = 1; next.push(...out); } else next.push(poly); } polys = next; }
    if (!hit) return; const T = [[], [], []]; for (const q of polys) for (let p = open(q), j = 1; j < p.length - 1; j++) for (const v of [p[0], p[j], p[j + 1]]) { T[0].push(v[0], v[1], v[2]); T[1].push(v[3], v[4], v[5]); T[2].push(v[6], v[7]); }
    const n = new THREE.BufferGeometry(); ['position', 'normal', 'uv'].forEach((a, i) => n.setAttribute(a, new THREE.Float32BufferAttribute(T[i], i < 2 ? 3 : 2))); n.boundingBox = k; g.dispose(); list[gi] = n;
  }); }
}
const still = m => { m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; return m; }; // it never moves, so its place is not worked out again for every picture
function flush(scene) { for (const _ of flushing(scene)); }
function* flushing(scene) {
  yield* cutFloors();
  for (const [bk, list0] of Object.entries(batches)) { yield;
    const key = bk.split('@')[0], list = /^jf/.test(key) ? list0 : list0.map(g => key.startsWith('mb') && onMecca(g.boundingBox.min.x, g.boundingBox.min.z, 40) ? g : layDown(g)); let n = 0, big = 0; for (const g of list0) if (g.boundingBox) big = Math.max(big, g.boundingBox.min.distanceTo(g.boundingBox.max)); for (const g of list) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
    for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); }
    const b = new THREE.BufferGeometry();
    b.setAttribute('position', new THREE.BufferAttribute(P, 3)); b.setAttribute('normal', new THREE.BufferAttribute(N, 3)); b.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    const m = new THREE.Mesh(b, M[key].mat); m.receiveShadow = true; m.userData.big = big || 1e3; // the largest single part: parts too small to be seen from far away are left out there (cullFar in game.js)
    m.castShadow = !/^(asphalt|forecourt|paver|paverGrey|slab|lawn|kerb|line|water|pond|mud)$/.test(key); scene.add(still(m)); delete batches[bk];
  }
}
function boxGeo(key, w, h, d, seg) {
  const g = seg && Math.max(w, d) > seg * 1.5 ? new THREE.PlaneGeometry(w, d, Math.ceil(w / seg), Math.ceil(d / seg)).rotateX(-Math.PI / 2).translate(0, h / 2, 0) : new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, m = M[key], t = m.tile;
  if (t) for (let f = 0; f < 6; f++) {
    let u = (f < 2 ? d : w) / t[0], v = (f === 2 || f === 3 ? d : h) / t[1];
    if (m.fit) { u = Math.max(.25, Math.round(u * 4) / 4); v = Math.max(.5, Math.round(v * 2) / 2); }
    if (g.type === 'PlaneGeometry') { if (f === 2) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v); continue; }
    for (let i = f * 4; i < f * 4 + 4; i++) uv.setXY(i, uv.getX(i) * u, uv.getY(i) * v);
  }
  return g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1);

/* A site is a local frame: +z is the front of the building */
// Whole plots (buildings with their yards) were drawn a few metres off. They move onto the mapped outlines here: x from, x to, z from, z to, dx, dz.
const PLOTS = [[-60, 110, 935, 1045, -6.5, -2], [690, 800, 1035, 1135, -5, -7.5], [640, 730, 951, 992, -6.5, -5.5], [955, 1058, 980, 1040, -6, -5.5], [-10, 82, -350, -262, -6.5, -8.5], [925, 985, 1215, 1300, -5.5, -7.5], [120, 163, -505, -458, -9, -8],
  [885, 985, -20, 70, -9, -3.5], [912, 958, 868, 912, -8, -1], [862, 908, 825, 867, -6.5, -3], [1095, 1142, 512, 562, -7, -5], [704, 736, 386, 456, -6, -5.5], [608, 668, 440, 490, -5, -3],
  [77, 85, 830, 838, -8, 5], [122, 130, 818, 826, 8, -5], [167, 175, 766, 774, -12, 4], [164, 172, 803, 811, -8, -2]];
let plotsOn = true; // off while buildings are placed straight from the map
const plotOf = (x, z) => plotsOn && PLOTS.find(p => x >= p[0] && x <= p[1] && z >= p[2] && z <= p[3]);
const site = (x, z, rot = 0) => { const p = plotOf(x, z); return p ? siteG(x + p[4] - OX, z + p[5], rot) : siteG(x - OX, z, rot); };
const TREAD = {}, TC = 16;
/* One place where the ground really falls away: the Islamic Centre stands on a bank, its front level with the car park and its basement open to the lawns behind.
   PIT holds the rectangle in the building's own frame; pitH gives the drop below the usual ground, 0 outside it. */
const PIT = { on: 0 }, PIT2 = { on: 0 }, PITS = [PIT, PIT2]; // PITS also takes the yards of the Chemistry block (chem.js); the second one: the court below the chequered front of the Library Mall
function pitH(x, z) { for (const p of PITS) { if (!p.on) continue; const a = x - p.x, b = z - p.z; if (a * a + b * b < p.R2) return p.f(a * p.c - b * p.s, a * p.s + b * p.c); } return 0; }
const pitMask = v => PITS.map(PIT => PIT.on ? `{vec2 pq=${v}-vec2(${PIT.x.toFixed(3)},${PIT.z.toFixed(3)});pq=vec2(pq.x*${PIT.c.toFixed(6)}-pq.y*${PIT.s.toFixed(6)},pq.x*${PIT.s.toFixed(6)}+pq.y*${PIT.c.toFixed(6)});if(pq.x>${(PIT.x0 + .3).toFixed(3)}&&pq.x<${(PIT.x1 - .3).toFixed(3)}&&pq.y>${(PIT.z0 + .3).toFixed(3)}&&pq.y<${(PIT.z1 - .3).toFixed(3)})discard;}` : '').join('');
/* everything outside that could be a seat or a backrest, by place; seatNear in interiors.js decides which of it can be sat on */
const SEATG = {}, SC = 8; function seatBox(o) { const R = o.R || Math.hypot(o.w, o.d) / 2; for (let i = Math.floor((o.x - R) / SC); i <= Math.floor((o.x + R) / SC); i++) for (let j = Math.floor((o.z - R) / SC); j <= Math.floor((o.z + R) / SC); j++) (SEATG[i + '_' + j] ||= []).push(o); }
function seatGeo(key, g, X, y, Z, r) { const q = g.parameters; if (!q) return; if (g.type === 'BoxGeometry') { if (q.height > .02 && Math.max(q.width, q.depth) >= .3) { const b = (g.boundingBox || (g.computeBoundingBox(), g.boundingBox)), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, c = Math.cos(r), s = Math.sin(r); seatBox({ k: key, x: X + cx * c + cz * s, z: Z - cx * s + cz * c, r, w: b.max.x - b.min.x, d: b.max.z - b.min.z, y0: y + b.min.y, y1: y + b.max.y }); } } else if (g.type === 'CylinderGeometry' && q.radiusTop >= .14 && q.radiusTop < 4) seatBox(q.radiusTop < .6 ? { k: key, x: X, z: Z, r, w: q.radiusTop * 1.8, d: q.radiusTop * 1.8, y0: y - q.height / 2, y1: y + q.height / 2, round: 1 } : { k: key, x: X, z: Z, R: q.radiusTop, y0: y - q.height / 2, y1: y + q.height / 2 }); }
function tread(x, z, hw, hd, r, top, arc) { const t = arc ? { x, z, r: hw, top, f: arc[0], a: arc[1] } : { x, z, hw, hd, c: Math.cos(r), s: Math.sin(r), top }, R = arc ? hw : Math.hypot(hw, hd); for (let i = Math.floor((x - R) / TC); i <= Math.floor((x + R) / TC); i++) for (let j = Math.floor((z - R) / TC); j <= Math.floor((z + R) / TC); j++) (TREAD[i + '_' + j] ||= []).push(t); }
function treadAt(x, z, y, reach = .56) { const l = TREAD[Math.floor(x / TC) + '_' + Math.floor(z / TC)]; let g = -9; if (l) for (const t of l) { if (t.top > y + reach || t.top <= g) continue; const dx = x - t.x, dz = z - t.z; if (t.r) { if (dx * dx + dz * dz > t.r * t.r) continue; if (t.a < 3.1) { let q = Math.atan2(dx, dz) - t.f; q = Math.atan2(Math.sin(q), Math.cos(q)); if (Math.abs(q) > t.a) continue; } } else if (Math.abs(dx * t.c - dz * t.s) > t.hw + .06 || Math.abs(dx * t.s + dz * t.c) > t.hd + .06) continue; g = t.top; } return g; }
const NOSTEP = /hedge|hTree|glass|Glass|mesh|dark|steel|line|bougain/;
// Two pavings at nearly the same height flicker through each other. A new one is laid at least 12 mm above or below every paving it overlaps.
const LAYERS = {};
function layerY(x, z, w, d, r, y) {
  if (y > .06 && y < .072) y = y > .066 ? .072 : .06; if (w * d < .3) return y; const c = Math.cos(r), s = Math.sin(r), ex = Math.abs(c) * w / 2 + Math.abs(s) * d / 2, ez = Math.abs(s) * w / 2 + Math.abs(c) * d / 2, me = { x, z, w, d, c, s, y }, near = new Set(), cells = [];
  for (let i = Math.floor((x - ex) / 40); i <= (x + ex) / 40; i++) for (let j = Math.floor((z - ez) / 40); j <= (z + ez) / 40; j++) { const L = LAYERS[i + '_' + j] ||= []; cells.push(L); for (const o of L) near.add(o); }
  const inside = (a, b) => { for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) { const u = i / 2.04 * a.w / 2, v = j / 2.04 * a.d / 2, p = a.x + u * a.c + v * a.s - b.x, q = a.z - u * a.s + v * a.c - b.z; if (Math.abs(p * b.c - q * b.s) < b.w / 2 && Math.abs(p * b.s + q * b.c) < b.d / 2) return true; } return false; };
  const L = [...near].filter(o => Math.abs(o.y - y) < .08 && (inside(me, o) || inside(o, me))).sort((a, b) => a.y - b.y); for (const o of L) if (Math.abs(o.y - me.y) < .0115) me.y = y < o.y - .001 && me.y <= y ? o.y - .012 : o.y + .012;
  const ROAD = roadLevels.near; if (ROAD) { const ys = new Set(), R = 6; for (let i = Math.floor((x - ex) / 8); i <= (x + ex) / 8; i++) for (let j = Math.floor((z - ez) / 8); j <= (z + ez) / 8; j++) for (const o of ROAD[i + '_' + j] || []) ys.add(o.y0); if (ys.size && ys.size < R) { const bad = v => [...ys].some(q => Math.abs(q - v) < .0035); if (bad(me.y)) for (const e of [.004, -.004, .0055, -.0055, .007]) if (!bad(me.y + e)) { me.y += e; break; } } }
  for (const c of cells) c.push(me); return me.y;
}
// Roads that meet get different heights, 7 to 9 mm apart, so that crossings do not flicker
function roadLevels() {
  const cell = {}, KIND = { main: [.127, .135, .143, .151, .159], lane: [.1, .108, .116], osm: [.079, .086, .093], foot: [.0785, .0855, .0925, .0995] };
  for (const r of Object.values(roads)) { const k = r.osm ? r.foot ? 'foot' : 'osm' : r.lane ? 'lane' : 'main', met = new Map(), mine = new Set(); for (const p of r.pts) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const id = (Math.floor(p.x / 8) + a) + '_' + (Math.floor(p.z / 8) + b); for (const o of cell[id] || []) met.set(o, (met.get(o) || 0) + (a || b ? 1 : 4)); if (!a && !b) mine.add(id); }
    let best = 0, c = 1e9; KIND[k].forEach((y, i) => { let n = 0; for (const [o, m] of met) if (Math.abs(o.y0 - y) < .005) n += m; if (n < c) { c = n; best = i; } }); r.y0 = KIND[k][best]; for (const id of mine) (cell[id] ||= []).push(r); }
  roadLevels.near = cell;
}
function siteG(x, z, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const S = {
    x, z, rot, w: (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c],
    put(key, geo, lx, y, lz, ry = 0, rx = 0, rz = 0) {
      const [X, Z] = S.w(lx, lz); _q.setFromEuler(_e.set(rx, ry, rz)); _q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot));
      push(key, geo, new THREE.Matrix4().compose(new THREE.Vector3(X, y, Z), _q, _s)); if (Math.abs(rx) < .35 && !rz) seatGeo(key, geo, X, y, Z, rot + ry);
    },
    // box standing on height y0
    box(key, w, h, d, lx, y0, lz, ry = 0, hard = false) {
      S.put(key, boxGeo(key, w, h, d), lx, y0 + h / 2, lz, ry); const step = Math.min(w, d) >= .28 && w * d > .25 && !NOSTEP.test(key); if (step) { const [X, Z] = S.w(lx, lz); tread(X, Z, w / 2, d / 2, rot + ry, y0 + h); }
      if (hard) { S.hard(w, d, lx, lz, ry, y0 + h); const o = solids[solids.length - 1]; if (y0 > 1) o.y0 = y0; if (step) o.step = 1; }
    },
    hard(w, d, lx, lz, ry = 0, h = 4) { const [X, Z] = S.w(lx, lz), r = rot + ry; solids.push({ x: X, z: Z, hw: w / 2, hd: d / 2, c: Math.cos(r), s: Math.sin(r), h }); shapes.push({ cls: 3, x: X, z: Z, w, d, r }); },
    ground(key, w, d, lx, lz, y = .05, ry = 0, cls = 2) { { const [X, Z] = S.w(lx, lz); y = layerY(X, Z, w, d, rot + ry, y); } const g = boxGeo(key, w, .1, d); if (Math.max(w, d) > 2.5) g.userData.bend = 1; S.put(key, g, lx, y - .05, lz, ry); const [X, Z] = S.w(lx, lz); shapes.push({ cls, x: X, z: Z, w, d, r: rot + ry }); },
    cyl(key, r1, r2, h, lx, y0, lz, seg = 12) { const g = new THREE.CylinderGeometry(r1, r2, h, seg); if (key === 'kerb') { const u = g.attributes.uv, n = Math.round(r2 * Math.PI); for (let i = 0; i < u.count; i++) u.setX(i, i < (seg + 1) * 2 ? u.getX(i) * n : .1); } S.put(key, g, lx, y0 + h / 2, lz); if (r1 >= .7 && !NOSTEP.test(key)) { const [X, Z] = S.w(lx, lz); tread(X, Z, r1, 0, 0, y0 + h, [0, 4]); } },
    photo(key, w, h, lx, y0, lz, ry = 0) { S.put('p_' + key, new THREE.PlaneGeometry(w, h), lx, y0 + h / 2, lz, ry); },
    sign(text, bg, fg, w, h, lx, y, lz, ry = 0, sub) {
      const k = 'sign' + labels.length + '_' + Object.keys(M).length;
      M[k] = { mat: new THREE.MeshStandardMaterial({ map: signTexture(text, bg, fg, w, h, sub), roughness: .7 }), tile: null };
      S.put(k, new THREE.PlaneGeometry(w, h), lx, y, lz, ry); S.put('dark', new THREE.BoxGeometry(w + .1, h + .1, .12), lx - Math.sin(ry) * .08, y, lz - Math.cos(ry) * .08, ry);
    },
    label(t, lx = 0, lz = 0, big = 1) { const [X, Z] = S.w(lx, lz); labels.push({ t, x: X, z: Z, big }); }
  };
  return S;
}

/* ---------- roads ---------- */
// Roundabouts: Main Gate, Conti, Prempeh II Link, Commercial Area east and west
const RB = [[437, -826, 17], [403.1, -125.3, 20], [402.2, 260.9, 16], [-138.7, -485.7, 15], [-273.4, -548.2, 13]].map(([x, z, r]) => ({ x: x - OX, z, r }));
const roads = { // centre lines traced from the Google road map of campus, in map metres; l* are the smaller lanes
  gate: { w: 16, p: [[382, -988], [388, -970], [398, -946], [406, -928], [415.2, -901], [423.7, -874.1], [427.4, -858], [427.8, -842], [424, -827]] },
  ahemfo: { w: 11, plain: 1, edge: 1, mid: 4, ax: 'z', walk: [], p: [[424, -827], [421.6, -821.1], [423.2, -817.2], [449.8, -802.9], [455.9, -776], [489.7, -676], [499.7, -666.7], [500.1, -633], [504.7, -623.9], [508.6, -601], [524.3, -559], [530.9, -520.4], [532.7, -490.3], [530.5, -446.6], [517.8, -406.4], [510.9, -389.3], [491.2, -358.4], [464.4, -322.1], [442.2, -291.5], [422.4, -259.7], [414.4, -243.2], [408.3, -228.5], [404.7, -215.4], [401.3, -194.6], [401.2, -180.1], [400.6, -162.8], [401, -145], [392, -134], [390, -122], [397, -112], [400, -97.2], [400.5, -19.3], [400.7, 58.4], [401.2, 148.7], [402, 224], [402, 241], [395, 250]] },
  andrews: { w: 9, p: [[424, -827], [417, -818], [345, -798], [315, -797.6], [296, -791.4], [250, -750.6], [243.9, -751.3], [237.8, -761], [221, -757.8], [181, -743.7], [126.2, -719.6], [89, -691.7], [75.3, -685.4], [36.2, -649], [15, -625], [3.4, -616.4], [-2.6, -607.9], [-44.4, -574.2], [-86.6, -525.6], [-112.6, -500.9], [-123, -496.3], [-139, -498]] },
  ayeduase: { w: 10, plain: 1, edge: 1, mid: 2, ax: 'x', walk: [[-1, -68, 72, 'walkG', 3.2], [1, 112, 196, 'slabW', 1.7, 0, 1], [1, 226, 374, 'walkG', 2.2], [1, 374, 437], [-1, 397, 437], [1, 818, 1199], [-1, 818, 1166]], bay: [[-1, 992, 1032, 3.4]], p: [[-139, -498], [-126.6, -494.6], [-123.2, -470], [-100.3, -450.4], [-63.4, -419.4], [-29.4, -391.1], [28.6, -345.8], [103.1, -287.5], [143.6, -249.7], [187.6, -209.4], [221.5, -176.7], [260.7, -145.8], [268, -140.5], [276.4, -136.1], [284.1, -132.7], [294, -130.7], [321.3, -128.3], [353.6, -127.5], [375, -126.9], [402, -111.7], [410, -115], [420.1, -124.3], [446.8, -126.6], [493.7, -125.1], [537.9, -117.7], [585, -97.1], [700, -36.3], [814.8, 24.4], [875.9, 57.5], [993.7, 120.4], [1111.5, 183.2], [1137.4, 194.6], [1163.7, 201.3], [1171.3, 202.4], [1199, 228]] },
  prempeh: { w: 22, med: 1, p: [[244, 260], [249, 255], [383, 254], [395, 250]] },
  duncanson: { w: 9, plain: 1, edge: 1, mid: 1, ax: 'x', walk: [[1, 432, 1130], [-1, 432, 1130]], gutter: [432, 800], p: [[395, 250], [406, 245.9], [421, 259.1], [428, 261], [511, 260], [591, 259.8], [675, 259.1], [707, 261.4], [725, 265.5], [744.3, 271.3], [789.4, 286.7], [812.5, 291.5], [850.6, 291], [926.7, 288.5], [980.5, 286.2], [1034, 283.8], [1064, 283.2], [1097, 281.8], [1109, 281.2], [1121, 273.5]] },
  obeng: { w: 9, plain: 1, edge: 284, mid: 3, ax: 'z', walk: [[1, 30, 1021], [-1, 30, 257], [-1, 298, 446]], drain: [[1, 30, 262], [-1, 30, 262], [-1, 312, 444]], bay: [[1, 304, 349, 6.2]], p: [[814.8, 24.4], [808.8, 38], [788.7, 100.7], [782.8, 130.3], [779.5, 178.9], [778.9, 235], [782.5, 257.4], [789.4, 286.7], [782.4, 309.1], [772, 344], [759.3, 398], [760.5, 444.6], [760.3, 464.2], [761.8, 504], [765.3, 548.2], [781.9, 642.5], [795.4, 706.5], [819.9, 860.1], [829, 917.4], [853.1, 1103.5], [868.2, 1220.2], [875.4, 1283.7], [882.6, 1343.8], [883, 1385]] }, // plain, edge, mid, walk, gutter, drain: what the street pictures show, see collegeRoad()
  ring: { w: 8, p: [[395, 250], [385, 257.1], [390, 267.9], [400.5, 279], [400.7, 297.8], [400.9, 315.6], [400.4, 346.1], [399.5, 375.1], [396.6, 385.3], [382, 427.7], [359.9, 491.9], [337, 557.5], [315.7, 618.9], [295.6, 673.2], [279.7, 701.1], [262.2, 729.8], [231.1, 771], [207, 796.7], [184.5, 817], [153.7, 842.8], [124.8, 867.2], [88, 888.2], [38.3, 916.8], [14.7, 924.1], [-8, 931.1], [-43.4, 936], [-60, 935]] },
  indece: { w: 7, plain: 1, ax: 'z', walk: [[1, 14, 246, 'walkG', 2, 2], [-1, 14, 246, 'slabW', 2.5]], p: [[221.5, -176.7], [213.4, -162], [209.1, -153.8], [207.6, -147.7], [206.1, -136.1], [206.6, -52.2], [206.9, -6.4], [209, -2], [230.9, -1.7], [236.8, 2], [238.6, 9.1], [239.3, 21.6], [239.8, 65.4], [241.3, 171.7], [243.1, 240.3], [244, 267.1], [243.2, 315.5], [242.9, 339.5]] },
  republic: { w: 7, plain: 1, walk: [], p: [[-54, -82.3], [-30.5, -66.5], [-5.7, -46.9], [8, -32.9], [15.7, -26.1], [24.5, -24], [66, -26.2], [68, -22], [68.2, -3.5], [70, -1.6]] },
  siriboe: { w: 7, plain: 1, ax: 'x', walk: [[1, 78, 200, 'walkG', 2.8, 1], [-1, 78, 200, 'slabW', 2, 1]], p: [[70, -1.6], [106.9, -1.9], [209, -2]] }, // Otuo Siriboe II Link, past the parade ground
  ucres: { w: 6, lane: 1, p: [[-96.9, 533], [-56.2, 547], [-11.4, 548.6], [27.9, 549.5], [68.2, 546.9], [94.9, 545.2], [116.3, 540.9], [127.4, 535.8]] }, // University Crescent
  afdrive: { w: 5, lane: 1, p: [[43.4, -241.3], [20.4, -258.2], [3.2, -273.5], [-8.1, -287.1], [-23.4, -306.2], [-33.5, -317], [-39.6, -331], [-40.2, -344], [-40.6, -356.3]] }, // Africa Hall Driveway
  queens: { w: 8, plain: 1, ax: 'z', lane1: [1, 1.5], hump: [104], walk: [[-1, 4, 334, 'walkG', 2.4]], p: [[70, -1.6], [70.7, 31.7], [71.3, 61.8], [71.1, 98.8], [72.2, 177.5], [73.6, 329.2], [73.6, 340.1]] },
  asuogya: { w: 6, plain: 1, walk: [], p: [[103.1, -287.5], [68.2, -263.2], [52.7, -250.5], [43.4, -241.3], [27.9, -219.4], [1.1, -184.9], [-12.6, -166.5], [-30.9, -138.2], [-47.9, -105.6], [-54, -82.3], [-59.3, -56], [-61.1, -22.8], [-60.3, 28.3], [-58.9, 120.9], [-58.1, 178.4], [-59.9, 288.3], [-56.3, 331], [-55.4, 341.3]] },
  baffour: { w: 7, plain: 1, ax: 'x', hump: [138], walk: [], p: [[-378.7, 375.9], [-358.1, 377.7], [-336.4, 377.9], [-302, 375.7], [-258.9, 370.1], [-229.5, 364.5], [-158.6, 351.5], [-122.8, 346.8], [-89.4, 344.8], [-55.4, 341.3], [-26.1, 339.4], [73.6, 340.1], [204.8, 340.9], [242.9, 339.5]] },
  brunei: { w: 7, plain: 1, ax: 'z', walk: [[-1, 345, 500, 'slabW', 2]], p: [[242.9, 339.5], [242.7, 355.6], [242.8, 382.2], [241.5, 387], [221, 428.3], [197.4, 460.9], [176.6, 486.4], [155.2, 507.4], [127.4, 535.8], [116.4, 570.6], [110, 623.6], [104, 684.1], [92.6, 715.3], [76.8, 737.9], [-6.5, 799.6], [-15.7, 804.9], [-23.7, 807.2], [-32.9, 804.3], [-99.9, 773.8], [-130, 762], [-142, 756], [-155, 750]] },
  brulink: { w: 6, plain: 1, walk: [], p: [[104, 684.1], [138.6, 722], [157.4, 739.7], [179.2, 754.4], [194.4, 762.1], [211.9, 767.9], [231.1, 771]] },
  buroburo: { w: 6, p: [[-139, -498], [-152.1, -491.6], [-151.8, -475], [-163.3, -465.6], [-167.7, -456.7], [-195, -454.9], [-235, -421.3], [-252, -390], [-268.7, -337], [-282.7, -319], [-283.7, -286], [-307.2, -260], [-316.3, -240], [-329, -167], [-334.3, -40], [-346, -27.1], [-361, -25.9], [-365.2, -22.9], [-384, 40], [-386, 85], [-384, 145], [-381, 163], [-384.2, 189], [-380, 217], [-374.9, 376], [-370, 380], [-336, 379]] },
  market: { w: 8, p: [[-139, -498], [-157, -491.8], [-176, -494.7], [-210, -507.9], [-257, -533.6], [-263.6, -541], [-264, -553], [-256.6, -565], [-252.7, -581], [-237, -596.7], [-228, -599], [-182, -590.2], [-123, -595], [-97, -591.9], [-81, -593.2], [-44, -575.7], [-36.1, -579], [-13, -600]] },
  chapel: { w: 6, plain: 1, walk: [], p: [[241, -759], [243.9, -751.3], [274.7, -719], [280.9, -707.3], [294.4, -702.9], [294.7, -694], [302.7, -674], [313, -555], [311.1, -535.7], [306.4, -512.3], [302, -500.9], [275.2, -429.5], [272.3, -419], [273.2, -406.3], [285.3, -351.7], [286.4, -338.9], [283.9, -323.6], [275.6, -305.8], [253.6, -289.1], [222.5, -280.2], [213, -259.4], [205, -249.4], [203.6, -235.9], [207, -221.3], [199.7, -205.5], [197.1, -200.3]] },
  darko: { w: 6, plain: 1, walk: [], p: [[779.5, 178.9], [852.8, 180.1], [881, 181], [898.6, 181.4], [905, 185.4], [912.6, 194.8], [918.9, 222.7], [923, 250], [926.7, 281.2], [927.5, 288.5]] },
  boateng: { w: 5, plain: 1, walk: [], p: [[103.1, -287.5], [103.7, -313.5], [102.4, -324.2], [100.1, -373.6], [98.9, -377.7], [86.4, -400], [58.2, -431.1], [19.8, -469.1], [1.1, -487.1], [-8.9, -496.8], [-19.6, -505.1], [-57.6, -517.6], [-91.7, -524.8]] },
  l0: { w: 5, lane: 1, p: [[838, -966], [844, -972], [845, -977], [860.8, -991.2]] },
  l1: { w: 5, lane: 1, p: [[930, -976], [908, -984], [904.3, -991.4]] },
  l2: { w: 5, lane: 1, p: [[509, -948], [510, -971], [506.4, -991]] },
  l3: { w: 5, lane: 1, p: [[75.4, -992], [103, -977], [112, -991], [146, -990]] },
  l4: { w: 5, lane: 1, p: [[-193, -984], [-250, -991], [-300, -992], [-307, -984], [-310, -975], [-313, -926]] },
  l5: { w: 5, lane: 1, p: [[1145, -989], [1147, -974], [1152, -961], [1152, -952], [1157, -939], [1162, -898]] },
  l6: { w: 5, lane: 1, p: [[448, -991], [440, -977], [431, -967], [423, -945], [421, -927], [412, -919]] },
  l7: { w: 5, lane: 1, p: [[395, -956], [386, -955], [382, -957], [359, -978], [342, -988]] },
  l8: { w: 5, lane: 1, p: [[789, -986], [816, -971], [827, -971], [838, -966]] },
  l9: { w: 5, lane: 1, p: [[-100, -956], [-102, -965], [-106, -969], [-121, -976], [-167, -983], [-193, -984]] },
  l10: { w: 5, lane: 1, p: [[-374, -986], [-375, -948], [-378, -928]] },
  l11: { w: 5, lane: 1, p: [[-130, -906], [-190, -936], [-190, -940], [-195, -946], [-193, -984]] },
  l12: { w: 5, lane: 1, p: [[930, -976], [946, -978], [961, -972], [977, -969]] },
  l13: { w: 5, lane: 1, p: [[930, -936], [930, -976]] },
  l14: { w: 5, lane: 1, p: [[1361.5, -893.5], [1256, -897], [1250, -900], [1246, -920], [1233, -956]] },
  l16: { w: 5, lane: 1, p: [[764, -939], [754, -912], [754, -892], [760, -862]] },
  l17: { w: 5, lane: 1, p: [[1031, -889], [1031, -912], [1026, -926], [1014, -935], [990, -935]] },
  l18: { w: 5, lane: 1, p: [[872, -933], [927, -934], [930, -936]] },
  l19: { w: 5, lane: 1, p: [[870, -890], [848, -887], [840, -883], [828, -884], [829, -915], [834, -935]] },
  l20: { w: 5, lane: 1, p: [[951, -934], [952, -921], [949, -888]] },
  l21: { w: 5, lane: 1, p: [[993, -888], [994, -905], [989, -936]] },
  l22: { w: 5, lane: 1, p: [[1095, -894], [1090, -936]] },
  l23: { w: 5, lane: 1, p: [[870, -890], [874, -916], [872, -933]] },
  l24: { w: 5, lane: 1, p: [[-313, -926], [-378, -928]] },
  l25: { w: 5, lane: 1, p: [[-378, -928], [-380, -924], [-382, -877], [-386, -858], [-389, -812]] },
  l26: { w: 5, lane: 1, p: [[-313, -926], [-285, -922], [-266, -914], [-225, -887], [-208, -873]] },
  l27: { w: 5, lane: 1, p: [[-512, -818], [-513, -834], [-508, -859], [-505, -913]] },
  l28: { w: 5, lane: 1, p: [[-174, -833], [-170, -847], [-155, -859], [-131, -898], [-130, -906]] },
  hosp: { w: 8, lane: 1, p: [[-41.4, -903.5], [-21.1, -936.8], [-2.9, -962.4], [12.8, -988], [15.5, -999]] }, // the road past the hospital, from the satellite view
  laundry: { w: 6, lane: 1, p: [[77, -687], [60, -696], [50, -710], [30, -732], [2, -748], [-30, -772], [-54, -791], [-78, -806], [-100, -822]] }, // Old Laundry Road
  opoku: { w: 5, lane: 1, p: [[3, -612], [44.1, -601.2], [82.6, -578], [124.8, -546.3], [127.1, -539.7], [128, -532.6], [127, -518.6], [98.8, -475.3], [80.4, -452.9], [58.2, -431.1]] }, // J.A. Opoku Link
  manyo: { w: 5, lane: 1, p: [[2, -608], [14, -580], [6, -552], [-12, -524], [-28, -509], [-54, -520], [-84, -527]] }, // Manyo Plange Link
  brunw: { w: 6, lane: 1, p: [[-150, 700], [-153, 730], [-155, 750], [-159, 790], [-166, 850], [-169, 900], [-165, 928], [-100, 933], [-60, 935]] }, // back road behind the Brunei pitch
  recy: { w: 6, lane: 1, dirt: 1, p: [[-97, 933], [-102, 960], [-114, 990], [-118, 1040], [-106, 1085], [-90, 1125], [-76, 1168]] }, // road down to the Recycling Department
  artrd: { w: 7, lane: 1, p: [[841, 1007], [875, 998], [905, 992], [958, 982], [1012, 973], [1058, 965], [1082, 992]] },
  hatch: { w: 5, lane: 1, p: [[1672, -188], [1668, -215], [1663, -250], [1656, -285], [1645, -313], [1620, -318], [1597, -326], [1583, -350], [1576, -386]] }, // farm track, Animal Science
  farm: { w: 4, lane: 1, p: [[1650, -308], [1680, -319], [1712, -320], [1752, -319]] },
  water: { w: 7, lane: 1, p: [[866, 1217], [905, 1213], [940, 1211], [998, 1206], [1040, 1203]] },
  amono: { w: 5, lane: 1, p: [[640, -462], [641, -500], [648, -540], [653, -580], [662, -606], [668, -618]] },
  hospS: { w: 6, lane: 1, p: [[-17, -939.4], [2, -927.5], [36, -906.8], [62, -891]] },
  l29: { w: 5, lane: 1, p: [[-42, -904], [-47, -890], [-63, -868], [-66, -856]] },
  l30: { w: 5, lane: 1, p: [[1162, -898], [1154, -895], [1095, -894]] },
  l31: { w: 5, lane: 1, p: [[1031, -889], [1034, -887], [1093, -891], [1095, -894]] },
  l32: { w: 5, lane: 1, p: [[870, -890], [905, -887], [949, -888]] },
  l33: { w: 5, lane: 1, p: [[993, -888], [990, -886], [951, -886], [949, -888]] },
  l34: { w: 5, lane: 1, p: [[-589, -825], [-583, -878]] },
  l35: { w: 5, lane: 1, p: [[698, -842], [716, -844], [746, -854], [754, -854], [759, -858], [760, -862]] },
  l36: { w: 5, lane: 1, p: [[-66, -856], [-76, -847], [-79, -839], [-94, -817], [-95, -811]] },
  l37: { w: 5, lane: 1, p: [[657, -835], [681, -839], [696, -839], [698, -842]] },
  l38: { w: 5, lane: 1, p: [[628, -833], [563, -833], [514, -836], [466, -835]] },
  l39: { w: 5, lane: 1, p: [[658, -817], [635, -816], [630, -820], [631, -829], [628, -833]] },
  l40: { w: 5, lane: 1, p: [[-266, -777], [-247, -807], [-247, -816], [-250, -824]] },
  l41: { w: 5, lane: 1, p: [[-185, -819], [-200, -800], [-205, -788], [-219, -769], [-220, -763]] },
  l42: { w: 5, lane: 1, p: [[658, -817], [659, -782], [658, -777], [654, -775]] },
  l43: { w: 5, lane: 1, p: [[-394, -808], [-448, -810]] },
  l44: { w: 5, lane: 1, p: [[-95, -811], [-102, -805], [-108, -792], [-114, -788], [-118.2, -781.1]] },
  l46: { w: 5, lane: 1, p: [[-144.8, -737.9], [-166, -709], [-169, -701]] },
  l47: { w: 5, lane: 1, p: [[-69, -795.5], [-95, -811]] },
  l48: { w: 5, lane: 1, p: [[-372, -808], [-364, -808], [-347, -801], [-331, -782], [-324, -780], [-307, -766], [-280, -754], [-277, -748]] },
  l49: { w: 5, lane: 1, p: [[-564, -738], [-622, -743.8]] },
  l50: { w: 5, lane: 1, p: [[-564, -738], [-550, -739], [-547, -737], [-489, -735]] },
  l51: { w: 5, lane: 1, p: [[-542, -632], [-521, -653], [-502, -682], [-497, -706], [-493, -712], [-493, -720], [-489, -727], [-489, -735]] },
  l52: { w: 5, lane: 1, p: [[-268, -692], [-260, -698], [-260, -702], [-254, -709], [-253, -716], [-246, -722], [-245, -729]] },
  l53: { w: 5, lane: 1, p: [[276, -720], [282, -725], [293, -722], [341, -723]] },
  l55: { w: 5, lane: 1, p: [[6, -671], [-21, -688], [-26, -689], [-27, -695]] },
  l56: { w: 5, lane: 1, p: [[630.2, -670.8], [631, -650], [614, -631]] },
  l57: { w: 5, lane: 1, p: [[-192, -681], [-216, -664], [-235, -641], [-237, -634], [-235, -600]] },
  l58: { w: 5, lane: 1, p: [[-349, -637], [-357, -637], [-401, -669], [-410, -673]] },
  l59: { w: 5, lane: 1, p: [[-410, -673], [-418, -656], [-424, -649], [-426, -641], [-443, -614], [-459, -597], [-499, -565]] },
  l60: { w: 5, lane: 1, p: [[603, -629], [584, -632], [541, -657], [511, -666], [508, -669], [492, -671]] },
  l61: { w: 5, lane: 1, p: [[-65, -636], [-69, -631], [-73, -592]] },
  l62: { w: 5, lane: 1, p: [[-206, -616], [-189, -616], [-182, -613], [-180, -591]] },
  l64: { w: 5, lane: 1, p: [[40, -607], [62, -590], [69, -587], [88, -569]] },
  l65: { w: 5, lane: 1, p: [[657, -586], [599, -602]] },
  l66: { w: 5, lane: 1, p: [[657, -586], [658, -575], [654, -570], [650, -552], [645, -544], [644, -522], [638, -489], [632, -479], [630, -464], [625, -454], [624, -441], [613, -419], [602, -411], [568, -401], [563, -397], [550, -396], [528, -386], [518, -387]] },
  l67: { w: 5, lane: 1, p: [[-107, -532], [-153, -532], [-160, -534]] },
  l68: { w: 5, lane: 1, p: [[-236, -544], [-200, -526], [-195, -521], [-195, -505]] },
  l69: { w: 5, lane: 1, p: [[-597, -476], [-584, -477], [-543, -488], [-527, -490], [-518, -494], [-452, -508], [-444, -512], [-425, -514], [-417, -518], [-400, -521], [-396, -524], [-386, -524], [-354, -532], [-345, -532], [-341, -535], [-321, -537], [-319, -540], [-315, -540]] },
  l70: { w: 5, lane: 1, p: [[-282, -540], [-299, -519], [-300, -515], [-316, -499], [-316, -494]] },
  l71: { w: 5, lane: 1, p: [[1244, -434], [1277, -443], [1280, -446], [1325, -461], [1361.2, -479.8]] },
  l72: { w: 5, lane: 1, p: [[-296, -474], [-293, -478], [-292, -489], [-281, -514], [-274, -518], [-255, -520]] },
  l75: { w: 5, lane: 1, p: [[-296, -436], [-296, -474]] },
  l77: { w: 5, lane: 1, p: [[-182, -427], [-200, -394], [-194, -379], [-182, -380]] },
  l80: { w: 5, lane: 1, p: [[1132, -390], [1128, -386], [1107, -378], [1077, -358]] },
  l83: { w: 5, lane: 1, p: [[-396, -379], [-383, -374], [-362, -372], [-355, -380]] },
  l84: { w: 5, lane: 1, p: [[-413, -339], [-398, -335], [-384, -337], [-384, -342], [-390, -354], [-404, -362]] },
  l85: { w: 5, lane: 1, p: [[1000, -250], [1004, -262], [1036, -306], [1043, -320], [1056, -335], [1057, -339], [1074, -353], [1077, -358]] },
  l87: { w: 5, lane: 1, p: [[-413, -339], [-424, -320], [-425, -308], [-431, -301], [-432, -289], [-437, -283], [-437, -274], [-445, -258], [-449, -240]] },
  l91: { w: 5, lane: 1, p: [[969, -211], [973, -212], [975, -220], [984, -229], [985, -235], [1000, -250]] },
  l92: { w: 5, lane: 1, p: [[1169, -218], [1163, -221], [1144, -222], [1138, -225], [1097, -231], [1081, -236], [1061, -236], [1055, -240], [1024, -242], [1000, -250]] },
  l93: { w: 5, lane: 1, p: [[1177, -217], [1193, -213], [1208, -213], [1216, -207], [1250, -203], [1306, -190], [1327, -189]] },
  l96: { w: 5, lane: 1, p: [[1327, -189], [1335, -184], [1360.5, -183], [1405, -195], [1486, -190], [1577, -186], [1672, -188], [1735, -194]] },
  l98: { w: 5, lane: 1, p: [[-421, -148], [-444, -170], [-463, -179]] },
  l99: { w: 5, lane: 1, p: [[1325, -95], [1331, -110], [1342, -120], [1362, -123.8]] },
  l101: { w: 5, lane: 1, p: [[1114, -17], [1066, -25], [1055, -25], [1046, -21], [1041, -22], [975, -70], [957, -79], [932, -96], [907, -105], [905, -108]] },
  l102: { w: 5, lane: 1, p: [[1191, -84], [1196, -75], [1200, -60], [1200, -48]] },
  l103: { w: 5, lane: 1, p: [[-492, -64], [-450, -65]] },
  l104: { w: 5, lane: 1, p: [[1331, -27], [1327, -6], [1347, 0], [1351, 4], [1351, 15]] },
  l105: { w: 5, lane: 1, p: [[1109, 25], [1120, 26], [1123, 23], [1131, -10], [1129, -19], [1114, -17]] },
  l106: { w: 5, lane: 1, p: [[1167, -23], [1172, 17], [1176, 21], [1177, 38], [1181, 44], [1180, 61], [1183, 75]] },
  l107: { w: 5, lane: 1, p: [[1274, 31], [1269, -20]] },
  l109: { w: 5, lane: 1, p: [[1109, 25], [1115, -10], [1114, -17]] },
  l111: { w: 5, lane: 1, p: [[-507, 119], [-500, 0]] },
  l112: { w: 5, lane: 1, p: [[1103.8, 35.8], [1101, 39], [1101, 58], [1096, 64], [1088, 69], [1069, 70], [1062, 75], [1061, 79]] },
  l113: { w: 5, lane: 1, p: [[1315, 30], [1274, 31]] },
  l114: { w: 5, lane: 1, p: [[1204, 41], [1236, 36], [1245, 38], [1248, 35], [1272, 33], [1274, 31]] },
  l115: { w: 5, lane: 1, p: [[1317, 70], [1315, 30]] },
  l116: { w: 5, lane: 1, p: [[1360.2, 70], [1317, 70]] },
  l117: { w: 5, lane: 1, p: [[1057, 108], [1036, 115], [1014, 119]] },
  l118: { w: 5, lane: 1, p: [[1190, 116], [1251, 112], [1272, 113], [1281, 109]] },
  l119: { w: 5, lane: 1, p: [[1325, 189], [1323, 184], [1323, 156], [1318, 106]] },
  l120: { w: 5, lane: 1, p: [[1194, 167], [1190, 116]] },
  l121: { w: 5, lane: 1, p: [[-75, 120], [-79, 122], [-113, 122]] },
  l122: { w: 5, lane: 1, p: [[244, 170], [239, 172], [212, 173], [195, 171]] },
  l123: { w: 5, lane: 1, p: [[186, 173], [111.7, 173.3]] },
  l124: { w: 5, lane: 1, p: [[-508, 184], [-494, 259], [-501, 316]] },
  l125: { w: 5, lane: 1, p: [[-424, 184], [-430, 195], [-430, 221], [-426, 231], [-423, 262]] },
  l126: { w: 5, lane: 1, p: [[1325, 189], [1322, 192], [1301, 191], [1297, 193], [1259, 196]] },
  l127: { w: 5, lane: 1, p: [[1259, 196], [1214, 200], [1197, 199]] },
  l128: { w: 5, lane: 1, p: [[1039, 283], [1041, 225], [1033, 204]] },
  l130: { w: 5, lane: 1, p: [[1157, 243], [1130, 244], [1122.5, 252], [1121, 271]] },
  l131: { w: 5, lane: 1, p: [[-620.9, 255], [-570, 255], [-552, 248], [-521, 246]] },
  l132: { w: 5, lane: 1, p: [[245, 254], [190, 252]] },
  l133: { w: 5, lane: 1, p: [[-54, 257], [-104, 260], [-106, 265]] },
  l134: { w: 5, lane: 1, p: [[1262, 258], [1255, 262], [1210, 261], [1206, 258]] },
  l135: { w: 5, lane: 1, p: [[1201, 259], [1200, 315], [1202, 336]] },
  l136: { w: 5, lane: 1, p: [[-423, 262], [-419, 264], [-395, 265], [-379, 263]] },
  l137: { w: 5, lane: 1, p: [[204, 265], [213, 267], [244, 266]] },
  l138: { w: 5, lane: 1, p: [[1061, 283], [1069, 334], [1072, 337], [1082, 336], [1087, 333], [1087, 329]] },
  l139: { w: 5, lane: 1, p: [[911, 322], [859, 331]] },
  l140: { w: 5, lane: 1, p: [[822, 345], [859, 331]] },
  l141: { w: 5, lane: 1, p: [[1317, 335], [1307, 337], [1270, 337], [1266, 335], [1202, 336]] },
  l142: { w: 5, lane: 1, p: [[1359, 337], [1341, 338], [1317, 335]] },
  l143: { w: 5, lane: 1, p: [[-96, 531], [-94, 521], [-71, 465], [-70, 453], [-62, 424], [-57, 378], [-54, 371], [-55, 341]] },
  l144: { w: 5, lane: 1, p: [[1354, 393], [1358, 350], [1361, 347]] },
  l145: { w: 5, lane: 1, p: [[-375, 379], [-433, 377], [-440, 373], [-481, 367]] },
  l147: { w: 5, lane: 1, p: [[1203, 417], [1201, 381]] },
  l148: { w: 5, lane: 1, p: [[-375, 379], [-377, 418], [-380, 424], [-381, 435], [-385, 440]] },
  l150: { w: 5, lane: 1, p: [[-413, 425], [-413, 420], [-403, 405], [-406, 400], [-414, 399]] },
  l151: { w: 5, lane: 1, p: [[1203, 417], [1214, 419], [1308, 420], [1315, 422]] },
  l152: { w: 5, lane: 1, p: [[1203, 417], [1201, 446], [1199, 450], [1199, 502]] },
  l153: { w: 5, lane: 1, p: [[1159, 460], [1155, 427]] },
  l154: { w: 5, lane: 1, p: [[1101, 434], [1075, 441], [1071, 445], [1055, 441]] },
  l155: { w: 5, lane: 1, p: [[1026.4, 466], [1030, 498]] },
  l156: { w: 5, lane: 1, p: [[-532, 442], [-536, 445], [-547, 465], [-561, 483]] },
  l157: { w: 5, lane: 1, p: [[-385, 440], [-387, 457], [-395, 475], [-402, 482], [-413, 504]] },
  l158: { w: 5, lane: 1, p: [[762, 463], [757, 468], [705, 474]] },
  l159: { w: 5, lane: 1, p: [[631, 510], [644, 494], [668, 484]] },
  l160: { w: 5, lane: 1, p: [[1026, 503], [987, 507], [982, 510], [957, 512], [936, 517]] },
  l161: { w: 5, lane: 1, p: [[620, 536], [615, 542], [611, 551], [608, 568], [611, 597], [615, 616], [615.5, 631]] },
  l162: { w: 5, lane: 1, p: [[936, 517], [913, 519], [902, 523], [889, 523], [884, 526]] },
  l163: { w: 5, lane: 1, p: [[1198, 551], [1203, 554], [1244, 552], [1249, 555], [1257, 555], [1263, 546], [1262, 524], [1260, 521], [1261, 512]] },
  l164: { w: 5, lane: 1, p: [[769.4, 547.7], [815.5, 539], [845, 533.4], [884, 526]] },
  l165: { w: 5, lane: 1, p: [[-152.5, 707], [-147, 691], [-147, 682], [-134, 634], [-133, 622], [-129, 615], [-126, 596], [-122, 591], [-104, 549], [-100, 535], [-96, 531]] },
  l167: { w: 5, lane: 1, p: [[-474, 586], [-463, 583], [-441, 546], [-436, 541], [-428, 539]] },
  l170: { w: 5, lane: 1, p: [[1315, 589], [1309, 577], [1306, 546]] },
  l172: { w: 5, lane: 1, p: [[930, 557.5], [940, 555], [948, 559], [967, 557]] },
  l173: { w: 5, lane: 1, p: [[1197, 615], [1195, 594], [1198, 551]] },
  l174: { w: 5, lane: 1, p: [[772.4, 590.7], [790.1, 587.4]] },
  l175: { w: 5, lane: 1, p: [[1361, 612.5], [1328, 622]] },
  l176: { w: 5, lane: 1, p: [[166, 614], [161, 614], [151, 626], [132, 640]] },
  l177: { w: 5, lane: 1, p: [[1271, 617], [1263, 615], [1197, 615]] },
  l178: { w: 5, lane: 1, p: [[-550, 788], [-545, 778], [-541, 775], [-538, 764], [-526, 743], [-518, 707], [-514, 700], [-512, 682], [-506, 668], [-504, 651], [-498, 635], [-490, 627]] },
  l179: { w: 5, lane: 1, p: [[-490, 627], [-481, 631], [-451, 631]] },
  l180: { w: 5, lane: 1, p: [[236, 647], [282, 668], [291, 670]] },
  l181: { w: 5, lane: 1, p: [[1196, 648], [1261, 648], [1279, 650], [1285, 653], [1299, 653]] },
  l183: { w: 5, lane: 1, p: [[-156, 748], [-161, 750], [-166, 759], [-170, 840], [-172, 842]] },
  l185: { w: 5, lane: 1, p: [[796, 853], [800, 849], [803, 841], [814, 837]] },
  l186: { w: 5, lane: 1, p: [[-172, 842], [-172, 889], [-170, 891], [-170, 900], [-173, 904], [-172, 919], [-175, 926]] },
  l187: { w: 5, lane: 1, p: [[1280, 867], [1342, 880], [1362, 881.8]] },
  l188: { w: 5, lane: 1, p: [[-115, 930], [-109, 928], [-106.9, 903.6]] },
  l189: { w: 5, lane: 1, p: [[820, 876], [814, 880], [794, 880], [730, 892], [665, 893]] },
  l190: { w: 6, lane: 1, p: [[-175, 926], [-313, 917], [-439, 903], [-497, 903]] },
  l191: { w: 5, lane: 1, p: [[-531, 911], [-557, 917], [-614, 923], [-620.8, 926]] },
  l192: { w: 5, lane: 1, p: [[878, 910], [862, 911], [836, 917], [827, 916]] },
  l193: { w: 5, lane: 1, p: [[-131, 930], [-170, 928], [-175, 926]] },
  l194: { w: 5, lane: 1, p: [[727, 928], [804, 926]] }
};
for (const r of Object.values(roads)) { const m = r.p[r.p.length >> 1]; if (r.lane && m[0] > 620 && m[0] < 1130 && m[1] > -60 && m[1] < 960) r.plain = 1; } // lanes between the colleges: plain concrete kerbs
for (const r of Object.values(roads)) for (const p of r.p) p[0] -= OX;
// bays for buses: [side, from, to, depth, surface], measured along the road like its walks
const inBay = (r, s, v) => !!r.bay && r.bay.some(([e, a, b]) => e === s && v > a && v < b);
const walkAt = (r, s, p, pad = 0) => { if (!r.walk) return !r.lane && !r.one && !r.osm; const v = r.ax === 'z' ? p.z : p.x + OX; if (inBay(r, s, v)) return false; return r.walk.some(([e, a, b]) => e === s && v >= a - pad && v <= b + pad); };
function sampleRoads() {
  roadGrid.map = null;
  for (const r of Object.values(roads)) {
    const c = new THREE.CatmullRomCurve3(r.p.map(p => new THREE.Vector3(p[0], 0, p[1])), false, 'centripetal');
    r.len = c.getLength(); const n = Math.round(r.len / 2.5);
    r.pts = c.getSpacedPoints(n).map((p, i) => ({ x: p.x, z: p.z }));
    r.pts.forEach((p, i, a) => { const q = a[Math.min(i + 1, a.length - 1)], o = a[Math.max(i - 1, 0)], l = Math.hypot(q.x - o.x, q.z - o.z); p.tx = (q.x - o.x) / l; p.tz = (q.z - o.z) / l; });
    const X = r.pts.map(p => p.x), Z = r.pts.map(p => p.z), w = r.w / 2; r.bb = [Math.min(...X) - w, Math.max(...X) + w, Math.min(...Z) - w, Math.max(...Z) + w];
  }
}
// The land is drawn in 10 m triangles (hills.js). A long flat piece laid over a bend in the land hangs above it or sinks into it, so everything on a road is cut along the same lines and then lies on the ground exactly.
function bendG(P, N, U) {
  const OP = [], ON = [], OU = [], F = [v => (v[0] - H0) / HS, v => (v[2] - H0) / HS, v => (v[0] + v[2] - 2 * H0) / HS], mix = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t);
  for (let t = 0; t < P.length / 9; t++) {
    let L = [[0, 1, 2].map(c => { const i = t * 3 + c; return [P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2], U[i * 2], U[i * 2 + 1]]; })];
    for (const f of F) { const M2 = []; for (let g of L) { const q = g.map(f), k1 = Math.floor(Math.min(...q) + 1e-4) + 1, k2 = Math.ceil(Math.max(...q) - 1e-4) - 1;
      for (let k = k1; k <= k2 && g.length > 2; k++) { const lo = [], hi = []; g.forEach((v, i) => { const b = g[(i + 1) % g.length], a0 = f(v) - k, b0 = f(b) - k; if (a0 <= 0) lo.push(v); if (a0 >= 0) hi.push(v); if (a0 * b0 < 0) { const m = mix(v, b, a0 / (a0 - b0)); lo.push(m); hi.push(m); } }); if (lo.length > 2) M2.push(lo); g = hi; }
      if (g.length > 2) M2.push(g); } L = M2; }
    for (const g of L) for (let i = 1; i < g.length - 1; i++) for (const v of [g[0], g[i], g[i + 1]]) { OP.push(v[0], v[1], v[2]); ON.push(v[3], v[4], v[5]); OU.push(v[6], v[7]); }
  }
  return [OP, ON, OU];
}
function ribbon(key, pts, o1, o2, y, uv, keep) {
  let P = [], N = [], U = [], v = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), v2 = v + L;
    if (!keep || keep(a, b)) {
      // right-hand normal of travel is (-tz, tx)
      const A = [a.x - a.tz * o1, a.z + a.tx * o1], B = [a.x - a.tz * o2, a.z + a.tx * o2], C = [b.x - b.tz * o1, b.z + b.tx * o1], D = [b.x - b.tz * o2, b.z + b.tx * o2];
      const ya = typeof y === 'function' ? y(a) : y, yb = typeof y === 'function' ? y(b) : y, q = (p, u, w) => { P.push(p[0], p === A || p === B ? ya : yb, p[1]); N.push(0, 1, 0); U.push(u, w); };
      const u1 = uv ? o1 / uv : 0, u2 = uv ? o2 / uv : 1, k = uv || 2;
      if (uv) { q(A, u1, v / k); q(C, u1, v2 / k); q(B, u2, v / k); q(B, u2, v / k); q(C, u1, v2 / k); q(D, u2, v2 / k); }
      else { q(A, v / k, 0); q(C, v2 / k, 0); q(B, v / k, 1); q(B, v / k, 1); q(C, v2 / k, 0); q(D, v2 / k, 1); }
    }
    v = v2;
  }
  [P, N, U] = bendG(P, N, U); const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  // make sure faces point up
  const p = g.attributes.position; if (P.length) { const ax = p.getX(1) - p.getX(0), az = p.getZ(1) - p.getZ(0), bx = p.getX(2) - p.getX(0), bz = p.getZ(2) - p.getZ(0); if (az * bx - ax * bz < 0) { const arr = [p.array, g.attributes.uv.array]; for (let t = 0; t < P.length / 9; t++) for (let c = 0; c < 3; c++) { let s = arr[0][t * 9 + 3 + c]; arr[0][t * 9 + 3 + c] = arr[0][t * 9 + 6 + c]; arr[0][t * 9 + 6 + c] = s; if (c < 2) { s = arr[1][t * 6 + 2 + c]; arr[1][t * 6 + 2 + c] = arr[1][t * 6 + 4 + c]; arr[1][t * 6 + 4 + c] = s; } } } push(key, g); }
}
function kerbSide(pts, o, s, top, keep, out, key = 'kerb') { // upright face of a kerb or of the asphalt's edge, down to just below the turf
  let P = [], N = [], U = [], v = 0; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z); if (keep(a, b)) { const A = [a.x - a.tz * o, a.z + a.tx * o], B = [b.x - b.tz * o, b.z + b.tx * o], n = [-a.tz * s * out, a.tx * s * out], q = (p, y, u, w) => { P.push(p[0], y, p[1]); N.push(n[0], 0, n[1]); U.push(u / 2, w); }, f = s * out > 0; if (f) { q(A, -.1, v, 0); q(B, top, v + L, 1); q(B, -.1, v + L, 0); q(A, -.1, v, 0); q(A, top, v, 1); q(B, top, v + L, 1); } else { q(A, -.1, v, 0); q(B, -.1, v + L, 0); q(B, top, v + L, 1); q(A, -.1, v, 0); q(B, top, v + L, 1); q(A, top, v, 1); } } v += L; }
  if (!P.length) return; [P, N, U] = bendG(P, N, U); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); push(key, g);
}
// Road points sorted into squares of 8 m, each point in every square it can matter to, so a question about one spot looks at a few points and not at all of them
const RG = 8, RPAD = 4, roadGrid = { map: null };
function roadsAt(x, z) {
  if (!roadGrid.map) { const m = roadGrid.map = new Map(); for (const r of Object.values(roads)) { const h = r.w / 2 + RPAD; for (const p of r.pts) for (let i = Math.floor((p.x - h) / RG), a = Math.floor((p.x + h) / RG); i <= a; i++) for (let j = Math.floor((p.z - h) / RG), b = Math.floor((p.z + h) / RG); j <= b; j++) { const k = i * 20000 + j, c = m.get(k); c ? c.push(r, p) : m.set(k, [r, p]); } } }
  return roadGrid.map.get(Math.floor(x / RG) * 20000 + Math.floor(z / RG)) || [];
}
function onOtherRoad(x, z, self, pad = 0) {
  for (const c of RB) if (Math.hypot(x - c.x, z - c.z) < c.r + pad) return true;
  if (pad <= RPAD) { const c = roadsAt(x, z); for (let i = 0; i < c.length; i += 2) { const r = c[i], p = c[i + 1]; if ((p.x - x) ** 2 + (p.z - z) ** 2 < (r.w / 2 + pad) ** 2 && r !== self && !(r.foot && self) && !(x < r.bb[0] - pad - 4 || x > r.bb[1] + pad + 4 || z < r.bb[2] - pad - 4 || z > r.bb[3] + pad + 4)) return true; } return false; }
  for (const r of Object.values(roads)) { if (r === self || r.foot && self || x < r.bb[0] - pad - 4 || x > r.bb[1] + pad + 4 || z < r.bb[2] - pad - 4 || z > r.bb[3] + pad + 4) continue; for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i]; if ((p.x - x) ** 2 + (p.z - z) ** 2 < (r.w / 2 + pad) ** 2) return true; } }
  return false;
}
const YARDS = [[680, 594, 126, 176, .235], [849, 554.3, 152, 37, .187], [844.5, 432.1, 72, 13.5, .12], [887, 441, 20, 34, .12], [688, 440, 70, 110, .185]]; // open yards that lie over a mapped lane: no kerbs across them
function* buildRoads() {
  sampleRoads(); roadLevels(); walkMats(); roads.t282.bay = [[roads.t282.pts[9].tz > 0 ? 1 : -1, 822, 853, 4, 'earthW']]; // Poku Transport Road: buses stop on the earth beside it (satellite view)
  for (const r of Object.values(roads)) { yield;
    const h = r.w / 2, y = r.y0; r.y = y;
    if (r.hw) { const Y = d => p => n6Up(p.x + OX) + y + d; ribbon('asphalt', r.pts, -h, h, Y(0), 8); for (const s of [-1, 1]) ribbon('line', r.pts, s * (h - .3), s * (h - .45), Y(.012), 1); let k = 0; ribbon('line', r.pts, -.08, .08, Y(.012), 1, () => k++ % 3 === 0); shapes.unshift({ cls: 1, road: r }); continue; }
    const edge = (o, top, key, keep = () => true) => { for (const s of [-1, 1]) kerbSide(r.pts, s * o, s, top, keep, 1, key); };
    if (r.osm) { const Y = r.y0, key = r.earth ? 'earthW' : r.foot ? r.grey ? 'walkG' : 'paver' : 'asphalt'; r.y = Y; ribbon(key, r.pts, -h, h, Y, r.foot ? r.earth ? 3 : r.grey ? 1.6 : 2.4 : 8); edge(h, Y, key); if (r.earth) { shapes.unshift({ cls: r.foot ? 2 : 1, road: r }); continue; }
      const near = (x, z) => YARDS.some(([X, Z, w, d, c]) => { const a = x + OX - X, b = z - Z; return Math.abs(a * Math.cos(c) - b * Math.sin(c)) < w / 2 + .4 && Math.abs(a * Math.sin(c) + b * Math.cos(c)) < d / 2 + .4; }) || roadsAt(x, z).some((p, i, c) => { if (!(i & 1)) return false; const q = c[i - 1]; return q.osm && q !== r && x > q.bb[0] - 3 && x < q.bb[1] + 3 && z > q.bb[2] - 3 && z < q.bb[3] + 3 && (p.x - x) ** 2 + (p.z - z) ** 2 < (q.w / 2 + 1.2) ** 2; }) || onOtherRoad(x, z, r, r.foot ? 3 : .6), w = r.foot ? .14 : .2, top = Y + (r.foot ? .07 : .1); // plain concrete kerbs, open where another way joins
      for (const s of [-1, 1]) { const ok = r.pts.map(a => !near(a.x - a.tz * h * s, a.z + a.tx * h * s)), at = new Map(r.pts.map((p, i) => [p, ok[i]])), clear = (a, b) => at.get(a) && at.get(b); ribbon('concrete', r.pts, s * h, s * (h + w), top, 0, clear); kerbSide(r.pts, s * h, s, top, clear, -1, 'concrete'); kerbSide(r.pts, s * (h + w), s, top, clear, 1, 'concrete'); }
      shapes.unshift({ cls: r.foot ? 2 : 1, road: r }); continue; }
    if (r.town && r.lane || r.dirt) { townMats(); if (r.dirt && !M.redE) painted('redE', [6, 6], 256, 256, (g, w, h) => { g.fillStyle = '#a3694a'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1800, ['#7f4e34', '#bd8a68', '#97775c'], .3, 6); }); ribbon(r.main ? 'asphalt' : r.dirt ? 'redE' : 'dirtR', r.pts, -h, h, r.main ? y : y - .03, 6); edge(h, r.main ? y : y - .03, r.main ? 'asphalt' : r.dirt ? 'redE' : 'dirtR'); shapes.unshift({ cls: 1, road: r }); continue; }
    ribbon('asphalt', r.pts, -h, h, y, 8); edge(h, y, 'asphalt', a => !onMecca(a.x, a.z, 23));
    for (const s of [-1, 1]) {
      const pad = r.lane ? 2.6 : .2, free = new Map(r.pts.map(a => [a, !onOtherRoad(a.x - a.tz * h * s, a.z + a.tx * h * s, r, pad)])), clear = (a, b) => free.get(a) && free.get(b) && !onMecca(a.x, a.z, 23) && !(r.bay && (inBay(r, s, r.ax === 'z' ? a.z : a.x + OX) || inBay(r, s, r.ax === 'z' ? b.z : b.x + OX)));
      const K = r.plain ? 'drainL' : 'kerb', T = r.plain ? .2 : .24; ribbon(K, r.pts, s * h, s * (h + .3), T, 0, clear); kerbSide(r.pts, s * h, s, T, clear, -1, K); kerbSide(r.pts, s * (h + .3), s, T, clear, 1, K);
      if (r.walk) collegeRoad(r, s, h);
      else if (!r.lane && !r.one) ribbon('paver', r.pts, s * (h + .35), s * (h + 2.8), .066, 2.4, a => !onMecca(a.x, a.z, 23)), kerbSide(r.pts, s * (h + 2.8), s, .066, a => !onMecca(a.x, a.z, 23), 1, 'paver');
    }
    for (const e of [r.pts[0], r.pts[r.pts.length - 1]]) { const g = new THREE.RingGeometry(.02, h + .1, 20, 1); g.userData.bend = 1; siteG(e.x, e.z).put('asphalt', g, 0, y - .004, 0, 0, -Math.PI / 2); } // rounded ends close the joints
    if (!r.lane && !r.med && !(r.plain && !r.mid)) ribbon('line', r.pts.map(p => p), -.08, .08, y + .012, 1, (() => { let k = 0; return (a) => (r.mid === 4 ? true : r.mid === 3 ? a.z < 284 : r.mid === 2 ? k++ % 5 < 3 : k++ % 3 === 0) && !onOtherRoad(a.x, a.z, r, 1); })());
    shapes.unshift({ cls: 1, road: r });
  }
  for (const c of RB) {
    const S = siteG(c.x, c.z), q = c.r * .46; const disc = new THREE.RingGeometry(.05, c.r, 48, 1); disc.userData.bend = 1; { const u = disc.attributes.uv, p = disc.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i) / 8, p.getY(i) / 8); } S.put('asphalt', disc, 0, .178, 0, 0, -Math.PI / 2); FLATS.push({ x: c.x, z: c.z, w: c.r * 2, d: c.r * 2, r: 0 });
    S.cyl('kerb', q + .3, q + .3, .32, 0, 0, 0, 32); S.cyl('lawn', q, q, .35, 0, 0, 0, 32); circles.push({ x: c.x, z: c.z, r: q, soft: 1 }, { x: c.x, z: c.z, r: 1.8 });
    shapes.push({ cls: 1, cx: c.x, cz: c.z, r: c.r }, { cls: 4, cx: c.x, cz: c.z, r: q });
  }
  for (const r of Object.values(roads)) for (const b of r.bay || []) busBay(r, b);
  roundaboutLines(); collegeCrossings();
  { flat3('hedgeY', 0xb9cf2f); solid('soilR', 0x7a4a33); // the lawn between the two carriageways of the Prempeh II Link: flowering hedges down both sides, a paved crossing opposite the Main Administration
    for (const [a, b] of [[264, 339], [343, 366]]) { const n = Math.round((b - a) / 7.5), l = (b - a) / n; for (let i = 0; i < n; i++) { const m = site(a + (i + .5) * l, 254 + (a + (i + .5) * l < 270 ? .4 : 0)); m.box('lawn', l + .02, .24, 7.6, 0, 0, 0); for (const e of [-1, 1]) { m.box('white', l + .02, .27, .16, 0, 0, e * 3.85); for (let k = 0; k < 8; k++) m.put(k % 3 ? 'hedgeR' in M ? 'hedgeR' : 'hedge' : 'hedge', new THREE.IcosahedronGeometry(.42 + (k * 37 % 5) * .05, 1), -l / 2 + (k + .5) * l / 8, .45, e * 3.2); } } } site(341, 254).box('paver', 4, .2, 7.8, 0, 0, 0);
    // the bed between the two drives of the Library, edged with bright yellow-green hedges
    for (let i = 0; i < 5; i++) { const m = site(207.5 + i * 6.6, 259.8); m.box('soilR', 6.62, .2, 6, 0, 0, 0); for (const e of [-1, 1]) for (let k = 0; k < 7; k++) m.put('hedgeY', new THREE.IcosahedronGeometry(.5 + (k * 31 % 4) * .06, 1), -3 + k * .95, .5, e * 2.7); for (let k = 0; k < 5; k++) m.put('hedge', new THREE.IcosahedronGeometry(.45, 1).scale(1.3, .6, 1.3), -2.6 + k * 1.3 + (i % 2) * .4, .25, (k * 53 % 30) / 10 - 1.5); if (i % 2) { m.cyl('steel', .07, .11, 8, 0, 0, 0, 8); m.box('dark', 1.2, .06, .8, 0, 8.1, 0); } } for (const x of [204, 236.8]) for (let k = 0; k < 6; k++) site(x, 257.3 + k * .98).put('hedgeY', new THREE.IcosahedronGeometry(.52, 1), 0, .5, 0); }
  { const pts = [[740.6, -8.6], [739, -5], [728, 41], [726, 68], [714, 95], [694, 119], [655, 139], [639, 160], [631, 181], [612, 207], [579, 250], [574, 272], [580, 340], [556, 430], [512, 520], [484, 640], [440, 745], [402, 870], [380, 965]].map(p => new THREE.Vector3(p[0] - OX, 0, p[1])), c = new THREE.CatmullRomCurve3(pts), p = c.getSpacedPoints(300); p.forEach((o, i) => { const q = p[Math.min(i + 1, 300)], b = p[Math.max(i - 1, 0)], l = Math.hypot(q.x - b.x, q.z - b.z); o.tx = (q.x - b.x) / l; o.tz = (q.z - b.z) / l; }); buildStream(p); p.forEach(o => shapes.push({ cls: 5, cx: o.x, cz: o.z, r: 5.1 })); }
}

/* ---------- building types ---------- */
function walkway(S, w, x, z, len, key, roof = 'corrugIn') { // curved tin roof on green posts, from the Republic Hall photo
  for (let i = -len / 2; i <= len / 2; i += 5) for (const s of [-1, 1]) S.box(key, .16, 2.7, .16, x + s * w / 2, 0, z + i);
  const g = new THREE.CylinderGeometry(w * .62, w * .62, len, 14, 1, true, -.95, 1.9), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * len / 1.6, u.getX(i) * w / 1.6); S.put(roof, g, x, 2.7 - w * .36, z, 0, -Math.PI / 2, 0);
}
/* The roads between the colleges. Which side has a walk and where: OpenStreetMap (December 2026). Grey blocks, plain concrete kerbs, white edge lines, slotted covers over the
   gutter of Duncanson Road and the open drains of the avenue: Google Street View (2016), looked at and drawn anew. Widths and drain sizes are estimates. */
function walkMats() {
  for (const r of Object.values(roads)) if (r.foot) { const m = r.pts[r.pts.length >> 1]; if (m.x + OX > 400 && m.x + OX < 1200 && m.z > -150 && m.z < 960) r.grey = 1; } // grey blocks on every path between the colleges
  if (M.walkG) return;
  painted('walkG', [1.6, 1.6], 256, 256, (g, w, q) => { g.fillStyle = '#8f8c84'; g.fillRect(0, 0, w, q); const R = rng(41); for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const c = 128 + R() * 34 | 0; g.fillStyle = `rgb(${c + 6},${c + 3},${c - 4})`; g.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); } speckle(g, w, q, 900, ['#77736a', '#b3afa5'], .3, 3); });
    painted('gutS', [.7, .7], 128, 128, (g, w, q) => { g.fillStyle = '#a09c92'; g.fillRect(0, 0, w, q); speckle(g, w, q, 500, ['#837f75', '#bab6ab'], .4, 3); g.fillStyle = '#2b2a27'; for (const y of [22, 86]) g.fillRect(24, y, 80, 12); g.fillStyle = '#6d6a62'; g.fillRect(0, 0, w, 3); }); solid('drainD', 0x2a2723); solid('drainL', 0xa7a399);
  painted('earthW', [3, 3], 256, 256, (g, w, q) => { g.fillStyle = '#9b7a58'; g.fillRect(0, 0, w, q); speckle(g, w, q, 1500, ['#7d5f43', '#b49472', '#8a8f5a'], .3, 5); });
}
function busBay(r, [s, a, b, D, key = 'walkG']) { // a bay open to the road over its whole length, with a kerb and the walk round its back
  const V = p => r.ax === 'z' ? p.z : p.x + OX, h = r.w / 2, P = r.pts.filter(p => V(p) > a - 2.6 && V(p) < b + 2.6), ease = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, ta = key === 'walkG' ? .3 : .25;
  const O = P.map(p => { const t = (V(p) - a) / (b - a), d = D * ease(t / ta) * ease((1 - t) / ta); return { x: p.x - p.tz * s * (h + d), z: p.z + p.tx * s * (h + d), d }; }), E = P.map(p => ({ x: p.x - p.tz * s * (h - .05), z: p.z + p.tx * s * (h - .05) }));
  O.forEach((p, i) => { const q = O[Math.min(i + 1, O.length - 1)], o = O[Math.max(i - 1, 0)], l = Math.hypot(q.x - o.x, q.z - o.z); p.tx = (q.x - o.x) / l; p.tz = (q.z - o.z) / l; });
  let X = [], N = [], U = []; const u = key === 'walkG' ? 1.6 : 3, y = r.y0 + .004, tri = (...v) => { const c = (v[1].x - v[0].x) * (v[2].z - v[0].z) - (v[1].z - v[0].z) * (v[2].x - v[0].x); for (const p of c > 0 ? [v[0], v[2], v[1]] : v) { X.push(p.x, y, p.z); N.push(0, 1, 0); U.push(p.x / u, p.z / u); } };
  for (let i = 1; i < P.length; i++) if (O[i].d + O[i - 1].d > .02) { tri(E[i - 1], O[i - 1], O[i]); tri(E[i - 1], O[i], E[i]); const q = { x: (E[i].x + O[i - 1].x) / 2, z: (E[i].z + O[i - 1].z) / 2 }; shapes.push({ cls: 2, x: q.x, z: q.z, w: Math.hypot(E[i].x - O[i].x, E[i].z - O[i].z) + .6, d: 3.2, r: Math.atan2(P[i].tx, P[i].tz) }); }
  [X, N, U] = bendG(X, N, U); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(X, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); push(key, g); const all = () => true;
  if (key !== 'walkG') return kerbSide(O, 0, s, y, all, 1, key);
  const free = (a, b) => !onOtherRoad(a.x, a.z, r, .4) && !onOtherRoad(b.x, b.z, r, .4); ribbon('kerb', O, 0, s * .3, .24, 0, free); kerbSide(O, 0, s, .24, free, -1, 'kerb'); kerbSide(O, s * .3, s, .24, free, 1, 'kerb'); ribbon('walkG', O, s * .3, s * 2.8, .12, 1.6, all); kerbSide(O, s * 2.8, s, .12, all, 1, 'drainL');
  for (let i = 2; i < O.length - 2; i++) shapes.push({ cls: 2, x: O[i].x - O[i].tz * s * 1.5, z: O[i].z + O[i].tx * s * 1.5, w: 2.9, d: 3, r: Math.atan2(O[i].tx, O[i].tz) });
}
// The streets between the halls: walks of grey blocks or large concrete slabs, each on the side and stretch where Street View (April 2016) shows one; open gutters, a low yellow-green hedge in front of Hall Seven, speed humps. Widths are estimates
function hallWalk(r, s, h) {
  const X = p => r.ax === 'z' ? p.z : p.x + OX, side = (p, o) => [p.x - p.tz * o, p.z + p.tx * o];
  if (!M.slabW) painted('slabW', [2.4, 2.4], 256, 256, (g, w, q) => { g.fillStyle = '#a5a198'; g.fillRect(0, 0, w, q); const R = rng(52); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const c = 156 + R() * 20 | 0; g.fillStyle = `rgb(${c + 5},${c + 1},${c - 8})`; g.fillRect(i * 85.3 + 2, j * 85.3 + 2, 82, 82); } speckle(g, w, q, 900, ['#8a867b', '#bdb9ae'], .3, 4); });
  for (const [e, a, b, key, wd, gut, hedge] of r.walk) { if (e !== s || !key) continue; const o0 = h + .3 + (gut ? .5 : 0), o1 = o0 + wd, m = new Map(r.pts.map(p => [p, X(p) >= a && X(p) <= b && !onOtherRoad(...side(p, s * (o0 + .2)), r, .1) && !onOtherRoad(...side(p, s * o1), r, .1)])), ok = (p, q) => m.get(p) && m.get(q);
    ribbon(key, r.pts, s * o0, s * o1, .12, key === 'slabW' ? 2.4 : 1.6, ok); kerbSide(r.pts, s * o1, s, .12, ok, 1, 'drainL');
    if (gut === 1) { ribbon('drainD', r.pts, s * (h + .3), s * o0, .065, 0, ok); kerbSide(r.pts, s * o0, s, .12, ok, -1, 'drainL'); kerbSide(r.pts, s * (h + .3), s, .2, ok, 1, 'drainL'); } else if (gut) ribbon('gutS', r.pts, s * (h + .3), s * o0, .12, 0, ok);
    if (hedge) { flat3('hedgeY', 0xb9cf2f); r.pts.forEach((p, i) => { if (!m.get(p)) return; const n = r.pts[i + 1] || p; for (const t of [0, .5]) { const [x, z] = side({ x: p.x + (n.x - p.x) * t, z: p.z + (n.z - p.z) * t, tx: p.tx, tz: p.tz }, s * (o1 + .65)); siteG(x, z).put('hedgeY', new THREE.IcosahedronGeometry(.5 + (i * 31 % 4) * .05, 1).scale(1.15, .8, 1), 0, .3, 0, i); } }); } }
  if (r.lane1 && r.lane1[0] === s) ribbon('line', r.pts, s * (h - r.lane1[1]), s * (h - r.lane1[1] + .12), r.y0 + .012, 1, a => !onOtherRoad(a.x, a.z, r, 1));
  if (s > 0) for (const v of r.hump || []) { const p = r.pts.reduce((a, b) => Math.abs(X(b) - v) < Math.abs(X(a) - v) ? b : a), S = siteG(p.x, p.z, Math.atan2(p.tx, p.tz)), n = Math.round(r.w / .7); for (const [y, d] of [[.05, 1.5], [.09, .9]]) for (let i = 0; i < n; i++) S.box(i % 2 ? 'sYel' in M ? 'sYel' : flat3('sYel', 0xe2b51f) : 'dark', r.w / n, y, d, (i - (n - 1) / 2) * r.w / n, r.y0 - .01, 0); }
}
function collegeRoad(r, s, h) {
  hallWalk(r, s, h);
  const X = p => r.ax === 'z' ? p.z : p.x + OX, side = (p, o) => [p.x - p.tz * o, p.z + p.tx * o], std = (p, pad = 0) => r.walk.some(e => !e[3] && e[0] === s && X(p) >= e[1] - pad && X(p) <= e[2] + pad), open = (o, pad) => { const m = new Map(r.pts.map(p => [p, !onOtherRoad(...side(p, o), r, pad)])); return (a, b) => m.get(a) && m.get(b); }, dry = a => !onMecca(a.x, a.z, 23), ok = open(s * (h + 1.6), .1), on = (a, b) => std(a) && std(b) && dry(a);
  const w1 = h + 2.8, gut = r.gutter, inG = a => gut && X(a) > gut[0] && X(a) < gut[1], top = a => .12, walkOn = (a, b) => on(a, b) && ok(a, b);
  ribbon('walkG', r.pts, s * (h + .3), s * w1, .12, 1.6, (a, b) => walkOn(a, b) && !inG(a)); kerbSide(r.pts, s * w1, s, .12, walkOn, 1, 'drainL');
  if (gut) { ribbon('gutS', r.pts, s * (h + .3), s * (h + 1), .12, 0, (a, b) => walkOn(a, b) && inG(a)); ribbon('walkG', r.pts, s * (h + 1), s * w1, .12, 1.6, (a, b) => walkOn(a, b) && inG(a)); }
  if (r.drain) { const o = h + 3.1, free = open(s * (o + .4), .4), d = (a, b) => free(a, b) && r.drain.some(([e, p, q]) => e === s && X(a) > p && X(b) < q); ribbon('drainD', r.pts, s * (o + .1), s * (o + .6), .07, 0, d); for (const q of [o, o + .6]) { ribbon('drainL', r.pts, s * q, s * (q + .12), .13, 0, d); kerbSide(r.pts, s * q, s, .13, d, -1, 'drainL'); kerbSide(r.pts, s * (q + .12), s, .13, d, 1, 'drainL'); } }
  if (r.edge) { const f = open(s * (h - .3), 1.2), y = r.y0 + .012; ribbon('line', r.pts, s * (h - .36), s * (h - .24), y, 1, (a, b) => f(a, b) && dry(a) && (r.edge === 1 ? r !== roads.duncanson || a.x + OX < 1068 : a.z < r.edge)); }
}
function collegeCrossings() { // zebra crossings that OpenStreetMap has and the satellite view shows, and the lines in front of the lights
  { site(739.6, -8.1, -.487).box('drainL', 15, 2, 2.6, 0, -1.9, 0); const S = site(742, -4, -.52); S.box('walkG', 18, .24, 2.2, 0, -.1, 0); for (const q of [-1.05, 1.05]) S.box('drainL', 18, .12, .14, 0, .14, q); } // slab over the stream on the path beside Ayeduase Road (estimated)
  const near = (k, x, z) => { let p, d = 1e9; for (const q of roads[k].pts) { const e = Math.hypot(q.x + OX - x, q.z - z); if (e < d) { d = e; p = q; } } return [siteG(p.x, p.z, Math.atan2(p.tx, p.tz)), roads[k]]; }, flat = (S, w, d, x, z, y) => { const g = new THREE.BoxGeometry(w, .012, d); if (Math.max(w, d) > 2.5) g.userData.bend = 1; S.put('line', g, x, y, z); };
  for (const [k, x, z] of [['obeng', 782.3, 256.6], ['obeng', 784.9, 301.2], ['obeng', 818.8, 854.1], ['duncanson', 504, 260], ['ayeduase', 446.8, -126.6]]) { const [S, r] = near(k, x, z), n = Math.floor((r.w - .8) / 1.05); for (let i = 0; i < n; i++) flat(S, .55, 3, (i - (n - 1) / 2) * 1.05, 0, r.y0 + .014); }
  for (const [k, x, z, e] of [['duncanson', 767, 279, 1], ['duncanson', 809, 290.8, -1], ['obeng', 781.4, 252, 1], ['obeng', 782.6, 308.5, -1], ['ayeduase', 802, 17.6, 1], ['ayeduase', 829, 32, -1], ['obeng', 807, 43.6, -1]]) { const [S, r] = near(k, x, z), w = r.w / 2 - .5; flat(S, w, .32, -e * (w / 2 + .1), 0, r.y0 + .014); }
}
function roundaboutLines() { // from the drone videos: a hatched triangle before every mouth, dashed give-way lines, zebra crossings on the wide roads
  const flat = (S, w, d, x, z, ry, y = .2) => { const g = new THREE.BoxGeometry(w, .012, d); if (Math.max(w, d) > 2.5) g.userData.bend = 1; S.put('line', g, x, y, z, ry); };
  for (const c of RB) { const seen = []; for (const r of Object.values(roads)) { if (r.osm || r.foot || r.w < 6.5) continue; const p = r.pts;
      for (let i = 1; i < p.length; i++) { const a = Math.hypot(p[i - 1].x - c.x, p[i - 1].z - c.z), b = Math.hypot(p[i].x - c.x, p[i].z - c.z), R = c.r + 5; if ((a - R) * (b - R) > 0) continue; const o = a > b ? p[i - 1] : p[i], an = Math.atan2(o.x - c.x, o.z - c.z); if (seen.some(q => Math.abs(Math.atan2(Math.sin(q - an), Math.cos(q - an))) < .5)) continue; seen.push(an);
        // the direction of the road a little further out, so that the triangle lies on its middle
        const j = a > b ? Math.max(0, i - 6) : Math.min(p.length - 1, i + 5), f = p[j], ux = f.x - o.x, uz = f.z - o.z, l = Math.hypot(ux, uz); if (l < 3) continue; const ry = Math.atan2(ux, uz), S = siteG(o.x, o.z, ry), W = Math.min(r.w * .36, 4.2);
        if (!r.med) { const L = 10, z0 = -3.4; for (const s of [-1, 1]) flat(S, .13, Math.hypot(L, W / 2), s * W / 4, z0 + L / 2, -s * Math.atan2(W / 2, L)); flat(S, W, .13, 0, z0, 0); for (let k = 1; k < 7; k++) { const z = z0 + k * L / 7, wd = W * (1 - k / 7); if (wd > .3) flat(S, wd * 1.02, .13, 0, z, .5 * (1 - k / 9)); } }
        for (let k = -4; k <= 4; k++) if (Math.abs(k) * 1.1 < r.w / 2 - .3) flat(S, .62, .16, k * 1.1, -4.6, 0);
        if (r.w > 10 && !r.med) for (let k = 0; k < 8; k++) flat(S, .52, 2.6, (k - 3.5) * r.w / 8.4, 10.5, 0, .195); } } }
}
// The avenue lies about two metres above the sports ground, level with the top row of the stand: a short walled bridge leads from the pavement to it
function standBridge(sg) {
  const x = -9, n = 22, z0 = 58.4, z1 = 68.8, top = 1.98, rel = z => z < 60.5 ? top : top * Math.max(0, 1 - (z - 60.5) / 10); // sg z grows towards the avenue, where the land comes up to the deck
  for (const [a, b] of [[z0, 60.5], [60.5, z1]]) { const bar = (key, w, h, lx, y) => { const g = boxGeo(key, w, h, b - a), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + rel((a + b) / 2 + p.getZ(i)) + y); sg.put(key, g, lx, 0, (a + b) / 2); }; bar('slab', 3, .3, x, -.17); for (const s of [-1, 1]) bar('pjWall', .14, 1.35, x + s * 1.55, .3); }
  for (let i = 0; i < n * 2; i++) { const d = (z1 - z0) / n / 2, z = z0 + (i + .5) * d, y = rel(z); { const [X, Z] = sg.w(x, z); tread(X, Z, 1.5, d / 2, sg.rot, y - .02); } if (y > .5) for (const s of [-1, 1]) hardY(sg, .16, d, x + s * 1.55, z, 0, y - .1, y + 1); }
  for (const s of [-1, 1]) for (const z of [62.5, 65.5]) sg.box('concrete', .3, rel(z) - .3, .3, x + s * 1.2, 0, z, 0, true);
}
function buildStadium(st) {
  G.stadium = st; st.label('Paa Joe Stadium'); { const [x, z] = st.w(0, 9.5); FLATS.push({ h: -5.3, x, z, w: 184, d: 133, r: st.rot }); } // the ground lies about two metres below the avenue, as the bridge to the back of the stand shows
  const tc = canvas(1560, 900, (g, W, H) => {
    const cy = H / 2, R = 385, cx1 = 440, cx2 = W - 440, oval = r => { g.beginPath(); g.arc(cx1, cy, r, Math.PI / 2, Math.PI * 1.5); g.arc(cx2, cy, r, -Math.PI / 2, Math.PI / 2); g.closePath(); };
    g.fillStyle = '#74293a'; oval(R + 22); g.fill(); if (trackPhoto) { const im = trackPhoto.image, q = canvas(33, 32, x => x.drawImage(im, 0, 0, 33, 32)); g.fillStyle = g.createPattern(q, 'repeat'); g.globalAlpha = .55; g.fill(); g.globalAlpha = 1; } speckle(g, W, H, 14000, ['#561b2b', '#98465a'], .25, 4); g.globalCompositeOperation = 'destination-in'; oval(R + 22); g.fill(); g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#f2eee4'; g.lineWidth = 2; for (let i = 0; i <= 8; i++) { oval(R + 18 - i * 11.5); g.stroke(); }
    oval(R - 78); g.fillStyle = '#6f9c3a'; g.fill(); g.save(); g.clip(); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#7aa843' : '#668f34'; g.fillRect(i * 100, 0, 100, H); } speckle(g, W, H, 20000, ['#4f7628', '#93bb55'], .3, 3); g.fillStyle = '#6f2636'; g.fillRect(0, 0, 268, H); g.fillRect(1292, 0, W, H); speckle(g, 268, H, 1800, ['#561b2b', '#98465a'], .25, 4); g.restore();
    g.lineWidth = 4; g.strokeRect(310, 200, 940, 500); g.beginPath(); g.moveTo(780, 200); g.lineTo(780, 700); g.stroke(); g.beginPath(); g.arc(780, cy, 75, 0, 7); g.stroke(); for (const x of [310, 1250]) g.strokeRect(x === 310 ? 310 : 1110, 310, 140, 280);
    for (let i = 0; i < 8; i++) { g.save(); g.translate(1130, cy + R + 12 - i * 11.5); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; g.font = '700 11px Arial'; g.textAlign = 'center'; g.fillText(i + 1, 0, 0); g.restore(); } g.fillRect(1118, cy + R - 74, 4, 92);
  });
  M.track = { mat: new THREE.MeshStandardMaterial({ map: tex(tc), roughness: .95, alphaTest: .5 }), tile: null };
  st.put('track', new THREE.PlaneGeometry(174, 106), 0, .13, 0, 0, -Math.PI / 2); shapes.push({ cls: 4, x: st.x, z: st.z, w: 174, d: 106, r: st.rot });
  for (const s of [-1, 1]) { const X = s * 52.9; st.box('white', .14, 2.4, .14, X, 0, -3.6, 0, true); st.box('white', .14, 2.4, .14, X, 0, 3.6, 0, true); st.box('white', .14, .14, 7.3, X, 2.4, 0); }
  { const sg = siteG(...st.w(-2, 16), st.rot);
  // Grandstand: seven tiers of coloured seats with stepped aisles, folded white canopy on black and white V struts, breeze-block back wall
  const bay = [['seatR', -46, -16], ['seatY', -14.4, 14.4], ['seatG', 16, 46]];
  for (let k = 0; k < 7; k++) { sg.box('concrete', 92, .29 * (k + 1), 1.3, 0, 0, 50 + k * 1.3); for (const [c, a, b] of bay) { const n = Math.round((b - a) / .62), g = []; for (let i = 0; i < n; i++) { const x = a + (i + .5) * (b - a) / n; g.push(new THREE.BoxGeometry(.48, .07, .46).translate(x, .05, 0), new THREE.CylinderGeometry(.42, .36, .4, 5, 1, true, -.62, 1.24).translate(x, .27, -.12), new THREE.CylinderGeometry(.4, .34, .4, 5, 1, true, -.62, 1.24).scale(-1, 1, 1).translate(x, .27, -.1), new THREE.BoxGeometry(.3, .12, .2).translate(x, -.04, 0)); } sg.put(c, mergeRaw(g), 0, .29 * (k + 1) + .16, 50.1 + k * 1.3); } for (const x of [-15.2, 15.2]) sg.box('white', 1.3, .28, .5, x, .29 * (k + 1), 49.7 + k * 1.3); } for (const [a, b] of [[-46, -10.6], [-7.4, 46]]) sg.hard(b - a, .5, (a + b) / 2, 59.6, 0, 4);
  for (const x of [-46, 46]) for (let k = 0; k < 7; k++) sg.box('white', .06, .95, .06, x, .29 * (k + 1), 50 + k * 1.3); for (const y of [.55, 1]) sg.box('white', 92, .06, .06, 0, y + .1, 49.2); for (let i = 0; i <= 23; i++) sg.box('white', .06, 1.1, .06, -46 + i * 4, 0, 49.2);
  for (let i = 0; i < 24; i++) {
    const X = -46 + i * 4 + 2; for (const e of [-1, 1]) { sg.put('foldD', new THREE.BoxGeometry(2.55, .16, 13), X + e, 6.1, 54, 0, 0, e * -.66); for (const z of [47.42, 60.58]) sg.put('foldW', new THREE.BoxGeometry(2.62, .34, .14), X + e, 6.1, z, 0, 0, e * -.66); }
    if (i % 3 === 1) for (const e of [-1, 1]) { sg.put('black2', limb(.2, .3, [X, 0, 59.6], [X + e * 1.35, 4.5, 59], 8), 0, 0, 0); sg.put('foldW', limb(.3, .33, [X + e * 1.35, 4.5, 59], [X + e * 1.7, 5.8, 58.8], 8), 0, 0, 0); }
  }
  if (!M.pjWall) solid('pjWall', 0xb9c9b4); standBridge(sg); for (const s of [-1, 1]) { sg.box('pjWall', 43, .75, .3, s * 25.5, 0, 63.5, 0, true); for (let x = 5; x <= 46; x += 3.4) if (s > 0 || Math.abs(x - 9) > 1.8) sg.box('fenceG', .09, 1.9, .09, s * x, .75, 61.9); if (s > 0) sg.box('meshG', 42, 2.4, .03, 25, .15, 61.9, 0, true); else { sg.box('meshG', 35.2, 2.4, .03, -28.4, .15, 61.9, 0, true); sg.box('meshG', 3.2, 2.4, .03, -5.6, .15, 61.9, 0, true); } for (const y of [.75, 1.15]) sg.box('white', 42, .06, .06, s * 25, y, 60.4); for (let x = 4.4; x < 47; x += 2.1) sg.box('white', .06, 1.2, .06, s * x, 0, 60.4); } sg.ground('concrete', 92, 1.6, 0, 61.2, .07);
  // green mesh fence on the road side, either side of the stand
  for (const [a, b] of [[-76, -48], [48, 76]]) { for (let x = a; x <= b; x += 3.5) sg.box('fenceG', .07, 2.1, .07, x, 0, 58); sg.box('meshG', b - a, 1.9, .03, (a + b) / 2, .1, 58, 0, true); }

  }
}
/* ---------- the real campus, traced in metres ----------
   Numbers below are map metres: x east, z south, origin 6.6775 N, 1.5745 W.
   Traced from the university's drone panoramas and checked against satellite views. */
function gable(w, d, rh, hip, ov = .8) { // pitched roof; hip > 0 slopes the ends too
  const W = w / 2 + ov, D = d / 2 + ov, r = Math.max(0, W - hip), P = [], N = [], U = [], v = (a, b, c) => { const A = new THREE.Vector3(...a), n = new THREE.Vector3(...b).sub(A).cross(new THREE.Vector3(...c).sub(A)).normalize(), side = Math.abs(n.x) > Math.abs(n.z); for (const p of [a, b, c]) { P.push(...p); N.push(n.x, n.y, n.z); U.push((side ? p[2] : p[0]) / 2, (side ? p[0] : p[2]) / 2); } };
  const a = [-W, 0, D], b = [W, 0, D], c = [W, 0, -D], e = [-W, 0, -D], f = [-r, rh, 0], g = [r, rh, 0];
  v(a, b, g); v(a, g, f); v(c, e, f); v(c, f, g); v(b, c, g); v(e, a, f);
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return o;
}
function openGable(w, d, rh, ov = .8) { // the two slopes of a pitched roof, seen from above and below, without its ends
  const W = w / 2 + ov, D = d / 2 + ov, P = [], U = [], q = (a, b, c, e) => { for (const p of [a, b, c, a, c, e]) { P.push(...p); U.push(p[0] / 2, p[2] / 2); } };
  for (const s of [1, -1]) { q([-W * s, 0, D * s], [W * s, 0, D * s], [W * s, rh, 0], [-W * s, rh, 0]); q([W * s, -.03, D * s], [-W * s, -.03, D * s], [-W * s, rh - .03, 0], [W * s, rh - .03, 0]); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.computeVertexNormals(); return o;
}
function gableWalls(w, d, rh, ov = .8) { // the plastered triangles that close such a roof, flush with the end walls
  const D = d / 2, k = rh * ov / (D + ov), P = [], U = [], t = (...v) => { for (const p of v) { P.push(...p); U.push(p[2] / 2, p[1] / 2); } };
  for (const s of [1, -1]) { const x = s * w / 2, A = [x, 0, D * s], B = [x, 0, -D * s], C = [x, k, -D * s], E = [x, rh, 0], F = [x, k, D * s]; t(A, B, C, A, C, E, A, E, F); }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); o.computeVertexNormals(); return o;
}
// One block: centre, length, depth, turn, floors, wall, roof ('flat' or a roof colour)
// small blocks whose front is taken by a neighbour: their door is at the back
const BACKDOOR = new Set(['966,541', '-100,-624', '39,-952', '49,-985', '80,-970', '106,-627', '-94,725', '-112,734', '961,1247', '-324,326', '-489,-352', '-485,-353', '-105,-176', '-541,322']);
function endWall(k) { // plain colour of a wall texture, for the triangles under a pitched roof
  const key = 'ew_' + k; if (M[key]) return key; let c = null; try { const m = M[k].mat, q = canvas(16, 16, (g, w, h) => { g.imageSmoothingEnabled = false; g.drawImage(m.map.image, 0, 0, w, h); }).getContext('2d').getImageData(0, 0, 16, 16).data, n = {}; for (let i = 0; i < q.length; i += 4) { const t = [q[i], q[i + 1], q[i + 2]].map(v => v >> 4).join(); (n[t] ||= [0, 0, 0, 0]); n[t][0]++; for (let j = 0; j < 3; j++) n[t][j + 1] += q[i + j]; } const b = Object.values(n).sort((a, e) => e[0] - a[0])[0]; c = new THREE.Color().setRGB(b[1] / b[0] / 255, b[2] / b[0] / 255, b[3] / b[0] / 255, THREE.SRGBColorSpace).multiply(m.color); } catch { c = M[k]?.mat.color.clone() || new THREE.Color(0xe4dcc8); }
  M[key] = { mat: new THREE.MeshStandardMaterial({ color: c, roughness: .85 }), tile: null }; return key;
}
function bld(x, z, w, d, rot, fl, wall, rf = 'flat', o = {}) {
  const S = site(x, z, rot), h = fl * 3.2; S.h = h; if (w < 18 && !o.enter && !o.closed && w >= 8 && d >= 5) o = { sides: BACKDOOR.has(Math.round(x) + ',' + Math.round(z)) ? 'f' : 'b', bareF: 1, doorW: 1.6, small: 1, ...o }; if ((w < 18 && !o.enter && !o.small) || o.closed) S.box(wall, w, h, d, 0, 0, 0, 0, true); else shell(S, w, d, fl, wall, o);
  if (o.vault) { const q = 1.5, A = 2 * Math.atan(q / (d / 2)), R = d / 2 / Math.sin(A); S.put(rf, new THREE.CylinderGeometry(R + .3, R + .3, w + 1.2, 24, 1, true, Math.PI / 2 - A - .05, 2 * A + .1).rotateZ(Math.PI / 2), 0, h + q - R, 0); const s = new THREE.Shape(); s.absarc(0, q - R, R + .2, Math.PI / 2 + A, Math.PI / 2 - A, true); s.closePath(); for (const e of [-1, 1]) S.put(endWall(wall), new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }).rotateY(Math.PI / 2), e * (w / 2 - .15) - .15, h, 0); }
  else if (rf === 'flat') { S.box(o.top || 'cream', w + .7, .7, d + .7, 0, h, 0); S.box('grey', w - .6, .1, d - .6, 0, h + .7, 0); } else if (o.gw || !o.hip) { const gw = o.gw || endWall(wall); const H = o.rh || Math.min(4.5, d * .16), g = o.turn ? [openGable(d - 1.7, w, H), gableWalls(d, w, H)].map(q => q.rotateY(Math.PI / 2)) : [openGable(w, d, H), gableWalls(w, d, H)]; S.put(rf, g[0], 0, h, 0); S.put(gw, g[1], 0, h, 0); } else S.put(rf, o.turn ? gable(d - 1.7, w, o.rh, o.hip ?? 0).rotateY(Math.PI / 2) : gable(w, d, o.rh || Math.min(4.5, d * .16), o.hip ?? 0), 0, h, 0);
  if (o.core) { S.box(o.core, 5, h, d + .5, o.coreX || 0, 3.3, 0); }
  if (o.bal) for (let f = 1; f < fl; f++) for (const s of [-1, 1]) { S.box(o.bal, w - .4, o.balH || 1, .14, 0, f * 3.2, s * (d / 2 + 1.1)); S.box('cream', w - .4, .2, 1.2, 0, f * 3.2 - .1, s * (d / 2 + .55)); }
  if (o.name) S.label(o.name); if (o.id) G[o.id] = S; return S;
}
// Four blocks round a courtyard
function annex(x, z, w, d, rot, fl, wall, rail, end1, name, liftX, cap) { // hall annex tower: long balconies, blank end walls, tank room on the roof
  const S = bld(x, z, w, d, rot, fl, wall, 'flat', { top: cap, bal: rail, balH: 1.3, name }), h = fl * 3.2; for (const e of [-1, 1]) S.box(end1, .9, h + 1.5, d + 2.7, e * (w / 2 + .3), 0, 0, 0, true); S.box(cap, w + 1, 1.5, .3, 0, h, d / 2 + 1.2); S.box(cap, w + 1, 1.5, .3, 0, h, -d / 2 - 1.2); S.box(end1, 6, 4.2, 6, liftX, h, 0); S.cyl('black2', 1.2, 1.2, 1.9, liftX - 5.5, h + .7, 1, 14); S.cyl('black2', 1.2, 1.2, 1.9, liftX - 8.3, h + .7, 1, 14); S.cyl('steel', .04, .06, 6, liftX + 1, h + 4.2, 0, 5);
  for (let k = 1; k < 5; k++) for (const e of [-1, 1]) S.box(end1, .3, h, 1.25, -w / 2 + k * w / 5, 0, e * (d / 2 + .55)); return S;
}
function hospital() { // University Hospital, traced from the satellite roofs; fronts, colours and the waiting hall from the tour, photo-map and visitor photos.
  // u runs along the wards (south-east), v towards the Old Laundry (south-west); the porch looks back along -u at the road
  const r = -.55, rf = r - Math.PI / 2, C = Math.cos(r), Sn = Math.sin(r), at = (u, v) => [50 + u * C + v * Sn, -930 - u * Sn + v * C], HS = (u, v, t = r) => { const [x, z] = at(u, v); return site(x, z, t); };
  if (!M.hLime) {
    solid('hLime', 0x9fd45f); solid('hCream', 0xf0ead9); solid('hPink', 0xe58fb0); solid('hIndigo', 0x4a44a0, { roughness: .5 }); solid('hBench', 0x2f86cf, { roughness: .45 }); solid('hTree', 0x2c4a2a); solid('hBark', 0x5d4a3a); solid('hBlue', 0x4f9fd2);
    painted('hTile', [2.4, 2.4], 256, 256, (g, w, h) => { g.fillStyle = '#8f8d88'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 196 + rnd() * 18; g.fillStyle = `rgb(${v},${v - 3},${v - 9})`; g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61); } speckle(g, w, h, 500, ['#8d8a82', '#fff'], .15, 3); }, { roughness: .4 });
    const win = (g, x, y, w, h) => { g.fillStyle = '#d9dbd6'; g.fillRect(x - 5, y - 5, w + 10, h + 10); g.fillStyle = '#2f3d44'; g.fillRect(x, y, w, h); g.fillStyle = '#7b919a'; g.fillRect(x + 4, y + 5, w / 2 - 6, h - 10); g.fillRect(x + w / 2 + 2, y + 5, w / 2 - 6, h - 10); }, ac = (g, x, y) => { g.fillStyle = '#f1f0ea'; g.fillRect(x, y, 40, 30); g.fillStyle = '#83878a'; g.beginPath(); g.arc(x + 15, y + 15, 11, 0, 7); g.fill(); };
    painted('hOseiW', [8, 3.2], 512, 205, (g, W, H) => { g.fillStyle = '#eceae2'; g.fillRect(0, 0, W, H); for (const x of [60, 310]) win(g, x, 46, 84, 88); ac(g, 168, 96); ac(g, 418, 96); });
    painted('hOseiB', [5, 3.2], 320, 205, (g, W, H) => { g.fillStyle = '#4f9fd2'; g.fillRect(0, 0, W, H); win(g, 26, 46, 40, 96); win(g, 100, 46, 84, 96); ac(g, 228, 100); }); M.hOseiW.own = M.hOseiW.tile;
    for (const [k, t] of [['consult', 'CONSULTING ROOM'], ['pharm', 'PHARMACY'], ['lab', 'LABORATORY'], ['ward', 'WARD'], ['office', 'RECORDS']]) { textMat('hs_' + k, 512, 128, g => { g.fillStyle = '#14512f'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 ' + (t.length > 11 ? 50 : 64) + 'px Archivo,Arial'; g.fillText(t, 256, 68); }); M['hs_' + k].tile = [1.2, .3]; }
  }
  const mix = ['consult', 'ward', 'office', 'ward', 'lab', 'consult'], wardMix = ['ward', 'ward', 'consult'];
  // block over u0..u1, v0..v1; `long` 'v' turns its long front to the road side
  const B = (u0, u1, v0, v1, rfK, o = {}) => { const lv = o.long === 'v', L = lv ? v1 - v0 : u1 - u0, D = lv ? u1 - u0 : v1 - v0, [x, z] = at((u0 + u1) / 2, (v0 + v1) / 2), S = bld(x, z, L, D, lv ? rf : r, o.fl || 1, o.wall || 'fHosp', rfK, { hip: 0, rh: Math.min(3.4, D * .17), kind: 'ward', mix: wardMix, floor: 'hTile', ...o }); if (rfK !== 'flat') S.box('white', L + 1.5, .22, D + 1.5, 0, S.h - .12, 0); return S; };

  // entrance porch: flat lime-edged roof 3.8 m up, blank wall left, pierced screens either side of a 2.4 m opening
  { const P = HS(-37.7, -7.5, rf), top = 2.8, z = 4.1, side = (k, a, b, y = 0, h = top) => P.box(k, b - a, h, .22, (a + b) / 2, y, z, 0, y === 0);
    P.label('University Hospital'); P.ground('hTile', 9, 8.6, 0, 0, .09); side('hCream', -4.5, -1.15); P.box('hLime', 3.35, 1.15, .27, -2.83, 0, z);
    for (const [a, b] of [[-1.15, .1], [2.5, 4.3]]) { side('breeze', a, b); P.box('hLime', b - a, 1.15, .27, (a + b) / 2, 0, z); } for (const x of [-4.4, .1, 2.5, 4.4]) P.box('hCream', .2, top, .34, x, 0, z);
    for (const e of [-1, 1]) { P.box('hCream', .22, top, 4.2, e * 4.4, 0, -2, 0, true); P.box('breeze', .22, top, 4, e * 4.4, 0, 2.1, 0, true); P.box('hLime', .28, 1.15, 8.3, e * 4.4, 0, 0); }
    P.box('hCream', 10.8, .12, 10, 0, top, .3); P.box('hLime', 10.8, .9, .16, 0, 2.92, 5.3); for (const e of [-1, 1]) P.box('hLime', .16, .9, 10, e * 5.4, 2.92, .3); P.box('grey', 10.6, .1, 9.8, 0, 3.6, .3);
    P.sign('UNIVERSITY HOSPITAL', '#14753f', '#ffffff', 3.2, .52, .9, 2.62, z + .32); P.box('red', .42, .42, .05, 2.8, 2.41, z + .3); P.box('white', .26, .08, .07, 2.8, 2.58, z + .31); for (const e of [-1, 1]) P.box('white', .07, .28, .07, 2.8 + e * .1, 2.48, z + .31); P.box('green', .9, .7, .05, -.5, 1.6, z + .16);
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const x = e > 0 ? 3.75 : -3.7, zz = -2.6 + i * .62; P.box('hBench', .5, .06, .56, x, .44, zz); P.box('hBench', .06, .5, .56, x + e * .26, .5, zz); } for (const e of [-1, 1]) P.hard(.6, 3.2, e * 3.75, -1.4, 0, .9);
    P.ground('slab', 12, 5, 0, 7, .07); }

  // outpatient block behind the porch: the waiting hall sits just inside
  B(-33.4, -25, -29, 8, 'rGrey', { long: 'v', mix, doorX: 4.3, doorW: 2.4, bareF: 1, reception: 6.7, recGen: hospWaiting, sides: 'b', name: 'Outpatient Department' });
  B(-24.8, -17, -22, -5, 'rGreen', { long: 'v' }); B(-24, -19.4, -30, -23, 'rRust', { long: 'v' });
  B(-17, 7, -26, -15, 'rRust', { name: 'Wards' }); B(-16, -1, -2, 9, 'rRust'); B(1.5, 7, -12, 9, 'rGrey', { long: 'v' });
  B(12.5, 25, -32, -5, 'rGrey', { long: 'v', mix: ['ward', 'lab', 'office'] }); B(12.5, 20, -1, 22, 'rGrey', { long: 'v' }); B(22, 26, 0, 24, 'rGrey', { long: 'v' });
  B(-45, -25.6, 16, 23, 'rGreen', { mix: ['pharm', 'office'], sides: 'b', name: 'Pharmacy' }); B(-23.4, -19, 9, 25, 'rRust', { long: 'v' }); B(0, 11.5, 17, 25, 'rRust');
  B(28.5, 57, -49, -34, 'rRust', { name: 'Main Ward' }); B(61, 84, -40, -25, 'rRust'); B(61, 88, -21, -12, 'rGreen', { mix: ['lab', 'consult'] }); B(62, 79, -8, 5, 'rRust');
  B(33.5, 59, -3, 15.5, 'rPaleG', { rh: 3 }); B(31, 46, 27, 34, 'rPale'); B(-36, 0, 32, 38, 'rGrey', { closed: 1 }); B(-47, -37, 31.5, 37.5, 'rGreen');
  B(-36, -5, 50, 56, 'rPale', { closed: 1 }); B(-41, -8, 91.5, 97.5, 'rPale', { closed: 1 }); B(-43, -8, 102.5, 108.5, 'rPale', { closed: 1 });
  B(-18, -5, -61, -46, 'rRust', { hip: 5 }); B(1.5, 7.5, -57, -43, 'rPale', { long: 'v' });
  // green-roofed corner block by the road, its door turned to the car park
  { const S = B(-38, -21, -56, -37, 'rGreen', { hip: 8.6, rh: 3.4 }); S.box('dark', .1, 2.3, 2, -8.56, 0, -2); S.box('hCream', 2.6, .16, 4, -9.4, 2.55, -2); S.sign('KNUST HOSPITAL', '#1f7a43', '#ffffff', 3, .45, -8.72, 2.95, -2, -Math.PI / 2); }

  // Osei Tutu II Medical Complex: two storeys, cream with projecting blue bays, pale green hipped roofs, three wings round a court
  { const kind = { fl: 2, kind: 'ward', mix, floor: 'hTile', hip: 6.5, rh: 3.4 }, N = bld(132, -979, 38, 13, Math.PI, 2, 'hOseiW', 'rPaleG', { ...kind, name: 'Osei Tutu II Medical Complex', doorX: 2, doorW: 2.4, bareF: 1 });
    for (const [x, w] of [[-10, 10], [16.4, 5]]) { N.box('hOseiB', w, 6.4, 1.3, x, 0, 7.15, 0, true); N.box('green', w + .06, .35, 1.4, x, 0, 7.15); }
    N.put('hCream', new THREE.CylinderGeometry(1.7, 1.7, 1.9, 16, 1, true, -.95, 1.9).rotateX(-Math.PI / 2), 2, 1.85, 7.45); for (const e of [-1, 1]) { N.box('hCream', .16, 2.85, .16, 2 + e * 1.4, 0, 8.2); N.hard(.2, .2, 2 + e * 1.4, 8.2); } N.ground('brick' in M ? 'brick' : 'slab', 3.4, 2.6, 2, 7.8, .1);
    N.sign('OSEI TUTU II', '#14613a', '#ffffff', 3.4, .95, 2, 4.35, 6.56, 0, 'MEDICAL COMPLEX'); N.box('hedge', 14, .8, .9, -10, 0, 9.6, 0, true); N.box('white', 39.6, .22, 14.6, 0, 6.28, 0);
    bld(115, -962, 20, 13, -1.8, 2, 'hOseiW', 'rPaleG', kind); bld(143.5, -957, 27, 14, -1.4, 2, 'hOseiW', 'rPaleG', kind); lawn(129.5, -958, 12, 22, 0);
    const A = site(105, -966, -1.8); A.put('rPaleG', new THREE.CylinderGeometry(7, 7, 7, 14, 1, true, -.5, 1).rotateX(-Math.PI / 2), 0, -3.4, 2); for (const a of [-3, 3]) for (const b of [-1.2, 5]) { A.box('white', .22, 3, .22, a, 0, b); A.hard(.3, .3, a, b); } }

  // front lawn between the main road and the service lane: kerb, clipped golden hedge, Norfolk pines and the name board
  { const I = HS(-52.5, -10); I.box('kerb', 5.4, .18, 36.4, 0, 0, 0); I.ground('lawn', 5, 36, 0, 0, .2, 0, 4); for (const x of [-1.9, 1.9]) for (const [a, b] of [[-17, -8], [-6, 3], [5, 17]]) I.box('hedgeY', .9, .75, b - a, x, .15, (a + b) / 2, 0, true);
    I.box('hedgeY', 3.4, .75, .9, 0, .15, 17, 0, true);
    const pine = (z, H) => { const g = [limb(.2, .05, [0, 0, 0], [0, H, 0], 8)], l = []; for (let i = 0; i < 13; i++) { const t = i / 12, y = 1.7 + t * (H - 2), R = 2.6 * (1 - t) + .25; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283 + i * .45; l.push(limb(.2 * (1 - t * .5), .03, [Math.cos(a) * .1, y, Math.sin(a) * .1], [Math.cos(a) * R, y + .3 - t * .1, Math.sin(a) * R], 5)); for (const s of [-.33, .33]) l.push(limb(.13, .02, [Math.cos(a) * R * .45, y + .13, Math.sin(a) * R * .45], [Math.cos(a + s) * R * .92, y + .28, Math.sin(a + s) * R * .92], 4)); } } I.put('hBark', mergeRaw(g), 0, 0, z); I.put('hTree', mergeRaw(l), 0, 0, z); I.hard(.5, .5, 0, z); }; pine(-13, 11); pine(6, 13.5);
    const N = HS(-52.5, 3.2, r - .8); for (const s of [-1.9, 1.9]) N.box('white', .16, 2.6, .16, s, .15, 0); N.sign('UNIVERSITY', '#14753f', '#ffffff', 3.8, 1.5, 0, 2.2, .14, 0, 'HOSPITAL'); N.sign('UNIVERSITY', '#14753f', '#ffffff', 3.8, 1.5, 0, 2.2, -.14, Math.PI, 'HOSPITAL'); }
  for (const [u, v0, v1] of [[-43.4, -34, -13.4], [-43.4, -1.6, 14]]) HS(u, (v0 + v1) / 2).box('hedgeR', 1, 1.05, v1 - v0, 0, 0, 0, 0, true);
  { const [x, z] = at(-47, -10), S = site(x, z, r); S.ground('asphalt', 5.6, 52, 0, 0, .06, 0, 1); }

  // paths, covered ways and court lawns
  const path = (u0, u1, v0, v1, k = 'slab', y = .08) => HS((u0 + u1) / 2, (v0 + v1) / 2).ground(k, u1 - u0, v1 - v0, 0, 0, y); const turf = (u0, u1, v0, v1) => HS((u0 + u1) / 2, (v0 + v1) / 2).ground('lawn', u1 - u0, v1 - v0, 0, 0, .055, 0, 4);
  path(-43, 11.4, -33.4, -31); path(9, 11.4, -50, 25); path(57.6, 59.6, -33, 16); path(11.4, 57.6, -4.4, -3); turf(26, 57, -32, -6); turf(-19, 8.6, -45, -34); turf(-16, 8.6, -14, -3); turf(27, 32, 0, 24);
  { const a = HS(19, -39.5, r + Math.PI / 2 + .62); walkway(a, 2.4, 0, 0, 17, 'green'); a.ground('slab', 2.4, 18, 0, 0, .09); } walkway(HS(10.2, -18), 2.4, 0, 0, 26, 'green');
  { const [x, z] = at(9, -61.7); lot(x, z, 20, 5.4, r, 6, 'paver'); const [X, Z] = at(26.5, -57); lot(X, Z, 6, 9, r, 2, 'paver'); }
}
function court(x, z, w, d, rot, t, fl, wall, rf, o = {}) {
  const S = site(x, z, rot), p = (lx, lz, l, r, q) => { const [X, Z] = S.w(lx, lz), was = plotsOn; plotsOn = false; const B = bld(X + OX, Z, l, t, rot + r, fl, wall, rf, { hip: t / 2 + .8, ...o, ...q, name: 0, id: 0 }); plotsOn = was; return B; };
  const g = (e, s) => o.galleries ? { gal: e, sides: s } : {}; p(0, d / 2 - t / 2, w, 0, g(-1)); p(0, -d / 2 + t / 2, w, o.bk ? Math.PI : 0, { ...g(1), ...o.bk }); p(-w / 2 + t / 2, 0, d - t * 2 + .1, Math.PI / 2, { ...g(1), endGap: o.galleries }); p(w / 2 - t / 2, 0, d - t * 2 + .1, Math.PI / 2, { ...g(-1), endGap: o.galleries });
  S.ground('lawn', w - t * 2, d - t * 2, 0, 0, .07, 0, 4); if (!o.galleries) S.ground('slab', 2, d - t * 2, 0, 0, .1); if (o.name) S.label(o.name); if (o.id) G[o.id] = S; return S;
}
function lot(x, z, w, d, rot, n, key = 'paver') { const S = site(x, z, rot); S.ground(key, w, d, 0, 0, .06); for (let i = 0; i < n; i++) { const lx = -w / 2 + 3 + i * (w - 6) / Math.max(1, n - 1); if (rnd() < .25 || Math.abs(lx) < 4) continue; const [X, Z] = S.w(lx, -d / 2 + 3.4); parkSpots.push({ x: X, z: Z, r: rot + (rnd() < .6 ? 0 : Math.PI) }); } return S; }
function lawn(x, z, w, d, rot = 0, key = 'lawn') { site(x, z, rot).ground(key, w, d, 0, 0, .055, 0, 4); }

function unityLobby(S) { // glazed corridor hall with the assistants' office and turnstiles, from the lobby panorama
  const E = new Emit(), w = 24, d = 14, cz = 5.5; E.cast = true; E.box('terrazzo', 3, .02, cz, w, .1, d); E.fl.push([-9, 15, cz - 7, cz + 7.6, .12, .12, 0]); E.box('white', 3, 3.3, cz, w + 1, .3, d + 1); E.cam.push([-10, 16, cz - 7.5, cz + 7.5, 3.3, 3.6]); for (const x of [-8.5, -3, 9, 14.5]) for (const z of [cz - 6.5, cz, cz + 6.5]) E.box('dark', x, .12, z, .16, 3.2, .16, true);
  E.box('woodPanel', -3.6, .12, 4, 6, 3.2, .14, true); E.box('woodPanel', -.6, .12, 1.6, .14, 1.05, 4.8, true); E.box('white', -.5, 1.2, 1.6, .5, .06, 4.8); E.box('woodPanel', -.6, 2.6, 1.6, .14, .7, 4.8); E.box('board', -3.6, 1.1, 4.12, 4.6, 1.5, .06); for (const s of [1.4, 2.4, 3.4, 4.4]) E.box('steel', s, .12, 10.6, .24, 1, 1.1, true); E.box('woodT', 11.5, .5, 4, 3, .08, .5); E.box('steelD', 11.5, .12, 4, 2.6, .38, .3, true); E.box('corrug', 15, .12, cz, .1, 3.1, d, true); for (const x of [0, 6, 12]) E.box('tube', x, 3.2, cz, 1.4, .06, .3); E.b.tube && 0;
  { const [X, Z] = S.w(3, cz); shapes.push({ cls: 3, x: X, z: Z, w, d, r: S.rot }); } S.ground('slab', 8, 6, 3, 16, .1);
  places3D.push({ S, w: 34, d: 28, fl: 1, h: 3.3, R: 20, id: places3D.length + 1, always: E });
}
function wellness() { // KNUST Wellness Centre (Hale and Hearty Sports Centre): tall white sports hall with a green gabled roof, and the
  // two-storey orange entrance block with the mural porch, traced from the satellite roof and the photo map, Google and visitor photos
  solid('wcOrange', '#eea21f'); solid('wcYellow', '#e3d21a', { roughness: .5 }); solid('wcGlass', '#1d2a30', { roughness: .15, metalness: .4 }); solid('wcFrame', '#f4f4ef'); solid('wcWhite', '#ebe4d1');
  painted('wcBrick', [1.6, 1.6], 512, 512, (g, w, h) => { g.fillStyle = '#4a372c'; g.fillRect(0, 0, w, h); const c = ['#7f5a45', '#6e4b38', '#8c6650', '#74523f', '#93705a', '#665044'], u = 64; for (let y = -2; y < 10; y++) for (let x = -2; x < 10; x++) { const k = ((x - y) % 4 + 4) % 4; g.fillStyle = pick(c); if (k === 0) g.fillRect(x * u + 2, y * u + 2, u * 2 - 4, u - 4); else if (k === 2) g.fillRect(x * u + 2, y * u + 2 - u, u - 4, u * 2 - 4); } speckle(g, w, h, 4000, ['#3e2618', '#d9b9a0'], .25, 3); });
  painted('wcMural', [6, 5], 512, 512, (g, w, h) => { // a hand-painted sports and health mural, bright figures on blue and green
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2f6f9c'); gr.addColorStop(.55, '#3d8f6a'); gr.addColorStop(1, '#2c5a35'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = pick(['#1e4f2e', '#e7c13a', '#c2362b', '#f0e6c8', '#5fb2d6', '#7a3d1d']); g.globalAlpha = .55; g.beginPath(); g.ellipse(rr(0, w), rr(0, h), rr(10, 60), rr(8, 40), rr(0, 3), 0, 7); g.fill(); }
    g.globalAlpha = 1;
    for (let i = 0; i < 7; i++) { const x = 40 + i * 70, y = rr(260, 380), s = rr(.8, 1.3); g.fillStyle = pick(['#5a2e17', '#3b1f10', '#7b4325']); g.strokeStyle = g.fillStyle; g.lineWidth = 14 * s; g.lineCap = 'round';
      g.beginPath(); g.arc(x, y - 95 * s, 16 * s, 0, 7); g.fill(); const a = rr(-.6, .6);
      g.beginPath(); g.moveTo(x, y - 78 * s); g.lineTo(x + a * 20, y - 20 * s); g.moveTo(x, y - 65 * s); g.lineTo(x - 34 * s, y - 40 * s + a * 30); g.moveTo(x, y - 65 * s); g.lineTo(x + 34 * s, y - 85 * s - a * 20);
      g.moveTo(x + a * 20, y - 20 * s); g.lineTo(x - 22 * s, y + 40 * s); g.moveTo(x + a * 20, y - 20 * s); g.lineTo(x + 26 * s, y + 38 * s); g.stroke();
      g.fillStyle = pick(['#d23a2b', '#f2f2f2', '#e8c22e', '#2b6fd0']); g.fillRect(x - 12 * s, y - 72 * s, 26 * s, 40 * s); }
    g.fillStyle = '#f2e5c4'; g.beginPath(); g.arc(430, 90, 34, 0, 7); g.fill();
  });
  const r = -.168, S = site(581.4, -436.1, r), H = 9.6;
  const win = (x, z, y, w, h, n = 1) => { // a white-framed window on a west-facing wall (normal -x), n panes wide
    S.box('wcFrame', .12, h + .16, w + .16, x - .06, y - .08, z); S.box('wcGlass', .08, h, w, x - .1, y, z);
    for (let i = 1; i < n; i++) S.box('wcFrame', .06, h, .06, x - .14, y, z - w / 2 + i * w / n); S.box('wcFrame', .3, .08, w + .3, x - .15, y - .12, z);
  };
  /* sports hall: 25.6 x 15.5 m, walls 9.6 m, ridge running east-west behind a flat west parapet */
  { const T = siteG(S.x, S.z, r); planShell(T, 25.6, 15.5, 3, 'wcWhite', { b: [[4.6, 1.8, 2.5]], r: [[2, 2, 2.3]] }, { tall: 1, plain: 1, floor: 'woodFloor', lamps: [[-8, -4], [0, -4], [8, -4], [-8, 4], [0, 4], [8, 4]], more: E => { // court lines, goals and benches
    const L = (x, z, w, d) => E.box('white', x, .082, z, w, .004, d); L(0, 0, 21, .06); for (const q of [-1, 1]) { L(0, q * 6, 21, .06); L(q * 10.5, 0, .06, 12); L(q * 6.6, 0, .06, 6); E.box('white', q * 11, 2.6, 0, .06, 1.1, 1.8); E.box('steelD', q * 11.4, 0, 0, .16, 3.4, .16, true); E.box('steelD', q * 11.2, 3.1, 0, .5, .08, .08); E.box('red', q * 10.6, 3.05, 0, .45, .04, .45); } L(0, 0, .06, 12); for (const x of [-8, -4, 0]) E.box('bench', x, .45, 7, 2.6, .08, .45, true); } }, { name: '' }); }
  S.box('wcWhite', .5, 1.2, 15.9, -12.8, H - .2, 0); S.box('wcWhite', 26.2, .55, .5, 0, H - .1, -7.9); S.box('wcWhite', 26.2, .55, .5, 0, H - .1, 7.9); S.box('wcWhite', .5, 1.2, 15.9, 12.8, H - .2, 0);
  { const a = Math.atan2(2.1, 7.75), L = Math.hypot(2.1, 7.75) + .5; for (const s of [-1, 1]) S.put('rGreen', new THREE.BoxGeometry(25.8, .14, L), 0, H + .25 + 1.05, s * 3.9, 0, s * a); S.box('rGreen', 25.8, .25, .3, 0, H + 2.3, 0); }
  for (let i = 0; i < 6; i++) { const z = -6.5 + i * 2.6; S.box('wcWhite', .45, H + .9, .75, -13.02, 0, z); } // pilasters on the west face
  for (let i = 0; i < 5; i++) { const z = -5.2 + i * 2.6; S.box('wcGlass', .08, .7, 1.1, -12.85, 7.6, z); S.put('wcWhite', new THREE.BoxGeometry(.6, .1, 1.3), -13.05, 8.42, z, 0, 0, -.5); }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const x = -9.6 + i * 3.2; S.box('wcGlass', 1.6, .8, .08, x, 7.4, s * 7.78); S.box('wcWhite', 1.9, .12, .35, x, 8.3, s * 7.9); }
  S.box('wcFrame', .1, 2.4, 2.2, 12.85, 0, 2); S.box('dark', .06, 2.2, 2, 12.9, 0, 2); // service door at the back
  /* entrance block: two storeys, set back 8 m from the hall face, north of the hall */
  const fx = -4.8, B0 = -7.75, B1 = -23.4, Hb = 7.2;
   S.box('wcWhite', 17.8, Hb, 4.8, fx + 8.9, 0, -21, 0, true); 
  { const at = (x, z, t) => { const [X, Z] = S.w(x, z); return siteG(X, Z, r + t); }; // reception behind the glass doors, a passage beside the hall, and the way through to the court
    planShell(at(fx + 2.5 + 7.65, -15.7, -Math.PI / 2), 5.9, 15.3, 2, 'wcOrange', { f: [[0, 1.6, 2.6]], r: [[2.75, 1.8, 2.5]] }, { rooms: [[-2.7, 2.7, -7.3, -2.6, 'office', 'f', 0, 1.5], [-2.7, 2.7, -7.3, -2.6, 'office', 'f', [1], 1.5]], floor: 'tileL' in M ? 'tileL' : 'terrazzo', lamps: [[0, 4], [0, 0]], more: (E, f, y) => { if (f) return; E.box('white', 1.6, y, 1.2, .7, 1.05, 2.6, true); E.box('wcYellow', 1.24, y + .4, 1.2, .03, .3, 2.6); E.chair(2.2, y, 1.2, -Math.PI / 2, '#22262c'); for (const z of [3, 4, 5]) E.chair(2.4, y, z, -Math.PI / 2, '#2f86cf'); } }, { name: '' });
    planShell(at(fx + 8.9, -10.2, 0), 17.8, 4.9, 2, 'wcOrange', { b: [[-1.5 + 0, 1.8, 2.5]], f: [[.5, 1.8, 2.5]] }, { floor: 'tileL' in M ? 'tileL' : 'terrazzo', lamps: [[-5, 0], [0, 0], [5, 0]], rooms: [[-8.6, -3, -2.1, 2.1, 'office', 'b'], [3, 8.6, -2.1, 2.1, 'consult', 'b']] }, { name: '' }); S.box('wcOrange', 17.8, Hb - 6.4, 4.9, fx + 8.9, 6.4, -10.2); S.box('wcOrange', 15.3, Hb - 6.4, 5.9, fx + 10.15, 6.4, -15.7); }
  S.box('wcWhite', 18.2, 1.3, 15.9, fx + 8.9, Hb, (B0 + B1) / 2); S.box('rGreen', 18.4, .22, 16.1, fx + 8.9, Hb + 1.3, (B0 + B1) / 2);
  for (let i = 0; i < 10; i++) S.box('dark', .06, .35, .9, fx - .12, Hb + .45, B0 - 1 - i * 1.5); // vents in the parapet band
  // orange bay beside the hall: one window below, three above, the bin by the wall
  win(fx, -9.6, 1.1, 1.3, 1.2, 2); for (const z of [-8.7, -10.1, -11.5]) win(fx, z, 4.5, 1.1, 1.05, 2); S.box('mint', .6, 1.05, .6, fx - .7, 0, -11.7);
  // recessed porch with the mural, glass doors and the canopy on two yellow columns
  const pz0 = -12.7, pz1 = -18.6, pc = (pz0 + pz1) / 2, rx = fx + 2.5;
  S.put('wcMural', new THREE.PlaneGeometry(5.9, 2.7), rx - .03, 4.2, pc, -Math.PI / 2); for (const q of [-1, 1]) S.put('wcMural', new THREE.PlaneGeometry(1.95, 2.7), rx - .03, 1.5, pc + q * 1.9, -Math.PI / 2); S.put('wcMural', new THREE.PlaneGeometry(2.5, 5.4), fx + 1.25, 3.15, pz0 - .03, Math.PI); S.put('wcMural', new THREE.PlaneGeometry(2.5, 5.4), fx + 1.25, 3.15, pz1 + .03, 0);
  for (const q of [-1, 1]) { S.box('wcFrame', .1, 2.7, .9, rx - .1, .1, pc + q * 1.27); S.box('wcGlass', .06, 2.4, .72, rx - .17, .2, pc + q * 1.27); S.box('wcGlass', .9, 2.5, .05, rx + .45, .08, pc + q * .8); }
  for (const z of [pc - 2.3, pc + 2.3]) { S.box('wcFrame', .1, 1.3, 1, rx - .1, 1.2, z); S.box('wcGlass', .06, 1.1, .85, rx - .16, 1.3, z); }
  S.box('wcWhite', 3.6, .35, 6.6, fx - .8, 5.6, pc); S.box('wcWhite', 2.2, 2.2, 6.4, fx + 1.1, 5.9, pc);
  S.sign('KNUST', '#1f7a43', '#ffffff', 2.6, .5, fx - 2.62, 6.0, pc, -Math.PI / 2); S.sign('WELLNESS CENTRE', '#1f7a43', '#ffffff', 3.6, .5, fx - 2.62, 5.47, pc, -Math.PI / 2);
  for (const z of [pc - 1.55, pc + 1.55]) { S.cyl('wcYellow', .26, .26, 5.6, fx - 2.1, 0, z, 16); S.cyl('green', .3, .3, .35, fx - 2.1, 0, z, 16);
    for (const d of [-1, 1]) S.put('steel', new THREE.BoxGeometry(.09, 2.3, .09), fx - 2.1, 4.55, z + d * .55, 0, d * .55, 0); S.hard(.6, .6, fx - 2.1, z, 0, 5.6); }
  for (let i = 0; i < 3; i++) S.box('slab', 1 - i * .3 + 2.6, .15 * (i + 1), 6.2, fx - 1.3 + i * .15 + .2, 0, pc); // three steps
  S.put('slab', new THREE.BoxGeometry(5, .2, 1.4), fx - 2.4, .22, pz0 + .9, 0, 0, .09); // ramp on the south side
  for (const z of [pc - 1.9, pc + 1.9]) { S.box('wood', .5, .45, 1.6, rx - .6, 0, z); }
  // white finned wing north of the porch, and the low wing beyond it
  win(fx, pz1 - 1.1, 1.1, 1, 1.9, 1); win(fx, pz1 - 1.1, 4.3, 1, 1.9, 1); S.box('wcWhite', .3, Hb + 1.3, .35, fx - .15, 0, pz1 - .17);
  for (let i = 0; i < 4; i++) S.box('wcWhite', .7, Hb, .18, fx - .35, 0, pz1 - 2.3 - i * .85);
  for (let i = 0; i < 3; i++) for (const y of [1, 4.4]) S.box('wcGlass', .08, 1.9, .55, fx - .05, y, pz1 - 2.73 - i * .85);
  S.box('wcWhite', 11, 4.2, 9.5, fx + 6.2, 0, B1 - 4.75, 0, true); S.box('rGreen', 11.4, .25, 9.9, fx + 6.2, 4.2, B1 - 4.75);
  for (let i = 0; i < 11; i++) S.box('wcWhite', .7, 4.2, .16, fx + .35, 0, B1 - .5 - i * .85); for (let i = 0; i < 10; i++) S.box('wcGlass', .08, 1.6, .55, fx + .72, 1, B1 - .93 - i * .85);
  /* grounds: herringbone brick forecourt and drive, lawn beds edged with white kerbs, the wooden benches */
  S.ground('wcBrick', 22, 40, -16, -10, .07); S.ground('wcBrick', 9, 17, -8.8, -15.5, .075); S.ground('wcBrick', 6, 30, 16, -4, .07);
  S.ground('lawn', 2.6, 15.2, -15, 0, .09, 0, 4); S.box('wcWhite', 3, .12, .25, -15, 0, -7.7); S.box('wcWhite', 3, .12, .25, -15, 0, 7.7); S.box('wcWhite', .25, .12, 15.6, -16.4, 0, 0);
  S.ground('lawn', 3.6, 3.6, -7.5, -9.5, .09, 0, 4); S.box('wcWhite', 3.9, .12, .2, -7.5, 0, -7.6); S.box('wcWhite', .2, .12, 3.9, -9.4, 0, -9.5);
  for (const [x, z] of [[-11, -24], [-13.5, -21], [-9, -27]]) { S.box('wood', 3.2, .08, .9, x, .45, z); S.box('wood', 3.2, .5, .08, x, .55, z + .45); S.box('concrete', .5, .45, .8, x - 1.3, 0, z); S.box('concrete', .5, .45, .8, x + 1.3, 0, z); }
  S.label('KNUST Wellness Centre', -2, -6); G.wellness = S;
}
/* ---------- Faculty area, re-traced from the satellite roofs; fronts from the tour, photo-map and visitor views ---------- */
function facultyMats() {
    painted('hedgeY', [1.6, 1.6], 256, 256, (g, w, h) => { g.fillStyle = '#6f8a1c'; g.fillRect(0, 0, w, h); speckle(g, w, h, 5000, ['#b9cc2c', '#d6dc3e', '#48641a', '#8ea624'], .8, 9); });
    painted('hedgeR', [1.6, 1.6], 256, 256, (g, w, h) => { g.fillStyle = '#2f4f1e'; g.fillRect(0, 0, w, h); speckle(g, w, h, 4200, ['#3f6a28', '#243d17', '#5b7f34'], .8, 9); speckle(g, w, h, 900, ['#d8361f', '#f0562c', '#b9241a'], .95, 7); });

  solid('eOch', 0xcf8a2e); solid('eCream', 0xf0e0bd); solid('oAns', 0xc8862a); solid('sYel', 0xd8a03c); solid('sWhite', 0xefe5cd); solid('medB', 0xc4853a); solid('medO', 0xc98427); solid('medC', 0xf0dca6); solid('medG', 0xb9cdb4); solid('labG', 0x2c7f78); solid('conc2', 0xa9a39a, { roughness: .95 }); solid('scaff', 0x7b6248);
  const pane = (g, x, y, w, h, n, dark = '#39454b', bar = '#d9d6cc') => { g.fillStyle = bar; g.fillRect(x - 4, y - 4, w + 8, h + 8); for (let i = 0; i < n; i++) { const X = x + i * w / n + 2, W = w / n - 4; g.fillStyle = dark; g.fillRect(X, y, W, h); g.fillStyle = 'rgba(160,185,196,.45)'; g.beginPath(); g.moveTo(X, y); g.lineTo(X + W * .7, y); g.lineTo(X, y + h * .8); g.fill(); } }, ac = (g, x, y) => { g.fillStyle = '#efeee8'; g.fillRect(x, y, 38, 27); g.fillStyle = '#80858a'; g.beginPath(); g.arc(x + 14, y + 13, 10, 0, 7); g.fill(); };
  const P = (k, t, bg, f) => { painted(k, t, 512, 205, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); speckle(g, W, H, 900, ['#000', '#fff'], .04, 5); f(g, W, H); }); M[k].own = M[k].tile; };
  P('engW', [8, 3.2], '#f0e0bd', g => { pane(g, 34, 40, 190, 92, 4); pane(g, 290, 40, 190, 92, 4); ac(g, 60, 146); ac(g, 420, 146); });
  P('engC', [8, 3.2], '#ecd9b2', g => { pane(g, 20, 28, 170, 110, 4, '#3a4144', '#c9c2b0'); g.fillStyle = '#e2b8a4'; g.fillRect(206, 28, 58, 177); g.fillStyle = '#6b5140'; g.fillRect(256, 110, 4, 12); pane(g, 290, 28, 200, 110, 5, '#3a4144', '#c9c2b0'); });
  P('sciW', [8, 3.2], '#f1e6cb', g => { for (const x of [40, 296]) { pane(g, x, 46, 176, 96, 4, '#4a3a33', '#b59a7c'); } ac(g, 226, 120); });
  P('medW', [7, 3.2], '#eed79c', g => { for (const x of [48, 304]) { g.fillStyle = '#4a4a44'; g.fillRect(x, 50, 112, 122); g.fillStyle = '#f1efe6'; g.fillRect(x - 6, 172, 124, 8); g.strokeStyle = '#f1efe6'; g.lineWidth = 7; g.strokeRect(x, 50, 112, 122); g.beginPath(); g.moveTo(x + 56, 50); g.lineTo(x + 56, 172); g.moveTo(x, 111); g.lineTo(x + 112, 111); g.stroke(); g.lineWidth = 2.4; for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(x + i * 11.2, 50); g.lineTo(x + i * 11.2, 172); g.stroke(); } for (let r = 1; r < 9; r++) for (let i = r % 2; i < 10; i += 2) { g.beginPath(); g.moveTo(x + i * 11.2, 50 + r * 13.5); g.lineTo(x + (i + 1) * 11.2, 50 + r * 13.5); g.stroke(); } } g.fillStyle = '#cf8a2c'; g.fillRect(0, 210, 512, 24); });
  P('ansW', [9, 3.2], '#efe2c4', g => { pane(g, 14, 40, 484, 74, 9, '#3b4348', '#cfc8b8'); ac(g, 100, 118); ac(g, 380, 118); });
  for (const [k, t] of [['classE', 'LECTURE ROOM'], ['labE', 'LABORATORY'], ['officeE', 'OFFICE']]) { textMat('hs_' + k, 512, 128, g => { g.fillStyle = '#1b6a43'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 58px Archivo,Arial'; g.fillText(t, 256, 68); }); M['hs_' + k].tile = [1.2, .3]; }
}
// projecting floor beams and fins, so the frame of a block has real depth
function gridFront(S, w, d, fl, bay, key, sides = 'fb', out = .3) {
  const n = Math.max(1, Math.round(w / bay)), h = fl * 3.2;
  for (const c of sides) { const e = c === 'f' ? 1 : -1, z = e * (d / 2 + out / 2); for (let f = 1; f <= fl; f++) S.box(key, w + .4, .42, out, 0, f * 3.2 - .3, z); for (let i = 0; i <= n; i++) S.box(key, .34, h - 3.2, out + .06, -w / 2 + i * w / n, 3.2, z); for (const s of [-1, 1]) S.box(key, .4, 3.2, out + .06, s * w / 2, 0, z); }
  for (const s of [-1, 1]) for (let f = 1; f <= fl; f++) S.box(key, out, .42, d + .4, s * (w / 2 + out / 2), f * 3.2 - .3, 0);
}
function* faculty() {
  facultyMats(); const PI = Math.PI, E = { sg: 'E', kind: 'class', mix: ['class', 'lab', 'class', 'office'] }, V = (x0, z0, x1, z1) => Math.atan2(-(z1 - z0), x1 - x0);

  lot(658, 512, 48, 14, .2, 8, 'asphalt'); lot(1112, 503, 48, 12, .2, 8, 'paver'); lot(1046, 468, 44, 15, PI / 2 + .13, 7, 'asphalt'); FLATS.push({ x: 1118 - OX, z: 468, w: 58, d: 66, r: .2 }, { x: 814 - OX, z: 493.1, w: 92, d: 92, r: .15 }); // each big court sits on one level
  /* College of Engineering */
  yield; sameLuck(engBamfo); // the Bamfo-Kwakye (Aeroplane) Building and its lawn: eng.js
  yield; { const S = bld(993, 519.5, 64, 14, .187, 4, 'engW', 'rTeal', { ...E, mix: ['lab', 'class', 'office'], hip: 1, rh: 1.6, doorX: -13.33, reception: 10, recGen: vodaCafe, bareF: 1, name: 'Vodafone Block (Engineering Labs II)' }); gridFront(S, 64, 14, 4, 5.3, 'eOch'); S.sign('INTERNATIONAL STUDENTS OFFICE', '#1f7a43', '#ffffff', 5, .8, 18, 2.6, -7.6, PI); const t = site(1024, 498, .187); t.box('red', 1.5, 4.6, .35, 0, 0, 0, 0, true); t.sign('VODAFONE', '#d5261f', '#ffffff', 1.3, .5, 0, 3.4, .25); }
  kwamiCivil();
  yield; { // Petroleum Building: five storeys round a court, brick-red screen panels on the end walls
    engMats(); const S = court(1115, 458.5, 50, 36.5, .2, 11.5, 5, 'engW', 'rPaleG', { ...E, mix: ['class', 'office', 'lab'], ...petroMats(), name: 'Petroleum Building' }); petroCourt(S); for (const e of [-1, 1]) { const f = siteG(...S.w(0, e * 12.5), S.rot + (e < 0 ? PI : 0)); gridFront(f, 50, 11.5, 5, 5, 'eOch', 'f'); for (let y = 1; y < 5; y++) for (const x of [-22.4, 22.4]) f.box('enBrz', 4.2, 1.7, .16, x, y * 3.2 + .7, 5.87); } for (const e of [-1, 1]) for (let y = 1; y < 5; y++) for (const z of [-14, 14]) S.box('enBrz', .16, 1.6, 3.6, e * 25.1, y * 3.2 + .8, z); S.sign('PETROLEUM BUILDING', '#1f7a43', '#ffffff', 5, 1, 0, 3, 18.85); for (const e of [-1, 1]) for (let f = 1; f <= 5; f++) S.box('eOch', .3, .42, 36.5, e * 25.15, f * 3.2 - .3, 0); }
  yield; { const t = site(1118, 421, .2); t.ground('slab', 58, 6, 0, 0, .09); t.put('rPaleG', gable(58, 6, 1.3, 0, .4), 0, 2.9, 0); for (let i = 0; i <= 11; i++) for (const z of [-2.8, 2.8]) { t.box('steel', .12, 2.9, .12, -28.5 + i * 5.18, 0, z); } for (let i = 0; i < 10; i++) { t.box('woodT', 3, .08, .9, -25.6 + i * 5.18, .72, 0); t.hard(3, .9, -25.6 + i * 5.18, 0, 0, .8); for (const z of [-.9, .9]) t.box('bench', 3, .45, .35, -25.6 + i * 5.18, 0, z); } t.label('Engineering study tent'); }
  yield; { // New Engineering Block: four ochre and cream storeys, open balconies with white rails towards the Petroleum Building (photo map)
    const S = bld(1118, 537, 29, 33, .2 + PI, 4, 'engW', 'rTeal', { ...E, gen: roomPlan, mix: ['class', 'lab', 'office'], hip: 12, rh: 4, bareF: 1, name: 'New Engineering Block' }), z = 16.5; for (const s of [-1, 1]) { S.box('eOch', 4.6, 13.4, 2.6, s * 12.3, 0, z + 1.3, 0, true); S.box('dark', .9, 11.6, .1, s * 10.7, .8, z + 2.62); for (let f = 1; f < 5; f++) { S.box('eOch', .3, .45, 33, s * 14.65, f * 3.2 - .3, 0); S.box('eCream', .96, .14, .12, s * 10.7, f * 3.2 - .2, z + 2.64); } for (let k = 0; k <= 6; k++) S.box('eOch', .3, 12.8, .4, s * 14.65, 0, -z + k * 5.5); }
    for (let f = 1; f < 5; f++) { S.box('eCream', 20, .4, 2.5, 0, f * 3.2 - .3, z + 1.25); if (f < 4) { S.box('white', 20, .07, .07, 0, f * 3.2 + 1.1, z + 2.4); S.box('white', 20, .05, .05, 0, f * 3.2 + .6, z + 2.4); for (let k = 0; k <= 10; k++) S.box('white', .06, 1, .06, -10 + k * 2, f * 3.2 + .1, z + 2.4); } } for (const x of [-5, 5]) S.box('eCream', .45, 12.8, .45, x, 0, z + 2.2, 0, true); S.ground('slab', 20, 4, 0, z + 2, .08);
    for (const [q, r, l] of [[1112, 503, .2], [1112, 494, .2]]) { const T = site(q, r, l); for (const x of [-15, 0, 15]) { T.put('rGreen', gable(14, 4.6, .8, 2.2, .1), x, 2.5, 0); for (const e of [-6, 6]) T.box('dark', .12, 2.5, .12, x + e, 0, -1.9, 0, true); } } // green shade canopies over the parking
    // the concrete frames going up beside it, as the satellite shows them
    for (const [X, Zz, a, b, n, m, fl] of [[1144, 533, 23, 23, 5, 5, 2], [1172, 526, 28, 38, 6, 7, 2]]) { const T = site(X, Zz, .2); T.ground('slab', a + 2, b + 2, 0, 0, .08); if (a > 25) T.label('Engineering extension (under construction)'); for (let f = 0; f < fl; f++) { for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = -a / 2 + i * a / (n - 1), y = -b / 2 + j * b / (m - 1); T.box('conc2', .4, 3.4, .4, x, f * 3.4, y); if (!f) T.hard(.4, .4, x, y); } T.box('conc2', a, .3, b, 0, f * 3.4 + 3.1, 0); } } }
  kumapley();
  wascal();
  yield; sameLuck(engLabs); // the saw-tooth laboratories and the workshops: eng.js
  bld(795, 598, 24, 12, .12, 1, 'engW', 'rRust', { ...E });

  /* College of Science: Aboagye Menyeh Complex, five white storeys with yellow parapets round two courts, a drive-through under the front */
  scienceComplex();
  physicsDept(); bld(850.9, 487.2, 24, 12, .15, 3, 'sciW', 'rBlue', { ...E, hip: 3, rh: 1.6 }); scienceHall(bld(866, 511, 31, 15, PI / 2 + .1, 2, 'sciW', 'rBlue', { ...E, rh: .5 }));
  pharmacyWalls(); pharmacyTower(bld(803.6, 388.5, 32, 48, .1, 5, 'ph5', 'rGreen', { hip: 14, rh: 2.4, sg: 'E', kind: 'class' }));
  bld(849, 387, 13, 18, .1, 2, 'sciW', 'rRust');

  /* Chemistry block (F. A. Kufuor Building) and its lecture theatre beside the road: chem.js */
  yield; chemBuild();

  /* Faculty of Biological and Environmental Science: two storeys, cream with mustard posts and a mustard porch */
  biological(E, V);

  /* School of Medicine and Dentistry, and the health-science rows behind it */
  sameLuck(healthBuild); // five rows, AFREhealth and the yards: health.js

  /* Pharmacy */
  pharmacyRanges(bld(862, 364, 84, 14, .1, 4, 'phW', 'rRust', { ...E, rh: 1.4, mix: ['lab', 'class', 'office'], name: 'Faculty of Pharmacy', doorX: 22, doorW: 5, bareF: 1 }), bld(836.5, 410.7, 54, 14, .19, 3, 'phW', 'rRust', { ...E, rh: 1.4, reception: 9, recGen: pharmLibrary, name: 'Tackie Building (Pharmacy library)' })); pharmacyHall(E); 

  /* College of Humanities and Social Sciences: old Social Sciences block, T. Owusu Ansah Complex, new Faculty complex */
  yield; sameLuck(socialBuild); // social.js

  /* N Block and the planning, architecture and studio blocks */
  nBlock();
  yield; { // Trevalion Block: three floors behind long grey louvres over a cream ground floor striped with ochre fins
    painted('louvG', [4, 2.4], 256, 154, (g, W, H) => { g.fillStyle = '#3a3f42'; g.fillRect(0, 0, W, H); for (let y = 0; y < 10; y++) { const q = g.createLinearGradient(0, y * 15.4, 0, y * 15.4 + 11); q.addColorStop(0, '#c9c9c4'); q.addColorStop(1, '#8b8e8d'); g.fillStyle = q; g.fillRect(0, y * 15.4 + 1, W, 10.5); } g.fillStyle = 'rgba(40,44,46,.5)'; g.fillRect(0, 0, 3, H); });
    const S = bld(1084.5, 355.5, 38, 13, .19 + PI, 4, 'engW', 'rPaleG', { ...E, open: 'studio', floor: trevMats(), rh: 1.6, name: 'Trevalion Block (Architecture studios)' }); trevFront(S); for (const e of [-1, 1]) { for (let f = 0; f < 4; f++) S.box('trvLouv', 37.8, 2.2, .3, 0, f * 2.42 + 3.35, e * 7.1); S.box('dark', 38, 9.5, .1, 0, 3.2, e * 6.75); for (let i = 0; i <= 22; i++) { const x = -18.7 + i * 1.7; if (Math.abs(x) > 2.4) S.box(i % 2 ? 'eOch' : 'eCream', .3, 3.1, .35, x, 0, e * 6.7); } S.box('hedge', 14, .8, .8, e * 10, 0, e * 8.6, 0, true); } for (const e of [-1, 1]) { S.box('eCream', .4, 3.6, 13.4, e * 19.1, 0, 0); S.box('eOch', .5, 9.8, 14.2, e * 19.1, 3.4, 0); } } sameLuck(artBuild); // art.js

  /* L.I. Andoh Block: four low ochre pavilions with green hipped roofs and lanterns */
  yield; { FLATS.push({ x: 681 - OX, z: 322, w: 52, d: 52, r: .1 }, { x: 1069 - OX, z: 239, w: 42, d: 46, r: .1 }); const pav = (x, z, w, o) => { const S = bld(x, z, w, w, .1 + (o.b ? PI : 0), 1, o.wall, 'rGreen', { hip: w * .5, rh: 2.3, kind: 'office', enter: 1, gen: o.gen || pavilion, bareF: 1, name: o.n }); for (const s of [-1, 1]) { S.box(o.base, .3, 1.1, w + .4, s * (w / 2 + .1), 0, 0); S.box(o.base, w + .4, 1.1, .3, 0, 0, -w / 2 - .1); S.box(o.base, w / 2 - 1.6, 1.1, .3, s * (w / 4 + .8), 0, w / 2 + .1); for (let k = -1; k <= 1; k++) S.box('dark', .1, 1.5, 2.2, s * (w / 2 + .06), 1.3, k * w * .3); } S.box('cream', 2.4, .5, 2.4, 0, 5, 0); S.box('dark', 2.2, .35, 2.2, 0, 5.4, 0); S.put('rGreen', gable(2.4, 2.4, .8, 1.2, .4), 0, 5.75, 0); return S; };
    [[1062, 226], [1078, 231], [1061, 246], [1076, 250]].forEach(([x, z], i) => pav(x, z, 13, { wall: 'oAns', base: 'eCream', n: i ? 0 : 'L.I. Andoh Block', b: i < 2 ? 0 : 1 }));
    { const g = site(1068.6, 255.5, .1); for (const s of [-1, 1]) g.box('oAns', .5, 3.4, 5, s * 2, 0, 0, 0, true); g.box('oAns', 5.2, .9, 5.4, 0, 3.1, 0); g.sign('L.I. ANDOH BLOCK', '#14613a', '#ffffff', 3.4, 1, 0, 3.5, 2.78); g.ground('paver', 5, 9, 0, 3, .1); g.ground('slab', 3.4, 26, 0, -14, .1); } // name board over the way in
    { const b = site(1066, 290.4, PI / 2 - .1); b.box('white', .5, 1.1, .5, 0, 0, 0, 0, true); b.put('red', new THREE.BoxGeometry(5, .1, .08), 2.6, 1, 0, 0, 0, .9); } // raised car barrier on the college road
  /* Obesse-Jecty Block (GRASAG): four one-storey pavilions with lantern roofs; the entrance with its name board stands between the front pair */
    [[693, 315], [669, 313], [688, 334], [668, 334]].forEach(([x, z], i) => pav(x, z, 14, { wall: 'eCream', base: 'eOch', n: i ? 0 : 'Obesse-Jecty Block (GRASAG)', gen: i ? 0 : obesseInside, b: i < 2 ? 1 : 1 }));
    const g = site(681, 306, .1 + PI); for (const s of [-1, 1]) { g.box('eCream', 1.5, 4, 7, s * 2.6, .3, 0, 0, true); g.box('dark', .06, 2.7, 1.1, s * 1.8, .4, 3.2); } g.box('eCream', 6.9, 1.2, 7.2, 0, 3.3, 0); g.box('eOch', 7.1, .3, 7.4, 0, 4.4, 0); g.sign('OBESSE-JECTY BLOCK', '#1b6a5a', '#ffffff', 3.2, 1, 0, 3.85, 3.72); g.box('slab', 6.7, .3, 7, 0, 0, 0); for (let k = 0; k < 2; k++) g.box('slab', 4, .15 * (2 - k), .5, 0, 0, 3.75 + k * .5); g.ground('slab', 4, 30, 0, -17, .1); g.box('red', 2, 1, .1, 6.6, 1.2, .2); g.sign('GRASAG NOTICES', '#7d1f22', '#ffffff', 1.8, .8, 6.6, 1.7, .3); }
  /* College of Art and Built Environment: finished and in use. Nine levels behind a bowed front of blue glass and grey bands,
     a round glazed corner with rust columns to the north and a cream balcony tower to the south (visitor photos, April to July 2026) */
  yield; { solid('cabGrey', 0xc3c6c9, { roughness: .45, metalness: .25 }); solid('cabRust', 0x8c4a3a); solid('cabTan', 0xd9b98c);
    painted('cabBlue', [6, 3.2], 512, 273, (g, W, H) => { const q = g.createLinearGradient(0, 0, W, H); q.addColorStop(0, '#2c78bd'); q.addColorStop(.5, '#5aa6dc'); q.addColorStop(1, '#1f5f9e'); g.fillStyle = q; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(60, 0, 90, H); g.fillRect(300, 0, 60, H); g.strokeStyle = '#1a3f66'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, H); g.stroke(); } for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(0, i * 136); g.lineTo(W, i * 136); g.stroke(); } });
    painted('cabLouv', [4, 3.2], 256, 205, (g, W, H) => { g.fillStyle = '#6e767b'; g.fillRect(0, 0, W, H); g.fillStyle = '#e8e9e6'; for (let i = 0; i < 16; i++) g.fillRect(i * 16, 0, 9, H); g.fillRect(0, 0, W, 14); g.fillRect(0, 100, W, 8); });
    painted('cabW', [7, 3.2], 512, 234, (g, W, H) => { g.fillStyle = '#e6d3b0'; g.fillRect(0, 0, W, H); for (const x of [40, 290]) { g.fillStyle = '#f2ead8'; g.fillRect(x - 8, 52, 196, 116); g.fillStyle = '#2f6fa8'; g.fillRect(x, 60, 180, 100); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x, 60, 60, 100); g.strokeStyle = '#d8dde0'; g.lineWidth = 4; for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(x + i * 60, 60); g.lineTo(x + i * 60, 160); g.stroke(); } } }); for (const k of ['cabBlue', 'cabLouv', 'cabW']) M[k].own = M[k].tile;
    const r = -PI / 2 + .15, FL = 9, H = FL * 3.2; FLATS.push({ x: 1152 - OX, z: 279, w: 70, d: 40, r });
    cabeBuilding(r, FL); cabeApproach(); site(1119, 271, .15).ground('asphalt', 18, 17, 0, 0, .155);
    bld(1141, 230.5, 24, 11, .2, 2, 'engW', 'rPale', { ...E, name: 'Ablor Building' });
    const b = site(1066, 292, -PI / 2 + .3); b.sign('COLLEGE OF ART AND BUILT ENVIRONMENT', '#14613a', '#ffffff', 4.4, 1.5, 0, 2.5, 0); for (const s of [-1.7, 1.7]) b.box('steel', .1, 2, .1, s, 0, -.1); b.box('hedgeY' in M ? 'hedgeY' : 'hedge', 6, .7, .9, 0, 0, .9, 0, true); }
}
/* ---------- North side fronts, from the tour and photo-map panoramas ---------- */
// KNUST Islamic Centre: see kic.js
const reciters = []; // [x, z, y, facing, kind], filled by the hall, drawn by reciteTick in play code
// Footprints traced from the satellite roofs: centre x, z, length, depth, turn
const NT = { laundry: [53.6, -828.1, 60, 62.5, -0.523], lshed: [101.4, -835.2, 33.6, 8.4, 1.041], fire: [7.6, -797.2, 18.8, 19.3, -0.44], fire2: [-16.5, -776.4, 15.3, 3.6, 1.019], fire3: [12.9, -756.6, 22, 9.4, -0.525], ts1: [-32, -837.3, 37.6, 6.7, -0.499], ts2: [0.1, -838.2, 37.7, 6.4, 1.012], ts3: [-64.4, -833.9, 36.1, 6.4, 0.983], ts4: [-59.8, -807.7, 34.2, 6.4, -0.359], shedA: [-111, -731, 51, 72, 2.519], shedB: [-59.3, -705.5, 48, 72.7, 2.519], maint: [-7.6, -695.2, 17.5, 16.8, -0.412], kiosk1: [6.6, -678.6, 13.6, 7.6, -0.298], fill: [103.7, -732.1, 19.7, 13.4, -0.418], shopf: [107.2, -744.2, 11.3, 4.9, -0.785], flatg: [53, -734.3, 22, 18, -0.525], flatL: [73.2, -722.6, 26.9, 7.2, -0.381], cafe: [105.2, -787.3, 17.5, 18.2, -0.54], presb: [191.9, -694.5, 24, 23.1, 2.846], angl: [243.5, -699.8, 33.2, 21.2, 1.691], hall: [238.8, -671, 15, 9, -0.067], kojo: [-201, -626.2, 60, 12, 0.007], comm: [-135, -620.5, 68, 37, -0], pharmy: [-86, -622, 20, 24, -0], shea: [-239.6, -671.5, 39.7, 16.9, 0.857], kiraA: [-43.9, -531.6, 30.9, 9.1, 2.893], kiraB: [-10.9, -542.2, 44.4, 12.5, -2.115], kiraC: [-13.6, -578.3, 35.6, 8.6, -2.237], wiki: [-33.1, -490.3, 37.3, 8.2, 2.786], comA: [-24.5, -640.9, 56, 9.1, -0.268], comB: [-3.5, -657.4, 36.3, 8.1, 1.709], icy: [20.7, -648.8, 20.5, 7.1, 0.82], cult1: [80.5, -626.5, 42.5, 6.7, 5.82], cult2: [83.7, -635.9, 34.4, 6.4, 2.691], cult3: [105.6, -626.7, 15.7, 7.2, 2.678], tek: [123.5, -636.5, 28.6, 12, -0.432], tek2: [137.5, -661, 22.5, 17.1, -0.364], tek3: [155.3, -661.6, 8.9, 10.3, -0.464], art1: [157, -626.5, 30.8, 8.6, -0.624], art2: [163.6, -634.9, 38.3, 6.4, -0.711], art3: [179.6, -651, 38.4, 6.4, -0.675], art4: [121, -608.5, 31.4, 6.4, -0.535], art5: [153.4, -597.1, 28.6, 6.4, -0.637], art6: [150.1, -580.4, 29.4, 7.2, -0.616], art7: [90.2, -592.7, 48.5, 6.4, -0.565], art8: [123.7, -571.4, 34.4, 6.4, -0.62], art9: [144.5, -571, 27, 6.4, -0.681], art10: [86.2, -561.7, 63, 6.4, -0.57], art11: [145.4, -549.1, 15.3, 7.2, -0.552], clus1: [222.2, -614.5, 17.2, 11.2, -0.62], clus2: [184.4, -591.7, 16.4, 6.8, 0.656], clus3: [205.4, -594.9, 18, 14.1, -0.588], eduIn: [141.3, -481, 32.4, 20, -2.159], nurs: [42.4, -527.6, 38.1, 6.4, -0.522], nurs2: [16.3, -533.3, 26.2, 6.4, -2.383], block: [82.6, -522.7, 42, 19.7, -0.667], redsh: [69.9, -482.4, 40.3, 11.3, -2.339], econ: [3.8, -458.2, 62, 8.5, 2.297], bung1: [166.9, -527.1, 14.1, 12.3, -0.142], lawA: [271.3, -523.2, 30.6, 20.4, -0], lawN: [262.6, -550.2, 41, 15.8, -0.015], lawT: [279, -561, 10, 18, -0], lawL: [220, -474.2, 22, 25.6, -0], slab: [357.3, -597.1, 54.9, 41, 0.183], mosq: [370, -542.8, 20, 26.5, -1.369], upkA: [-145.5, -425.1, 36.9, 10.7, -0.709], upkB: [-120.2, -422.2, 36.8, 19.1, 0.785], upkC: [-141, -449, 18.3, 19.1, 2.41], oldh: [-192.3, -476.1, 27.8, 15.6, 1.043], srcT: [344, -457.5, 56, 17, -0], srcL: [309.4, -406.6, 81.5, 16.2, 1.681], srcR: [385.5, -412.9, 82.7, 14.1, -1.437], srcB: [351, -363.5, 54, 17, -0], srcM: [348, -412.4, 64.1, 19, -1.524], ulz1: [173.4, -418.3, 19.8, 12.1, 0.132], ulz2: [163.6, -402.9, 14.3, 13.1, 0.211], ulz3: [189, -408, 16.7, 13.1, 0.181], ulz4: [179.8, -390.5, 22.4, 13.1, 0.18], clinic: [133, -307, 26, 16, -1.571], clin2: [133, -285, 20, 8, -0], bis1: [122, -385.5, 19, 12, 1.571], bis2: [127.5, -354, 16, 13, 1.571], cer1: [85.3, -366.4, 30.5, 8, -1.166], cer2: [70.9, -388.2, 18.4, 8.4, 0.512], cer3: [61.1, -366.7, 13.6, 9.8, 0.298], cer4: [74.6, -347.4, 11.4, 10, -0.661], cer5: [61.2, -344.6, 14.8, 11.6, -0.494], cer6: [88.7, -314.1, 11.7, 13, -0.349], under: [201, -295.6, 56, 16, -0], yard2: [249.9, -335.7, 31.8, 7, 1.349] };
function* northFronts() {
  const B = (k, fl, wall, rf, o = {}) => bld(...NT[k], fl, wall, rf, o), TS = k => site(NT[k][0], NT[k][1], NT[k][4]);
  const PI = Math.PI, E = { sg: 'E', kind: 'class', mix: ['class', 'office'] };
  // Faculty of Law: two storeys behind deep ochre fins, a heavy cream roof slab, blue glass blocks at the corners, porch and ramp
  yield; { lawFaculty(NT);
    // law library: two storeys under a pale hipped roof
    lawLibrary(NT); }
  // Jubilee Mall, seen from the Commercial Area on its north side: stone gate towers, a deep arch round a red drum, glazed corner bays on red posts
  jubileeMall();
  // Commercial Area arcade: white slab on V-shaped legs

  // J. Harper Building: one storey round a court, pale green roofs, gabled porch on brick piers
  yield; { const S = court(-197, -556, 78, 34, -.45, 12, 1, 'engW', 'rHarp', { sg: 'E', kind: 'office', mix: ['office', 'class'], name: 'J. Harper Building' }), z = 17; if (!M.jBrick) painted('jBrick', [1.2, .9], 256, 192, (g, w, h) => { g.fillStyle = '#cdb79a'; g.fillRect(0, 0, w, h); for (let r = 0; r < 12; r++) for (let q = -1; q < 5; q++) { g.fillStyle = pick(['#a4502f', '#b45c37', '#984528', '#bd6a44']); g.fillRect(q * 60 + (r % 2) * 30 + 2, r * 16 + 2, 56, 12); } });
    for (const s of [-1, 1]) { S.box('jBrick', 1.1, 3, 1.1, s * 3.4, 0, z + 4, 0, true); S.box('eOch', 1.3, .35, 1.3, s * 3.4, 0, z + 4); S.box('hedgeR', 11, .9, 1.2, s * 13, 0, z + 2.6, 0, true); } const g = gable(5.4, 8.2, 2.3, 0, .6).rotateY(PI / 2); S.put('rHarp', g, 0, 3.05, z + 2.6); S.sign('J. HARPER BUILDING', '#1c3f34', '#dfe8c8', 2.8, .8, 0, 3.4, z + 1); S.ground('paver', 60, 10, 0, z + 8, .07); }
  // wall sheets drawn from the photo-map panoramas
  if (!M.artW) { const W = (k, t, bg, f) => { painted(k, t, 512, 205, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); speckle(g, w, h, 800, ['#000', '#fff'], .04, 5); f(g, w, h); }); M[k].own = M[k].tile; }, win = (g, x, y, w, h, n, d = '#34393b', b = '#c4c0ae') => { g.fillStyle = b; g.fillRect(x - 5, y - 5, w + 10, h + 10); g.fillStyle = d; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(165,188,198,.35)'; g.fillRect(x, y, w, h * .3); g.strokeStyle = b; g.lineWidth = 3; for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(x + i * w / n, y); g.lineTo(x + i * w / n, y + h); g.stroke(); } }, ac = (g, x, y) => { g.fillStyle = '#efeee8'; g.fillRect(x, y, 38, 28); g.fillStyle = '#83878a'; g.beginPath(); g.arc(x + 14, y + 14, 10, 0, 7); g.fill(); };
    W('artW', [8, 3.2], '#efe6c4', (g, w, h) => { g.strokeStyle = '#d2c69c'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * 86, 0); g.lineTo(i * 86, h); g.stroke(); } g.fillStyle = '#cf8a34'; g.fillRect(0, h * .84, w, h); for (const x of [60, 316]) win(g, x, 62, 100, 72, 6); });
    W('ecoW', [7, 3.2], '#ece2bd', (g, w, h) => { g.fillStyle = '#d9971f'; for (const x of [0, 232, 256, 488]) g.fillRect(x, 30, 24, 175); for (const x of [70, 326]) win(g, x, 44, 120, 90, 5, '#3a4043', '#e9e4d2'); });
    W('mntW', [9, 3.6], '#ddd3bd', (g, w, h) => { g.fillStyle = 'rgba(110,90,66,.16)'; for (let i = 0; i < 18; i++) g.fillRect(rnd() * w, 0, 5 + rnd() * 22, h * (.2 + rnd() * .6)); g.fillStyle = '#8f8570'; g.fillRect(0, h - 12, w, 12); win(g, 180, 26, 150, 34, 8, '#2e3234', '#a89d86'); });
    W('kojW', [6, 3.2], '#d9ceb2', (g, w, h) => { g.fillStyle = '#23292c'; g.fillRect(0, 62, w, 108); g.fillStyle = '#7f8f96'; for (let i = 0; i < 10; i++) g.fillRect(i * 51 + 3, 66, 20, 44); g.strokeStyle = '#d8d6cf'; g.lineWidth = 4; for (let i = 0; i <= 10; i++) { g.beginPath(); g.moveTo(i * 51.2, 62); g.lineTo(i * 51.2, 170); g.stroke(); } g.strokeStyle = '#b9ac8d'; g.lineWidth = 2; for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, 60); g.stroke(); } });
    W('srcW', [8, 3.2], '#efe8d2', g => { for (const x of [24, 190, 356]) win(g, x, 44, 128, 100, 7, '#3b3433', '#9b8f80'); });
    W('impW', [7, 3.2], '#efdcae', (g, w, h) => { for (const [x, a, b, c] of [[28, 40, 62, 62], [104, 40, 62, 62], [196, 24, 62, 128], [330, 40, 62, 62]]) { g.fillStyle = '#26282c'; g.fillRect(x - 3, a - 3, b + 6, c + 6); g.fillStyle = '#2f62b8'; g.fillRect(x, a, b, c); g.fillStyle = '#6d9be0'; g.beginPath(); g.moveTo(x, a + c * .7); g.lineTo(x + b * .6, a); g.lineTo(x + b, a); g.lineTo(x, a + c); g.fill(); g.fillStyle = '#26282c'; g.fillRect(x + b / 2 - 2, a, 4, c); } });
    W('cliW', [8, 3.2], '#e9dfc2', (g, w, h) => { g.fillStyle = '#3c78b4'; g.fillRect(0, 0, w, 26); for (const x of [40, 296]) win(g, x, 56, 150, 84, 6, '#33393c', '#d8d3c4'); });
    W('murW', [10, 3.4], '#e6e4dc', (g, w, h) => { for (let i = 0; i < 26; i++) { g.fillStyle = pick(['#5b7fae', '#2f4f7c', '#d58a34', '#c9b23c', '#7c9a8a', '#303338', '#a7bccd']); g.beginPath(); const x = rnd() * w, y = 60 + rnd() * 120; g.moveTo(x, y); for (let k = 0; k < 4; k++) g.quadraticCurveTo(x + rr(-60, 60), y + rr(-60, 60), x + rr(-50, 50), y + rr(-50, 50)); g.fill(); } g.fillStyle = '#4a4238'; g.fillRect(0, 0, w, 22); for (const x of [60, 220, 380]) win(g, x, 44, 90, 54, 4); });
    W('tekW', [6, 3.2], '#efe4c6', (g, w, h) => { g.fillStyle = '#8f9697'; g.fillRect(0, 0, w, 64); g.fillStyle = '#7b8283'; for (let i = 0; i < 40; i++) g.fillRect(i * 13, 0, 5, 64); g.fillStyle = '#cd8b31'; for (const x of [0, 164, 328]) g.fillRect(x, 64, 20, 141); win(g, 50, 90, 88, 62, 4); win(g, 214, 90, 88, 62, 4); win(g, 378, 90, 88, 62, 4); });
    W('ulzW', [6, 3.2], '#e8dfc4', (g, w, h) => { g.fillStyle = '#8d9294'; g.fillRect(0, 0, w, 34); g.fillStyle = '#cf8f33'; g.fillRect(0, 34, 18, 171); g.fillRect(256, 34, 18, 171); for (const x of [50, 306]) win(g, x, 62, 160, 82, 6); });
    W('comW', [6, 3.2], '#e4dcc8', (g, w, h) => { g.fillStyle = '#b9ae98'; g.fillRect(0, h - 26, w, 26); win(g, 24, 40, 200, 96, 6, '#2f3639'); win(g, 284, 40, 200, 96, 6, '#2f3639'); ac(g, 236, 150); });
    solid('impRed', 0xb3332c); solid('impGrey', 0x7d8285); solid('fillLime', 0xb7d33a); solid('mqW', 0xeee5cd); solid('chPeach', 0xe8c39a); solid('chPurp', 0x5d3f6a); solid('fireR', 0xc4231d, { roughness: .35, metalness: .2 }); solid('carpet', 0x7a1f2b); solid('carpetL', 0xd8b36a);
  }
  const A = { sg: 'E', kind: 'lab', mix: ['lab', 'class', 'office'], rh: 1.7 }, F1 = { sg: 'E', kind: 'office', mix: ['office', 'class'], rh: 2 };
  // College of Art: every workshop row in its own place, cream panels on an orange base under ribbed roofs
  for (const [k, rf, n] of [['art1', 'rGrey'], ['art2', 'rGrey'], ['art3', 'rRed'], ['art4', 'rGrey'], ['art5', 'rGrey'], ['art6', 'rPale'], ['art7', 'rPale'], ['art8', 'rGrey', 'College of Art'], ['art9', 'rGrey'], ['art10', 'rGrey'], ['art11', 'rGrey'], ['clus1', 'rPale'], ['clus2', 'rPale'], ['clus3', 'rRed']]) { const S = B(k, 1, 'artW', rf, { ...A, name: n }); S.box('white', NT[k][2] + 1.5, .2, NT[k][3] + 1.5, 0, 3.08, 0); if (n) { const [, , w, d] = NT[k]; S.sign('COLLEGE OF ART', '#efe6c4', '#33352f', 3.4, 1, w / 2 - 3, 2.6, d / 2 + .9); } }
  for (const [x, z] of [[193, -628], [205, -623], [199, -634.5]]) { const h = site(x, z); h.cyl('eCream', 3.4, 3.4, 2.6, 0, 0, 0, 20); h.put('rPale', new THREE.ConeGeometry(4.3, 1.9, 20), 0, 3.5, 0); h.hard(6, 6, 0, 0); } // three round studios
  for (const [x, z, r, c] of [[124, -561, .4, 'white'], [131, -556, 2.1, 'concrete'], [104, -573, 1, 'brown' in M ? 'brown' : 'wood']]) { const s = site(x, z, r); s.box('concrete', 1.3, .7, 1.3, 0, 0, 0, 0, true); s.put(c, mergeRaw([limb(.34, .26, [-.2, 0, 0], [-.05, 1.1, 0], 8), limb(.34, .26, [.25, 0, 0], [.05, 1.1, 0], 8), limb(.3, .42, [0, 1, 0], [.05, 2, .05], 9), limb(.14, .1, [.35, 1.9, 0], [.75, 1.3, .3], 6), limb(.14, .1, [-.3, 1.9, 0], [-.6, 2.5, .2], 6), new THREE.SphereGeometry(.24, 10, 8).translate(.05, 2.4, .05)]), 0, .7, 0); } // statues on plinths
  // Workshops behind the textiles gallery, then the Tek TV Media Centre at the junction and the Centre for Cultural and African Studies across Andrews Road
  B('tek', 1, 'artW', 'rGrey', { ...A }); B('tek2', 1, 'tekW', 'rPale', { ...A, open: 'work', rh: 2.6 }); B('tek3', 1, 'tekW', 'rPale', { rh: 1.4 });
  yardsThree(NT); textilesGallery(NT); mediaCentre(); culturalCentre(NT);
  B('cult3', 1, 'cream', 'rRed', { rh: 1.4 });
  // Icy Cup (rebuilds.js)
  icyCup();
  // Filling station: white and lime canopy on four posts, pumps, grey shop, lime totem, yellow kerbs
  yield; { const S = TS('fill'), [, , w, d] = NT.fill; S.label('KNUST Filling Station'); S.ground('slab', w + 9, d + 11, 0, 2, .07); S.box('white', w, .9, d, 0, 5, 0); S.box('fillLime', w + .15, .35, d + .15, 0, 5.1, 0); for (const x of [-6, 6]) for (const z of [-3.6, 3.6]) S.box('white', .55, 5, .55, x, 0, z, 0, true); for (const x of [-6, 0, 6]) { S.box('sYel', 1.6, .2, 5.4, x, 0, 0); for (const z of [-1.5, 1.5]) { S.box('white', .7, 1.7, .5, x, .2, z, 0, true); S.box('fillLime', .74, .35, .54, x, 1.55, z); S.box('dark', .4, .35, .52, x, 1.1, z); } } for (const x of [-6, 0, 6]) S.box('tube', 1.4, .06, .4, x, 4.93, 2);
    S.box('fillLime', 1.7, 6.4, .4, 13.2, 0, 8.6, 0, true); S.box('white', 1.4, 2.4, .44, 13.2, 1.2, 8.6); S.sign('KNUST', '#ffffff', '#2c6b34', 1.4, .5, 13.2, 5.3, 8.84, 0, 'FILLING STATION'); for (const x of [-11, 11]) S.box('sYel', .3, .22, 8, x, 0, 7); }
  fillShop(); B('flatg', 1, 'impGrey', 'flat', { open: 'shop', top: 'grey', bareF: 1, doorX: -2.5, doorW: 1.4 }); B('flatL', 1, 'comW', 'flat', { ...F1, top: 'white' }); { const k = site(94, -717, -.4); k.box('white', 6, 2.6, 5, 0, 0, 0, 0, true); k.put('eOch', gable(6, 5, 1.2, 0, .6), 0, 2.6, 0); k.box('dark', 3.4, 1.1, .1, 0, 1.1, 2.52); } B('cafe', 1, 'eCream', 'rPale', { hip: 8, rh: 3 });
  // Old Laundry, Fire Service and the transport yard
  yield; { const [, , w, d] = NT.laundry, S = B('laundry', 2, 'mntW', 'flat', { open: 'work', top: 'mntW', name: 'Old Laundry Block' }), n = 6; for (let i = 0; i < n; i++) S.put('rGrey', gable(w, d / n, 2, 0, .1), 0, 6.9, -d / 2 + (i + .5) * d / n); const L = B('lshed', 1, 'cream', 'rGreen', { ...F1, rh: 1.8 }); L.box('white', NT.lshed[2] + 1.4, .2, 9.8, 0, 3.05, 0); }
  const truck = (S, x, z, r = 0) => { const T = siteG(...S.w(x, z), S.rot + r); T.box('fireR', 2.5, 1.7, 5.2, 0, .8, -1.2, 0, true); T.box('fireR', 2.5, 1.5, 2, 0, .8, 2.6, 0, true); T.box('glassT', 2.3, .9, 1.7, 0, 2.3, 2.7); T.box('fireR', 2.5, .15, 2, 0, 3.2, 2.6); T.box('white', 2.54, .25, 7.4, 0, 1.2, -.1); T.box('steel', .7, .12, 5.6, 0, 2.7, -.8); T.box('blue', 1.6, .2, .4, 0, 3.35, 2.8); for (const a of [-1.15, 1.15]) for (const b of [-2.6, 2.3]) T.put('black2', new THREE.CylinderGeometry(.5, .5, .3, 14).rotateZ(PI / 2), a, .5, b); };
  yield; { const S = B('fire', 1, 'cream', 'rGreen', { ...F1, rh: 2.6, bareF: 1, name: 'KNUST Fire Service Station' }), z = NT.fire[3] / 2; S.sign('FIRE SERVICE', '#b3221c', '#ffffff', 5, .8, 0, 3.3, z + .9); S.ground('paver', 32, 21, 2, z + 10.9, .07); { const [X, Z] = S.w(2, z + 11); FLATS.push({ x: X, z: Z, w: 34, d: 22, r: S.rot }); for (let i = 0; i < 5; i++) { const [a, b] = S.w(-11 + i * 5, z + 18.5); parkSpots.push({ x: a, z: b, r: S.rot }); } } const f = TS('fire2'); for (const x of [-7, -2.4, 2.4, 7]) for (const q of [-1.7, 3.6]) f.box('steel', .18, 4, .18, x, 0, q, 0, true); f.put('rGreen', gable(15, 6, 1.5, 0, .5), 0, 4, 1); for (const x of [-4.6, 0]) { const [X, Z] = f.w(x, 1.4); parkSpots.push({ x: X, z: Z, r: f.rot, t: 'fire' }); } { const [X, Z] = S.w(5.5, z + 9); parkSpots.push({ x: X, z: Z, r: S.rot, t: 'fire' }); } B('fire3', 1, 'cream', 'rPale', F1); }
  for (const k of ['ts1', 'ts2', 'ts3', 'ts4']) B(k, 1, 'mntW', k === 'ts1' ? 'rPale' : 'rGrey', { ...F1, rh: 1.4, name: k === 'ts1' ? 'KNUST Transport Yard' : 0 });
  yield; { FLATS.push({ x: -35 - OX, z: -822, w: 32, d: 24, r: -.5 }); const y = site(-35, -822, -.5); y.ground('sandL', 30, 22, 0, 0, .06); for (let i = 0; i < 6; i++) { const [X, Z] = y.w(-12 + i * 4.8, -3); parkSpots.push({ x: X, z: Z, r: y.rot, t: ['bus', 'bus', 'bus2', 'bus', 'coaster', 'bus2'][i] }); } }
  // Maintenance: two great workshop sheds under ribbed tan roofs, blank cream walls
  maintenance(NT);
  B('maint', 1, 'mntW', 'rPale', { rh: 2 }); B('kiosk1', 1, 'cream', 'rPale', { rh: 1.2 }); B('shea', 1, 'mntW', 'rPale', { open: 'work', rh: 2.6 });
  // Kojo Botsio Building: three storeys of dark glass between panelled parapets, ochre ground floor, orange spiral stair at the end
  yield; { const [, , w, d] = NT.kojo, S = B('kojo', 3, 'kojW', 'flat', { ...F1, doorX: 6, doorW: 2.4, bareF: 1, top: 'eCream', name: 'Kojo Botsio Building' }), z = d / 2; for (const e of [-1, 1]) { for (let f = 1; f <= 3; f++) S.box('eCream', w + 1, 1.15, 1, 0, f * 3.2 - .25, e * (z + .5)); for (let i = 0; i <= 10; i++) { const x = -w / 2 + i * w / 10; if (Math.abs(x - 6) > 1.6) S.box('eOch', .55, 9.6, .8, x, 0, e * (z + .45)); } }
    spiral(S, -w / 2 - 2.6, z - 1.2, 10.3, 3.25, 2.1, 'conc2', 'eOch'); S.box('conc2', 2.6, .3, 2.2, -w / 2 - .9, 10, z - 1.2); S.sign('KOJO BOTSIO BUILDING', '#1d5c37', '#ffffff', 5, 1.1, 13, 2.2, z + 1); S.ground('asphalt', w, 8.5, 0, z + 5.3, .06); }
  // Commercial Area: upper floor over the shops, bank wing behind, court between

  B('comB', 1, 'comW', 'rGrey', { ...F1, rh: 1.8, name: 'Commercial Area Market' });
  // Integrated Rural Art and Industry, a bent block round its yard
  yield; { const O = { ...A, kind: 'class', rh: 2.6 }; B('kiraA', 2, 'ansW', 'rPale', O); B('kiraB', 2, 'ansW', 'rPale', { ...O, name: 'Integrated Rural Art and Industry' }); B('kiraC', 1, 'artW', 'rPale', A); B('wiki', 1, 'eCream', 'rPale', F1); }
  // Preschool: low classrooms round a play yard; Economics: long cream bungalow with ochre panels
  yield; { const S = B('nurs', 1, 'artW', 'rGrey', { ...F1, kind: 'class', kids: 1, name: 'KNUST Preschool and Daycare' }); B('nurs2', 1, 'artW', 'rGrey', { ...F1, kind: 'class', kids: 1 }); S.ground('sandL', 30, 16, 2, 13, .06); S.box('red', .12, 2.3, .12, -6, 0, 12); S.box('red', .12, 2.3, .12, 0, 0, 12); S.box('red', 6.1, .12, .12, -3, 2.3, 12); for (const x of [-4.6, -1.6]) { for (const a of [-.25, .25]) S.box('steel', .03, 1.7, .03, x + a, .6, 12); S.box('blue', .6, .06, .3, x, .55, 12); } S.box('sYel', .9, .1, 4, 7, 1.1, 12, 0); S.put('blue', new THREE.CylinderGeometry(1, 1, .3, 20), 11, .15, 15); S.sign('KNUST PRE-SCHOOL', '#2f7bbf', '#ffffff', 4, .8, 0, 3, NT.nurs[3] / 2 + .9); }
  B('block', 1, 'artW', 'rPale', { ...A, rh: 2.6 }); B('redsh', 1, 'artW', 'rRed', { ...A, rh: 2.4 }); B('bung1', 1, 'cream', 'rGrey', { hip: 5 });
  yield; { const [, , w, d] = NT.econ, S = B('econ', 1, 'ecoW', 'rGrey', { ...F1, kind: 'class', mix: ['class', 'office'], rh: 2.4, bareF: 1, name: 'Department of Economics' }); S.box('white', w + 1.5, .22, d + 1.5, 0, 3.08, 0); S.sign('DEPARTMENT OF ECONOMICS', '#1b6a43', '#ffffff', 5, .8, 0, 3.1, d / 2 + .95); for (const x of [-22, -14, 9, 17, 24]) S.box('hedgeR', 3, 1.3, 1.4, x, 0, d / 2 + 3, 0, true); }
  // Educational Innovation: grey-roofed studio with a painted wall towards the lane
  yield; { const [, , w, d] = NT.eduIn, S = B('eduIn', 1, 'artW', 'rGrey', { ...A, rh: 2.6, bareF: 1, name: 'Department of Educational Innovation' }); S.ground('paver', w, 7, 0, d / 2 + 4, .07); S.sign('EDUCATIONAL INNOVATION', '#1b6a43', '#ffffff', 5, .8, 0, 3.1, d / 2 + .5); }
  // Publishing Studies car port in front of the court
  yield; { const S = site(88, -447, .75); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) S.put('steelD', limb(.08, .08, [0, 0, 0], [s * 1.3, 2.4, 1.6], 5), -13.5 + i * 4.5, 0, -1); S.put('steelD', new THREE.BoxGeometry(31, .12, 5.4), 0, 2.55, .3, 0, .08); S.ground('paver', 31, 5.6, 0, 0, .07); S.sign('DEPARTMENT OF PUBLISHING STUDIES', '#1b6a43', '#ffffff', 5, .8, 0, 3.4, 3.1); }
  // University Printing Press: cream gable end on tall piers, ochre wall, steps and rails to the paved yard
  yield; { const S = B('upkC', 2, 'eCream', 'rPaleG', { ...F1, hip: 6, rh: 2.6, bareF: 1, doorX: 3.6, doorW: 2.2, name: 'University Printing Press' }), [, , w, d] = NT.upkC; upkFront(S, w, d);
    B('upkA', 2, 'comW', 'rPaleG', { ...A, open: 0, rh: 2.4 }); B('upkB', 1, 'comW', 'rPaleG', { open: 'work', rh: 3 }); }
  B('oldh', 1, 'cream', 'rGrey', { ...F1, hip: 6, rh: 2.6 });
  // Student Clinic: low cream block with a blue band behind a clipped hedge
  yield; { const [, , w, d] = NT.clinic, S = B('clinic', 1, 'cliW', 'rGrey', { kind: 'ward', mix: ['consult', 'ward', 'pharm', 'office', 'lab'], floor: 'hTile', rh: 2.4, bareF: 1, name: 'KNUST Student Clinic' }); S.box('blue', w + 1.4, .3, d + 1.4, 0, 3, 0); clinicFront(S, w, d); for (const e of [-1, 1]) S.box('hedgeY', w / 2 - 2.4, .9, 1, e * (w / 4 + 1.2), 0, d / 2 + 5.4, 0, true); B('clin2', 1, 'cliW', 'rPale', { kind: 'ward', mix: ['ward', 'office'], floor: 'hTile', rh: 1.8 }); }
  B('bis1', 1, 'cream', 'rPale', F1); B('bis2', 1, 'cream', 'rGrey', { rh: 2 }); for (const [k, r] of [['cer1', 'rPale'], ['cer2', 'rPale'], ['cer3', 'rGrey'], ['cer4', 'rPale'], ['cer5', 'rRed'], ['cer6', 'rPale']]) B(k, 1, 'artW', r, { ...A, name: k === 'cer1' ? 'Ceramics Department' : 0 });
  // Ulzen Block: four hipped pavilions round a small court
  ulzen();
  // SRC Hostel: three storeys of louvred rooms round an inner block, yellow stairs and porch on the south front
  yield; { FLATS.push({ x: 348 - OX, z: -408, w: 94, d: 114, r: 0 }); const o = { kind: 'hostel', ...srcInside() }; B('srcT', 3, 'srcW', 'rPale', { ...o, rh: 2.8 }); const srL = B('srcL', 3, 'srcW', 'rPale', { ...o, rh: 2.6 }); B('srcR', 3, 'srcW', 'rGrey', { ...o, rh: 2.4 }); B('srcM', 3, 'srcW', 'rGrey', { ...o, hip: 8, rh: 3 }); rebuildMats(); const S = B('srcB', 3, 'srWall', 'rPaleG', { ...o, rh: 2.8, bareF: 1, doorX: -4, name: 'SRC Hostel' }); srcFront(S, srL); }
  // unfinished frames: the hall slab on Chapel Link and the long block above Unity Hall
  yield; { const [sx, sz, w, d, sr] = NT.slab; FLATS.push({ x: sx - OX, z: sz, w: w + 4, d: d + 4, r: sr }); const S = TS('slab'); S.ground('sandL', 26, 24, -13, 0, .05); S.ground('sandL', 26, 24, 13, 0, .05); S.box('conc2', w, .45, d, 0, 3.8, 0); for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const x = -w / 2 + 1 + i * (w - 2) / 7, z = -d / 2 + 1 + j * (d - 2) / 5; S.box('conc2', .5, 3.8, .5, x, 0, z, 0, true); for (const a of [-.15, .15]) S.box('steelD', .04, .9, .04, x + a, 4.25, z + a); } S.label('Worship Centre (under construction)'); }
  yield; { const [, , w, d] = NT.under, S = TS('under'); for (let f = 1; f <= 5; f++) S.box('conc2', w, .35, d, 0, f * 3.2 - .3, 0); for (let i = 0; i <= 11; i++) for (const z of [-d / 2 + .3, -2, 2, d / 2 - .3]) { S.box('conc2', .4, 16.6, .4, -w / 2 + .3 + i * (w - .6) / 11, 0, z); S.hard(.45, .45, -w / 2 + .3 + i * (w - .6) / 11, z); } for (let f = 0; f < 3; f++) for (let i = 0; i < 11; i++) if ((i * 7 + f * 5) % 4) S.box('breeze', w / 11 - .5, 2.6, .18, -w / 2 + (i + .5) * w / 11, f * 3.2 + .05, -d / 2 + .3, 0, !f); S.label('New block (under construction)'); }
  bld(213, -359.6, 40, 10, .05, 1, 'corrug', 'rPale', { closed: 1, rh: 1.6 }); B('yard2', 1, 'corrug', 'rPale', { closed: 1, rh: 1.2 });
  islamicCentre(); campusSigns.later?.forEach(a => campusSigns(...a)); // its materials are ready now
  // Presbyterian church (west): cream and peach, tall stepped gable to the forecourt, purple columns
  presbyterian(NT);
  // Anglican church (east): dark green roof on raw concrete frames, open gallery and stairs over the lawn
  yield; { anglican(NT);
    B('hall', 1, 'cream', 'rPale', { rh: 2 }); }
  // Impact Building: grey podium, five floors of cream walls and salmon balconies, a red stair strip over the porch
  impactBuilding();
  // Bomso shuttle station: dark green shelter on brick paving, benches under the trees
  yield; { const S = site(-272, -588, .9); S.label('Bomso Shuttle Station'); { const [x, z] = S.w(0, 3); labels.push({ t: 'Central Bus Stop', x, z, big: 1 }); } S.ground('paver', 24, 20, 0, 5, .07); campusSigns(shelter(S.w(0, -3), S.rot, 'CENTRAL BUS STOP', 'cbg', 1), 5.9, 1); shelter(S.w(-11.4, -2.4), S.rot, 'CENTRAL BUS STOP', 'cbg', 1); stops.push({ name: 'Central Bus Stop', x: S.w(0, 6)[0], z: S.w(0, 6)[1] }); }
  // Catholic church: rough golden stone front under a round window, grey shingled cheeks, two Norfolk pines
  yield; { const c = site(197, -843, PI / 2), z = 20.6; const trap = (a, b, h, d) => { const s = new THREE.Shape(); s.moveTo(-a, 0); s.lineTo(a, 0); s.lineTo(b, h); s.lineTo(-b, h); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); }; if (!M.cStone) painted('cStone', [3, 3], 256, 256, (g, w, h) => { g.fillStyle = '#6d5230'; g.fillRect(0, 0, w, h); for (let i = 0; i < 320; i++) { g.fillStyle = pick(['#b9812f', '#a5702b', '#cf9d45', '#8a6230', '#d8b469', '#7a5a35']); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rr(6, 13), rr(5, 9), rnd() * 3, 0, 7); g.fill(); } });
    catholicFront(c, z + 1); c.ground('slab', 14, 7, 0, z + 4.5, .09);
    for (const x of [-9.5, 9.5]) { const l = []; for (let i = 0; i < 11; i++) { const t = i / 10, y = 1.4 + t * 8, R = 1.7 * (1 - t) + .2; for (let k = 0; k < 6; k++) { const a = k * 1.047 + i * .5; l.push(limb(.16, .03, [0, y, 0], [Math.cos(a) * R, y + .25, Math.sin(a) * R], 4)); } } c.put('hTree', mergeRaw(l), x, 0, z + 7); c.cyl('hBark', .06, .16, 9.8, x, 0, z + 7, 7); c.hard(.4, .4, x, z + 7); } }
}
/* ---------- South side: business school, graduate school, Brunei hostels, basic school. Footprints from the satellite roofs, fronts from the photo map and tour ---------- */
function southMats() {
  if (M.bruW) return; const W = (k, t, bg, f) => { painted(k, t, 512, 205, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); speckle(g, w, h, 800, ['#000', '#fff'], .04, 5); f(g, w, h); }); M[k].own = M[k].tile; }, win = (g, x, y, w, h, n, d = '#34393b', b = '#c4c0ae') => { g.fillStyle = b; g.fillRect(x - 5, y - 5, w + 10, h + 10); g.fillStyle = d; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(165,188,198,.35)'; g.fillRect(x, y, w, h * .3); g.strokeStyle = b; g.lineWidth = 3; for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(x + i * w / n, y); g.lineTo(x + i * w / n, y + h); g.stroke(); } };
  W('bruW', [9, 3.2], '#ece2c6', (g, w, h) => { g.fillStyle = '#d8ccab'; for (const x of [0, 256]) g.fillRect(x, 0, 14, h); g.fillStyle = '#262b2c'; g.fillRect(34, 20, 200, 118); g.fillStyle = '#6d7f66'; g.fillRect(44, 32, 60, 90); g.fillStyle = '#4b5a4c'; g.fillRect(126, 32, 96, 90); g.fillStyle = '#efe6cd'; g.fillRect(34, 138, 200, 46); g.fillStyle = '#b9ae8f'; for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) g.fillRect(40 + i * 16, 143 + j * 13, 9, 8); win(g, 310, 44, 52, 92, 2); });
  W('cpxW', [7, 3.2], '#eadfc4', (g, w, h) => { win(g, 40, 46, 84, 90, 3); g.fillStyle = '#e3cfae'; g.fillRect(170, 0, 26, h); g.fillStyle = '#c3c6c0'; g.fillRect(214, 36, 180, 100); g.fillStyle = '#9aa19f'; for (let i = 1; i < 6; i++) g.fillRect(214 + i * 30, 36, 3, 100); g.fillRect(214, 84, 180, 3); g.fillStyle = '#f0e4ca'; g.fillRect(214, 138, 180, 50); g.fillStyle = '#e3cfae'; g.fillRect(412, 0, 26, h); });
  W('grsT', [6, 3.2], '#b9ab9b', g => { win(g, 60, 48, 110, 92, 3, '#3a3f3d', '#8d8478'); win(g, 300, 48, 60, 92, 2, '#3a3f3d', '#8d8478'); win(g, 400, 48, 60, 92, 2, '#3a3f3d', '#8d8478'); });
  W('bruF', [7, 3.2], '#eee3c8', (g, w, h) => { g.fillStyle = '#cfc6b0'; g.fillRect(0, 0, 40, h); g.fillStyle = '#e0d5ba'; g.fillRect(40, 0, 8, h); for (const x of [70, 290]) win(g, x, 30, 190, 104, 4, '#5b3a30', '#3a2a26'); });
  W('bruIn', [5, 3.2], '#aab878', (g, w, h) => { const l = (x, y, a, b, c) => { g.fillStyle = c; g.fillRect(x, y, a, b); }; l(0, 0, w, 14, '#8a9560'); for (const x of [30, 290]) { l(x, 46, 60, 159, '#3a2a22'); l(x + 6, 52, 48, 153, '#4d372b'); l(x + 74, 46, 96, 74, '#262c2c'); for (let i = 0; i < 6; i++) l(x + 76, 52 + i * 11, 92, 3, '#55605c'); } });
  W('grsW', [6, 3.2], '#d8cbb0', g => { win(g, 60, 48, 110, 92, 3, '#3a3f3d', '#b9b29a'); win(g, 300, 48, 60, 92, 2, '#3a3f3d', '#b9b29a'); win(g, 400, 48, 60, 92, 2, '#3a3f3d', '#b9b29a'); });
  W('ksbW', [8, 3.2], '#efe7d2', (g, w, h) => { g.fillStyle = '#20272b'; g.fillRect(0, 52, w, 104); g.fillStyle = '#8f9aa0'; for (let i = 0; i < 12; i++) if (i % 3 !== 1) g.fillRect(i * 43 + 3, 56, 36, 96); g.strokeStyle = '#d9d5c6'; g.lineWidth = 4; for (let i = 0; i <= 12; i++) { g.beginPath(); g.moveTo(i * 42.7, 52); g.lineTo(i * 42.7, 156); g.stroke(); } });
  W('ksuW', [8, 3.2], '#efe5cc', (g, w, h) => { g.fillStyle = '#d79a3a'; g.fillRect(0, 0, w, 30); g.fillRect(0, h - 30, w, 30); win(g, 24, 52, 210, 96, 5, '#3c4a50', '#e9e4d2'); win(g, 280, 52, 210, 96, 5, '#3c4a50', '#e9e4d2'); });
  W('trpW', [7, 3.2], '#e9dcb4', (g, w, h) => { g.fillStyle = '#d39a34'; g.fillRect(0, 0, 60, h); g.fillRect(256, 0, 60, h); win(g, 84, 46, 150, 88, 5, '#2e3334', '#d9cfae'); win(g, 340, 46, 150, 88, 5, '#2e3334', '#d9cfae'); });
  flat3('schT', 0xc9a27c); flat3('schG', 0x3d7f63); W('schP', [8, 3.2], '#e4c9ab', (g, w, h) => { g.fillStyle = '#cda88a'; g.fillRect(0, h * .84, w, h); for (const x of [36, 292]) win(g, x, 44, 170, 80, 7, '#31383a', '#a98f78'); });
  W('schW', [8, 3.2], '#eee4c8', (g, w, h) => { g.fillStyle = '#2f7a52'; g.fillRect(0, h * .72, w, h); for (const x of [36, 292]) win(g, x, 44, 170, 80, 7, '#31383a', '#e6dfc8'); });
  W('recW', [6, 6.4], '#e8dcc0', (g, w, h) => { g.fillStyle = '#d49531'; g.fillRect(0, 0, 40, h); g.fillRect(256, 0, 40, h); g.fillRect(0, 60, w, 14); g.fillStyle = '#8a8472'; for (let i = 0; i < 26; i++) for (let j = 0; j < 3; j++) if (i !== 13 && i !== 0 && i !== 14) g.fillRect(i * 20 + 6, 16 + j * 14, 11, 8); });
  textMat('welcomeK', 2048, 128, g => { g.fillStyle = '#f2f1ec'; g.fillRect(0, 0, 2048, 128); g.fillStyle = '#2f5a48'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 84px Archivo,Arial'; g.fillText('W E L C O M E    T O    K N U S T', 1024, 66); }); solid('ksbB', 0x23358f, { roughness: .4 });
}
// curved wall seen from both sides: arc of radius r about the site's origin, centred on +z
function arcWall(S, key, r, a, h, y) {
  const t = M[key].tile || [4, 4], one = () => { const g = new THREE.CylinderGeometry(r, r, h, Math.ceil(a * 14), 1, true, -a / 2, a), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(r * a / t[0])), u.getY(i) * Math.max(1, Math.round(h / t[1]))); return g; };
  S.put(key, one(), 0, y + h / 2, 0); const b = new THREE.CylinderGeometry(r - .3, r - .3, h, Math.ceil(a * 14), 1, true, -a / 2, a), ix = b.index.array, n = b.attributes.normal; for (let i = 0; i < ix.length; i += 3) { const q = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = q; } for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), n.getY(i), -n.getZ(i)); S.put('eCream', b, 0, y + h / 2, 0);
}
function sectorSlab(S, key, r0, r1, a, h, y) { // flat slab shaped like a slice of a ring, centred on +z
  const s = new THREE.Shape(), m = Math.PI / 2; s.absarc(0, 0, r1, m - a / 2, m + a / 2, false); s.absarc(0, 0, r0, m + a / 2, m - a / 2, true); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 18 }); g.rotateX(Math.PI / 2); g.translate(0, h, 0); S.put(key, g, 0, y, 0);
}
// Central Laboratory, from about 20 visitor photos and the 360 photo: one wide curved porch roof with a deep cream band on ochre posts, brown steps, white rails, blue glass
function centralLabFront(S, z) {
  flat3('clStep', 0xa67f5e); flat3('labPane', 0x1f4fb0, { roughness: .45 }); const R = 24, cz = z + 5 - R, seg = (hw, r, zb, h, y, key) => { const s = new THREE.Shape(), a = Math.asin(hw / r); for (let i = 0; i <= 22; i++) { const q = -a + i * a / 11; s[i ? 'lineTo' : 'moveTo'](Math.sin(q) * r, -(cz + Math.cos(q) * r)); } s.lineTo(hw, -zb); s.lineTo(-hw, -zb); s.closePath(); S.put(key, new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), 0, y, 0); };
  seg(13.9, R, z - .3, 1.15, 2.95, 'eCream'); for (let i = 0; i < 3; i++) seg(7.6 - i * .4, R + .5 - i * .4, z, .12, .02 + i * .12, 'clStep'); S.box('clStep', 12.4, .37, 4, 0, 0, z + 2.1);
  for (const q of [-.47, -.29, -.12, .12, .29, .47]) { const x = Math.sin(q) * (R - .8), Z = cz + Math.cos(q) * (R - .8); S.cyl('eOch', .2, .24, 3, x, 0, Z, 12); S.hard(.4, .4, x, Z); }
  for (const x of [-7.4, -4.6, 4.6, 7.4]) { S.box('white', 2.3, 1.5, .1, x, .95, z + .02); for (const q of [-.54, .54]) S.box('labPane', .98, 1.3, .1, x + q, 1.05, z + .05); }
  for (const s of [-1, 1]) { S.box('white', .1, 2.3, .16, s * 1.5, .1, z + .06); S.box('grey', .9, .6, .35, s * 11.6, .5, z + .2); for (const y of [.55, 1]) S.box('white', 5, .06, .06, s * 10.3, y, z + 1.7); for (let i = 0; i < 5; i++) S.box('white', .06, 1, .06, s * (7.8 + i * 1.25), 0, z + 1.7); S.box('hedgeR', 4.4, .55, .8, s * 10.2, 0, z + 2.4, 0, true); }
  S.sign('KNUST CENTRAL LABORATORY', '#1b6a43', '#ffffff', 2.2, .5, 2.75, 2.15, z + .12);
}
// University Printing Press, from about 20 visitor photos and the 360 photo: cream walls, a gabled porch on two tall piers with a shallow arch, behind it a bowed ochre upper floor with three windows; to its left a set-back front between ochre posts
function upkFront(S, w, d) {
  const z = d / 2, X = 3.6, H = 6.4, zf = z + 4.2, hw = 5.5, t = new THREE.Shape(); flat3('upkTrim', 0x4d6480); S.put('rPaleG', openGable(9, 11.6, 2.95).rotateY(Math.PI / 2), X, H, zf - 4.2); S.box('eCream', 9.6, .1, 4.4, X, H - .12, z + 1.9);
  t.moveTo(-hw, H - 1.3); t.lineTo(-hw + 1.5, H - 1.3); for (let i = 0; i <= 14; i++) { const q = -1 + i / 7; t.lineTo(q * (hw - 1.5), H - 1.3 + .75 * Math.sqrt(1 - q * q * .98)); } t.lineTo(hw, H - 1.3); t.lineTo(hw, H); t.lineTo(0, H + 2.75); t.lineTo(-hw, H); t.closePath(); S.put('eCream', new THREE.ExtrudeGeometry(t, { depth: .5, bevelEnabled: false }), X, 0, zf - .5);
  for (const s of [-1, 1]) { S.box('eCream', 1.5, H - 1.3, 1.2, X + s * (hw - .75), 0, zf - .6, 0, true); S.box('eCream', .4, 1.3, 4.2, X + s * (hw - .2), H - 1.3, z + 2.1); const l = Math.hypot(hw + .3, 2.9); S.put('upkTrim', new THREE.BoxGeometry(l, .28, .16), X + s * (hw + .3) / 2, H + 1.42, zf + .12, 0, 0, -s * Math.atan2(2.9, hw + .3)); }
  const bow = (key, r, a, h, y, q0) => { const g = new THREE.CylinderGeometry(r, r, h, Math.max(3, Math.ceil(a * 22)), 1, true, q0 - a / 2, a); S.put(key, g, X, y + h / 2, z + 1.5 - 8); }, A = 2 * Math.asin(4 / 8); bow('eOch', 8, A, 3.2, 3, 0); for (const q of [-.3, 0, .3]) { bow('white', 8.03, .19, 1.75, 3.95, q); bow('dark', 8.05, .16, 1.55, 4.05, q); }
  { const s = new THREE.Shape(); for (let i = 0; i <= 16; i++) { const q = -A / 2 + i * A / 16; s[i ? 'lineTo' : 'moveTo'](Math.sin(q) * 8, -Math.cos(q) * 8); } s.closePath(); S.put('eCream', new THREE.ExtrudeGeometry(s, { depth: .15, bevelEnabled: false }).rotateX(-Math.PI / 2), X, 2.9, z + 1.5 - 8); }
  for (const x of [X - 2.9, X + 2.9]) { S.box('white', 2.3, 1.7, .1, x, .85, z + .02); S.box('dark', 2.1, 1.5, .12, x, .95, z + .04); } S.box('dark', .5, 1.9, .12, X - 1.35, .3, z + .04); S.sign('upk', '#f0e0bd', '#3c4043', 2.2, 1, X, H + .75, zf + .1); S.ground('slab', 9.6, 4.4, X, z + 2.2, .1);
  for (const x of [-8.5, -5.9, -3.2]) S.box('eOch', .5, H, .55, x, 0, z + .3, 0, true); for (const x of [-7.2, -4.55]) for (const y of [.9, 4]) { S.box('white', 1.9, 1.8, .1, x, y, z + .02); S.box('dark', 1.7, 1.6, .12, x, y + .1, z + .04); } for (const [x, y] of [[-6.2, 2.75], [-3.7, 3]]) S.box('grey', .9, .6, .35, x + .6, y, z + .25); S.box('hedgeR', 5.6, .7, 1.4, -5.6, 0, z + 1.9, 0, true);
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (const y of [.9, 4.1]) { S.box('white', .1, 1.6, 1.5, s * (w / 2 + .02), y, -z + 2 + i * 3); S.box('dark', .12, 1.4, 1.3, s * (w / 2 + .04), y + .1, -z + 2 + i * 3); }
  S.ground('paver', 24, 9, 0, z + 7, .07); for (const y of [.45, .75, 1.05]) S.box('steel', .06, .06, 4, X + hw + .3, y, z + 2.2); for (const k of [.3, 2.2, 4.1]) S.box('steel', .06, 1.1, .06, X + hw + .3, 0, z + k);
}
function* southFronts() {
  southMats(); const PI = Math.PI, H = { kind: 'hostel' }, C = { sg: 'E', kind: 'class', mix: ['class', 'office'] }, F = (x, z, w, d, r = 0) => FLATS.push({ x: x - OX, z, w, d, r });

  /* Business School Postgraduate Centre: five curved wedges and a round tower set about a hub */
  yield; { const cx = 740, cz = 1085; F(cx + 26, cz, 170, 124); const hub = site(cx, cz, 0); hub.label('KSB Postgraduate Centre'); ksbHub(hub, cx, cz); flat3('ksSal', 0xc9785c); flat3('ksPost', 0x8c5a4e); hub.put('lawn', new THREE.CircleGeometry(8, 36).rotateX(-PI / 2), 0, .11, 0); // round court of grass inside salmon decks, from a student video
    { const W = A => PI / 2 - A * PI / 180; roundCourt(hub, cx, cz, { r0: 8, r1: 12.8, decks: [1, 2], roof: 3, deck: 'ksSal', col: 'ksPost', ways: [[W(254), 12, 19.8, 4], [W(309), 12, 23.5, 4, 0], [W(182), 12, 23.5, 4, 0], [W(107.5), 12, 19.8, 4], [W(44), 12, 23.3, 4]], stairs: [W(158), W(333)] }); }
    // [middle bearing, half width, name]; bearings run clockwise from east as on the map
    for (const [A, half, n] of [[254, 26, 'KSB PG Block A'], [309, 16, 'KSB PG Block B'], [182, 17, 'KSB PG Block D'], [107.5, 25.5, 'KSB PG Block F'], [44, 17, 'KSB PG Block C']]) { const t = A * PI / 180, ux = Math.cos(t), uz = Math.sin(t), rot = Math.atan2(ux, uz), a = half * 2 * PI / 180, big = half > 20, w = big ? 27 : 18.4, d = big ? 22 : 21, rc = big ? 31 : 34, S = bld(cx + ux * rc, cz + uz * rc, w, d, rot, 3, 'ksbW', 'flat', { ...C, open: big || /C$/.test(n) ? 'audi' : 0, flip: 1, floor: big ? 'terrazzo' : 0, top: 'eCream', hood: 'eCream', post: 'eOch', bareF: 1, doorW: 2.6, name: n, ...(/[BD]$/.test(n) ? { up: [0, 2.2] } : {}) }), P = site(cx, cz, rot), R = 47;
      sectorSlab(P, 'ksRoof', 13, R + .6, a, .5, 10.1); arcWall(P, 'ksbW', R, a, 6.4, 3.4); arcWall(P, 'eCream', R + .1, a, .9, 9.7); arcWall(P, 'eOch', R + .12, a, .5, 3.1); sectorSlab(P, 'eCream', rc + d / 2, R, a, .3, 3.2);
      for (const s of [-1, 1]) { const q = s * a / 2; P.box('eCream', .6, 10.2, R - rc - d / 2 + 4, Math.sin(q) * (R - 3), 0, Math.cos(q) * (R - 3), q, true); P.box('eOch', 1.6, 11.4, 1.6, Math.sin(q) * R, 0, Math.cos(q) * R, q, true); } for (let i = 1; i < (big ? 6 : 4); i++) { const q = -a / 2 + i * a / (big ? 6 : 4); if (Math.abs(q) < .06) continue; P.cyl('eOch', .4, .4, 3.2, Math.sin(q) * (R - .6), 0, Math.cos(q) * (R - .6), 14); P.hard(.7, .7, Math.sin(q) * (R - .6), Math.cos(q) * (R - .6)); } }
    // round entrance tower to the east: ribbon windows, lantern roof, ochre arch with the school's name
    const T = drum(780, cz, 11.5, 20, 12.8, 'eCream', 'grey', .6, 'KNUST School of Business Postgraduate Centre', PI / 2), Q = T && T.box ? T : site(780, cz, PI / 2); for (const y of [4.2, 7.4, 10.4]) arcWall(Q, 'dark', 11.75, 5.2, 1.7, y); ksbTower(Q);
    lot(814, 1050, 60, 21, PI / 2, 14, 'paver'); lot(814, 1108, 56, 21, PI / 2, 12, 'paver'); for (const [a, z, k] of [[814, 1050, 58], [814, 1108, 56]]) { const L = site(a, z, PI / 2); for (let i = 0; i < k / 2.9; i++) for (const s of [-1, 1]) L.ground('line', .1, 4.6, -k / 2 + 1 + i * 2.9, s * 8, .1); } }

  /* Undergraduate Centre: two three-storey quads either side of a stair block, facing the big paved car park */
  yield; { F(735, 936, 176, 96); site(735, 913).ground('paver', 168, 38, 0, 0, .06); for (let i = 0; i < 26; i++) { const x = 658 + i * 2.9; site(x, 0).ground('line', .1, 4.8, 0, 928, .1); if (i % 5 === 1) parkSpots.push({ x: x + 1.4 - OX, z: 928, r: 0 }); } const o = { ...C, hip: 5.5, rh: 2.4 };
    ayimComplex(o); bld(685, 983, 13, 5, 0, 1, 'ksuW', 'rPale', { rh: 1 }); }

  // Saarah-Mensah Auditorium: tall ochre columns carry the roof out over a terrace on the west side
  yield; { const S = bld(756.5, 969, 44, 27, -PI / 2, 2, 'eCream', 'rPaleG', { open: 'audi', hip: 13, rh: 5, bareF: 1, doorW: 3.4, gen: saarahHall, floor: 'hTile', name: 'Saarah-Mensah Auditorium' }), z = 13.5; S.box('eOch', 44.5, .3, 27.5, 0, 6.2, 0); S.box('eOch', 44.5, .5, .4, 0, 5.9, -13.55); for (let i = 0; i < 7; i++) { S.box('dark', 2, 1.6, .1, -18 + i * 6, 3.6, -z - .02); S.box('eOch', .6, 6, .3, -21 + i * 6, 0, -z - .1); }
    saarahFront(S, z); S.ground('paver', 40, 13, 0, z + 7.5, .08); }

  /* School of Graduate Studies and, joined to it by the road, the Public Health annex */
  yield; { F(776, 860, 72, 58, .15); gradStudies(C);
    const N = site(806, 893, .2); for (const s of [-1.4, 1.4]) N.box('steel', .1, 1.6, .1, s, 0, 0); N.sign('SCH OF GRADUATE STUDIES', '#1b6a43', '#ffffff', 3.4, 1.1, 0, 2, .1); }

  // Disability centre: hipped wings hold a recessed porch, ramps and two Norfolk pines, paved apron to the road
  yield; { const S = bld(878, 848, 34, 15, -PI / 2 - .05, 1, 'eCream', 'rPaleG', { ...C, kind: 'office', hip: 6, rh: 2.6, bareF: 1, name: 'School of Public Health, Annex' }), z = 7.5; for (const s of [-1, 1]) { S.box('eCream', 9, 3.2, 8, s * 12.6, 0, z + 4, 0, true); S.put('rPaleG', gable(9, 8.4, 2, 4.2, .7), s * 12.6, 3.2, z + 4); } S.box('eCream', 9, .3, 4, 0, 3, z + 2); S.put('rPaleG', gable(9, 5, 1.4, 2.6, .5), 0, 3.2, z + 2.2); for (const x of [-4, -2, 2, 4]) S.box('eOch', .4, 3, .4, x, 0, z + 3.8, 0, true); S.sign('ERNESTINE ADDY', '#1b6a43', '#ffffff', 3.4, 1.4, 12.6, 1.9, z + 8.1, 0, 'DISABILITY CENTRE'); S.sign('SCHOOL OF PUBLIC HEALTH ANNEX', '#1b6a43', '#ffffff', 6.2, .75, 0, 2.7, z + 4.3); { const [a, b, h] = [-15, z + 30.5, -.5]; for (const e of [-1.5, 1.5]) S.box('steel', .16, 3, .16, a + Math.cos(h) * e, 0, b - Math.sin(h) * e, h, true); S.sign('SCHOOL OF PUBLIC HEALTH (SPH) ANNEX', '#e9efe9', '#1b6a43', 3.9, .5, a, 2.75, b + .1, h); S.sign('DEPARTMENT OF HEALTH PROMOTION', '#1b6a43', '#ffffff', 3.9, 1.5, a, 1.75, b + .1, h, 'AND DISABILITY STUDIES'); } { const [X, Z] = S.w(0, z + 11); FLATS.push({ x: X, z: Z, w: 48, d: 56, r: S.rot }); } S.ground('paver', 44, 24, 0, z + 20.5, .07, 0, 2); // level forecourt, ochre recess, ramp with white rails, hedges, marked bays
    S.box('eOch', 15.6, 3, .12, 0, 0, z + .16); S.box('eOch', .3, 3.1, .3, -7.6, 0, z + 3.9); S.box('eOch', .3, 3.1, .3, 7.6, 0, z + 3.9); S.box('eCream', 11, .55, .22, 4, 0, z + 7.6, 0, true); for (const y of [.8, 1.05, 1.3]) S.box('white', 11, .05, .05, 4, y, z + 7.6); for (let i = 0; i < 8; i++) S.box('white', .06, .8, .06, -1.4 + i * 1.55, .5, z + 7.6);
    S.box('hedge', 13, .8, .9, -13, 0, z + 9.2, 0, true); for (const x of [-18, -14.6]) S.put('hedge', new THREE.ConeGeometry(1.3, 3, 10), x, 1.5, z + 8.7); for (let i = 0; i < 14; i++) { const u = -17 + i * 2.7; S.ground('line', .12, 4.8, u, z + 11.6, .09); if (i > 5 && i % 2) { const [X, Z] = S.w(u + 1.35, z + 11.6); parkSpots.push({ x: X, z: Z, r: S.rot + PI }); } } bld(894, 848, 13, 9, -.05, 1, 'eCream', 'rPaleG', { hip: 4 });
    for (const x of [-7, 7]) { const l = []; for (let i = 0; i < 12; i++) { const t = i / 11, y = 1 + t * 8, R = 1.8 * (1 - t) + .2; for (let k = 0; k < 6; k++) { const a = k * 1.047 + i * .5; l.push(limb(.16, .03, [0, y, 0], [Math.cos(a) * R, y + .25, Math.sin(a) * R], 4)); } } S.put('hTree', mergeRaw(l), x, 0, z + 7); S.cyl('hBark', .06, .16, 9.6, x, 0, z + 7, 7); S.hard(.4, .4, x, z + 7); } }

  // Central Laboratory: low curved front with ochre posts and blue glass behind a stepped terrace, green roof round a court
  yield; { F(912, 893, 78, 44, .22); const r = -PI / 2 + .22, S = bld(935, 890, 27, 27, r, 1, 'eCream', 'flat', { kind: 'lab', open: 0, mix: ['lab', 'office'], bareF: 1, doorW: 2.6, top: 'eCream', name: 'KNUST Central Laboratory' }), z = 13.5; for (const s of [-1, 1]) { S.put('rPaleG', gable(25.4, 9, 2.2, 5), 0, 3.6, s * 8.4); S.put('rPaleG', gable(9, 9, 2, 0).rotateY(PI / 2), s * 9.4, 3.6, 0); }
    centralLabFront(S, z); const G2 = siteG(...S.w(0, z + 19), r); G2.ground('paver', 34, 26, 0, 0, .07); G2.ground('paver', 34, 7, 0, -16, .068); G2.cyl('white', 1.5, 1.5, .18, 0, 0, -7.5, 20); G2.put('hedge', new THREE.ConeGeometry(.9, 2.2, 10), 0, 1.2, -7.5); for (let i = 0; i < 4; i++) parkSpots.push({ x: S.w(-15 + i * 3, z + 12)[0], z: S.w(-15 + i * 3, z + 12)[1], r }); }

  /* Brunei hostels: four storeys of recessed balconies under long pale roofs */
  yield; { const o = { ...H, rh: 2.6, hip: 0 }, w = (x0, z0, x1, z1, t, n, e = {}) => { const L = Math.hypot(x1 - x0, z1 - z0), r = -Math.atan2(z1 - z0, x1 - x0); return bld((x0 + x1) / 2, (z0 + z1) / 2, L, t, r, 4, 'bruW', 'rPaleG', { gw: 'eCream', ...o, ...e, name: n }); };
    oldBrunei.H = H; oldBrunei();
    w(96, 787, 141, 756, 11, 'New Brunei'); w(149, 748, 193, 793, 11, 0); w(186, 795, 150, 819, 11, 0); w(110, 803, 143, 841, 11, 0); newBruneiCourt();
    const E = bld(80, 797, 27, 12, .56 + PI, 1, 'trpW', 'rPaleG', { ...C, kind: 'office', rh: 3, bareF: 1, gen: bruneiEats, name: 'Otumfuo Opoku Ware II Hall (Brunei)' }); E.put('rPaleG', gable(9, 9, 2.2, 0).rotateY(PI / 2), 0, 3.1, 7); for (const s of [-1, 1]) E.box('eCream', .6, 3.1, .6, s * 4, 0, 11, 0, true); E.sign('OTUMFUO OPOKU WARE II HALL', '#1b6a43', '#ffffff', 7, .7, 0, 3.6, 12.6, 0, 'GUSSS HOSTELS'); E.ground('paver', 46, 14, 0, 16, .06); drum(109.7, 833.5, 11.5, 12, 4, 'cream', 'rPaleG', 5, 'Dining Hall', .56); bruneiPorch(E); }
  // Baby Brunei: Nana Afia Kobi Serwaa Ampem II Hall, a square quad with shops and a purple porch to the north
  babyHostel(); // rooms.js
  // unfinished hostel block beside the pitch
  yield; { const S = site(-125.5, 801); S.label('Hostel block (under construction)'); for (let f = 1; f <= 3; f++) for (const [x, z, w, d] of [[0, -23, 49, 12], [0, 23, 49, 12], [-18, 0, 13, 34], [18, 0, 13, 34]]) S.box('conc2', w, .35, d, x, f * 3.2 - .3, z); for (let i = 0; i <= 8; i++) for (let j = 0; j <= 9; j++) { const x = -24 + i * 6, z = -28.5 + j * 6.33; if (Math.abs(x) < 12 && Math.abs(z) < 17) continue; S.box('conc2', .4, 10.4, .4, x, 0, z); S.hard(.45, .45, x, z); } }
  F(-105, 734, 50, 52, .377); tekHostel(); // rooms.js
  grasagHostel(); // rooms.js
  // Brunei Complex: six-storey slabs running back from the Ring Road, joined by cross wings
  yield; { F(20, 992, 140, 112); const o = { ...H, rh: 2.3, hip: 6 }, t = -1.32; for (const [x, z, l, w, n] of [[-36, 1002, 52, 14], [-10, 998, 84, 14, 'Brunei Complex'], [53, 984, 84, 14], [80, 978, 56, 14]]) { const S = bld(x, z, l, w, t, 6, 'cpxW', 'rGreenD', { ...o, name: n }); for (const e of [-1, 1]) S.box('eCream', .04, 19.2, w, e * (l / 2 + .02), 0, 0); for (const e of [-1, 1]) for (let f = 0; f < 6; f++) S.box('dark', .08, 1.5, 1.8, e * (l / 2 + .04), f * 3.2 + 1, 0); for (const e of [-1, 1]) for (let f = 1; f < 6; f++) S.box('eCream', .12, .12, w, e * (l / 2 + .03), f * 3.2, 0); S.box('eCream', 4, 2.2, 2.6, 0, 20.4, 0); for (const q of [-1, 1]) S.cyl('black2', .7, .7, 1.2, q, 22.6, 0, 12); } for (const [x, z, l] of [[20, 984, 40], [27, 1014, 42]]) bld(x, z, l, 14, .25, 6, 'cpxW', 'rGreenD', o); const L = lot(20, 948, 46, 14.5, -.1, 9, 'paver'); for (let i = -1; i < 2; i += 2) L.box('hedgeR', 18, .8, 1, i * 13, 0, 7.6, 0, true); const P = site(20, 971, .25 + PI); P.box('rGreen', 13, .3, 6, 0, 3.4, 0); for (const s of [-1, 1]) P.box('eCream', .6, 3.4, .6, s * 5.6, 0, 2, 0, true); complexFront(P); }
  // Transport Hostel (R-TEP): two-storey wings round a yard, ochre piers, pale ribbed roofs
  yield; { const o = { ...H, rh: 2.4, hip: 5 }; shabaHostel(o); meccaBridge(); transportHostel(o); site(181, 686).ground('sandL', 34, 18, 0, 0, .05); for (let i = 0; i < 3; i++) site(166, 681 + i * 3).box('white', 6, 2.4, 2.4, 0, .3, 0, 0, true); }

  /* Bush Canteen: L-shaped tiled-roof canteen, open veranda on ochre posts, paved path */
  bushCourt();

  /* Basic School: long classroom rows either side of School Road */
  yield; { const o = { sg: 'E', kind: 'class', mix: ['class', 'class', 'office'], rh: 2.2 }; for (const [x, z, w, d, n] of [[604.5, -769.6, 53, 10, 'KNUST Junior High School'], [601.6, -754.4, 34, 9], [631.5, -795, 48, 8.6, 'KNUST Basic School'], [690, -769.7, 25, 10], [690, -751.8, 25, 9], [602, -730, 50, 10], [623, -906, 34, 8, 'KNUST Primary School'], [660.5, -907, 25, 11], [628, -881.5, 24, 9], [611, -865.5, 15, 11]]) { const S = bld(x, z, w, d, 0, 1, 'schP', 'rRust', { ...o, name: n || 0 }); S.box('schT', w + 3, .2, d + 3, 0, 3.08, 0); for (let i = 0, k = Math.round(w / 4); i <= k; i++) for (const s of [-1, 1]) S.box('schG', .12, 3.08, .12, -w / 2 + i * w / k, 0, s * (d / 2 + 1.3)); }
    lot(641, -816, 34, 17, 0, 9, 'paver'); site(644, -776, 0).ground('slab', 18, 20, 0, 0, .05); site(657, -878, 0).ground('sandL', 30, 22, 0, 0, .05); const W = site(612, -845.5, 0); W.box('white', 62, 2, .3, 0, 0, 0, 0, true); W.put('welcomeK', new THREE.PlaneGeometry(40, 1.9), 0, 1.02, .17); W.box('hedge', 62, .5, .8, 0, 0, -.8); }

  /* Recycling Department: open warehouses with breeze vents and black gates */
  recyclingYard();
}
/* ---------- East side and outlying sites. Footprints from the satellite roofs, fronts from the photo map ---------- */
function eastMats() {
  if (M.evaW) return; solid('oakL', 0xc89f6c, { roughness: .55 }); painted('tileL', [2.4, 2.4], 256, 256, (g, w, h) => { g.fillStyle = '#d8cbb0'; g.fillRect(0, 0, w, h); speckle(g, w, h, 500, ['#fff', '#a89878'], .1, 7); g.strokeStyle = '#b8aa8c'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }); const W = (k, t, bg, f) => { painted(k, t, 512, 205, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); speckle(g, w, h, 800, ['#000', '#fff'], .04, 5); f(g, w, h); }); M[k].own = M[k].tile; }, win = (g, x, y, w, h, n, d = '#34393b', b = '#c4c0ae') => { g.fillStyle = b; g.fillRect(x - 5, y - 5, w + 10, h + 10); g.fillStyle = d; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(165,188,198,.35)'; g.fillRect(x, y, w, h * .3); g.strokeStyle = b; g.lineWidth = 3; for (let i = 1; i < n; i++) { g.beginPath(); g.moveTo(x + i * w / n, y); g.lineTo(x + i * w / n, y + h); g.stroke(); } };
  W('evaW', [8, 3.2], '#e9dcbc', (g, w, h) => { g.fillStyle = '#d9952f'; g.fillRect(0, 0, w, 44); g.fillRect(0, h - 44, w, 44); g.fillStyle = '#2e3436'; g.fillRect(0, 74, w, 60); g.strokeStyle = '#b9ad8d'; g.lineWidth = 4; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 74); g.lineTo(i * 64, 134); g.stroke(); } });
  W('kwaW', [7, 3.2], '#e8dfc6', (g, w, h) => { g.fillStyle = '#d8982f'; g.fillRect(0, 0, w, 26); g.fillRect(0, 26, 22, h); g.fillRect(256, 26, 22, h); win(g, 40, 58, 200, 90, 4, '#33302c', '#8a7a62'); win(g, 296, 58, 200, 90, 4, '#33302c', '#8a7a62'); g.strokeStyle = '#a4977c'; g.lineWidth = 1.5; for (const x0 of [40, 296]) for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(x0 + i * 10, 58); g.lineTo(x0 + i * 10 + 10, 148); g.moveTo(x0 + i * 10 + 10, 58); g.lineTo(x0 + i * 10, 148); g.stroke(); } });
  W('agrW', [6, 3.2], '#d29a37', (g, w, h) => { g.fillStyle = '#c9c1ab'; g.fillRect(0, 0, w, 20); g.fillRect(0, 140, w, 18); win(g, 30, 44, 200, 84, 4, '#2d3437', '#d9d2bd'); win(g, 286, 44, 200, 84, 4, '#2d3437', '#d9d2bd'); });
  W('fartW', [7, 3.2], '#efe5cc', (g, w, h) => { g.fillStyle = '#cf9236'; g.fillRect(0, 152, w, 26); g.fillRect(0, 0, 18, h); win(g, 40, 40, 210, 86, 5, '#3a2f28', '#b8a88a'); win(g, 290, 40, 190, 86, 5, '#3a2f28', '#b8a88a'); });
  W('libN', [6, 3.2], '#efe6cc', (g, w, h) => { g.fillStyle = '#d9a02f'; g.fillRect(30, 96, 206, 84); g.fillRect(286, 96, 206, 84); g.fillStyle = '#23292c'; g.fillRect(30, 26, 206, 66); g.fillRect(286, 26, 206, 66); g.fillStyle = '#6f8088'; g.fillRect(40, 32, 80, 50); g.fillRect(296, 32, 80, 50); g.fillStyle = '#d8cfb4'; g.fillRect(0, 186, w, 19); });
  W('rwsW', [7, 3.2], '#efe3c4', (g, w, h) => { win(g, 40, 50, 90, 92, 2, '#2d3a42', '#e6dcc2'); win(g, 210, 50, 90, 92, 2, '#2d3a42', '#e6dcc2'); win(g, 380, 50, 90, 92, 2, '#2d3a42', '#e6dcc2'); });
  W('aniW', [7, 3], '#ece2c2', (g, w, h) => { g.fillStyle = '#d49a35'; g.fillRect(0, h - 62, w, 62); win(g, 50, 40, 140, 84, 4, '#2f3638', '#efe9d6'); win(g, 310, 40, 140, 84, 4, '#2f3638', '#efe9d6'); });
}
// a stair that winds round a post: every tread can be stepped on
function spiral(S, x, z, rise, turns, R, key, rail) { const per = 18, n = Math.round(turns * per); S.cyl('eCream', .3, .3, rise + 1, x, 0, z, 12); for (let i = 0; i < n; i++) { const a = i / per * Math.PI * 2, t = (i + 1) * rise / n; S.box(key, 1.15, .16, R - .1, x + Math.sin(a) * (R / 2 + .15), t - .16, z + Math.cos(a) * (R / 2 + .15), a); if (rail) S.box(rail, 1.02, .85, .08, x + Math.sin(a) * (R + .1), t, z + Math.cos(a) * (R + .1), a); } }
function eastFronts() {
  eastMats(); const PI = Math.PI, H = { kind: 'hostel' }, C = { sg: 'E', kind: 'class', mix: ['class', 'office'] }, L = { sg: 'E', kind: 'lab', mix: ['lab', 'class', 'office'] }, F = (x, z, w, d, r = 0) => FLATS.push({ x: x - OX, z, w, d, r });

  mallBuild(); // KNUST Library Mall (New Library): mall.js
  // Rural development institute next door; plant sheds across Poku Transport Road (NPC)
  bld(946, -41, 42, 12, 1.15, 2, 'ansW', 'flat', { ...C, top: 'eCream', name: 'Institute of Rural Development' });
  { bld(1029, -83, 26, 21, 1.05, 1, 'mntW', 'rGrey', { open: 'work', rh: 3 }); for (const [x, z, w, d] of [[1024, -14, 20, 9], [1031, -6, 18, 8], [1020, 6, 18, 8]]) bld(x, z, w, d, 1.0, 1, 'mntW', 'rPale', { ...L, rh: 1.8 }); }
  // Department of Horticulture: low rooms, nursery beds and two shade houses among the trees
  { const o = { ...C, rh: 2 }; const S = bld(995, -140, 23, 10, 1, 1, 'aniW', 'rPale', { ...o, name: 'Department of Horticulture' }); S.sign('FACULTY OF AGRICULTURE', '#f0efe8', '#2b5a34', 4.6, 1.3, 0, 2.7, 8.4, 0, 'HORTICULTURE'); horticulture(S); bld(1030, -130, 15, 12, -.5, 1, 'aniW', 'rPale', { rh: 2 }); bld(1035, -104, 18.2, 9, -.5, 1, 'aniW', 'rPale', o); bld(1006, -73, 25, 13, 1.05, 1, 'aniW', 'rPale', o);
    for (const [x, z] of [[1043, -50], [1002, 32]]) { const T = site(x, z, 1.05); for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) T.box('steel', .1, 2.6, .1, -12 + i * 4, 0, s * 4); T.put('meshG' in M ? 'meshG' : 'glassT', new THREE.CylinderGeometry(4.6, 4.6, 24, 14, 1, true, -.95, 1.9), 0, 0, 0, 0, -PI / 2, PI / 2); for (const q of [-2.4, 0, 2.4]) T.box('hedge', 22, .5, 1.1, 0, .3, q); } for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) site(1012 + i * 3 - j * 6, -112 + i * 2 + j * 9, 1.05).box('hedge', 7, .35, 1.2, 0, 0, 0); const P = site(972, -146, 1); P.box('rGrey', 14, .15, 5.4, 0, 2.5, 0); for (const x of [-6.6, 0, 6.6]) for (const z of [-2.4, 2.4]) P.box('steelD', .12, 2.5, .12, x, 0, z); }
  // College of Agriculture and Natural Resources and its yard
  { newCollegeBlock(); bld(1084, 51, 41, 14, -.05, 1, 'aniW', 'rPale', { ...L, rh: 2.4 }); bld(1085.5, 91, 34, 12, 0, 1, 'aniW', 'rPale', { ...L, rh: 2.2 }); }
  // International Centre for Innovative Learning: two-storey cream L beneath mango trees
  icil(); for (const x of [1168, 1187]) bld(x, -254, 38, 9, PI / 2 - .25, 1, 'mntW', 'rPale', { open: 'work', rh: 1.6 });

  // Faculty of Agriculture, the lecture theatre under its ribs, the AGRA Building and Workshop 2: agric.js
  sameLuck(agricBuild);
  // Evans Amfom Complex: ochre bands wrap the auditorium; stair halls north and south
  { const o = { hip: 0, rh: 2 }; bld(999, 166.5, 19, 9, 0, 3, 'evaW', 'rTeal', { ...C, ...o, sides: 'f' }); bld(999, 203, 19, 11, 0, 3, 'evaW', 'rTeal', { ...C, ...o, sides: 'b' }); }

  // Faculty of Art: four storeys, cream with ochre bands, long wings on a central spine
  { const r = .17, o = { ...L, rh: 2.6 }; 
    const U = site(976, 1062, r); U.label('Art studio block (under construction)'); F(976, 1062, 40, 44, r); for (let i = 0; i <= 6; i++) for (let j = 0; j <= 7; j++) { const x = -18 + i * 6, z = -20 + j * 5.7; if (Math.abs(x) < 9 && Math.abs(z) < 7) continue; U.box('conc2', .4, 6.6, .4, x, 0, z, 0, true); } for (const y of [3, 6.3]) { for (let i = 0; i <= 6; i++) U.box('conc2', .35, .4, 40, -18 + i * 6, y, 0); for (let j = 0; j <= 7; j++) U.box('conc2', 36, .4, .35, 0, y, -20 + j * 5.7); } }

  // Bio-rural Energy Lab: low cream building on the bank above Obeng Avenue
  { bioRural(L); const D = site(816, 624, .15); D.box('rGrey', 9, .1, 2.6, 0, 1.2, 0, 0); for (const x of [-4, 0, 4]) for (const z of [-1, 1]) D.box('wood', .1, 1.2, .1, x, 0, z); }

  // Amono Neizer Conference Centre: round hall under a green dome, low rooms round it, painted gate piers
  amonooNeizer();
  bld(705.5, -670, 54, 23, 0, 2, 'schW', 'rPale', { open: 'audi', rh: 3.4 });
  ipoSingh.H = H; F(675, -431, 78, 66); ipoSingh();

  // Unity Hall roundabout: bus stop, brick paved park with waiting trotros, footpaths
  { const S = site(422, -193); S.label('Unity Hall Roundabout (Conti)'); S.ground('paverGrey', 30, 22, 0, -8, .07); S.ground('paverGrey', 26, 18, 1, 12, .07); busShelter(436, -204, -PI / 2); busShelter(436, -192, -PI / 2); S.label('Unity Bus Stop', 12, -4); stops.push({ name: 'Unity Bus Stop', x: 424 - OX, z: -196 }); const K = site(433, -168); K.box('eCream', 3, 2.4, 3, 0, 0, 0, 0, true); K.box('eOch', 3.6, .18, 3.6, 0, 2.4, 0); K.box('eOch', .1, 1.9, .8, -1.52, 0, .5); for (let i = 0; i < 6; i++) parkSpots.push({ x: 411 + i * 4 - OX, z: -188, r: 0 }); for (const z of [-196, -186]) { const v = site(438.5, z + 14); v.box('white', 2.2, 2, 5.4, 0, .4, 0, 0, true); v.box('dark', 2.24, .7, 4.6, 0, 1.5, 0); for (const a of [-1, 1]) for (const b of [-1.7, 1.7]) v.put('black2', new THREE.CylinderGeometry(.4, .4, .25, 12).rotateZ(PI / 2), a, .4, b); } site(425, -149, .72).ground('paver', 3, 40, 0, 0, .07); site(435, -113).ground('paver', 36, 3, 0, 0, .07); }

  // Animal Science: pens, poultry houses and small rooms along a farm track off Mango Road
  { const a = { ...L, rh: 2 }, w = { open: 'work', rh: 1.8 }; const S = bld(1619, -213.5, 23, 12, .1, 1, 'aniW', 'rPale', { ...a, name: 'Department of Animal Science' }); S.sign('ANIMAL SCIENCE', '#1b6a43', '#ffffff', 4, .8, 0, 2.9, 6.2); bld(1638.5, -217, 16.5, 12, .06, 1, 'aniW', 'rPale', { rh: 2 }); bld(1654.4, -226.2, 14.4, 20, .06, 1, 'mntW', 'rGrey', { ...w, rh: 2.8, name: 'Hatchery' }); bld(1703, -375, 27, 19, PI / 2 - .03, 1, 'mntW', 'rGrey', { ...w, rh: 2.6 }); for (const [x, z, l, d] of [[1734, -383, 32, 11], [1735, -367, 32, 11], [1738, -349, 32, 10], [1738, -333, 32, 10], [1720, -312, 31, 9]]) bld(x, z, l, d, .06, 1, 'mntW', 'rPale', w); bld(1704, -329, 17, 14, 0, 1, 'mntW', 'rPale', { rh: 1.6 }); bld(1585, -284, 22, 8, -.15, 1, 'mntW', 'rPale', w); bld(1640, -305, 9, 7, 0, 1, 'aniW', 'rGrey', { rh: 1.4 }); bld(1714.5, -294, 11, 7, 0, 1, 'white', 'rPale', { rh: 1 }); for (let i = 0; i < 4; i++) bld(1346 + i * 15, -352 + i * 4, 36, 9, 1.25, 1, 'mntW', 'rPale', w); bld(1506, -374, 48, 14, 0, 1, 'mntW', 'rPale', w);
    const pen = (x, z, W, D) => { const P = site(x, z); for (const [u, v, l, r] of [[0, -D / 2, W, 0], [0, D / 2, W, 0], [-W / 2, 0, D, PI / 2], [W / 2, 0, D, PI / 2]]) { for (const y of [.5, .9, 1.3]) P.box('wood', l, .08, .06, u, y, v, r); for (let i = 0; i <= l / 3; i++) P.box('wood', .12, 1.5, .12, u + (r ? 0 : -l / 2 + i * 3), 0, v + (r ? -l / 2 + i * 3 : 0)); } P.ground('sandL', W, D, 0, 0, .05); }; pen(1594, -305, 16, 24); pen(1581, -228, 13, 16);
    const cow = (x, z, r, k) => { const c = site(x, z, r); c.box(k, .6, .7, 1.7, 0, .65, 0, 0, true); c.box(k, .34, .4, .55, 0, 1.15, 1.1); for (const s of [-.2, .2]) for (const q of [-.65, .65]) c.box(k, .14, .65, .14, s, 0, q); for (const s of [-.22, .22]) c.box('white', .05, .2, .05, s, 1.5, 1.1); }; [[1592, -309, .4, 'brown'], [1597, -301, 2, 'white'], [1590, -299, 1.2, 'brown'], [1580, -230, .2, 'white'], [1604, -262, 2.6, 'brown'], [1611, -256, 1, 'white'], [1602, -250, .5, 'brown']].forEach(c => cow(...c.slice(0, 3), 'brown' in M || c[3] === 'white' ? c[3] : 'wood')); }

  // Regional Water and Environmental Sanitation Centre: cream blocks capped in ochre, lattice stair, round lecture tower
  F(955, 1258, 62, 78); waterCentre(L);
}
function* buildCampus() { // yields between the precincts, so the browser gets a moment to breathe
  const PI = Math.PI; G.map = site(0, 0, 0);
  M.corrugIn = { mat: new THREE.MeshStandardMaterial({ map: M.corrug.mat.map, side: THREE.DoubleSide, roughness: .6, metalness: .3 }), tile: null };

  /* Queen Elizabeth II Hall: two long wings, courtyard lawns, pools by the porters' lodge, blue annex tower */
  bld(-17, 121, 116, 10, PI / 2, 2, 'fQueens', 'rRust', { gal: 1, trim: 'blue' }); bld(-20, 45, 32, 12, PI / 2, 2, 'fQueens', 'rRust'); bld(37, 118, 119, 10, PI / 2, 2, 'fQueens', 'rRust', { gal: -1, trim: 'blue' }); bld(10, 162, 43, 9, 0, 2, 'fQueens', 'rRust');
  lawn(10, 88, 38, 28); lawn(10, 131, 38, 44); { const q = site(10, 100, 0); G.queens = q; q.label('Queen Elizabeth II Hall'); q.ground('slab', 3, 112, 0, 0, .1); q.ground('slab', 42, 24, 0, -44, .08); }
  queensCourt(bld(9, 33, 29, 14, 0, 2, 'fQueens', 'rTeal', { hip: 5, gen: queensHall, name: 'Queens Hall dining hall' })); bld(32, 12, 16, 11, PI / 2, 2, 'fQueens', 'rRust', { gen: queensCommon, name: 'Queens Hall common room' }); bld(8, 16, 14, 11, 0, 1, 'fLab', 'rPale', { gen: queensReading, name: 'Queens Hall reading room' }); annex(-13, -12, 43, 12, 0, 8, 'fQAnnex', 'qRail', 'taupe', 'Queens Annex', -6, 'taupe');
  G.queensE = lodge(37, 45, PI / 2, 26, { name: 'QUEEN ELIZABETH II HALL', img: 'signQue', sub: 'The Royals', bg: '#2f9db4', fg: '#ffffff', sw: 12, sh: 2.3, c: 'blue', base: 'blue', wall: 'white', screen: 'slats', floor: 'terrazzo', up: 'open', upk: M.queScreen ? 'queScreen' : 'fQueensP' }); lot(56, 45, 34, 18, PI / 2, 6); groundText(G.queensE, 'txNoPark', 'NO|PARKING', 4.6, 2.3, 0, 14.4); { const q = G.queensE; for (const s of [-1, 1]) { q.ground('line', .12, 4, s * 3.2, 13.6, .11); } q.box('blue', .8, 1.1, .1, 5.2, .1, 9.4, 0, true); q.sign('NO PARKING', '#2458b8', '#ffffff', .74, .6, 5.2, .82, 9.47); } queensTower();

  yield;
  /* Independence Hall */
  bld(277.4, 70, 110, 10, PI / 2, 2, 'fIndece', 'rGreyD', { gal: 1, trim: 'red', panel: 'inBeige' }); bld(331, 67, 115, 10.5, PI / 2, 3, 'fIndece', 'rGreyD', { gal: -1, trim: 'red', panel: 'inBeige' }); bld(330.9, -7.7, 33, 11, PI / 2, 2, 'fIndece', 'inVault', { sides: 'b' }); bld(304.5, 108, 44, 8.6, 0, 2, 'fIndece', 'rGreyD'); lawn(304, 65, 42, 74);
  { const q = site(304, 66, 0); G.indece = q; q.label('Independence Hall'); q.ground('slab', 3, 70, 0, 0, .1); M.corrugY ||= { ...M.corrugIn, mat: M.corrugIn.mat.clone() }; M.corrugY.mat.color.set(0xd8c994); flat3('postB', 0x7b6f63); walkway(site(304, 25.6, PI / 2), 3.4, 0, 0, 44, 'postB', 'corrugY'); ['red', 'white', 'red', 'blue', 'white', 'red'].forEach((c, i) => { q.cyl('steel', .05, .05, 2.4, (i % 2 ? 7 : -7), 0, -24 + i * 9, 6); q.put(c, new THREE.ConeGeometry(2.6, .9, 4), (i % 2 ? 7 : -7), 2.7, -24 + i * 9, PI / 4); }); }
  indeceCourt(bld(302.8, -21, 28.4, 15, 0, 2, 'fIndece', 'inVault', { vault: 1, gen: indeceDining, name: 'Independence Hall dining hall' })); bld(302.3, -37.5, 19.5, 12, 0, 1, 'fLab', 'rPale', { gen: indeceCommon, name: 'Independence Hall common room' }); bld(264.5, -35.2, 37, 10, 0, 1, 'fLab', 'rPale', { gen: indeceTvGames, name: 'Independence Hall TV and game rooms' }); annex(332, -80, 38, 10, 0, 8, 'fIAnnex', 'iRail', 'red', 'Independence Annex', 9, 'white');
  G.indeceE = lodge(276, 0, -PI / 2, 26, { name: 'INDEPENDENCE HALL', img: 'signInd', sub: 'Spartans, always a step ahead', bg: '#b0717b', fg: '#ffffff', c: 'red', posts: 'red', wall: 'white', screen: 'grille', floor: 'terrazzo', off: "HALL ASSISTANT'S OFFICE", offc: '#c2473f', pan: 't2Rail', up: 'open', upk: M.indScreen ? 'indScreen' : 'breeze' }); lot(256, -1, 38, 20, -PI / 2, 7);

  yield;
  /* Republic Hall */
  bld(34.8, -80.5, 57, 10, PI / 2, 2, 'fRepublic', 'rPale', { gal: 1, trim: 'green', panel: 'reMint' }); bld(169.5, -67.5, 61, 10, PI / 2, 2, 'fRepublic', 'rPale', { gal: -1, trim: 'green', panel: 'reMint' }); bld(139, -102, 80, 10, 0, 3, 'fRepublic', 'rPale', { gal: 1, trim: 'green', panel: 'reMint' }); bld(43.5, -45.5, 35, 10.5, 0, 2, 'fRepublic', 'rPale', { gal: -1, trim: 'green', panel: 'reMint' }); bld(109.5, -47, 41, 10.5, 0, 2, 'fRepublic', 'rPale', { gal: -1, trim: 'green', panel: 'reMint' }); bld(154, -31.3, 56, 10, 0, 2, 'fRepublic', 'rPale', { gal: -1, trim: 'green', panel: 'reMint' });
  lawn(68, -75, 46, 42); lawn(115, -75, 36, 42); lawn(150, -72, 30, 48); { const q = site(94, -78, 0); G.republic = q; q.label('Republic Hall'); walkway(q, 3.6, 0, 0, 52, 'green'); q.ground('slab', 5, 54, 0, 0, .1); q.ground('slab', 96, 2.4, 0, -20, .09); q.ground('slab', 96, 2.4, 0, 22, .09); q.ground('slab', 2, 44, 38, 1, .09); q.ground('slab', 2, 44, -45, 1, .09); }
  hallBlocks(); republicStalls(); republicPool(); republicCourt(); bld(78, -126.2, 29, 14, 0, 2, 'fLab', 'rPale', { gen: republicDining, doorW: 3, name: 'Republic Hall dining hall' }); bld(52.6, -112.4, 32, 11, PI / 2, 2, 'fLab', 'rPale', { gen: cockTavern, name: 'Cock Tavern, Republic Hall' }); annex(131, -144, 38, 10, PI / 2, 9, 'fRAnnex', 'rRail', 'white', 'Republic Annex', -8, 'white');
  G.republicE = lodge(75, -46, 0, 26, { name: 'REPUBLIC HALL', img: 'signRep', sub: 'SET THE PACE', bg: '#1f7a43', fg: '#ffffff', c: 'green', wall: 'white', screen: 'breeze', floor: 'terrazzo', up: 'fins', rail: 'green' }); site(88, -24).ground('asphalt', 56, 22, 0, 0, .06); lot(103, -24, 25, 21.8, PI, 4, 'asphalt'); hallBoards(); { const c = site(79, -17); c.box('kerb', 14, .25, 21, 0, 0, 0); c.box('lawn', 13.4, .3, 20.4, 0, 0, 0); for (const s of [-1, 1]) { c.box('hedge', .8, .8, 20, s * 6.2, .2, 0, 0, true); c.box('hedge', 11.6, .8, .8, 0, .2, s * 9.8, 0, true); } c.box('white', 1.8, 1.7, 1.8, 0, .25, 0, 0, true); c.box('slab', 4, .4, 4, 0, .1, 0); c.box('brick' in M ? 'brick' : 'stone', 2.6, 1.3, .9, 3.4, .2, 6, .3, true); for (const [a, b, k] of [[-3, 5, 1], [-1, 7, .8], [3.6, -3, 1.1], [-4, -5, .9]]) c.put('white', new THREE.DodecahedronGeometry(.6 * k, 0), a, .45, b); // the cockerel of Republic Hall on its white plinth
    const b = (k, r, x, y, z, sx = 1, sy = 1, sz = 1) => c.put(k, new THREE.SphereGeometry(r, 12, 9).scale(sx, sy, sz), x, y, z); b('eCream' in M ? 'eCream' : 'cream', .55, 0, 3, 0, .8, .95, 1.25); b('cream', .3, 0, 3.6, .55, .8, 1.5, .8); b('cream', .2, 0, 4.1, .7); c.box('red', .06, .3, .34, 0, 4.2, .7); c.box('red', .08, .2, .1, 0, 3.85, .88); c.put('yellow', new THREE.ConeGeometry(.06, .22, 6).rotateX(PI / 2), 0, 4.1, .95); for (let k = 0; k < 6; k++) c.put(k % 2 ? 'cream' : 'brown' in M ? 'brown' : 'wood', limb(.09, .04, [0, 3.1, -.5], [(k - 2.5) * .13, 4.1 - Math.abs(k - 2.5) * .14, -1.15], 5), 0, 0, 0); for (const s of [-.16, .16]) c.put('yellow', limb(.05, .05, [s, 1.95, 0], [s, 2.6, 0], 5), 0, 0, 0); }

  yield;
  /* Unity Hall: the twin nine-storey slabs and lobby */
  for (const [x, z, a, b, r] of [[299, -224, 112, 92, 0], [125, 310, 98, 50, 0], [313, -276, 30, 16, 0], [1118, 535, 33, 52, .2], [883, 455, 92, 66, .197], [171, 771, 40, 24, 0], [866, 511, 34, 18, .15], [851, 556, 40, 24, .15], [917, 446, 15, 44, .2], [124, -636, 40, 20, 0], [124, -571, 40, 20, 0], [173, 548, 24, 34, .927], [346, 298, 34, 24, 0], [-201, -626, 40, 24, 0], [856, 208, 30, 20, 0], [995, 468, 40, 20, .15], [1172, 526, 32, 42, .2]]) FLATS.push({ x: x - OX, z, w: a, d: b, r }); // each complex stands on one level
  rebuildMats7(); const un = site(281, -224, -PI / 2); G.unity = un; un.label('Unity Hall (Conti)');
  for (const [x, z, l] of [[264, -256, 52], [300, -193, 52]]) { const S = bld(x, z, l, 13, 0, 9, 'fUnity', 'flat', { top: 'unity', bal: 'unityRail', balH: 1.9 }); for (const e of [-1, 1]) { S.box('r7End', 1, 29.6, 15.6, e * (l / 2 + .4), 0, 0, 0, true); S.box('r7Mesh', .12, 26, 2, e * (l / 2 + .95), 3.4, 0); S.box('dark', .1, .14, 6.8, e * (l / 2 + .93), 16, 4.4); for (const q of [-1, 1]) S.box('white', 1.2, 3.1, 2.2, e * (l / 2 + .5), 0, q * 6.7); } S.box('unityEnd', 6, 32.4, 9, -7.5, 0, 0); S.box('unityGrey', 5.6, 25.6, 15.8, -7.5, 3.2, 0); }
  { const Z = bld(340, -225, 73, 16, PI / 2, 2, 'fUnityD', 'flat', { gen: contiDining, name: 'Conti dining hall' }); for (let i = 0; i < 14; i++) for (const e of [-1, 1]) Z.put('foldW', new THREE.BoxGeometry(2.9, .16, 18), -32.5 + i * 5 + e * 1.25, 8, 0, 0, 0, e * -.5); }
  unityCourt(un);
  un.box('corrug', 17, 3, .3, -13.5, 0, 13, 0, true); un.box('corrug', 14, 3, .3, 18, 0, 13, 0, true); unityLobby(un); un.box('white', 8, .5, 5, 3, 3.6, 14); un.sign('UNITY HALL', '#ffffff', '#7a1f2a', 7, 1.3, 3, 4.8, 16.7); for (const s of [-1, 1]) un.box('white', .4, 3.6, .4, 3 + s * 3.6, 0, 16);
  un.ground('forecourt', 46, 40, 0, 33, .08); site(228, -196, .25).ground('forecourt', 12, 44, 0, 0, .075); un.ground('lawn', 22, 6, 0, 31, .13, 0, 4); un.box('hedge', 22, .7, .8, 0, 0, 28, 0, true); for (const s of [-20, -15, 15, 20]) { const [X, Z] = un.w(s, 44); parkSpots.push({ x: X, z: Z, r: 0 }); }
  bld(310.5, -273, 29, 14, 0, 2, 'fLab', 'rPale', { name: 'Conti Canteen' });
  chancellors();

  yield;
  /* Africa Hall: twin towers behind a pierced screen */
  { const S = site(-65, -342, PI / 2); G.africa = S; S.label('Africa Hall'); for (const s of [-1, 1]) { const ry = PI / 2, cx = s * 25, [X, Z] = S.w(cx, 0), T = bld(X + OX - 1, Z, 38, 10, 0, 9, 'fAfrica', 'flat', { top: 'yellow', bal: 'africaRail', balH: 1.25, sides: s > 0 ? 'f' : 'b' }); for (const e of [-1, 1]) { T.box('r7Afr', 1, 26.4, 13, e * 19.4, 3.2, 0); T.box('kaYel', 1, 3.2, 13, e * 19.4, 0, 0, 0, true); T.hard(1, 13, e * 19.4, 0, 0, 29); } T.box('mustard', 6, 32, 7, 0, 0, 0); S.box('breeze', 15, 3.4, .5, s * 11.5, 0, 15, 0, true); S.box('yellow', .4, 3.6, .4, s * 4, 0, 18); }
    S.box('yellow', 9, .5, 5, 0, 3.6, 16); S.sign('AFRICA HALL', '#f4f1e8', '#23306b', 7, 1.3, 0, 4.8, 18.7); S.ground('paver', 46, 26, 0, 28, .09); africaLobby(S); bld(-110, -359, 39, 14, PI / 2, 1, 'fLab', 'rRust'); bld(-102, -314, 26, 14, 0, 1, 'fLab', 'rRust'); lawn(-88, -340, 26, 36); for (const s of [-19, -14, 14, 19]) { const [X, Z] = S.w(s, 36); parkSpots.push({ x: X, z: Z, r: S.rot }); } }

  yield;
  /* University Hall (Katanga), lying north-east to south-west */
  { const r = .943; bld(221.9, 490, 114, 10, r, 2, 'fUniv', 'rGreyD', { gal: -1, trim: 'dark', panel: 'kaYel' }); bld(265.5, 523, 118, 10, r, 3, 'fUniv', 'rGreyD', { gal: 1, trim: 'dark', panel: 'kaYel' }); bld(268, 471.5, 43, 9, r - PI / 2, 2, 'fUniv', 'rGreyD', { gal: -1, trim: 'dark', panel: 'kaNavy', panelB: 'kaNavy' }); const S = site(238, 516, r); G.univ = S; S.label('University Hall (Katanga)'); S.ground('lawn', 86, 40, 8, 0, .07, 0, 4); S.ground('slab', 86, 2.4, 8, -14, .1); S.ground('slab', 86, 2.4, 8, 14, .1); 
    bld(222.2, 583.6, 30, 11, r, 2, 'fUniv', 'kaPink', {}); univCourt(S, bld(192, 577, 29, 15, r + PI / 2, 2, 'fUnivG', 'kaVault', { vault: 1 })); for (const [a, b] of [[266, 571], [286, 593]]) { const c = site(a, b, r); c.ground('sandL', 27, 21, 0, 0, .08); for (const e of [-1, 1]) { c.box('concrete', 27, .4, .3, 0, 0, e * 10.6); c.box('concrete', .3, .4, 21, e * 13.6, 0, 0); } } annex(225, 616, 37, 10, -.627, 9, 'fKAnnex', 'kRail', 'cream', 'Katanga Annex', -14, 'yellow'); G.univE = lodge(176, 549.5, -2.199, 32, { name: 'UNIVERSITY HALL', img: 'signUni', sub: 'KATANGA', bg: '#e8a620', fg: '#2a2418', c: 'dark', wall: 'yellow', screen: 'slatY', floor: 'terrDark', up: 'open', upk: M.uniScreen ? 'uniScreen' : 'breezeY' }); lot(148, 528, 46, 20, -2.214, 6); }
  { const c = site(301, 422); c.ground('slab', 34, 35, 0, 0, .09); c.label('Ring Road courts'); c.ground('slab', 46, 2, 40, 5, .07, -.2); }

  yield;
  /* Royal Parade Ground: half-moon of paving, curved stands on the west, round pavilion */
  { const pg = site(152, 91, 0); G.parade = pg; pg.label('Royal Parade Ground'); const R0 = 69, a0 = PI * .955, a1 = PI * 1.5, c = new THREE.RingGeometry(.02, R0, 44, 16, a0, a1 - a0), uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 76, uv.getY(i) * 76); if (!M.pgPave) { M.pgPave = { ...M.paverGrey, mat: M.paverGrey.mat.clone() }; M.pgPave.mat.color.setRGB(1.75, 1.5, 1.16); } pg.put('pgPave', c, 0, .1, 0, 0, -PI / 2);
    for (let i = 0; i < 26; i++) { const a = a0 + .13 + i * .058, x = Math.cos(a), z = -Math.sin(a); for (const q of [14, 26, 38, 50, 61]) shapes.push({ cls: 2, cx: pg.x + x * q, cz: pg.z + z * q, r: 7 }); }
    for (const a of [3.06, 3.28, 3.5, 3.72, 3.94, 4.35, 4.57]) { const X = Math.cos(a) * (R0 + .5), Z = -Math.sin(a) * (R0 + .5); for (let k = 0; k < 4; k++) pg.box('cream', 14.8, .45 + k * .45, .95, X * (1 + k * .014), 0, Z * (1 + k * .014), a + PI / 2); for (const e of [-1, 0, 1]) pg.box('ochre', .3, 2.1, .3, X * 1.055 + Math.sin(a) * e * 6.8, 0, Z * 1.055 + Math.cos(a) * e * 6.8, a + PI / 2); for (const y of [2.1, 2.45, 2.8]) pg.box('white', 14.8, .06, .06, X * 1.055, y, Z * 1.055, a + PI / 2); for (let q = 0; q <= 8; q++) { const e = -7.4 + q * 1.85; pg.box('white', .06, 1, .06, X * 1.055 + Math.sin(a) * e, 1.8, Z * 1.055 + Math.cos(a) * e, a + PI / 2); } for (const e of [-1, 1]) for (const [k, y] of [[.004, 1.05], [.03, 1.75], [.055, 2.5]]) pg.box('white', .06, .8, .06, X * (1 + k) + Math.sin(a) * e * 7.3, y - .5, Z * (1 + k) + Math.cos(a) * e * 7.3, a + PI / 2); }
    // round saluting platform, 16 m across: green tiled steps fan out to the square, white rail behind, sunken ring and low wall round the back
    { const X = -3, Z = 3.4, f = -.6; if (!M.pgMos) painted('pgMos', [1, 1], 128, 128, (g, w, h) => { const R = rng(9); for (let i = 0; i < 1024; i++) { g.fillStyle = ['#5f7d72', '#7f978d', '#a9b5ac', '#48635a', '#8fa79c'][Math.floor(R() * 5)]; g.fillRect((i % 32) * 4, Math.floor(i / 32) * 4, 3.4, 3.4); } }); pg.cyl('cream', 8, 8.1, 1.1, X, 0, Z, 44); pg.cyl('pgMos', 8.12, 8.12, .16, X, .95, Z, 44); pg.cyl('grey', 4.6, 4.6, .03, X, 1.14, Z, 36); pg.cyl('paver', 7.8, 7.8, .06, X, 1.1, Z, 44); for (let k = 0; k < 4; k++) { const h = .88 - k * .22; tread(pg.x + X, pg.z + Z, 8.7 + k * .75, 0, 0, h, [f, .74]); pg.put('pgMos', new THREE.CylinderGeometry(8.7 + k * .75, 8.7 + k * .75, h, 24, 1, false, f - .74, 1.48), X, h / 2, Z); }
      const rail = (R, y, t0, t1, n) => { for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n; pg.box('white', .05, 1, .05, X + Math.sin(t) * R, y, Z + Math.cos(t) * R); if (i === n) break; const m = t + (t1 - t0) / n / 2, l = R * (t1 - t0) / n; for (const q of [.4, .68, .96]) pg.box('white', l, .05, .05, X + Math.sin(m) * R, y + q, Z + Math.cos(m) * R, m); } }; rail(7.8, 1.1, f + 1.3, f + 4.98, 24);
      for (let i = 0; i < 16; i++) { const t = 1.1 + i * .2, l = 12.9 * .2 + .1; pg.box('cream', l, .7, .3, X + Math.sin(t) * 12.9, 0, Z + Math.cos(t) * 12.9, t, true); } }
    pg.ground('slab', 2, 62, 1.2, 45, .14); paradeDetails(pg); awayStand(pg);
    for (const [a, b] of [[166, 132], [137, 72], [107, 78], [150, 64]]) { const g = site(a, b); g.put('rGreen', new THREE.ConeGeometry(3.6, 1.6, 6), 0, 3.4, 0); ringBench(g, 0, 0, 1.9); for (let i = 0; i < 6; i++) g.cyl('white', .08, .08, 2.7, Math.cos(i * 1.047) * 2.8, 0, Math.sin(i * 1.047) * 2.8, 5); } }

  yield;
  /* Library, Great Hall and the lawn they share */
  { const pk = site(114, 256, 0); G.park = pk; pk.label('Great Hall Park'); pk.ground('lawn', 74, 74, 0, 0, .08, 0, 4);
    painted('lbConc', [5, 5], 256, 256, (g, w, h) => { g.fillStyle = '#b6afa1'; g.fillRect(0, 0, w, h); speckle(g, w, h, 900, ['#a49884', '#c2b7a2', '#8f8573'], .5, 9); }); M.fLibrary.mat.color.set(0xcbc6be); prempehLibrary(); // rooms.js
    bld(143, 191, 28, 9, PI / 2, 2, 'fCollege', 'rRust'); bld(159, 195, 19, 12, 0, 2, 'fCollege', 'rRust'); bld(104, 188, 31, 8, PI / 2, 2, 'fCollege', 'rRust');
    const gh = site(125, 310, PI); G.great = gh; gh.label('Great Hall'); greatHall(gh); greatHallYard(gh);
    const g2 = bld(182, 310, 33, 14, PI / 2, 3, 'concrete', 'rTeal', { hip: 7, rh: 2.6 }); g2.cyl('steel', .12, .2, 46, -14, 9, 12, 6); }
  site(28, 215, 0).ground('paverGrey', 42, 43, 0, 0, .06); for (const [a, b] of [[18, 203], [38, 203], [18, 227], [38, 227]]) { const t = site(a, b, 0); t.ground('court', 11, 23, 0, 0, .1); for (const s of [-5.4, 5.4]) t.ground('line', .12, 23, s, 0, .115); for (const s of [-11.4, 0, 11.4]) t.ground('line', 10.8, .12, 0, s, .115); t.box('white', 12, .9, .05, 0, .1, 0); }

  yield;
  /* Main Administration, facing the Prempeh II Link */
  { const ad = site(346, 298, PI); G.admin = ad; ad.label('Main Administration'); shell(ad, 72, 14, 4, 'fAdmin', { kind: 'office', doorW: 4, doorX: -13.4, reception: 10.5 }); ad.box('white', 16, .5, 7, -16, 3.5, 10.4); ad.box('slab', 16, .14, 7, -16, 0, 10.6); ad.box('turf', 3.2, .03, 7, -14.5, .14, 10.6); for (let i = 0; i < 6; i++) ad.box('yellow', 2.4, .06, .5, -21.6, 3.46, 8 + i * .95); for (const [a, b] of [[-11.2, 11], [-15.6, 11]]) { ad.cyl('mint', .4, .28, .8, a, .1, b, 12); for (let k = 0; k < 9; k++) ad.put('hedge', new THREE.ConeGeometry(.1, 1.3, 4), a + Math.cos(k * .7) * .3, 1.4, b + Math.sin(k * .7) * .3, 0, Math.sin(k * .7) * .7, -Math.cos(k * .7) * .7); } for (const x of [-23.6, -18.6, -8.4]) ad.box('white', .35, 3.5, .35, x, 0, 13.6, 0, true); ad.box('grey', 5, 3.4, .3, -19.4, 0, 8.4, 0, true); ad.sign('MAIN ADMINISTRATION', '#7d7f82', '#ffffff', 4.6, 1, -19.4, 2, 8.65); ad.box('rTeal', 71, .54, 13, 0, 13.1, 0); ad.box('yellow', 73.4, 1.05, 15.4, 0, 12.55, 0); for (const e of [-1, 1]) { ad.box('white', .3, 12.6, 14.5, e * 36.2, 0, 0); for (const z of [-7.3, 7.3]) ad.box('yellow', .5, 12.7, .4, e * 36.2, 0, z); } flat3('adFr', 0xe3c27c); flat3('adPth', 0x7cc0a6); flat3('adTurf', 0x93a33c); for (let i = 0; i <= 39; i++) ad.box('adFr', i % 3 ? .09 : .2, 9.6, i % 3 ? .3 : .42, -36 + i * 1.846, 3.3, 7.2); for (const y of [3.2, 6.1, 6.55, 9.2, 9.65]) ad.box('adFr', 72, .09, .34, 0, y, 7.2); adminBack(ad); for (const s of [-1, 1]) { for (const e of [-1, 1]) ad.box('yellow', 34, 1.1, .12, e * 19.1, 0, s * 7.08); ad.box('yellow', .12, 1.1, 14.2, s * 36.08, 0, 0); } { const [X, Z] = ad.w(-16, 10.6); shapes.push({ cls: 2, x: X, z: Z, w: 17, d: 8, r: ad.rot }); } adminPavilion(ad); for (const s of [-25, -27]) ad.box('steel', .14, 11, .14, s, 0, 18); ad.box('flag#1d7a3c', 1.8, .4, .04, -24.1, 9.9, 18); ad.box('flag#f3c11b', 1.8, .4, .04, -24.1, 10.3, 18); ad.box('flag#c8102e', 1.8, .4, .04, -24.1, 10.7, 18); bld(376, 366, 32, 7, PI / 2, 1, 'fAdmin', 'flat'); bld(364, 363, 16, 9, 0, 1, 'fAdmin', 'flat'); bld(363, 378, 20, 9, 0, 1, 'fAdmin', 'flat'); bld(368, 401, 29, 13, 0, 1, 'fAdmin', 'flat'); site(362, 332).ground('asphalt', 66, 42, 0, 0, .075); }

  yield;
  /* Paa Joe Stadium: track runs north to south, zig-zag stand along Ahemfo Avenue */
  buildStadium(site(496.5, 5, -PI / 2)); { const c = site(490, 171, 0); c.label('Blue Pitch'); FLATS.push({ h: -6.4, x: c.x, z: c.z, w: 68, d: 110, r: 0 }); if (!M.earthR) { solid('earthR', 0xa5603f); solid('pitchY', 0xe8b52a); } c.ground('earthR', 72, 114, 0, 0, .06); c.ground('pitchY', 62.4, 104.4, 0, 0, .085); c.ground('pitchB', 59, 101, 0, 0, .13); for (const x of [-27, 27]) c.ground('line', .15, 92, x, 0, .15); for (const z of [-46, -23, 0, 23, 46]) c.ground('line', 54, .15, 0, z, .15); for (const e of [-1, 1]) { const g = new THREE.RingGeometry(14.5, 14.7, 30, 1, 0, PI); c.put('line', g, 0, .155, e * 46, e > 0 ? 0 : PI, -PI / 2); c.box('white', .1, 2.1, .1, -1.8, 0, e * 46); c.box('white', .1, 2.1, .1, 1.8, 0, e * 46); c.box('white', 3.7, .1, .1, 0, 2.1, e * 46); } for (const e of [-1, 1]) { c.box('meshG', 66, 2.4, .04, 0, 0, e * 54, 0, true); c.box('meshG', .04, 2.4, 108, e * 33, 0, 0, 0, true); } }
  { const c = site(443, 147, 0); c.label('Basketball Arena'); FLATS.push({ h: -5.3, x: c.x, z: c.z + 2, w: 18, d: 122, r: 0 }); c.ground('slab', 16, 126, 0, 0, .06); for (const z of [-46, -16, 14, 44]) { c.ground(z % 4 ? 'court' : 'courtR', 14, 26, 0, z, .1); c.ground('courtR', 4.8, 5.8, 0, z - 10, .112); c.ground('courtR', 4.8, 5.8, 0, z + 10, .112); for (const e of [-1, 1]) { c.ground('line', 14, .12, 0, z + e * 13, .118); c.ground('line', .12, 26, e * 7, z, .118); c.box('steel', .18, 3.2, .18, 0, 0, z + e * 13.6); c.box('white', 1.8, 1.1, .08, 0, 2.8, z + e * 12.9); } c.ground('line', 14, .12, 0, z, .118); } }
  if (0) { const c = site(488, 176, 0); c.ground('paver', 66, 98, 0, 0, .06); for (const s of [-1, 1]) { c.ground('court', 28, 44, s * 15.5, -23, .1); c.ground('court', 28, 44, s * 15.5, 23, .1); } for (const a of [-15.5, 15.5]) for (const b of [-23, 23]) { c.ground('line', 26, .15, a, b, .115); for (const e of [-1, 1]) { c.box('steel', .2, 3.4, .2, a, 0, b + e * 20.5); c.box('white', 1.8, 1.1, .08, a, 2.9, b + e * 20); c.ground('line', 26, .15, a, b + e * 19, .115); } } }

  yield;
  /* Hostels in the south: Brunei quads, the round hall between them, and Hall Seven */
  sportsGround();

  yield;
  /* Faculty area */
  eastMats(); caselyHayford(); lot(724, 245, 74, 12, 0, 9, 'paver');
  { const t = site(735, 122); for (let i = 0; i < 12; i++) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) t.box(i % 2 ? 'white' : 'red', .22, 5, .22, a * (2.4 - i * .17), i * 5, b * (2.4 - i * .17)); }
  bld(861, 91, 34, 28, -.25, 1, 'tArt', 'rPale'); bld(822, 79, 30, 11, PI / 2 - .2, 1, 'tScience', 'rRust'); bld(756, 118, 34, 20, PI / 2, 1, 'tPharm', 'rGreen', { hip: 8, rh: 4 }); bld(734, 147, 22, 15, PI / 2, 1, 'tPetro', 'rRust');
  evansAmfom(); dressings(); dressings5(NT); dressings6(NT);
  yield* faculty();
  for (const [a, b, f] of [[1172, 92, 4], [1120, 122, 4]]) bld(a, b, 38, 15, .2, f, 'fCream', 'rTeal', { hip: 6 });

  yield;
  /* Commercial area and arts workshops */
  { rebuildMats8(); G.jubilee = bld(-119, -555, 66, 38, 0, 3, 'jubW', 'rPaleG', { open: 'mall', doorW: 5, hip: 20, rh: 4.4, name: 'Jubilee Mall' }); lot(-122, -523, 66, 16, 0, 11, 'asphalt'); }
  { const c = site(-122, -630, 0); G.market = c; commercialArea(c); }
  
  G.museum = museum(-80, -481, .35);
  publishing();
  { const g = G.garden = site(-4, -434); g.label('Kyerematen Park'); g.ground('slab', 40, 2, 0, 0, .07, .6); g.ground('slab', 40, 2, 0, 0, .07, -.7); for (const [a, b] of [[-14, 2], [-4, -13], [12, -8], [14, 8], [-2, 14]]) { g.cyl('white', 2.6, 2.6, .5, a, 0, b, 20); g.cyl('grass', 2.1, 2.1, .54, a, 0, b, 20); } g.cyl('rRed', 5.5, 5.5, .12, 4, 0, 1, 24); }

  yield;
  /* North side: churches, law, pool, schools, hospital */
  { const c = site(197, -843); drum(197, -843, 20, 10, 6, 'cream', 'rGrey', 9, 'Catholic Church', Math.PI / 2); c.box('white', .5, 7, .5, 0, 14, 0); c.box('white', 3, .5, .5, 0, 18, 0); }
  { const p = site(617, -536); p.label('University Pool'); for (const s of [-1, 1]) { p.ground('slab', 8.5, 58, s * 12.75, 0, .08); p.ground('slab', 17, 8, 0, s * 25, .08); p.box('poolT', .3, 2.4, 42, s * 8.4, -2.3, 0); p.box('poolT', 17, 2.4, .3, 0, -2.3, s * 20.9); p.box('white', .5, .12, 42.6, s * 8.6, .05, 0); p.box('white', 17, .12, .5, 0, .05, s * 21.2); } p.put('poolT', new THREE.PlaneGeometry(17, 42.4), 0, -1.75, 0, 0, -Math.PI / 2 + .021); for (let i = -3; i <= 3; i++) p.put('blue', new THREE.PlaneGeometry(.25, 40), i * 2.4, -1.73, 0, 0, -Math.PI / 2 + .021); p.put('water', new THREE.PlaneGeometry(17, 42, 1, 6), 0, -.1, 0, 0, -Math.PI / 2); shapes.push({ cls: 5, x: p.x, z: p.z, w: 17, d: 42, r: 0, pool: 1 }); POOLS.push({ x: p.x, z: p.z, c: 1, s: 0, w: 16.7, d: 41.7, top: -.1, bed: -1.75 }); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) p.box('bench', .7, .35, 1.9, s * 14, .08, -14 + i * 9); bld(611, -584, 46, 14, .05, 1, 'tArt', 'rGrey'); } for (const [z, w] of [[-691.5, 50], [-675.6, 34]]) bld(601, z, w, 9, 0, 1, 'fLab', 'rPale'); hospital(); wellness(); yield* northFronts(); yield* southFronts(); eastFronts();
   bld(527, -906, 54, 11, 0, 1, 'fLab', 'rPale'); bld(528.3, -872.2, 50, 12.5, 0, 1, 'fLab', 'rPale'); for (const z of [-731, -714.5]) bld(689.6, z, 24, 9, 0, 1, 'fLab', 'rPale');

  yield;
  /* Main entrance: the up-swept white canopy, and the golden sculpture on the roundabout */
  buildLandmarks();

  buildStops();
}
/* ---------- bus stops, after photographs of the CBG and SRC shelters ---------- */
const hS = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v); };
function paintSign(id, w, h, draw) { const k = 'bs_' + id; if (!M[k]) M[k] = { mat: new THREE.MeshStandardMaterial({ map: tex(canvas(w, h, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, w, h); })), roughness: .75 }), tile: null }; return k; }
function fascia(S, text, bank, w, h, x, y, z, ry = 0) { // black board, white capitals, and the bank's red and white mark at the right-hand end
  const H = 128, W = Math.round(H * w / h); S.put(paintSign(text + bank + W, W, H, g => { g.fillStyle = '#1b1f24'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(0,0,0,.35)'; for (let i = 1; i < 6; i++) g.fillRect(W * i / 6, 0, 2, H); const room = bank ? W * .66 : W * .9; let s = 84; do { g.font = `800 ${s}px Archivo,Arial,sans-serif`; s -= 2; } while (g.measureText(text).width > room); g.fillStyle = '#fff'; g.fillText(text, bank ? W * .36 : W / 2, H * .54); if (bank) { g.save(); g.translate(W * .76, H * .5); g.rotate(Math.PI / 4); g.fillStyle = '#e0352c'; g.fillRect(-30, -30, 60, 60); g.restore(); g.fillStyle = '#fff'; g.font = '800 74px Archivo,Arial,sans-serif'; g.fillText('CBG', W * .885, H * .42); g.font = '600 15px Archivo,Arial,sans-serif'; g.fillText('CONSOLIDATED BANK GHANA LTD.', W * .885, H * .83); } }), new THREE.PlaneGeometry(w, h), x, y, z, ry);
}
function slabGeo(A, B) { // solid between two flat outlines with the same number of corners
  const P = [], tri = (a, b, c) => P.push(...a, ...b, ...c), n = A.length; for (let i = 1; i < n - 1; i++) { tri(A[0], A[i], A[i + 1]); tri(B[0], B[i + 1], B[i]); } for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri(A[i], B[i], B[k]); tri(A[i], B[k], A[k]); }
  const c = [0, 1, 2].map(k => [...A, ...B].reduce((s, p) => s + p[k], 0) / (2 * n)); for (let i = 0; i < P.length; i += 9) { const a = P.slice(i, i + 9), u = [a[3] - a[0], a[4] - a[1], a[5] - a[2]], v = [a[6] - a[0], a[7] - a[1], a[8] - a[2]], N = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], o = [0, 1, 2].reduce((s, k) => s + N[k] * ((a[k] + a[k + 3] + a[k + 6]) / 3 - c[k]), 0); if (o < 0) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.computeVertexNormals(); return g;
}
M.kerbC = { mat: new THREE.MeshStandardMaterial({ color: 0xb9b2a4, roughness: .95 }), tile: null };
// a Signs stand anywhere on campus, in the frame S of the place it stands at
function campusSigns(S, x, z, f = 0, y = .07) { if (!M.kFrame) return (campusSigns.later ||= []).push([S, x, z, f, y]); signsStand(S, (m, x0, x1, y0, y1, z0, z1, hard) => S.box(m, x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2, 0, hard), y, x, z, f, true); }
function shelter([X, Z], rot, text, kind, bare) {
  const S = siteG(X, Z, rot), src = kind === 'src', p = .3, ccb = kind === 'ccb', wall = src || ccb ? 'white' : 'hCream';
  S.box('concrete', 9.4, .15, 5, 0, 0, .55); S.box('concrete', 9, .15, 4.3, 0, .15, .2); if (!src && !bare) S.ground('dirtR', 11, 3.4, 0, 4.2, .07);
  S.box(wall, 6.8, 1.95, .14, 0, p, -1.6, 0, true);
  const panel = paintSign('panel' + (src ? 1 : 0), 768, 256, (g, w, h) => { g.fillStyle = src ? '#eceae4' : '#ddd6c0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) { const a = hS(i, 3), b = hS(i, 7), c = hS(i, 11); g.fillStyle = ['#b3a784', '#fbf8ee', '#8f8464', '#f3e9cf', '#7d7257', '#6f86a0', '#b8574b'][i % 13 > 6 ? i % 5 : i % 7]; g.globalAlpha = .7; g.fillRect((Math.floor(a * 5) + .15 + b * .5) * w / 5, h * (.15 + c * .55), 12 + b * 40, 14 + a * 44); } g.globalAlpha = 1; g.fillStyle = '#8d8b84'; for (let i = 1; i < 5; i++) g.fillRect(w * i / 5 - 3, 0, 6, h); });
  S.put(panel, new THREE.PlaneGeometry(6.7, 1.45), 0, p + 1.2, -1.52); S.put(wall, new THREE.BoxGeometry(6.8, 1.15, .08), 0, p + 2.28, -1.22, 0, .72);
  for (let i = 0; i < 6; i++) { const x = -3.3 + i * 1.32; S.put('grey', new THREE.BoxGeometry(.07, 1.15, .1), x, p + 2.26, -1.17, 0, .72); S.box('grey', .07, 1.95, .08, x, p, -1.5); S.box('grey', .07, .08, 2.6, x, p + 2.6, .3); }
  S.box('hBark', 7, .06, 3.3, 0, p + 2.68, .1);
  S.box(wall, 6.7, .4, .5, 0, p, -1.25, 0, true); S.box('hBark', 6.7, .07, .58, 0, p + .4, -1.23); S.box('hBark', 6.7, .34, .05, 0, p + .62, -1.48); for (const s of [-1, 1]) { S.box(wall, .45, .4, 1.3, s * 3.1, p, -.4); S.box('hBark', .5, .07, 1.35, s * 3.1, p + .4, -.38); }
  for (const s of [-1, 1]) { // hollow side wings: narrow at the foot, leaning out to carry the front of the roof
    const A = [[-1.68, p], [.55, p], [1.85, p + 2.72], [-1.68, p + 2.72]].map(([z, y]) => [s * 3.35, y, z]), B = [[-1.5, p], [.02, p], [1, p + 2.72], [-1.5, p + 2.72]].map(([z, y]) => [s * 4.2, y, z]); S.put(wall, slabGeo(A, B), 0, 0, 0); S.hard(.85, 2.1, s * 3.78, -.6, 0, p + 2.7);
    S.put('grey', new THREE.BoxGeometry(.06, 2.95, .09), s * 3.32, p + 1.36, 1.17, 0, .446);
    S.put(paintSign(kind + 'side', 256, 384, ccb ? (g, w, h) => { g.fillStyle = '#eceae6'; g.fillRect(0, 0, w, h); g.fillStyle = '#23211f'; g.fillRect(44, 96, 168, 196); g.fillStyle = '#d42a22'; g.save(); g.translate(128, 160); g.rotate(Math.PI / 4); g.fillRect(-26, -26, 52, 52); g.restore(); g.fillStyle = '#f4f2ee'; g.textAlign = 'center'; g.font = '800 54px Archivo,Arial'; g.fillText('CBG', 128, 252); } : src ? (g, w, h) => { g.fillStyle = '#f0efea'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9382b'; g.beginPath(); g.moveTo(128, 60); g.quadraticCurveTo(168, 105, 128, 130); g.quadraticCurveTo(92, 108, 128, 60); g.fill(); g.fillStyle = '#23262b'; g.fillRect(118, 128, 20, 60); g.fillStyle = '#1f7a45'; g.font = '800 62px Georgia,serif'; g.fillText('SRC', 128, 220); g.strokeStyle = '#23262b'; g.lineWidth = 5; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(128, 262); g.quadraticCurveTo(128 + e * 45, 240, 128 + e * 88, 256); g.stroke(); } g.strokeStyle = '#e2ad22'; g.lineWidth = 24; g.beginPath(); g.arc(128, 215, 92, .45, Math.PI - .45); g.stroke(); } : (g, w, h) => { g.fillStyle = '#ddd6c0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = ['#f4f2ea', '#c9423a', '#e8e4d6', '#6d8fb0', '#f0d9a0', '#ffffff', '#4a4f58'][i % 7]; g.fillRect(14 + hS(i, 21) * 190, 14 + hS(i, 23) * 230, 26 + hS(i, 25) * 24, 34 + hS(i, 27) * 24); } g.fillStyle = '#e0352c'; g.save(); g.translate(62, 322); g.rotate(Math.PI / 4); g.fillRect(-15, -15, 30, 30); g.restore(); g.fillStyle = '#23262b'; g.font = '800 58px Archivo,Arial'; g.fillText('CBG', 160, 324); }), new THREE.PlaneGeometry(1.42, 2.13), s * 4.22, p + 1.3, -.76, s * Math.PI / 2);
  }
  const f = [[-3.95, 2.1], [3.95, 2.1], [4.55, 1.35], [4.55, -1.85], [-4.55, -1.85], [-4.55, 1.35]]; S.put('dark', slabGeo(f.map(([x, z]) => [x, p + 2.7, z]), f.map(([x, z]) => [x, p + 3.45, z])), 0, 0, 0);
  fascia(S, text, src ? '' : 'CBG', 7.8, .7, 0, p + 3.075, 2.12); for (const s of [-1, 1]) if (src) fascia(S, text, '', 3.1, .7, s * 4.57, p + 3.075, -.25, s * Math.PI / 2);
  if (src) { S.put('trunk' in M ? 'trunk' : 'hBark', new THREE.SphereGeometry(.26, 12, 9), 3.2, p + .26, 1.9); S.put('hTree', new THREE.SphereGeometry(.34, 8, 6), 3.2, p + .78, 1.9); }
  return S;
}
function churchStop([X, Z], rot) { // the shelter the Church of Pentecost gave in August 2019, drawn anew from the pictures in the news. Sizes are estimates
  const S = siteG(X, Z, rot), p = .46, W = 4.5; NO_TREES.push([X + OX + 3, Z, 24, 46]); flat3('cpYel', 0xf2c81e); flat3('cpBlue', 0x1d4f9f); solid('cpSky', 0x3f8fd0); flat3('cpWood', 0x4b2c1b);
  S.box('concrete', 13, .2, 8.4, 0, 0, 1.9); S.box('concrete', 2 * W + .5, .26, 3.7, 0, .2, 0); S.box('cpBlue', 2 * W + .54, .2, .06, 0, .22, 1.86);
  const seal = (g, x, y, r) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#1d4f9f'; g.lineWidth = r * .16; g.beginPath(); g.arc(x, y, r * .86, 0, 7); g.stroke(); g.fillStyle = '#c8202a'; g.fillRect(x - r * .09, y - r * .5, r * .18, r); g.fillRect(x - r * .34, y - r * .24, r * .68, r * .18); };
  const front = paintSign('cpFront', 1536, 192, (g, w, h) => { g.fillStyle = '#f2c81e'; g.fillRect(0, 0, w, h); seal(g, 100, h / 2, 74); g.textAlign = 'center'; g.fillStyle = '#c8202a'; g.font = '800 30px Archivo,Arial'; g.fillText('DONATED BY:', w / 2 + 50, 28); g.fillStyle = '#3f8fd0'; g.font = '800 92px Archivo,Arial'; g.fillText('THE CHURCH OF PENTECOST', w / 2 + 60, 96, 1260); g.fillStyle = '#1d4f9f'; g.font = '800 34px Archivo,Arial'; g.fillText('ASOKWA AREA', w / 2 + 50, 166); });
  const side = paintSign('cpSide', 384, 384, (g, w, h) => { g.fillStyle = '#f2c81e'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.fillStyle = '#c8202a'; g.font = '800 44px Archivo,Arial'; g.fillText('DONATED BY', w / 2, 60); seal(g, w / 2, 220, 110); });
  const verse = paintSign('cpVerse', 1024, 192, (g, w, h) => { g.fillStyle = '#f2c81e'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d4f9f'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.textAlign = 'center'; g.font = '700 42px Archivo,Arial'; g.fillText('For God so loved the world, that he gave', w / 2, 58, w - 60); g.fillText('his only begotten Son.', w / 2, 104, w - 60); g.font = '800 38px Archivo,Arial'; g.fillText('JOHN 3:16', w / 2, 152); });
  S.box('white', 2 * W, .95, .14, 0, p, -1.62, 0, true); S.put(verse, new THREE.PlaneGeometry(7.4, 1.1), 0, p + 1.6, -1.5); S.put('cpYel', new THREE.BoxGeometry(7.5, 1.2, .06), 0, p + 1.6, -1.56);
  S.box('cpBlue', 7.4, .38, .5, 0, p, -1.26, 0, true); S.box('cpWood', 7.4, .07, .58, 0, p + .38, -1.24); for (const e of [-1, 1]) { S.box('cpBlue', .5, .38, 1.9, e * 3.4, p, -.05); S.box('cpWood', .58, .07, 1.95, e * 3.38, p + .38, -.05); }
  for (const e of [-1, 1]) { // hollow wings: white inside, yellow outside, wider at the top
    const A = [[-1.7, p], [.9, p], [1.75, p + 2.6], [-1.7, p + 2.6]].map(([z, y]) => [e * (W - .75), y, z]), B = [[-1.7, p], [.7, p], [1.75, p + 2.6], [-1.7, p + 2.6]].map(([z, y]) => [e * W, y, z]); S.put('white', slabGeo(A, B), 0, 0, 0); S.hard(.75, 2.5, e * (W - .37), -.4, 0, p + 2.6);
    S.put(side, new THREE.PlaneGeometry(1.7, 1.7), e * (W + .03), p + 1.55, -.6, e * Math.PI / 2); S.box('cpBlue', .04, .5, 2.4, e * (W + .01), p, -.5); S.put('cpBlue', new THREE.BoxGeometry(.1, 2.75, .12), e * W, p + 1.3, 1.24, 0, .385);
    S.put('cpYel', slabGeo([[-1.95, p + 2.55], [2.2, p + 2.45], [2.2, p + 3.6], [-1.95, p + 3.2]].map(([z, y]) => [e * (W + .02), y, z]), [[-1.95, p + 2.55], [2.2, p + 2.45], [2.2, p + 3.6], [-1.95, p + 3.2]].map(([z, y]) => [e * (W + .22), y, z])), 0, 0, 0);
    for (const z of [-1.5, 1]) S.box('grey', .09, 2.9, .09, e * 3.6, p, z); }
  S.put('cpYel', new THREE.BoxGeometry(2 * W + .44, 1.15, .2), 0, p + 3.02, 2.12); S.put(front, new THREE.PlaneGeometry(2 * W + .3, 1.1), 0, p + 3.02, 2.225); for (let i = -3; i < 4; i++) S.put('grey', new THREE.BoxGeometry(.06, .09, 3.7), i * 1.35, p + 2.68, .15, 0, -.05); S.put('corrug' in M ? 'corrug' : 'grey', new THREE.BoxGeometry(2 * W, .05, 3.95), 0, p + 2.78, .1, 0, -.05);
  return S;
}
function poleStop([X, Z], rot, name) { // the stops with no shelter: a paved bay, a bench and a sign on a post
  const S = siteG(X, Z, rot); S.box('slab', 5, .15, 2.2, 0, 0, 0); S.box('steel', .09, 2.9, .09, -2, .15, .5, 0, true); S.box('wood', 2.2, .08, .45, .7, .56, -.5); for (const x of [-.2, 1.6]) S.box('slab', .16, .42, .4, x, .15, -.5);
  for (const e of [0, Math.PI]) S.put(paintSign('pole' + name, 384, 288, (g, w, h) => { g.fillStyle = '#1c5fa8'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.fillRect(0, 196, w, h - 196); g.beginPath(); g.roundRect(132, 34, 120, 116, 14); g.fill(); g.fillStyle = '#1c5fa8'; g.fillRect(146, 50, 92, 48); g.fillRect(150, 112, 18, 14); g.fillRect(216, 112, 18, 14); g.fillStyle = '#fff'; g.fillRect(148, 150, 20, 14); g.fillRect(216, 150, 20, 14); g.fillStyle = '#1b2430'; const L = name.toUpperCase(); let s = 44; do { g.font = `800 ${s}px Archivo,Arial,sans-serif`; s -= 2; } while (g.measureText(L).width > w * .92); g.fillText(L, w / 2, 226); g.font = '800 34px Archivo,Arial,sans-serif'; g.fillText('BUS STOP', w / 2, 264); }), new THREE.PlaneGeometry(1, .75), -2, 2.72, .5 + (e ? -.055 : .055), e);
  return S;
}
function buildStops() { // names and positions from Google Maps
  const by = (r, x, z, side) => { const R = roads[r]; let p = R.pts[0], d = 1e9; for (const o of R.pts) { const e = Math.hypot(o.x - x + OX, o.z - z); if (e < d) { d = e; p = o; } } const s = side || ((x - OX - p.x) * -p.tz + (z - p.z) * p.tx > 0 ? 1 : -1); return { p, s, w: R.w, rot: Math.atan2(p.tz * s, -p.tx * s), at: o => [p.x - p.tz * s * o, p.z + p.tx * s * o] }; };
  const add = (name, [x, z], S) => { S.label(name); stops.push({ name, x, z }); if (z > -1000 && !/Stop B|SRC/.test(name)) campusSigns(S, name === 'CCB Bus Stop' ? -8 : 5.9, 1); };
  for (const [r, x, z, name] of [['indece', 234, 44, 'Indece Bus Stop'], ['ayeduase', 187, -197, 'Peace Junction Bus Stop A'], ['ayeduase', 169, -235, 'Peace Junction Bus Stop B'], ['ayeduase', 464, -116, 'Paa Joe Bus Stop']]) { const b = by(r, x, z); add(name, b.at(b.w / 4), shelter(b.at(b.w / 2 + 6.2), b.rot, name.replace(/ [AB]$/, '').toUpperCase(), 'cbg')); }
  { const b = by('duncanson', 1094, 268), S = shelter(b.at(b.w / 2 + 6.4), b.rot, 'CCB BUS STOP', 'ccb', 1); add('CCB Bus Stop', b.at(b.w / 4), S); S.box('concrete', 12, .29, 7, 0, 0, -.2); S.cyl('yellow', .4, .34, 1, 5.4, .1, 2.6, 10); S.hard(.8, .8, 5.4, 2.6, 0, 1); } // in front of the new CABE building (the owner's picture)
  { const b = by('obeng', 810, 906), A = siteG(...b.at(b.w / 2 + 6), b.rot), [f, g] = [-5.6, 5.6].map(x => shelter(A.w(x, 0), b.rot, 'TRINITY BUS STOP', 'cbg', 1)); add('Trinity Bus Stop', b.at(b.w / 4), g); for (const x of [798, 786.8]) shelter([x - OX, 897], Math.PI, 'TRINITY BUS STOP', 'cbg', 1); } // as the owner described: two face the road, two further back along the paving face the Graduate School. Their look is the usual campus shelter, not from a photo
  { const S = shelter([38 - OX, 781], Math.atan2(-6, -9), 'BRUNEI BUS STOP', 'cbg'); add('Brunei Bus Stop', S.w(0, 7), S); }
  { const at = i => [728 + i * 10.6 - OX, 253.6 + i * 1.6], r = -.15; site(738.6, 260, r).ground('paver', 32, 6.4, 0, 0, .065); for (let i = 0; i < 3; i++) { const S = shelter(at(i), r, 'SRC BUS STOP', 'src'); if (i === 2) campusSigns(S, 5.9, 1); if (i === 1) add('SRC Bus Stop', by('duncanson', 738, 258).at(2.2), S); } }
  for (const [r, x, z, name] of [['brulink', 139, 730, 'Otumfuo Opoku Ware II Hall'], ['ayeduase', 1005, 120, 'KNUST Stairs'], ['ayed2', 1327, 190, 'Atta Mills Junction'], ['ayed2', 1454, 175, 'Barima Nkwan Junction'], ['bomso', -367, -1064, 'Top High'], ['n6na', 265, -1036, 'KNUST Junction']]) { const b = by(r, x, z), S = poleStop(b.at(b.w / 2 + (/Stairs/.test(name) ? 7.6 : roads[r].town || roads[r].hw ? 2.6 : 4.3)), b.rot, name); add(name + ' Bus Stop', b.at(b.w / 4), S); }
  { const b = by('obeng', 767, 328, 1), S = churchStop(b.at(b.w / 2 + 6.2 + 6.4), b.rot); add('Church of Pentecost Bus Stop', b.at(b.w / 2 + 2.5), S); }
  // further stops on Google Maps (Chapel) and OpenStreetMap (the others, which have no name there: the name of the road stands on the sign)
  for (const [r, x, z, name, o = 4.3] of [['andrews', 201, -770, 'Chapel'], ['t282', 839, -33, 'Poku Transport Road', 7.2], ['ayeduase', 783.5, 15.6, 'Ayeduase Road West'], ['ayeduase', 794.9, 9, 'Ayeduase Road West'], ['ayeduase', 1047.3, 158.1, 'Ayeduase Road'], ['ahemfo', 467.7, -706.6, 'Ahemfo Avenue'], ['republic', 125.9, -9.6, 'Republic Road']]) { const b = by(r, x, z), S = poleStop(b.at(b.w / 2 + o), b.rot, name), [X, Z] = b.at(b.w / 4); S.label(name + ' Bus Stop'); if (!stops.some(s => s.name === name + ' Bus Stop')) stops.push({ name: name + ' Bus Stop', x: X, z: Z }); }
}

// The staff bungalows, the smaller blocks and the town round the campus, on their real outlines
function* buildHouses() {
  plotsOn = false; buildReal(); yield; yield* buildTown(); yield; addCourts(); yield; plotsOn = true; for (const f of FLATS) { const p = plotOf(f.x + OX, f.z); if (p) { f.x += p[4] / 2; f.z += p[5] / 2; f.w += 9; f.d += 9; } } seed = 547698676; // the fixed number keeps the planting the same whatever is added to the campus
}

/* ---------- surface map: used for tree placement, grass, footsteps and the map screen ---------- */
const MAPN = 2800, S2M = (HALF * 2) / MAPN; let maskData, mapCanvas;
function paintMap(g, pal, k) {
  g.save(); g.scale(k, k); g.translate(HALF, HALF); g.lineCap = g.lineJoin = 'round';
  const roadsS = shapes.filter(s => s.road);
  const line = (r, w) => { g.lineWidth = w; g.beginPath(); r.pts.forEach((p, i) => i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z)); g.stroke(); };
  g.strokeStyle = pal[2]; for (const s of roadsS) line(s.road, s.road.w + (s.road.foot ? 0 : s.road.lane || s.road.hw || s.road.one || s.road.walk ? .7 : 5.6));
  for (const { road: r } of roadsS) if (r.walk) for (const e of [-1, 1]) { let on = false, o = e * (r.w / 2 + 1.5); g.lineWidth = 3; g.lineCap = 'butt'; g.beginPath(); for (const p of r.pts) { const w = walkAt(r, e, p) && !onOtherRoad(p.x - p.tz * o, p.z + p.tx * o, r, .1); if (w) g[on ? 'lineTo' : 'moveTo'](p.x - p.tz * o, p.z + p.tx * o); on = w; } g.stroke(); g.lineCap = 'round'; }
  const rest = shapes.filter(s => !s.road), dr = s => { g.fillStyle = pal[s.cls]; if (s.poly) { g.beginPath(); s.poly.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.fill(); } else if (s.r !== undefined && s.cx !== undefined) { g.beginPath(); g.arc(s.cx, s.cz, s.r, 0, 7); g.fill(); } else { g.save(); g.translate(s.x, s.z); g.rotate(-s.r); g.fillRect(-s.w / 2, -s.d / 2, s.w, s.d); g.restore(); } };
  rest.filter(s => s.cls === 5 && s.cx !== undefined).forEach(dr); rest.filter(s => s.cls !== 3 && s.cx === undefined).sort((a, b) => b.w * b.d - a.w * a.d).forEach(dr);
  g.strokeStyle = pal[1]; for (const s of roadsS) if (!s.road.foot) line(s.road, s.road.w);
  rest.filter(s => s.cx !== undefined && s.cls !== 5).forEach(dr); rest.filter(s => s.cls === 3).forEach(dr); g.restore();
}
function buildMaps() {
  const c = canvas(MAPN, MAPN, g => { g.fillStyle = '#000'; g.fillRect(0, 0, MAPN, MAPN); paintMap(g, [0, 1, 2, 3, 4, 5].map(i => `rgb(${i * 40},0,0)`), 1 / S2M); });
  maskData = c.getContext('2d').getImageData(0, 0, MAPN, MAPN).data;
  mapCanvas = canvas(2400, 2400, g => { g.fillStyle = '#8db35c'; g.fillRect(0, 0, 2400, 2400); paintMap(g, ['#8db35c', '#f7f3e6', '#d9c6a4', '#7c3a2c', '#a9cd6d', '#5fb2d6'], 2400 / (HALF * 2)); });
}
function surface(x, z) { const i = Math.floor((x + HALF) / S2M), j = Math.floor((z + HALF) / S2M); if (i < 0 || j < 0 || i >= MAPN || j >= MAPN) return 0; return Math.round(maskData[(j * MAPN + i) * 4] / 40); }
function clearFor(x, z, r) { for (let a = 0; a < 6.28; a += .785) if (surface(x + Math.cos(a) * r, z + Math.sin(a) * r)) return false; return surface(x, z) === 0; }

/* ---------- plants ---------- */
const wind = { value: 0 }, plantCells = [];
// Leaf cards keep the canopy's own normals on both sides, so their backs are not black
const softBack = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
function sway(mat, amt) { mat.onBeforeCompile = s => { softBack(s); s.uniforms.uT = wind; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph=instanceMatrix[3][0]*.13+instanceMatrix[3][2]*.17;\n transformed.x+=sin(uT*1.3+ph+position.y*.4)*${amt}*max(0.,position.y-1.);\n transformed.z+=cos(uT*1.1+ph+position.x*.5)*${amt}*max(0.,position.y-1.);\n#endif`); }; }
function cards(list) { // list of {p:[x,y,z], n:[x,y,z], s, tilt}: crossed quads, lit as one soft canopy
  const P = [], N = [], U = [], up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion();
  for (const c of list) {
    q.setFromEuler(new THREE.Euler(rr(-.9, .9), rr(0, 6.28), rr(-.9, .9))); a.set(c.s, 0, 0).applyQuaternion(q); b.set(0, c.s, 0).applyQuaternion(q); up.set(...c.n).normalize();
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { P.push(c.p[0] + a.x * i / 2 + b.x * j / 2, c.p[1] + a.y * i / 2 + b.y * j / 2, c.p[2] + a.z * i / 2 + b.z * j / 2); N.push(up.x, up.y, up.z); U.push((i + 1) / 2, (j + 1) / 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
function canopy(n, cx, cy, cz, rx, ry, rz, s) { const l = []; for (let i = 0; i < n; i++) { const u = rr(-.55, 1), t = rnd() * 6.283, k = Math.sqrt(1 - u * u), r = rr(.72, 1); l.push({ p: [cx + Math.cos(t) * k * rx * r, cy + u * ry * r, cz + Math.sin(t) * k * rz * r], n: [Math.cos(t) * k, u + .55, Math.sin(t) * k], s: s * rr(.8, 1.25) }); } return l; }
function mergeRaw(list) { let n = 0; list = list.map(g => g.index ? g.toNonIndexed() : g); for (const g of list) n += g.attributes.position.count; const o = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = new Float32Array(n * s); let i = 0; for (const g of list) { A.set(g.attributes[k].array, i); i += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(A, s)); } return o; }
function limb(r1, r2, a, b, seg = 7) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r2, r1, A.distanceTo(B), seg, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return g; }

// Drawn trees. They stay upright and turn to face the viewer; shadows are cast by the same outline.
function photoTree(t, W, H, lift = 1) {
  const g = new THREE.PlaneGeometry(W, H); g.translate(0, H / 2 - .08, 0); const n = g.attributes.normal; for (let i = 0; i < 4; i++) n.setXYZ(i, 0, 1, 0);
  const face = dir => s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec3 bc = instanceMatrix[3].xyz; float bs = length(instanceMatrix[1].xyz), bf = sin(instanceMatrix[0].x * 40. + bc.x) > 0. ? 1. : -1.; vec2 bd = ${dir}; vec3 bp = bc + vec3(bd.y, 0., -bd.x) * position.x * length(instanceMatrix[0].xyz) * bf + vec3(0., position.y * bs + hillY(bc.xz), 0.); vec4 mvPosition = viewMatrix * vec4(bp, 1.); gl_Position = projectionMatrix * mvPosition;`); };
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: .42, side: THREE.DoubleSide }); m.color.setScalar(lift); { const f = face('normalize(cameraPosition.xz - bc.xz + vec2(.001))'); m.onBeforeCompile = s => { f(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); }; } m.customProgramCacheKey = () => 'tree';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: t, alphaTest: .42, side: THREE.DoubleSide }); d.onBeforeCompile = face('vec2(.6, .8)'); d.customProgramCacheKey = () => 'treeD'; return { l: g, lm: m, dm: d, flat: 1 };
}
const h2t = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
function buildPlants(scene, ph = {}) {
  const leaf = (cols, long) => { const m = new THREE.MeshLambertMaterial({ map: leafTexture(cols, long), alphaTest: .45, side: THREE.DoubleSide }); sway(m, .012); return m; };
  const bark = new THREE.MeshLambertMaterial({ color: 0x75614e }), palmBark = new THREE.MeshLambertMaterial({ color: 0xcfc7ba, emissive: 0x3a3631 }), paint = new THREE.MeshLambertMaterial({ color: 0xf0ede4 });
  const K = {
    shade: { // big spreading rain tree
      w: mergeRaw([limb(.55, .4, [0, 0, 0], [.2, 3.2, 0]), limb(.36, .14, [.2, 3, 0], [3.4, 6.2, 1]), limb(.34, .14, [.2, 3, 0], [-3, 6.4, 1.6]), limb(.32, .12, [.2, 3, 0], [.4, 6.6, -3.4]), limb(.3, .12, [.2, 3, 0], [.6, 7.4, 1])]), wm: bark,
      l: cards([...canopy(60, 0, 7.4, 0, 6.2, 2.4, 6.2, 3), ...canopy(18, 3.4, 6.6, 1.4, 3, 1.5, 3, 2.6), ...canopy(18, -3.2, 6.8, -1, 3, 1.5, 3, 2.6)]), lm: leaf(['#3f6a26', '#56842f', '#2f5520', '#6d9a3d', '#4a7529']), r: .6
    },
    round: { w: mergeRaw([limb(.32, .24, [0, 0, 0], [0, 3, 0]), limb(.2, .1, [0, 2.8, 0], [1.2, 4.6, .4]), limb(.2, .1, [0, 2.8, 0], [-1, 4.8, -.5])]), wm: bark, l: cards(canopy(62, 0, 5.4, 0, 3.1, 2.7, 3.1, 2.3)), lm: leaf(['#4c7b2c', '#699a3a', '#37601f', '#7fae47']), r: .4 },
    mast: { w: mergeRaw([limb(.24, .1, [0, 0, 0], [0, 8, 0])]), wm: bark, l: cards(Array.from({ length: 56 }, (_, i) => { const y = 1.8 + i / 56 * 9, t = rnd() * 6.283, r = 1.15 * (1 - (y - 1.8) / 10.4) + .15; return { p: [Math.cos(t) * r, y, Math.sin(t) * r], n: [Math.cos(t), .4, Math.sin(t)], s: 1.7 * (1 - (y - 2) / 15) }; })), lm: leaf(['#2f5a22', '#46752b', '#244a1b', '#5b8a36'], 1), r: .35 },
    shrub: { w: limb(.06, .04, [0, 0, 0], [0, .5, 0], 5), wm: bark, l: cards(canopy(20, 0, .6, 0, .75, .6, .75, .85)), lm: leaf(['#4f7f2d', '#6a9b3b', '#d2333a', '#3c6623', '#5b8c33', '#466f28', '#729f42', '#4f7f2d']), r: 0 }
  };
  // royal palm: grey trunk, white-painted foot, arching fronds
  const fr = []; for (let i = 0; i < 21; i++) { const a = i / 21 * 6.283 + rr(-.1, .1), up = i % 3 === 0 ? .9 : rr(.1, .5), P = [], N = [], U = []; let pr = null; for (let k = 0; k <= 5; k++) { const t = k / 5, d = t * 3.6, y = 11 + Math.sin(t * 2.2) * up * 1.5 - t * t * 1.9, c = Math.cos(a), s = Math.sin(a), w = .5 * Math.sin(.5 + t * 2.2); const L = [c * d - s * w, y - .15, s * d + c * w], R = [c * d + s * w, y - .15, s * d - c * w]; if (pr) { for (const [p, u, v] of [[pr[0], (k - 1) / 5, 0], [L, t, 0], [pr[1], (k - 1) / 5, 1], [pr[1], (k - 1) / 5, 1], [L, t, 0], [R, t, 1]]) { P.push(...p); U.push(u, v); N.push(c * .3, .9, s * .3); } } pr = [L, R]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); fr.push(g); }
  const pm = new THREE.MeshLambertMaterial({ map: frondTexture(), alphaTest: .4, side: THREE.DoubleSide }); pm.color.setRGB(.86, .84, .74); sway(pm, .01);
  K.palm = { w: mergeRaw([limb(.34, .28, [0, 2.4, 0], [0, 6, 0], 9), limb(.28, .2, [0, 6, 0], [0, 10, 0], 9), limb(.2, .24, [0, 9.6, 0], [0, 11.1, 0], 9)]), wm: palmBark, x: limb(.38, .345, [0, 0, 0], [0, 2.4, 0], 9), xm: paint, l: mergeRaw(fr), lm: pm, r: .4 };

  for (const [k, f, W, H, c, r] of [['shade', 't_shade', 17.1, 11, 1.2, .6], ['round', 't_big', 11.7, 7.5, 1.15, .35], ['mast', 't_mast', 1.85, 11.5, 1.1, .4]]) if (ph[f]) K[k] = { ...photoTree(ph[f], W, H, c), r }; if (ph.t_mast) K.mast.lm.color.setRGB(.72, .98, .66);
  // tall street trees as on the campus photos: a bare trunk with a white-painted foot under a dense dark crown put together from the drawn foliage
  if (ph.t_big) for (const [k, seed] of [['tall', 11], ['tall2', 47]]) {
    const R = rng(seed), src = ph.t_big.image, iw = src.width, ih = src.height, bits = Array.from({ length: 9 }, () => canvas(170, 130, g => { g.drawImage(src, iw * (.24 + R() * .16), ih * (.1 + R() * .14), iw * .36, ih * .4, 0, 0, 170, 130); g.globalCompositeOperation = 'destination-in'; g.translate(85, 65); g.scale(1, .76); const q = g.createRadialGradient(0, 0, 30, 0, 0, 84); q.addColorStop(0, '#000'); q.addColorStop(.55, 'rgba(0,0,0,.95)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.beginPath(); for (let i = 0; i <= 26; i++) g.lineTo(Math.cos(i / 26 * 6.283) * (60 + R() * 26), Math.sin(i / 26 * 6.283) * (60 + R() * 26)); g.fill(); })), t = new THREE.CanvasTexture(canvas(512, 420, (g, w, h) => {
      const C = [[.5, .5, .5, .5]]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + R(); C.push([.5 + Math.cos(a) * .26, .47 + Math.sin(a) * .2, .3, .32]); }
      g.lineCap = 'round'; g.strokeStyle = '#3b3126'; for (const [x, y] of C) { g.lineWidth = 9; g.beginPath(); g.moveTo(w / 2, h); g.quadraticCurveTo(w / 2, h * .75, x * w, y * h); g.stroke(); }
      for (let n = 0; n < 130; n++) { const c = C[n % 7], a = R() * 6.283, q = Math.sqrt(R()) * .5, x = (c[0] + Math.cos(a) * q * c[2]) * w * .78 + w * .11, y = (c[1] + Math.sin(a) * q * c[3] * 1.2) * h * .74 + h * .15, S = w * (.2 + R() * .13), f = R() < .5 ? -1 : 1; g.save(); g.translate(x, y); g.rotate((R() - .5) * .9); g.scale(f, 1); const L = y / h; g.filter = `brightness(${(1.3 - L * .75 + R() * .2).toFixed(2)})`; g.drawImage(bits[n % 9], -S / 2, -S * .38, S, S * .76); g.restore(); }
    }));
    const q = photoTree(t, 15.4, 12, 1.1); q.l.translate(0, 2.7, 0); K[k] = { ...q, w: mergeRaw([limb(.3, .24, [0, 1.35, 0], [0, 4.6, 0], 8), limb(.17, .1, [0, 4, 0], [1.5, 6.4, .5], 5), limb(.17, .1, [0, 4, 0], [-1.3, 6.4, -.6], 5)]), wm: bark, x: limb(.35, .3, [0, 0, 0], [0, 1.4, 0], 8), xm: new THREE.MeshLambertMaterial({ color: 0xf0ede4, emissive: 0x55534c }), r: .35 };
  }
  const put = { shade: [], round: [], mast: [], shrub: [], palm: [], ...(K.tall && { tall: [], tall2: [] }) };
  const OPEN = [[238, -8, 7], [106, -34, 4], [276, 218, 13], [292, 222, 13], [-42, -462, 16], [-14, -450, 9], [84, -107, 11], [114, 256, 46], [146, 272, 9], [147, 230, 8], [53, -64, 5], [120, -77, 6.5], [79, -17, 14], [68, -692, 16], [1102, 284, 14], [1122, 284, 20], [1138, 262, 18], [1070, 268, 12], [682, 292, 13], [1100, 338, 12], [900, 62, 16], [1175, 203, 24], [1145, 203, 16], [739, 262, 13], [724, 260, 9], [754, 264, 9], [234, 44, 10], [187, -197, 11], [169, -238, 10], [464, -114, 11], [38, 779, 12], [-270, -582, 14], [995, 500, 26], [352, -539, 13], [342, -537, 13], [332, -535, 9], [370, -526, 9], [388, -545, 9], [-8, -766, 9], [45, -322, 10], [370, -1000, 30]]; // kept free of trees: the Republic Hall cockerel, the mouth of Old Laundry Road
  const LATE = [...NO_TREES, [-49, 872, 39, 41], [606, 517, 18, 13], [-88, 760, 9, 13], [782, 1078, 4, 31], [-26, -979, 16, 16], [850, 275, 26, 12], [40, -278, 12, 8], [1117, 503, 38, 12], [44, -788, 18, 12], [-202, -612, 31, 7], [630, 514, 9, 4], [1048, 193, 4, 13], [-267, -585, 15, 15], [795, 633, 12, 9], [826, 618, 11, 7], [56, 45, 11, 27], [-12, -335, 6, 24], [253, -193, 18, 8], [-5, 772, 18, 8], [346, -340, 32, 13], [161, 640, 18, 7], [-46, 818, 31, 8], [244, -839, 22, 32], [566, -459, 5, 5], [980, 413, 4, 4], [987, 312, 40, 14], [998, 537, 32, 12], [44, -270, 18, 8], [102, -307, 9, 10], [634, -823, 26, 12], [684, -622, 22, 34], [1009, -128, 18, 18], [1070, 268, 18, 13], [929, 1272, 14, 34], [41, -468, 20, 20], [221, 260, 21, 6], [346, 270, 38, 13], [1088, 294, 20, 9], [1094, 268, 12, 8], [-110, 1103, 24, 30], [62, -1054, 68, 14], [60, -1033, 76, 22], [70, -1014, 40, 8], [680, 545, 45, 30], [238, -14, 9, 5], [246, 0, 4, 18], [101, -36, 22, 3], [132, 558, 10, 10], [112, -224, 26, 7], [18, 958, 17, 13], [64, 767, 14, 9], [757, 941, 16, 6], [122, 545, 12, 5], [968, 9, 16, 30], [36, -777, 9, 9], [47, -589, 5, 4], [850, 528, 12, 6], [-274, -580, 9, 8], [1025, 448, 24, 8]]; // the Junction market and the School of Medicine yards; checked last so the other trees stay where they were
  const add = (k, x, z, s = 1, force) => { if (OPEN.some(o => Math.hypot(x + OX - o[0], z - o[1]) < o[2])) return; if (!force && !clearFor(x, z, k === 'shrub' ? 1 : 1.7)) return; for (const o of put[k]) if (Math.abs(o.x - x) < 1 && Math.abs(o.z - z) < 1) return; const turn = rnd() * 6.28; if (LATE.some(o => Math.abs(x + OX - o[0]) < o[2] && Math.abs(z - o[1]) < o[3])) return; put[k].push({ x, z, s, r: turn }); if (K[k].r) circles.push({ x, z, r: K[k].r * s, h: treeTop(k) * s }); }, treeTop = k => { const g = K[k]?.l; if (!g?.attributes) return 9; if (!g.boundingBox) g.computeBoundingBox(); return Math.max(3, g.boundingBox.max.y); };
  const known = typeof TREES === 'string' && K.tall; // the real places of the trees are known
  for (const [name, r] of Object.entries(roads)) r.pts.forEach((p, i) => { // street trees; royal palms line Ahemfo Avenue and the Prempeh II Link
    if (name === 'gate' || known && name !== 'ahemfo' && name !== 'prempeh') return; const palm = (name === 'ahemfo' && p.z > -130) || name === 'prempeh'; if (known && !palm) return; if (i % (palm ? 5 : r.lane ? 16 : 9) || r.hw || r.one || r.town && i % 3) return;
    for (const s of [-1, 1]) { const o = s * (r.w / 2 + 5.4); add(palm ? 'palm' : pick(['shade', 'round', 'round', 'mast', 'palm']), p.x - p.tz * o, p.z + p.tx * o, rr(.9, 1.15)); }
  });
  const forest = (X, z) => X > 425 && X < 800 && z > -400 && z < -20 && z < -150 + (X - 397) * .33 && X > 545 - (z + 400) * .5; // the botanic garden woods
  const dens = (X, z) => z < -1010 || X < -330 && z < -470 ? .09 : X > 975 && X < 1135 && z > -225 && z < -40 ? .85 : X > 640 && X < 780 && z > -640 && z < -400 ? .9 : forest(X, z) ? 1 : X > 400 && X < 545 && z > -400 && z < -130 ? .3 : X < -75 && z > -470 ? .62 : X > 90 && X < 215 && z > 10 && z < 200 ? .75 : X > 60 && X < 380 && z > 345 && z < 470 ? .7 : X > 430 && z > 300 && X < 740 ? .3 : z > 600 ? .22 : X > 1190 ? .1 : .42;
  if (!known) for (let i = 0; i < 13500; i++) { const x = rr(-HALF, HALF), z = rr(-HALF, HALF); if (rnd() > dens(x + OX, z) || !clearFor(x, z, 5)) continue; add(pick(['shade', 'shade', 'round', 'round', 'mast']), x, z, rr(.8, 1.4)); }
  if (!known) for (let i = 0; i < 2600; i++) { const x = rr(425, 800) - OX, z = rr(-400, -20); if (forest(x + OX, z) && clearFor(x, z, 4)) add(pick(['shade', 'round', 'round']), x, z, rr(1.1, 1.8)); }
  if (known) for (let i = 0; i < HEDGES.length; i += 4) { const [x, z, l, r] = HEDGES.slice(i, i + 4), n = Math.max(1, Math.round(l / .9)); for (let j = 0; j < n; j++) { const e = ((j + .5) / n - .5) * l; put.shrub.push({ x: x - OX + Math.cos(r) * e, z: z - Math.sin(r) * e, s: .8, r: e }); } }
  for (let i = 0; i < 1100; i++) add('shrub', rr(-700, 800), rr(-900, 950), rr(.7, 1.5));
  for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, d = rr(1400, 1470), x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.max(Math.abs(x), Math.abs(z)) > HALF + 6) put.shade.push({ x, z, s: rr(1.1, 1.9), r: rnd() * 6 }); }
  const F = (k, X, z, s = 1) => add(k, X - OX, z, s, true); // placed by hand from the photos
  for (const [x, z] of [[841, 527.6], [847.6, 525], [856, 520.6]]) F('palm', x, z, .5); for (const [x, z] of [[-96, -770.7], [-99.5, -774.4], [-103.8, -778.8]]) F('palm', x, z, .75); F('palm', -44.2, 775.6, .45); F('tall', 478, -822, 2.1); F('tall2', 480, -819, 1.9); F('round', 433, -778, 1.8); F('round', 672, 466, 1.1); for (const [x, z] of [[125.5, 675], [125, 697], [125.6, 704.5], [131, 715.5]]) F('palm', x, z, .4);
  for (const [k, x, z, s] of PRAYER.trees) F(k, x, z, s); for (const [x, z, s] of [[-93.6, 783.6, .55], [-66, 738, .6], [-70, 729, .5], [-8.3, 852.5, 0.75], [-7.8, 860.1, 0.75]]) F('palm', x, z, s); for (const [x, z] of [[156.4, 224.6], [156.6, 230.6], [157, 236.4], [157, 282], [156.6, 288]]) F('mast', x, z, 1.15); for (const [x, z] of [[60, -76], [150, -74], [304, 60], [10, 122], [2, 90]]) F('round', x, z, .8); for (const [u, v] of [[-41, -27], [-40, -22], [-40.6, -16.5], [-41, 3], [-40.5, 9]]) F('mast', 50 + u * .8525 - v * .5227, -930 + u * .5227 + v * .8525, 1); for (const [x, z] of [[84, 224], [146, 224], [200, 225], [205, 300]]) F('shade', x, z, 1); for (const [a, b] of [[-9, 20], [9, 20], [-20, 19], [20, 19]]) { const [X, Z] = G.africa.w(a, b); add('mast', X, Z, 1.1, true); }

  if (K.tall && !known) for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 34; i++) { const a = Math.PI * .8 + i / 33 * Math.PI * .95 + ring * .04, d = 88 + ring * 11 + (i * 37 % 7); add(i % 2 ? 'tall' : 'tall2', 152 - OX + Math.cos(a) * d, 91 - Math.sin(a) * d, 1 + (i * 13 % 5) * .1); } // the dark belt of trees round the Royal Parade Ground
  if (K.tall && !known) { // rows along the roads and groves behind them; thick in the old campus, thin in the newer south
    const R = rng(90210), roomy = (x, z, r) => { for (let a = 0; a < 6.28; a += .524) if (surface(x + Math.cos(a) * r, z + Math.sin(a) * r) === 3) return false; return true; }, cell = new Map(), ck = (x, z) => Math.floor(x / 8) * 1000 + Math.floor(z / 8);
    for (const k of ['shade', 'round', 'palm', 'mast']) for (const t of put[k]) { const c = ck(t.x, t.z); (cell.get(c) || cell.set(c, []).get(c)).push(t); }
    const free = (x, z, d) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of cell.get(ck(x + i * 8, z + j * 8)) || []) if (Math.hypot(t.x - x, t.z - z) < d) return false; return true; };
    const plant = (x, z, s, d) => { if (!roomy(x, z, 4.4 * s) || !free(x, z, d)) return; const k = R() < .5 ? 'tall' : 'tall2', n = put[k].length; add(k, x, z, s); if (put[k].length > n) { const c = ck(x, z); (cell.get(c) || cell.set(c, []).get(c)).push({ x, z }); } };
    const thick = (X, z) => z < -900 ? .25 : z > 560 ? .18 : X < 740 ? .85 : X < 1250 ? .5 : .2;
    for (const [name, r] of Object.entries(roads)) { if (r.hw || r.one || r.foot || r.dirt || name === 'gate' || name === 'ahemfo' || name === 'prempeh') continue; r.pts.forEach((p, i) => { if (i % 4) return; for (const e of [-1, 1]) { const u = R(), v = R(), w = R(); if (u > thick(p.x + OX, p.z) * (r.town ? .3 : 1)) continue; const o = e * (r.w / 2 + 4.6 + v * 2.6); plant(p.x - p.tz * o, p.z + p.tx * o, .85 + w * .5, 6.4); } }); }
    for (let i = 0; i < 9000; i++) { const x = (R() * 2 - 1) * (HALF - 20), z = (R() * 2 - 1) * (HALF - 20), u = R(), s = .9 + R() * .6; if (u > thick(x + OX, z) * .55 || !clearFor(x, z, 5)) continue; plant(x, z, s, 7); }
  }
  for (const [x, z, s] of YARD_PALMS) { put.palm.push({ x, z, s, r: x % 6 }); circles.push({ x, z, r: .4 * s, h: treeTop('palm') * s }); } if (K.tall) for (const [x, z, s] of YARD_TREES) { put[x * 7 % 2 > 0 ? 'tall' : 'tall2'].push({ x, z, s, r: x % 6 }); circles.push({ x, z, r: (K.tall.r || .4) * s, h: treeTop('tall') * s }); }
  { // the wide tree whose leaves hang to the ground hides roads, fronts and car parks: gone near all of those, every second one replaced by a tall tree you can see under
    const Q = 30, near = new Set(), mark = (x, z, r) => { for (let i = Math.floor((x - r) / Q); i <= Math.floor((x + r) / Q); i++) for (let j = Math.floor((z - r) / Q); j <= Math.floor((z + r) / Q); j++) near.add(i * 1000 + j); }; for (const r of Object.values(roads)) r.pts.forEach(p => mark(p.x, p.z, 32)); for (const b of places3D) mark(b.S.x, b.S.z, 32 + Math.max(b.w, b.d) / 2); for (const p of parkSpots) mark(p.x, p.z, 25);
    const gone = new Set(); let i = 0; put.shade = put.shade.filter(t => { if (!near.has(Math.floor(t.x / Q) * 1000 + Math.floor(t.z / Q)) || Math.max(Math.abs(t.x), Math.abs(t.z)) > HALF) return true; gone.add(t.x + '_' + t.z); if (K.tall && i++ % 2) { put[i % 4 ? 'tall' : 'tall2'].push({ ...t, s: Math.min(1.25, t.s) }); circles.push({ x: t.x, z: t.z, r: .4 * t.s }); } else rnd(); return false; });
    for (let k = circles.length - 1; k >= 0; k--) { const c = circles[k]; if (gone.has(c.x + '_' + c.z) && c.r > .45) circles.splice(k, 1); }
  }
  if (known) { // every tree of the canopy height map: tall ones, and all beside roads and houses, on a bare trunk that leaves the view open; low ones round; the wide spreading tree only away from roads and buildings
    const cell = new Set(), ck = (x, z) => Math.floor(x / 3) * 4000 + Math.floor(z / 3); for (const k in put) if (k !== 'shrub') for (const t of put[k]) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) cell.add(ck(t.x + i * 3, t.z + j * 3));
    const open = (x, z, r) => { for (let a = 0; a < 6.28; a += .785) { const v = surface(x + Math.cos(a) * r, z + Math.sin(a) * r); if (v && v !== 4) return false; } return true; }, size = { tall: [14.7, 15.4], tall2: [14.7, 15.4], round: [7.5, 11.7], shade: [11, 17.1] };
    for (const [x, z, h, r] of realTrees()) {
      const v = surface(x, z); if (v === 1 || v === 3 || v === 5 || cell.has(ck(x, z)) || v === 2 && (h < 6 || [0, 1, 2, 3, 4, 5, 6, 7].some(a => surface(x + Math.cos(a * .785) * 5, z + Math.sin(a * .785) * 5) === 3))) continue; if (OPEN.some(o => Math.hypot(x + OX - o[0], z - o[1]) < o[2] * .8) || LATE.some(o => Math.abs(x + OX - o[0]) < o[2] && Math.abs(z - o[1]) < o[3])) continue;
      const q = h2t(x, z), H = Math.max(4, h * 1.15 + 1) * (.92 + q * .16), k = H > 8.5 || !open(x, z, 8) ? q < .5 ? 'tall' : 'tall2' : H > 6 && r > 3 && q < .4 && open(x, z, 13) ? 'shade' : 'round', [a, b] = size[k], s = Math.max(k[0] === 't' ? .52 : 0, H / a), w = s * Math.min(1.3, Math.max(.6, r * 2.35 / b / s));
      put[k].push({ x, z, s, w, r: q * 6.28 }); circles.push({ x, z, r: Math.min(.5, .12 + H * .02), h: H });
    }
  }
  { // no trunk inside the walls of a building: courts and gardens keep theirs
    const cell = new Map(); for (const b of places3D) { const c = Math.cos(b.S.rot), s = Math.sin(b.S.rot), R = Math.hypot(b.w, b.d) / 2; for (let i = Math.floor((b.S.x - R) / 40); i <= (b.S.x + R) / 40; i++) for (let j = Math.floor((b.S.z - R) / 40); j <= (b.S.z + R) / 40; j++) { const q = i * 1000 + j; (cell.get(q) || cell.set(q, []).get(q)).push([b.S.x, b.S.z, b.w / 2 + .3, b.d / 2 + .3, c, s]); } }
    const gone = new Set(); for (const k in put) put[k] = put[k].filter(t => { if (surface(t.x, t.z) !== 3 || !(cell.get(Math.floor(t.x / 40) * 1000 + Math.floor(t.z / 40)) || []).some(([x, z, w, d, c, s]) => { const X = t.x - x, Z = t.z - z; return Math.abs(X * c - Z * s) < w && Math.abs(X * s + Z * c) < d; })) return true; gone.add(t.x + '_' + t.z); return false; });
    for (let k = circles.length - 1; k >= 0; k--) if (gone.has(circles[k].x + '_' + circles[k].z)) circles.splice(k, 1); if (window.TEST) window.goneTrees = [...gone];
  }
  const o = new THREE.Object3D();
  if (ONE) for (const k in put) put[k] = put[k].filter(ONE.tree);
  for (const [k, list] of Object.entries(put)) {
    const cells = {}; for (const t of list) (cells[Math.floor(t.x / 180) + '_' + Math.floor(t.z / 180)] ||= []).push(t);
    for (const c of Object.values(cells)) for (const [g, m] of [[K[k].w, K[k].wm], [K[k].l, K[k].lm], [K[k].x, K[k].xm]]) {
      if (!g) continue; const I = new THREE.InstancedMesh(g, m, c.length); c.forEach((t, i) => { o.position.set(t.x, pitH(t.x, t.z), t.z); o.rotation.y = t.r; o.scale.set(t.w || t.s, t.s, t.w || t.s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); if (g === K[k].l) I.setColorAt(i, K[k].flat ? new THREE.Color().setScalar(rr(.78, 1.08)) : new THREE.Color().setHSL(rr(.2, .3), .2, rr(.82, 1))); });
      I.castShadow = k !== 'shrub'; I.receiveShadow = !K[k].flat; if (K[k].dm) I.customDepthMaterial = K[k].dm; I.computeBoundingSphere(); scene.add(still(I)); plantCells.push({ I, x: (Math.floor(c[0].x / 180) + .5) * 180, z: (Math.floor(c[0].z / 180) + .5) * 180, sh: I.castShadow, r: k === 'shrub' ? .5 : K[k].flat && g === K[k].l ? 9 : 1 });
    }
  }
  // simple rounded crowns stand in for trees that are far away
  const far = new THREE.IcosahedronGeometry(1, 1), fm = new THREE.MeshLambertMaterial({ color: 0x47702c }), cells = {}; for (const [k, l] of Object.entries(put)) if (k !== 'shrub' && !K[k].flat) for (const t of l) (cells[Math.floor(t.x / 180) + '_' + Math.floor(t.z / 180)] ||= []).push([k, t]);
  const dim = { shade: [6, 2.8, 7], round: [3.4, 3, 5.4], mast: [1.3, 5, 6.4], palm: [2.6, 1, 11] };
  for (const c of Object.values(cells)) { const I = new THREE.InstancedMesh(far, fm, c.length); c.forEach(([k, t], i) => { const [w, h, y] = dim[k]; o.position.set(t.x, y * t.s + pitH(t.x, t.z), t.z); o.rotation.y = t.r; o.scale.set(w * t.s, h * t.s, w * t.s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); I.setColorAt(i, new THREE.Color().setHSL(.25, .15, rr(.7, 1))); }); I.computeBoundingSphere(); I.visible = false; scene.add(still(I)); const t = c[0][1]; plantCells.push({ I, x: (Math.floor(t.x / 180) + .5) * 180, z: (Math.floor(t.z / 180) + .5) * 180, far: 1 }); }
}

/* ---------- street lamps, bins, benches ---------- */
const lampPos = [];
function offRoad(x, z) { // the straightened roads may reach a mapped lamp or bin: it then stands just outside the kerb
  for (const r of Object.values(roads)) for (const p of r.bay ? r.pts : []) { const e = (x - p.x) * -p.tz + (z - p.z) * p.tx; if (r.bay && Math.hypot(x - p.x, z - p.z) < 13 && Math.abs((x - p.x) * p.tx + (z - p.z) * p.tz) < 1.4) for (const [q, a, b, D] of r.bay) { const v = r.ax === 'z' ? p.z : p.x + OX; if (e * q > 0 && e * q < r.w / 2 + D + .5 && v > a && v < b) { const o = q * (r.w / 2 + D + .65); return [p.x - p.tz * o, p.z + p.tx * o]; } } }
  for (const r of Object.values(roads)) if (r.walk) for (const p of r.pts) { const e = (x - p.x) * -p.tz + (z - p.z) * p.tx; if (Math.hypot(x - p.x, z - p.z) < r.w / 2 + 1.6 && Math.abs(e) < r.w / 2 + .55) { const s = Math.sign(e) || 1, o = s * (r.w / 2 + .55); return [p.x - p.tz * o, p.z + p.tx * o]; } }
  return [x, z];
}
function buildFurniture() {
  for (let i = parkSpots.length; i--;) { const q = parkSpots[i]; if (Object.values(roads).some(r => r.walk && r.pts.some(p => Math.hypot(p.x - q.x, p.z - q.z) < r.w / 2 + 1))) parkSpots.splice(i, 1); } // no parked car on the avenue
  const near = new Set(); if (typeof LAMPS === 'object') for (let i = 0; i < LAMPS.length; i += 3) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) near.add(Math.floor((LAMPS[i] - OX) / 45 + a) * 1000 + Math.floor(LAMPS[i + 1] / 45 + b));
  for (const r of Object.values(roads)) r.pts.forEach((p, i) => { if (i % 14 !== 7 || r.hw || r.one || r.dirt || r.town && r.lane || r.osm) return; const s = i % 28 === 7 ? 1 : -1; if (inBay(r, s, r.ax === 'z' ? p.z : p.x + OX)) return; const o = s * (r.w / 2 + .9), x = p.x - p.tz * o, z = p.z + p.tx * o; if (onOtherRoad(x, z, null, .5) || near.has(Math.floor(x / 45) * 1000 + Math.floor(z / 45))) return; const S = siteG(x, z, Math.atan2(p.tz * s, -p.tx * s)); S.cyl('steel', .06, .1, 7, 0, 0, 0, 6); S.box('steel', .1, .1, 2, 0, 6.9, .9); S.box('lampOn', .3, .1, .8, 0, 6.8, 1.7); S.box('dark', 1.2, .06, .8, 0, 7.2, 0); circles.push({ x, z, r: .15 }); lampPos.push(S.w(0, 1.7)); });
  for (const [S, l] of [[G.africa, [[40, 40, -1.57], [46, 34, 2.6]]], [G.park, [[-34, -30, 1.57], [-34, 10, 1.57]]], [G.garden, [[-18, 12, 0], [18, -14, 2]]], [G.market, [[-15.6, 2, 1.57], [4.2, 2, -1.57]]]]) for (const [a, b, r] of l) { S.box('bench', 2.6, .1, .55, a, .45, b, r); S.box('bench', 2.6, .5, .08, a - Math.sin(r) * .3, .6, b - Math.cos(r) * .3, r); S.box('dark', 2.2, .45, .08, a, 0, b, r); S.hard(2.6, .7, a, b, r, 1); S.cyl('bin', .32, .26, .9, a + Math.cos(r) * 2.2, 0, b - Math.sin(r) * 2.2, 10); }
}

/* ---------- ground and far hills ---------- */
let ground;
function maskGround() { // no turf is drawn under roads, paving, buildings or water, so nothing pokes through on a slope
  const n = MAPN, a = new Uint8Array(n * n), c = k => maskData[k * 4]; for (let j = 2; j < n - 2; j++) for (let i = 2; i < n - 2; i++) { const k = j * n + i, v = c(k); a[k] = v > 185 ? 255 : v && c(k - 1) && c(k + 1) && c(k - n) && c(k + n) && c(k - 2) && c(k + 2) && c(k - 2 * n) && c(k + 2 * n) && c(k - n - 1) && c(k - n + 1) && c(k + n - 1) && c(k + n + 1) ? 150 : 0; } const t = new THREE.DataTexture(a, n, n, THREE.RedFormat); t.needsUpdate = true; ground.mask.value = t;
}
function buildGround(scene) {
  const real = M.lawn.mat.bumpMap, t = (real || M.grass.mat.map).clone(); t.repeat.set(2950 / (real ? 3.03 : 9), 2950 / (real ? 3.11 : 9)); t.needsUpdate = true;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 1 });
  m.onBeforeCompile = s => { // large soft patches so the grass never looks tiled
    s.uniforms.uMask = ground.mask; s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = 'varying vec2 vW;uniform sampler2D uMask;\nfloat h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nfloat n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}\n' + s.fragmentShader.replace('#include <map_fragment>', pitMask('vW') + 'if(max(abs(vW.x),abs(vW.y))<1399.&&texture2D(uMask,(vW+1400.)/2800.).r>.5)discard;vec2 u2=vMapUv.yx*.37+.31;float k9=smoothstep(.35,.65,n2(vW*.27)*.6+n2(vW*.07)*.4);diffuseColor*=mix(texture2D(map,vMapUv),texture2D(map,u2),k9*.85);\nfloat q=n2(vW*.035)*.6+n2(vW*.12)*.4;diffuseColor.rgb*=mix(vec3(.56,.84,.44),vec3(.78,.98,.56),q);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.3,.17),smoothstep(.88,.97,n2(vW*.075+9.))*.3);');
  };
  const g = new THREE.Mesh(new THREE.PlaneGeometry(2960, 2960, 296, 296), m); g.rotation.x = -Math.PI / 2; g.frustumCulled = false; ground = { m, mask: { value: null } }; g.receiveShadow = true; scene.add(g);
  { // bare earth a little lower down closes any crack between paving and turf; open only over water
    const e = new THREE.MeshLambertMaterial({ color: 0x8b8062 }); e.onBeforeCompile = s => { s.uniforms.uMask = ground.mask; s.vertexShader = 'varying vec2 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;'); s.fragmentShader = 'varying vec2 vW;uniform sampler2D uMask;\n' + s.fragmentShader.replace('#include <map_fragment>', pitMask('vW') + 'if(max(abs(vW.x),abs(vW.y))<1399.&&texture2D(uMask,(vW+1400.)/2800.).r>.9)discard;'); }; const u = new THREE.Mesh(new THREE.PlaneGeometry(2800, 2800, 280, 280), e); u.rotation.x = -Math.PI / 2; u.position.y = -.12; u.frustumCulled = false; u.receiveShadow = true; scene.add(u); }
  const h = new THREE.RingGeometry(1440, 2600, 110, 9); h.rotateX(-Math.PI / 2); const p = h.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), a = Math.atan2(z, x); p.setY(i, Math.max(-3, (d - 1480) * .1) * (1 + .5 * Math.sin(a * 5) + .35 * Math.sin(a * 11 + 2)) - 1); } h.computeVertexNormals();
  scene.add(new THREE.Mesh(h, new THREE.MeshLambertMaterial({ color: 0x4f6f3a })));
}
