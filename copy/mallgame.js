/* KNUST Library Mall as a game of its own.
   The page mall.html (made from index.html by tools/mkindex.js) sets window.ONLY = 'mall' and then runs the very same files as the campus game. This file keeps
   only the mall and the ground around it, and game.js asks ONE wherever the two games differ. So a change to one game is a change to both.
   https://mhobgstudio.github.io/knust-library-mall/ shows that same page. In the campus game ONE is null and nothing here runs. */
const ONE = window.ONLY === 'mall' ? (() => {
  const CX = 918.7 - OX, CZ = 19, SEE = 125, WALK = 78, TREES = 330; // metres round the middle of the mall: buildings and roads drawn, how far the player may walk, trees drawn
  const push0 = push, far = new THREE.Vector3(), far2 = (x, z) => (x - CX) ** 2 + (z - CZ) ** 2;
  /* geometry: whole pieces outside the circle are dropped before any work goes into them, long ones such as roads are cut */
  push = (key, geo, mtx) => {
    if (!geo.boundingSphere) geo.computeBoundingSphere(); const s = geo.boundingSphere, r = s.radius; far.copy(s.center); if (mtx) far.applyMatrix4(mtx); const d = Math.sqrt(far2(far.x, far.z)); if (d - r > SEE) return geo.dispose();
    if (d + r > SEE * 2 && r > 40) { const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, a = ['position', 'normal', 'uv'].map(n => [n, g.attributes[n]]), keep = [], v = new THREE.Vector3();
      for (let t = 0; t < P.length; t += 9) { let near = 0; for (let j = 0; j < 9; j += 3) { v.set(P[t + j], P[t + j + 1], P[t + j + 2]); if (mtx) v.applyMatrix4(mtx); if (far2(v.x, v.z) < SEE * SEE) near = 1; } if (near) keep.push(t / 9); }
      if (!keep.length) return g.dispose(); const o = new THREE.BufferGeometry(); for (const [n, q] of a) if (q) { const k = q.itemSize * 3, A = new Float32Array(keep.length * k); keep.forEach((t, i) => A.set(q.array.subarray(t * k, t * k + k), i * k)); o.setAttribute(n, new THREE.BufferAttribute(A, q.itemSize)); } Object.assign(o.userData, geo.userData); return push0(key, o, mtx); }
    push0(key, geo, mtx);
  };
  /* where to go: name, floor, place to stand and what to look at, in the mall's own metres; near: how close counts as found */
  const SPOTS = [
    ['The chequered front and its court', 0, -28, 4, -10, 4, 'Seen from the lower court, one storey below the car park.', -3.6], ['Entrance hall', 1, 1.1, -9, 1.1, 0, 'Information desk, sofas and the floor board.'], ['Self Learning Environment', 1, -5, 6.6, -14, 2, 'Tables with sockets. People here answer questions about books and study.'],
    ['Restaurant', 1, 7.4, -8.4, 14, -9, 'The counter is on the far side.'], ['KNUST Shop', 1, 7, 1.6, 14, 1.8, 'Next to the restaurant.'], ['Open IT Hub', 0, -1, 7.2, -10, 4, 'Computers, with a door to the lower court.'], ['E-Learning Centre', 2, -5, 7.2, -14, 0, 'Computers behind a glass wall.'],
    ['Office of Grants and Research', 2, 9.4, 3, 12, -6, 'On the east side.'], ['Engineering and Agriculture libraries', 3, -5, 7.2, -14, 2, 'Engineering to the west, Agriculture and Natural Resources to the east.'], ['Health Sciences and Science libraries', 4, -5, 7.2, -14, 2, 'Health Sciences to the west, Science to the east.'],
    ['Art and Built Environment and Humanities libraries', 5, -5, 7.2, -14, 2, 'Art and Built Environment to the west, Humanities and Social Sciences to the east.'], ['Conference Room and Board Room', 6, -5.6, 7.2, -14, 0, 'Conference room to the west, board room in the middle.']
  ];
  const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; return e; }; let c = null, told = -99;
  const local = o => { const S = ML.S, a = o.x - S.x, b = o.z - S.z, k = Math.cos(S.rot), s = Math.sin(S.rot); return [a * k - b * s, a * s + b * k]; }, floorY = s => s[7] ?? ML.F[s[1]], seen = () => c.save.visit ||= [];
  const go = s => { const [x, z] = ML.S.w(s[2], s[3]), [u, v] = ML.S.w(s[4], s[5]); c.close(); c.warp(x, z, Math.atan2(u - x, v - z), floorY(s)); };
  return {
    key: 'knust-library-mall-1', spots: SPOTS, start: () => { const [x, z] = ML.S.w(1, -33), [u, v] = ML.S.w(0, 0); return [x, z, Math.atan2(u - x, v - z)]; },
    init(e) { c = e; const off = el('div'); off.hidden = true; document.body.append(off); document.querySelectorAll('#menu .mp').forEach(m => { if (/^(Play|Garage|Quran)/.test(m.dataset.t)) off.append(m); }); }, // kept in the page, because the game still writes into them
    keep(o) { // the player stays on the grounds of the mall
      const d = Math.sqrt(far2(o.x, o.z)); if (d <= WALK) return; o.x = CX + (o.x - CX) * WALK / d; o.z = CZ + (o.z - CZ) * WALK / d; if (c && performance.now() - told > 2e4) { told = performance.now(); c.toast('This game ends here', 'The rest of the campus is in KNUST Open World.', 5); }
    },
    near: (o, r = SEE) => far2(o.x, o.z) < r * r, tree: o => far2(o.x, o.z) < TREES * TREES,
    trim() { // after everything is placed, before people come in
      const cut = (l, f) => { let n = 0; for (const o of l) if (f(o)) l[n++] = o; l.length = n; }, x = l => { const e = l.extra; return () => { if (e) l.extra = e; }; }, back = x(places3D);
      cut(places3D, b => b.o?.name && /Library Mall/.test(b.o.name) || far2(b.S.x, b.S.z) < (SEE + (b.R || 20)) ** 2); back(); cut(parkSpots, p => far2(p.x, p.z) < WALK * WALK); cut(solids, o => far2(o.x, o.z) < (SEE + Math.hypot(o.hw, o.hd)) ** 2); cut(circles, o => far2(o.x, o.z) < (SEE + o.r) ** 2);
      cut(lampPos, p => (p[0] - CX) ** 2 + (p[1] - CZ) ** 2 < SEE * SEE); cut(labels, l => far2(l.x, l.z) < SEE * SEE);
    },
    pictures(scene, list, ph) { const on = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) if (m?.map) on.add(m.map); }); return list.filter(k => { const t = ph['r_' + k]; return on.has(t) || t.userData.kids.some(q => on.has(q)); }); },
    task() { // what the top left corner says; a place counts once you have stood in it
      const p = local(c.P), l = seen(); SPOTS.forEach((s, i) => { if (!l.includes(i) && Math.abs(c.P.y - floorY(s)) < 1 && Math.hypot(p[0] - s[2], p[1] - s[3]) < 4.5) { l.push(i); c.store(); c.chime(); c.toast(s[0], s[6], 4); if (l.length === SPOTS.length) setTimeout(() => c.toast('You have seen the whole Library Mall', 'Come back any time.', 6), 4500); this.draw(); } });
      const n = SPOTS.findIndex((s, i) => !l.includes(i)); return ['Seen in the mall: ' + l.length + ' of ' + SPOTS.length, n < 0 ? 'You have been everywhere.' : 'Next: ' + SPOTS[n][0] + ', ' + ML.names[SPOTS[n][1]].toLowerCase()];
    },
    draw() { const box = document.querySelector('#visit'); if (!box || !c) return; const l = seen(); box.replaceChildren(...SPOTS.map((s, i) => menuTile(s[0] + (l.includes(i) ? ' ✓' : ''), ML.names[s[1]] + '. ' + s[6], () => go(s), 'Go there'))); },
    where: () => { const [x, z] = local(c.P), f = ML.F.findIndex((y, i) => c.P.y > y - .7 && c.P.y < y + 2.9); return Math.abs(x) < ML.X && Math.abs(z) < ML.Z && f >= 0 ? ML.names[f] : 'KNUST Library Mall'; }
  };
})() : null;
