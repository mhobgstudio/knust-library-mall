/* KNUST Library Mall as a game of its own.
   The page mall.html (made from index.html by tools/mkindex.js) sets window.ONLY = 'mall' and then runs the very same files as the campus game. This file keeps
   only the mall and its grounds, and game.js asks ONE wherever the two games differ. So a change to one game is a change to both.
   https://mhobgstudio.github.io/knust-library-mall/ shows that same page. In the campus game ONE is null and nothing here runs. */
const ONE = window.ONLY === 'mall' ? (() => {
  const CX = 918.7 - OX, CZ = 19, WALK = 85, TREES = 105, S0 = siteG(CX, CZ, -Math.atan2(18.8, 38.8)); // the middle and the turn of the mall as in mall.js; metres round it: how far the player may go, trees
  const far2 = (x, z) => (x - CX) ** 2 + (z - CZ) ** 2, mine = new WeakSet(); let own = 0;
  /* only what mallBuild makes is kept: its geometry, walls, steps, seats and paving. Everything else is dropped as soon as it is made. */
  const build0 = mallBuild, push0 = push, tread0 = tread, seat0 = seatBox; mallBuild = () => { own++; try { return build0(); } finally { own--; } };
  push = (key, geo, mtx) => own ? push0(key, geo, mtx) : geo.dispose(); tread = (...a) => { if (own) tread0(...a); }; seatBox = o => { if (own) seat0(o); };
  const lists = [solids, circles, shapes, labels, parkSpots, lampPos, places3D]; for (const l of lists) l.push = function (...a) { if (own) for (const o of a) mine.add(o); return Array.prototype.push.apply(this, a); };
  const cut = l => { let n = 0; for (const o of l) if (mine.has(o)) l[n++] = o; l.length = n; }, maps0 = buildMaps; buildMaps = () => { cut(shapes); maps0(); }; buildSignals = () => {};
  /* ways over the grounds, for walkers, directions and cars: width, foot, points in the mall's own metres */
  const WAYS = [[6, 0, 53, -37, -17, -37], [6, 0, 49, -37, 49, 17], [6, 0, 17, -37, 17, -20], [6, 0, 17, -20, 30, -20], [6, 0, 30, -20, 30, 17], [5, 0, 30, 17.6, 49, 17.6], [1, 1, 30, -18.6, -10, -18.6], [1, 1, 30, 17.4, 16, 17.4], [1, 1, 10, -37, 10, -50], [1, 1, 10, -50, -60, -50], [1, 1, -60, -50, -66, 2], [2, 1, -66, 2, -24, 2]];
  const ways = () => { for (const k in roads) delete roads[k]; WAYS.forEach(([w, foot, a, b, c, d], i) => { const [x, z] = S0.w(a, b), [u, v] = S0.w(c, d), l = Math.hypot(u - x, v - z), n = Math.ceil(l / 2), tx = (u - x) / l, tz = (v - z) / l, pts = []; for (let k = 0; k <= n; k++) pts.push({ x: x + (u - x) * k / n, z: z + (v - z) * k / n, tx, tz }); roads['mall' + i] = { w, foot, lane: 0, pts, y0: .06, bb: [Math.min(x, u), Math.max(x, u), Math.min(z, v), Math.max(z, v)] }; }); roadGrid.map = null; };
  /* where to go: name, floor, place to stand and what to look at, in the mall's own metres; near: how close counts as found */
  const SPOTS = [
    ['The chequered front and its court', 0, -28, 4, -10, 4, 'Seen from the lower court, one storey below the car park.', -3.6], ['Entrance hall', 1, 1.1, -9, 1.1, 0, 'Information desk, sofas and the floor board.'], ['Self Learning Environment', 1, -5, 6.6, -14, 2, 'Tables with sockets. People here answer questions about books and study.'],
    ['Restaurant', 1, 7.4, -8.4, 14, -9, 'The counter is on the far side.'], ['KNUST Shop', 1, 7, 1.6, 14, 1.8, 'Next to the restaurant.'], ['Open IT Hub', 0, -1, 7.2, -10, 4, 'Computers, with a door to the lower court.'], ['E-Learning Centre', 2, -5, 7.2, -14, 0, 'Computers behind a glass wall.'],
    ['Office of Grants and Research', 2, 9.4, 3, 12, -6, 'On the east side.'], ['Engineering and Agriculture libraries', 3, -5, 7.2, -14, 2, 'Engineering to the west, Agriculture and Natural Resources to the east.'], ['Health Sciences and Science libraries', 4, -5, 7.2, -14, 2, 'Health Sciences to the west, Science to the east.'],
    ['Art and Built Environment and Humanities libraries', 5, -5, 7.2, -14, 2, 'Art and Built Environment to the west, Humanities and Social Sciences to the east.'], ['Conference Room and Board Room', 6, -5.6, 7.2, -14, 0, 'Conference room to the west, board room in the middle.']
  ];
  /* the map and its list know these places and no others */
  ATLAS.splice(0, ATLAS.length, ['KNUST Library Mall', SPOTS.map((s, i) => { const [sx, sz] = S0.w(s[2], s[3]), [tx, tz] = S0.w(s[4], s[5]), [x, z] = i && s[1] > 1 ? S0.w(-14 + (i - 6) % 3 * 14, i < 9 ? -6 : 6) : [sx, sz]; return Object.assign([i + 1, s[0], null], { kind: 'learn', xz: { x, z }, spot: { x, z, sx, sz, tx, tz, y: s[7] ?? ML.F[s[1]] } }); })]);
  // where the students of the campus go here instead of to their halls and classes
  const GO = [[1, -20.5, 'the entrance'], [18, 17.5, 'the road side'], [27, -3, 'the restaurant door'], [-30, 0, 'the lower court'], [28, -34, 'the car park'], [-8, -19.5, 'the front']].map(([a, b, name]) => { const [x, z] = S0.w(a, b), [tx, tz] = S0.w(0, 0); return { name, x, z, tx, tz }; });
  let c = null, told = -99;
  const local = o => { const S = ML.S, a = o.x - S.x, b = o.z - S.z, k = Math.cos(S.rot), s = Math.sin(S.rot); return [a * k - b * s, a * s + b * k]; }, floorY = s => s[7] ?? ML.F[s[1]], seen = () => c.save.visit ||= [];
  const go = s => { const [x, z] = S0.w(s[2], s[3]), [u, v] = S0.w(s[4], s[5]); c.close(); c.warp(x, z, Math.atan2(u - x, v - z), floorY(s)); };
  return {
    key: 'knust-library-mall-1', spots: SPOTS, start: () => { const [x, z] = ML.S.w(1, -33), [u, v] = ML.S.w(0, 0); return [x, z, Math.atan2(u - x, v - z)]; },
    init(e) { c = e; const off = document.createElement('div'); off.hidden = true; document.body.append(off); document.querySelectorAll('#menu .mp').forEach(m => { if (/^(Play|Quran)/.test(m.dataset.t)) off.append(m); }); const g = c.save.garage ||= {}; for (const k in VEH) if (!VEH[k].fly && !(k in g)) g[k] = VEH[k].col ?? 0xe8e8e6; }, // kept in the page, because the game still writes into them
    keep(o) { // the player and the vehicles stay on the grounds of the mall
      const d = Math.sqrt(far2(o.x, o.z)); if (d <= WALK) return false; o.x = CX + (o.x - CX) * WALK / d; o.z = CZ + (o.z - CZ) * WALK / d; if (c && performance.now() - told > 2e4) { told = performance.now(); c.toast('The grounds of the mall end here', 'The rest of the campus is in KNUST Open World.', 5); } return true;
    },
    middle(o) { o.x = CX; o.z = CZ; },
    near: (o, r) => far2(o.x, o.z) < r * r, tree: o => far2(o.x, o.z) < TREES * TREES, place: k => { let n = 0; for (const q of String(k)) n = n * 31 + q.charCodeAt(0) >>> 0; return { k, ...GO[n % GO.length] }; },
    stand(n, when, P) { // pairs that stand and talk on the grounds; fewer of them at night
      const l = [[12, -19], [26, 7], [-28, -6], [24, -34], [-16, -19.5], [33, -7], [-31, 12.6], [41, -40], [24, 18.6]], a = Math.floor(n.i / 2) % 15, s = l[a]; n.sitY = undefined; if (!s || /night|Lights/.test(when) && a % 3) { n.x = CX + 900; n.z = CZ; return true; }
      const [x, z] = S0.w(s[0] + (n.i % 2 ? .6 : -.6), s[1]); if (P && Math.hypot(x - P.x, z - P.z) < 30) return false; n.x = x; n.z = z; n.yaw = S0.rot + (n.i % 2 ? -1 : 1) * Math.PI / 2; return true;
    },
    race: () => [[50, -36], [-14, -36], [17, -25], [30, 5], [49, 15], [46, -20]].map(([a, b], i) => { const [x, z] = S0.w(a, b); return { x, z, name: 'Point ' + (i + 1) }; }),
    trim() { for (const l of lists) { delete l.push; cut(l); } delete places3D.extra; ways(); }, // after everything is placed, before people come in
    pictures(scene, list, ph) { const on = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) if (m?.map) on.add(m.map); }); return list.filter(k => { const t = ph['r_' + k]; return on.has(t) || t.userData.kids.some(q => on.has(q)); }); },
    task() { // what the top left corner says; a place counts once you have stood in it
      const p = local(c.P), l = seen(); SPOTS.forEach((s, i) => { if (!l.includes(i) && Math.abs(c.P.y - floorY(s)) < 1 && Math.hypot(p[0] - s[2], p[1] - s[3]) < 4.5) { l.push(i); c.store(); c.chime(); c.toast(s[0], s[6], 4); if (l.length === SPOTS.length) setTimeout(() => c.toast('You have seen the whole Library Mall', 'Come back any time.', 6), 4500); this.draw(); } });
      const n = SPOTS.findIndex((s, i) => !l.includes(i)); return ['Seen in the mall: ' + l.length + ' of ' + SPOTS.length, n < 0 ? 'You have been everywhere.' : 'Next: ' + SPOTS[n][0] + ', ' + ML.names[SPOTS[n][1]].toLowerCase()];
    },
    draw() { const box = document.querySelector('#visit'); if (!box || !c) return; const l = seen(); box.replaceChildren(...SPOTS.map((s, i) => menuTile(s[0] + (l.includes(i) ? ' ✓' : ''), ML.names[s[1]] + '. ' + s[6], () => go(s), 'Go there'))); },
    where: () => { const [x, z] = local(c.P), f = ML.F.findIndex((y, i) => c.P.y > y - .7 && c.P.y < y + 2.9); return Math.abs(x) < ML.X && Math.abs(z) < ML.Z && f >= 0 ? ML.names[f] : 'KNUST Library Mall'; }
  };
})() : null;
