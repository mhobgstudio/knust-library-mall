/* ---------- traffic lights ---------- */
const signals = []; // pole data for car stops and the red/amber/green cycle
const SIG_P = 32; // seconds: side A green 12, amber 2.5, all red 1.5, then side B the same
function signalState(s, t) {
  const p = (((t + s.j * 7) % SIG_P) + SIG_P) % SIG_P;
  if (s.side === 0) return p < 12 ? 2 : p < 14.5 ? 1 : 0;
  return p >= 16 && p < 28 ? 2 : p >= 28 && p < 30.5 ? 1 : 0;
}
function updateSignals(t) {
  for (const s of signals) { const st = signalState(s, t); if (st === s.st) continue; s.st = st; for (let i = 0; i < 3; i++) s.lit[i].visible = i === st; }
}
function buildSignals(scene) {
  for (const [k, c, o] of [['tlBody', 0x23262a], ['tlPole', 0x2f7a4a], ['tlR', 0xe23b2e, { emissive: 0xff2a1c, emissiveIntensity: .85 }], ['tlA', 0xe0a21a, { emissive: 0xffa010, emissiveIntensity: .85 }], ['tlG', 0x2fbf5a, { emissive: 0x1fd85a, emissiveIntensity: .85 }], ['tlRd', 0x3a1613], ['tlAd', 0x3a2c10], ['tlGd', 0x12321d]]) solid(k, c, o);
  const on = ['tlR', 'tlA', 'tlG'], off = ['tlRd', 'tlAd', 'tlGd'], ys = [3.9, 3.62, 3.34], CIR = new THREE.CircleGeometry(.11, 14);
  const pole = (x, z, rot, w, j, side, sun) => {
    const S = siteG(x, z, rot);
    S.cyl(sun ? 'tlPole' : 'tlBody', .085, .12, 4.5, 0, 0, 0, 8); if (sun) { S.box('tlPole', .05, .5, .05, 0, 4.5, 0); S.put('tlBody', new THREE.BoxGeometry(.9, .05, .6), 0, 5.05, 0, 0, .3); }
    S.box('tlBody', .62, 1.30, .06, 0, 2.98, .04);
    S.box('tlBody', .34, 1.04, .28, 0, 3.11, .16);
    ys.forEach((y, i) => S.box('tlBody', .26, .05, .22, 0, y + .12, .41));
    const g = new THREE.Group(), lit = []; g.position.set(x, 0, z); g.rotation.y = rot;
    ys.forEach((y, i) => { const d = new THREE.Mesh(CIR, M[off[i]].mat), l = new THREE.Mesh(CIR, M[on[i]].mat); d.position.set(0, y, .31); l.position.set(0, y, .314); l.visible = false; g.add(d, l); lit.push(l); });
    scene.add(g);
    signals.push({ x, z, rot, w, j, side, lit, st: -1, tx: -Math.sin(rot), tz: -Math.cos(rot) }); // tx,tz = way the controlled traffic moves
    circles.push({ x, z, r: .2 });
  };
  const at = (r, mx, mz, dir, j, side, sun) => { // a pole on the kerb of road r, at map x/z, for traffic moving with (dir 1) or against (dir -1) the road line
    const R = roads[r]; if (!R) return; let p = null, d = 1e9;
    for (const q of R.pts) { const e = Math.hypot(q.x + OX - mx, q.z - mz); if (e < d) { d = e; p = q; } }
    const o = -dir * (R.w / 2 + 1.1), x = p.x - p.tz * o, z = p.z + p.tx * o;
    pole(x, z, dir > 0 ? Math.atan2(-p.tx, -p.tz) : Math.atan2(p.tx, p.tz), R.w, j, side, sun);
  };
  /* red and white posts joined by a chain, along the kerb behind a light: seen in the campus film 79JKXvund_0; which junction it shows is not certain */
  const chain = (r, mx, mz, dir) => {
    const R = roads[r]; if (!R) return; let k = 0, d = 1e9; R.pts.forEach((q, i) => { const e = Math.hypot(q.x + OX - mx, q.z - mz); if (e < d) { d = e; k = i; } });
    const o = -dir * (R.w / 2 + .85), spots = []; let i = k, run = .9, p = R.pts[k];
    while (spots.length < 6 && R.pts[i - dir]) { const q = R.pts[i - dir], l = Math.hypot(q.x - p.x, q.z - p.z); while (run <= l && spots.length < 6) { const f = run / l; spots.push([p.x + (q.x - p.x) * f - p.tz * o, p.z + (q.z - p.z) * f + p.tx * o]); run += 1.9; } run -= l; p = q; i -= dir; }
    const free = spots.map(([x, z]) => Object.values(roads).every(Q => Q === R || Q.pts.every(q => Math.hypot(q.x - x, q.z - z) > Q.w / 2 + .4)));
    spots.forEach(([x, z], n) => { if (!free[n]) return; const S = siteG(x, z, 0); S.cyl('tlPostW', .1, .1, .95, 0, 0, 0, 12); S.cyl('tlPostR', .104, .104, .3, 0, 0, 0, 12); S.cyl('tlPostR', .104, .104, .24, 0, .72, 0, 12); circles.push({ x, z, r: .13 });
      const t = spots[n + 1]; if (!t || !free[n + 1]) return; const dx = t[0] - x, dz = t[1] - z, at = f => [dx * f, .8 - .75 * f * (1 - f) * 1.1, dz * f]; for (let j = 0; j < 6; j++) S.put(j % 4 < 2 ? 'tlPostR' : 'tlPostW', limb(.018, .018, at(j / 6), at((j + 1) / 6), 5), 0, 0, 0); });
  };
  for (const [k, c] of [['tlPostR', 0x9e2230], ['tlPostW', 0xe9e8e2]]) solid(k, c);
  for (const a of [['prempeh', 383, 254, 1], ['duncanson', 428, 261, -1], ['ahemfo', 402.7, 241, 1], ['ring', 404, 281, -1]]) chain(...a);
  for (const a of [
    // Main Gate roundabout: gate side vs ahemfo and andrews side
    ['gate', 427.4, -858, 1, 0, 0], ['ahemfo', 449.8, -802.9, -1, 0, 1], ['andrews', 408, -822, -1, 0, 1],
    // Conti roundabout: ahemfo pair vs ayeduase pair
    ['ahemfo', 402.1, -147, 1, 1, 0], ['ahemfo', 403, -106, -1, 1, 0], ['ayeduase', 375, -126.9, 1, 1, 1], ['ayeduase', 420.1, -124.3, -1, 1, 1],
    // Prempeh II Link roundabout: prempeh and duncanson vs ahemfo and ring
    ['prempeh', 383, 254, 1, 2, 0], ['duncanson', 428, 261, -1, 2, 0], ['ahemfo', 402.7, 241, 1, 2, 1], ['ring', 404, 281, -1, 2, 1],
    // Ayeduase gate junction: ayeduase vs ayed2
    ['ayeduase', 1137, 195, 1, 3, 0], ['ayed2', 1230, 200, -1, 3, 1],
    // Duncanson Road and P. V. Obeng Avenue: green poles with a solar panel, as in the street pictures
    ['duncanson', 766, 279, 1, 4, 0, 1], ['duncanson', 810, 291, -1, 4, 0, 1], ['obeng', 781.2, 250.5, 1, 4, 1, 1], ['obeng', 782.3, 310, -1, 4, 1, 1],
    // Ayeduase Road and P. V. Obeng Avenue: OpenStreetMap has lights here, their look is taken from the junction above
    ['ayeduase', 801, 17, 1, 5, 0, 1], ['ayeduase', 830, 32.5, -1, 5, 0, 1], ['obeng', 806.5, 45, -1, 5, 1, 1]
  ]) at(...a);
}
