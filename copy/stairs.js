// Stairs with two flights and a landing, the curved stair of Unity Hall, and lifts that can be called and ridden.
// Looks follow the moving previews and stills of student video tours (see PROGRESS.md, "Stairs and lifts"): rails, walls, steps and lift fronts per hall.
const LIFTED = ['impW', 'cabBk', 'fUnity', 'fAfrica', 'fIAnnex', 'fQAnnex', 'fRAnnex', 'fKAnnex'];
/* rail: 'wood' brown hand rail on thin black bars, 'planks' two dark boards on posts, 'bars' three sloping bars, 'timber' two brown rails on white posts, 'tubes' white tubes */
const STAIRST = {
  fUnity: { rail: 'wood', c: 'stRailW', p: 'black2', step: 'stStepW', wall: 'stUg', back: 'stUgH', front: 'stUg', door: 'steel' },
  fAfrica: { rail: 'planks', c: 'stPlank', p: 'stPlank', step: 'stStepC', wall: 'stCream', back: 'stPwC', front: 'stCream', door: 'steel', note: 1 },
  fIAnnex: { rail: 'bars', c: 'stRedD', p: 'stRedD', step: 'stStepD', wall: 'stGreyL', front: 'stGreyL', door: 'stLiftG' },
  fQAnnex: { rail: 'bars', c: 'steelD', p: 'steelD', step: 'stStepC', wall: 'stCreamY', front: 'stCream', door: 'steel' },
  fRAnnex: { rail: 'bars', c: 'stGreen', p: 'stGreen', step: 'stStepC', wall: 'white', front: 'white', door: 'steel' },
  fKAnnex: { rail: 'bars', c: 'steelD', p: 'steelD', step: 'stStepC', wall: 'stCream', front: 'stCream', door: 'steel' },
  impW: { rail: 'bars', c: 'stMaroon', p: 'stMaroon', step: 'stStepG', wall: 'stPlum', front: 'stWoodT', door: 'stLiftB', orn: 1 },
  h7W: { rail: 'bars', c: 'stRailP', p: 'steelD', step: 'stStepT', wall: 'stGrnW', pipe: 'stRailP', front: 'stGrnW', door: 'steel' },
  hostel: { rail: 'bars', c: 'steelD', p: 'steelD', step: 'stStepT', wall: 'stOlive', pipe: 'stRailP', front: 'stOlive', door: 'steel' },
  cabBk: { rail: 'tubes', c: 'steel', p: 'steel', step: 'stStepG', wall: 'white', front: 'stGreyL', door: 'steel' },
  dark: { rail: 'bars', c: 'black2', p: 'black2', step: 'stStepD', wall: 'white', front: 'white', door: 'steel' },
  other: { rail: 'bars', c: 'stRailB', p: 'steelD', step: 'stStepT', wall: 'stCreamY', front: 'stCream', door: 'steel' },
};
const stairStyle = b => (stairMats(), STAIRST[b.wall] || (b.kind === 'hostel' ? STAIRST.hostel : STAIRST.other));
function stairMats() {
  hallMats(); if (M.stPlank) return; const s = (k, c, r = .7) => { solid(k, c, { roughness: r }); M[k].mat.emissive = new THREE.Color(c); M[k].mat.emissiveIntensity = .1; };
  s('stRailW', 0xa0602f, .4); s('stPlank', 0x33242c); s('stRedD', 0x5a2326); s('stMaroon', 0x5c1f22, .4); s('stRailP', 0xb98a78, .45); s('stRailB', 0x6b3a26, .4); s('stGreyL', 0xb4b6b8); s('stPlum', 0xb5646a); s('stOlive', 0xcdc98c); s('stStepW', 0xe9e6dc, .5); s('stUg', 0x666a62, .3); s('stLiftB', 0x4a1a17, .35); s('stLiftG', 0xc9d2c4, .4);
  sameLuck(() => {
    const st = (k, c, sp) => painted(k, [2, 2], 128, 128, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); speckle(g, w, h, 500, sp, .3, 3); }, { roughness: .6 }); st('stStepC', '#b9ad95', ['#a3977f', '#cabfa8']); st('stStepD', '#6f6a66', ['#5d5855', '#827c77']); st('stStepG', '#a9acae', ['#989b9d', '#babdbf']); st('stStepT', '#9d9282', ['#7c7164', '#c4baa8', '#5f564b']);
    // the wall round the curved stair of Unity Hall: small square openings set at random, daylight behind them
    painted('stUgH', [4.2, 6.4], 420, 640, (g, w, h) => { g.fillStyle = '#666a62'; g.fillRect(0, 0, w, h); const r = rng(77); for (let i = 0; i < 9; i++) for (let j = 0; j < 14; j++) { if (r() < .3) continue; const x = 14 + i * 46 + r() * 22, y = 12 + j * 45 + r() * 20; g.fillStyle = '#343d3c'; g.fillRect(x - 3, y - 3, 20, 20); g.fillStyle = ['#d7e08f', '#eef3e2', '#b9cf74', '#f6f8f0'][r() * 4 | 0]; g.fillRect(x, y, 14, 14); } }, { roughness: .35 });
    // pierced wall of long and upright openings beside the stairs of Africa Hall
    painted('stPwC', [1.6, 1.6], 256, 256, (g, w, h) => { g.fillStyle = '#e6dcc0'; g.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = -1; c < 3; c++) { const x = c * 128 + (r % 2) * 64, y = r * 64; for (const [a, b, l, t] of [[8, 6, 40, 52], [62, 16, 58, 32]]) { g.fillStyle = '#7d765f'; g.fillRect(x + a - 3, y + b - 3, l + 6, t + 6); g.fillStyle = ['#dfe9e4', '#b7cc9a', '#eef2ea', '#cfe0c4'][(r * 3 + c + 9 + (a > 9)) % 4]; g.fillRect(x + a, y + b, l, t); } } }, { roughness: .8 });
    painted('stWoodT', [2.4, 1.2], 384, 192, (g, w, h) => { const r = rng(5); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const x = i * 192 - (j % 2) * 96; for (const X of [x, x + 384]) { g.fillStyle = ['#b7a692', '#ab9a86', '#c2b29e'][(i + j) % 3]; g.fillRect(X, j * 48, 191, 47); for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(${r() < .5 ? '120,100,82' : '214,200,182'},.35)`; g.fillRect(X, j * 48 + r() * 44, 191, 1 + r() * 2); } } } }, { roughness: .35 });
    painted('stPaint', [1.9, 1.3], 256, 176, (g, w, h) => { const r = rng(12), c = ['#d8472f', '#f0b429', '#2c7da0', '#3a9d5d', '#7a3b8f', '#f4e9d0', '#1d2b45']; g.fillStyle = '#23304a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { g.fillStyle = c[r() * 7 | 0]; g.beginPath(); const x = r() * w, y = r() * h, q = 12 + r() * 34; for (let k = 0; k < 4; k++) g.lineTo(x + Math.cos(k * 1.57 + r()) * q, y + Math.sin(k * 1.57 + r()) * q * .8); g.fill(); } g.strokeStyle = '#3b2415'; g.lineWidth = 9; g.strokeRect(0, 0, w, h); }, { roughness: .6 });
    textMat('stBlockB', 256, 128, g => { g.fillStyle = '#2f5fb0'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 48px Archivo,Arial'; g.fillText('BLOCK', 128, 56); g.font = '600 30px Archivo,Arial'; g.fillText('Lift and stairs', 128, 102); }); M.stBlockB.tile = [.7, .35];
    textMat('stLiftN', 128, 192, g => { g.fillStyle = '#e8a9c6'; g.fillRect(0, 0, 128, 192); g.fillStyle = '#3a3f8a'; g.fillRect(10, 10, 108, 172); g.fillStyle = '#fff'; g.font = '700 20px Archivo,Arial'; g.textAlign = 'center'; g.fillText('LIFT RULES', 64, 38); for (let i = 0; i < 8; i++) g.fillRect(20, 54 + i * 15, 60 + (i * 37 % 30), 5); }); M.stLiftN.tile = [.4, .6];
  });
}
/* a box between two points that may lie at different heights; its sides stay upright. A and B are the middle of its underside */
function beam(E, k, A, B, w, h) {
  const a = E.b[k] ||= { p: [], n: [], u: [] }, t = M[k].tile || [1, 1], dx = B[0] - A[0], dz = B[2] - A[2], l = Math.hypot(dx, dz) || 1, sx = -dz / l * w / 2, sz = dx / l * w / 2, L = Math.hypot(l, B[1] - A[1]);
  const P = (Q, s, y) => [Q[0] + sx * s, Q[1] + y, Q[2] + sz * s], q = (p, U, V) => { const u = p[1].map((v, i) => v - p[0][i]), v = p[3].map((c, i) => c - p[0][i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = Math.hypot(...n) || 1; for (const i of [0, 1, 2, 0, 2, 3]) { a.p.push(...p[i]); a.n.push(n[0] / m, n[1] / m, n[2] / m); a.u.push((i === 1 || i === 2 ? U : 0) / t[0], (i > 1 ? V : 0) / t[1]); } };
  q([P(A, 1, 0), P(B, 1, 0), P(B, 1, h), P(A, 1, h)], L, h); q([P(B, -1, 0), P(A, -1, 0), P(A, -1, h), P(B, -1, h)], L, h); q([P(A, 1, h), P(B, 1, h), P(B, -1, h), P(A, -1, h)], L, w); q([P(A, -1, 0), P(B, -1, 0), P(B, 1, 0), P(A, 1, 0)], L, w); q([P(A, -1, 0), P(A, 1, 0), P(A, 1, h), P(A, -1, h)], w, h); q([P(B, 1, 0), P(B, -1, 0), P(B, -1, h), P(B, 1, h)], w, h);
}
function railRun(E, st, A, B) { // a rail from A to B (points on the edge of the steps or the floor)
  const at = t => A.map((v, i) => v + (B[i] - v) * t), L = Math.hypot(B[0] - A[0], B[2] - A[2]), up = (p, h) => [p[0], p[1] + h, p[2]], bar = (h, w, t, k = st.c) => beam(E, k, up(A, h), up(B, h), w, t), posts = (gap, w, h, k = st.p) => { const n = Math.max(1, Math.round(L / gap)); for (let i = 0; i <= n; i++) { const p = at(i / n); E.box(k, p[0], p[1] - .05, p[2], w, h + .05, w); } };
  if (st.rail === 'wood') { bar(.9, .07, .08); posts(.17, .02, .9); } else if (st.rail === 'planks') { bar(.42, .035, .17); bar(.8, .035, .17); posts(1.15, .07, .95); }
  else if (st.rail === 'timber') { bar(.9, .1, .07); bar(.42, .05, .09); posts(1.1, .05, .9, 'white'); } else if (st.rail === 'tubes') { for (const h of [.25, .5, .74]) bar(h, .035, .035); bar(.98, .055, .055); posts(1.25, .055, 1); }
  else { for (const h of [.28, .6]) bar(h, .035, .04); bar(.92, .06, .05); posts(1, .05, .92); }
}
/* two flights side by side in the space x0..x1, going up from the corridor side (za) in direction `up` (1 or -1 along z) to a landing D metres in. ys: height of every floor */
function dogleg(E, { x0, x1, za, up, D, ys, st }) {
  const run = Math.min(D - 1.35, 2.72), lan = Math.min(1.7, Math.max(1.05, D - run - .25)), s0 = D - run - lan, Z = t => za + up * t, zz = (a, b) => [Math.min(Z(a), Z(b)), Math.max(Z(a), Z(b))], xm = (x0 + x1) / 2, g = .05, top = ys.length - 1, [p, q] = zz(s0, s0 + run), [l0, l1] = zz(s0 + run, D), kick = .16;
  for (let f = 0; f < top; f++) {
    const y = ys[f], Y = ys[f + 1], m = (y + Y) / 2, fly = (a, b, lo, hi) => { up > 0 === lo < m ? E.steps(st.step, a, b, p, q, lo, hi, 2, 9) : E.steps(st.step, a, b, p, q, hi, lo, 2, 9); beam(E, 'inWall', [(a + b) / 2, lo - kick - .1, Z(s0 + (lo < m ? 0 : run))], [(a + b) / 2, hi - kick - .1, Z(s0 + (lo < m ? run : 0))], b - a, .1); };
    fly(x0, xm - g, y, m); fly(xm + g, x1, m, Y);
    E.box(st.step, (x0 + x1) / 2, m - .16, (l0 + l1) / 2, x1 - x0, .16, l1 - l0); E.box('inWall', (x0 + x1) / 2, m - .18, (l0 + l1) / 2, x1 - x0, .02, l1 - l0); E.fl.push([x0, x1, l0, l1, m, m, 0]); E.cam.push([x0, x1, l0, l1, m - .16, m]);
    const a = [xm - g, y, Z(s0)], b = [xm - g, m, Z(s0 + run)], c = [xm + g, m, Z(s0 + run)], d = [xm + g, Y, Z(s0)]; railRun(E, st, a, b); railRun(E, st, c, d); if (st.pipe) { beam(E, st.pipe, [x0 + .07, y + .88, Z(s0 - .2)], [x0 + .07, m + .88, Z(s0 + run)], .05, .05); beam(E, st.pipe, [x1 - .07, m + .88, Z(s0 + run)], [x1 - .07, Y + .88, Z(s0)], .05, .05); E.box(st.pipe, (x0 + x1) / 2, m + .88, Z(D - .08), x1 - x0 - .1, .05, .05); }
    E.box('tube', xm, Y + 1.24, Z(D - .12), .9, .07, .07);
  }
  E.sol.push([xm - .04, xm + .04, p, q, ys[0], ys[top] + .9]); // the rail between the flights
  { const [a, b] = zz(s0 + run * .62, D); E.sol.push([xm, x1, a, b, ys[0], (ys[0] + ys[1]) / 2 - .3], [x0, xm, l0, l1, ys[0], (ys[0] + ys[1]) / 2 - .3]); E.box(st.wall, (xm + x1) / 2, ys[0], Z(s0 + run * .62), x1 - xm, .98, .08); } // the low space under the stairs is closed off
  railRun(E, st, [x0, ys[top], Z(s0) + up * .03], [xm, ys[top], Z(s0) + up * .03]); E.sol.push([x0, xm, ...zz(s0 - .02, s0 + .08), ys[top], ys[top] + 1]);
  (E.stairs ||= []).push({ x0, x1, xm, za, up, s0, run, D, ys });
  return [x0, x1, Math.min(Z(s0), Z(D + 1)), Math.max(Z(s0), Z(D + 1))]; // the hole this needs in every floor above the lowest
}
/* floor with holes; each hole is [x0, x1, z0, z1] */
function holedSlab(E, k, x0, x1, z0, z1, y, holes) {
  const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h[0], h[1]])])].filter(v => v >= x0 && v <= x1).sort((a, b) => a - b);
  for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1], m = (a + b) / 2, cut = holes.filter(h => h[0] < m && h[1] > m).sort((p, q) => p[2] - q[2]); let z = z0; for (const h of cut) { if (h[2] > z) E.slab(k, a, b, z, Math.min(h[2], z1), y); z = Math.max(z, h[3]); } if (z < z1) E.slab(k, a, b, z, z1, y); }
}
/* the curved stair in the lobby of Unity Hall: from the right, round the pierced wall, up to the first floor on the left. C is the centre on the corridor side */
function curvedStair(E, { cx, zc, up, y, Y, st }) {
  const r0 = 1.35, r1 = 2.62, n = 17, a0 = .06, a1 = Math.PI - .02, at = (r, t) => [cx + Math.cos(a0 + (a1 - a0) * t) * r, zc + up * Math.sin(a0 + (a1 - a0) * t) * r], h = (Y - y) / n;
  for (let i = 0; i < n; i++) { const [p, q] = [i / n, (i + 1) / n], yy = y + (i + 1) * h, m = at((r0 + r1) / 2, (i + .5) / n), A = at(r0, (i + .5) / n), B = at(r1, (i + .5) / n); beam(E, st.step, [A[0], yy - .09, A[1]], [B[0], yy - .09, B[1]], (r0 + r1) / 2 * (a1 - a0) / n + .09, .09); beam(E, 'white', [at(1.98, p)[0], yy - .34, at(1.98, p)[1]], [at(1.98, q)[0], yy - .34 + h, at(1.98, q)[1]], .34, .22);
    const I = at(r0 + .04, (i + .5) / n); E.sol.push([I[0] - .1, I[0] + .1, I[1] - .1, I[1] + .1, y, yy + .95]); const O = at(r1 + .22, (i + .5) / n); E.sol.push([O[0] - .2, O[0] + .2, O[1] - .2, O[1] + .2, y, yy + 2]); if (yy - y < 2.1) E.sol.push([m[0] - .42, m[0] + .42, m[1] - .3, m[1] + .3, y, yy - .35]); }
  for (let i = 0; i < 12; i++) { const A = at(r0 + .03, i / 12), B = at(r0 + .03, (i + 1) / 12), u = t => y + (Y - y) * t + .06; railRun(E, st, [A[0], u(i / 12), A[1]], [B[0], u((i + 1) / 12), B[1]]); }
  E.fl.push(Object.assign([cx - r1 - .1, cx + r1 + .1, Math.min(zc, zc + up * (r1 + .1)), Math.max(zc, zc + up * (r1 + .1)), y, Y, 0], { fn: (a, c) => { const dx = a - cx, dz = (c - zc) * up, r = Math.hypot(dx, dz); if (r < r0 - .1 || r > r1 + .15) return -99; const t = (Math.atan2(Math.max(0, dz), dx) - a0) / (a1 - a0); return y + (Y - y) * Math.min(1, Math.max(0, t) + .5 / n); } }));
  const g = new THREE.CylinderGeometry(r1 + .14, r1 + .14, Y - y + 2.9, 40, 1, true, up > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 8.6 / 4.2, uv.getY(i) * (Y - y + 2.9) / 6.4); const m = new THREE.Mesh(g, (M.stUgIn ||= { mat: Object.assign(M.stUgH.mat.clone(), { side: THREE.DoubleSide }), tile: [1, 1] }).mat); m.position.set(cx, y + (Y - y + 2.9) / 2, zc); E.extra.push(m);
  return [cx - r1 - .14, cx + r1 + .14, Math.min(zc, zc + up * (r1 + .2)), Math.max(zc, zc + up * (r1 + .2))];
}

/* the bays beside the entrance hall of a building with a corridor: stairs, lift, and what is left of a wide bay */
function stairBays(E, b, { bx, bw, sb, n, way, za, zo, up, dep, ys, cs, core, holes, iw, R, lifted }) {
  const x0 = bx(sb) - bw / 2, x1 = x0 + bw, H = FH - .2, Z = t => za + up * t, zm = (za + zo) / 2, L = dep - .1, wide = bw > 5.4, top = ys.length - 1, skin = (k, x, y0, y1) => E.box(k, x, y0, zm, .02, y1 - y0, L), back = (k, a, c, y0, y1) => E.box(k, (a + c) / 2, y0, Z(dep - .07), c - a, y1 - y0, .02);
  const front = (a, c) => ({ x: (a + c) / 2, w: c - a, zc: za, dir: up, ys, H, st: cs, name: b.o.name }), curve = b.wall === 'fUnity' && dep > 4.5 && core.get(sb + way) === undefined && sb + 2 * way < n && sb + 2 * way >= 0, next = i => i >= 0 && i < n; core.set(sb, curve ? 'curve' : 'stair');
  if (curve) { const o = sb + way, a = Math.min(bx(sb), bx(o)) - bw / 2, c = a + 2 * bw, xd = way > 0 ? [a + .12, a + 3.05] : [c - 3.05, c - .12], cx = way > 0 ? c - 2.92 : a + 2.92; core.set(o, 'curve');
    for (const x of [a + .09, c - .09]) skin('stUg', x, .08, ys[top] + H); back('stUg', a, c, .08, 2 * FH - .2); back(cs.back, xd[0], xd[1], ys[1], ys[top] + H); holes[1].push(curvedStair(E, { cx, zc: Z(.95), up, y: ys[0], Y: ys[1], st: cs }));
    const h = dogleg(E, { x0: xd[0], x1: xd[1], za, up, D: dep, ys: ys.slice(1), st: cs }); for (let f = 2; f <= top; f++) holes[f].push(h);
    const wx = way > 0 ? xd[1] + .07 : xd[0] - .07; for (let f = 1; f <= top; f++) { E.box('stUg', wx, ys[f], zm, .1, H, L, true); if (f > 1) { const [p, q] = way > 0 ? [wx, c] : [a, wx]; E.box('stGrey', (p + q) / 2, ys[f], za, q - p, H + .02, .14, true); E.box('stDoBr', (p + q) / 2, ys[f], za - up * .08, 1, 2.1, .03); E.box('board', (p + q) / 2 + 1.7, ys[f] + 1.1, za - up * .09, 1.3, .9, .03); } }
    { const [hx0, hx1, hz0, hz1] = holes[1][0], y = ys[1], zf = up > 0 ? hz0 : hz1, l = way > 0 ? hx0 + 1.4 : hx0 + 1.4; railRun(E, cs, [l, y, zf - up * .05], [hx1, y, zf - up * .05]); E.sol.push([l, hx1, zf - .12, zf + .02, y, y + 1]); for (const x of [hx0, hx1]) E.sol.push([x - .05, x + .05, hz0, hz1, y, y + 1]); const zb = up > 0 ? hz1 : hz0; E.sol.push([hx0, hx1, zb - .06, zb + .06, y, y + 1]); }
    E.box('stBlockB', way > 0 ? a + .12 : c - .12, 2.35, Z(1), .02, .35, .7); { const x = way > 0 ? a + .13 : c - .13; E.box('board', x, 1.05, Z(1.6), .03, 1.1, 1.5); for (let i = 0; i < 10; i++) E.box(['white', 'yellow', 'matB', 'white', 'red'][i % 5], x + way * .02, 1.15 + (i % 2) * .5, Z(1.02 + (i >> 1) * .29), .01, .4, .22); if (dep > 4.8) E.box('stPaint', x, 1.15, Z(3.9), .03, 1.3, 1.9); E.box('bin', way > 0 ? a + .5 : c - .5, .08, Z(3), .42, .75, .42, true); }
    if (lifted) { const i = sb + 2 * way, p = bx(i) - bw / 2; core.set(i, 'lift'); const h2 = liftIn(E, front(p, p + bw)); for (let f = 1; f <= top; f++) holes[f].push(h2); } return; }
  const sX = x0 + Math.min(bw - .24, wide ? 3.6 : 3.4) + .12, h = dogleg(E, { x0: x0 + .12, x1: sX, za, up, D: dep, ys, st: cs }); for (let f = 1; f <= top; f++) holes[f].push(h);
  for (let f = 0; f <= top; f++) { const y = ys[f], Y = f * FH + H; skin(cs.wall, x0 + .09, y, Y + (f < top ? .2 : 0)); skin(cs.wall, sX + .02, y, Y + (f < top ? .2 : 0)); } if (cs.back) back(cs.back, x0 + .1, sX, ys[0], ys[top] + H);
  if (bw - (sX - x0) > .12) for (let f = 0; f <= top; f++) E.box(iw, sX + .1, ys[f], zm, .14, H + .02, L, true);
  if (wide) { const a = sX + .17, c = x1; if (lifted) { const h2 = liftIn(E, front(a, c)); for (let f = 1; f <= top; f++) holes[f].push(h2); return; }
    for (let f = 0; f <= top; f++) { const y = ys[f], xc = a + .85, k = f ? 'office' : 'office'; for (const [p, q] of [[a - .1, xc - .55], [xc + .55, c]]) E.box(iw, (p + q) / 2, y, za, q - p, H + .02, .14, true); E.box(iw, xc, y + 2.25, za, 1.1, H - 2.23, .14); E.box(b.o.doorK || 'door', xc - .55, y, za + up * .52, .05, 2.2, 1); furnish(E, k, a + .05, c - .1, Math.min(za, zo) + .1, Math.max(za, zo) - .1, y, up, R, f); } }
  else if (lifted && next(sb + way)) { const i = sb + way, p = bx(i) - bw / 2; core.set(i, 'lift'); const h2 = liftIn(E, front(p, p + bw)); for (let f = 1; f <= top; f++) holes[f].push(h2); }
}

/* ---------- lifts ---------- */
const DOORS = { P: null }; // the player, for swingDoor in rooms.js
const LIFTS = { v: 2.6 }, liftName = (L, f) => f ? 'Floor ' + f : 'Ground floor';
/* x: middle of the door, zc: wall line on the corridor side, dir: 1 or -1, away from the corridor; ys: floor heights; tops: ceiling heights; w: width of the wall it stands in */
function liftIn(E, { x, zc, dir, ys, H, w, st, name }) {
  const W = 1.75, D = 1.6, F = zc - dir * .07, zi = zc + dir * .1, zb = zi + dir * D, Zs = (a, b) => [Math.min(a, b), Math.max(a, b)], L = { x, zc, dir, ys, W, D, zi, y: ys[0], f: 0, want: 0, o: 0, hold: 0, st, name, doors: [] };
  for (const y of ys) {
    for (const s of [-1, 1]) { const a = x + s * .52, b = x + s * w / 2; if (Math.abs(b - a) > .02) E.box(st.front, (a + b) / 2, y, zc, Math.abs(b - a), H + .02, .14, true); E.box('stGrey', x + s * .56, y, F, .1, 2.2, .08); }
    E.box(st.front, x, y + 2.1, zc, 1.06, H - 2.08, .14); E.box('stGrey', x, y + 2.1, F, 1.22, .1, .08); E.box('dark', x, y + 2.42, F, .46, .16, .04); E.box('dark', x + .86, y + 1.02, F, .11, .3, .03); E.box('steel', x + .86, y + 1.1, F - dir * .015, .05, .05, .03); if (st.note) E.box('stLiftN', x + 1.2, y + 1.35, F, .4, .6, .015); if (st.orn) { E.box('white', x, y + 2.68, F, .5, .22, .02); E.box('red', x - 1.3, y + 1.5, F, .1, .1, .03); }
    const d = [x - .52, x + .52, ...Zs(zc - .05, zc + .05), y, y + 2.15]; L.doors.push(d); E.sol.push(d);
  }
  const y0 = ys[0], y1 = ys[ys.length - 1] + H; for (const s of [-1, 1]) E.sol.push([...Zs(x + s * W / 2, x + s * (W / 2 + .12)), ...Zs(zc, zb), y0, y1]); E.sol.push([x - W / 2, x + W / 2, ...Zs(zb, zb + dir * .12), y0, y1]);
  L.fl = [x - W / 2 - .05, x + W / 2 + .05, ...Zs(zc - dir * .07, zb), y0, y0, 0]; E.fl.push(L.fl); (E.lifts ||= []).push(L); return [x - W / 2, x + W / 2, ...Zs(zc + dir * .07, zb)];
}
function liftCabin(b, L) { // the moving parts: cabin, its doors and the two door leaves of the floor it stands at
  const g = L.g = new THREE.Group(), z = L.zi + L.dir * L.D / 2, B = (m, w, h, d, x, y, zz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, zz); g.add(o); return o; }, { x, W, D, dir } = L, s = LIFTS;
  if (!s.m) { const m = (c, r, e = .16, t = .1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: t, emissive: c, emissiveIntensity: e }); s.m = { wall: m(0xbfc3c5, .35), back: m(0xd6dcde, .12, .22), floor: m(0x4c5350, .5), light: m(0xffffff, .5, .9), rail: m(0xe4e7e8, .25), panel: m(0x23262a, .4), knob: m(0xeef0ea, .4, .5) }; }
  B(s.m.floor, W, .06, D, x, -.05, z); B(s.m.wall, W, .05, D, x, 2.3, z); B(s.m.light, W * .55, .02, D * .55, x, 2.27, z); B(s.m.back, W, 2.3, .04, x, 0, z + dir * (D / 2 - .02)); for (const e of [-1, 1]) { B(s.m.wall, .04, 2.3, D, x + e * (W / 2 - .02), 0, z); B(s.m.rail, .05, .05, D - .3, x + e * (W / 2 - .08), .92, z); }
  B(s.m.rail, W - .3, .05, .05, x, .92, z + dir * (D / 2 - .08)); const px = x + W / 2 - .05, pz = z - dir * (D / 2 - .4); B(s.m.panel, .03, .75, .26, px, .85, pz); for (let i = 0; i < Math.min(12, L.ys.length); i++) B(s.m.knob, .02, .05, .05, px - .02, .92 + (i >> 1) * .1, pz + (i % 2 ? .06 : -.06)); for (const e of [-1, 1]) B(s.m.wall, W / 2 - .5, 2.3, .05, x + e * (W / 4 + .25), 0, z - dir * (D / 2 - .03));
  const dm = M[L.st.door]?.mat || s.m.wall; L.leaf = [-1, 1].map(e => { const o = B(dm, .53, 2.12, .035, x + e * .26, 0, L.zc - dir * .02); o.e = e; return o; }); L.digit = B(new THREE.MeshBasicMaterial({ color: 0xff5a2a }), .09, .09, .02, x, 2.45, L.zc - dir * .1); L.still = [];
  for (let f = 0; f < L.ys.length; f++) { const o = new THREE.Group(); for (const e of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.53, 2.12, .035), dm); m.position.set(x + e * .26, L.ys[f] + 1.06, L.zc - dir * .02); o.add(m); } b.group.add(o); L.still.push(o); }
  b.group.add(g);
}
const liftIn2 = (b, L, P) => { const [a, c] = loc(b, P.x, P.z); return a > L.fl[0] && a < L.fl[1] && c > L.fl[2] && c < L.fl[3] && Math.abs(P.y - (b.S.lift || 0) - L.y) < 1.2; };
function liftTick(c, dt) {
  const P = DOORS.P = c.P; for (const b of active) for (const L of b.E?.lifts || []) {
    if (!L.g) { if (!b.group) continue; liftCabin(b, L); } const base = b.S.lift || 0, inn = !P.car && liftIn2(b, L, P), goal = L.ys[L.want]; let move = false;
    if (L.want !== L.f || Math.abs(L.y - goal) > .001) { if (L.o > 0) { L.o = Math.max(0, L.o - dt / .9); } else { move = true; const s = Math.sign(goal - L.y), left = Math.abs(goal - L.y), v = Math.min(LIFTS.v, .5 + left * 1.6, L.v = Math.min(LIFTS.v, (L.v || .4) + dt * 2)); L.y = left <= v * dt ? goal : L.y + s * v * dt; if (L.y === goal) { L.f = L.want; L.v = 0; L.hold = 9; if (Math.hypot(...((q => [q[0] - L.x, q[1] - L.zc])(loc(b, P.x, P.z)))) < 6) { c.beep(880, .16, 'sine', .1); setTimeout(() => c.beep(660, .3, 'sine', .1), 170); } } } }
    else { const [a, z] = loc(b, P.x, P.z), door = Math.abs(a - L.x) < .8 && Math.abs(z - L.zc) < .9 && Math.abs(P.y - base - L.y) < 1; if (inn || door) L.hold = Math.max(L.hold, 3); L.hold -= dt; L.o = L.hold > 0 ? Math.min(1, L.o + dt / .9) : Math.max(0, L.o - dt / .9); }
    let n = 0; L.ys.forEach((y, i) => { if (Math.abs(y - L.y) < Math.abs(L.ys[n] - L.y)) n = i; }); L.near = n; L.fl[4] = L.fl[5] = L.y; if (inn && move) { P.y = L.y + base; P.vy = 0; }
    L.doors.forEach((d, i) => d[5] = i === L.f && !move && L.o > .55 ? d[4] - 2 : d[4] + 2.15); L.g.position.y = L.y; for (const o of L.leaf) o.position.x = L.x + o.e * (.26 + L.o * .47); L.still.forEach((o, i) => o.visible = move || i !== L.f); L.digit.visible = !move || Math.sin(performance.now() / 120) > 0;
  }
}
function liftActs(c, acts) {
  const P = c.P; if (P.car) return; for (const b of active) for (const L of b.E?.lifts || []) {
    const [a, z] = loc(b, P.x, P.z), base = b.S.lift || 0; if (Math.abs(a - L.x) > 2 || Math.abs(z - L.zc) > 2.6) continue;
    if (liftIn2(b, L, P)) { if (L.want === L.f && Math.abs(L.y - L.ys[L.f]) < .01) acts.push(['E', 'Choose a floor', () => c.talk('Lift', 'You are on ' + (L.f ? 'floor ' + L.f : 'the ground floor') + '. Where to?', L.ys.map((y, i) => i === L.f ? null : [liftName(L, i), () => { L.want = i; L.hold = 0; }]).filter(Boolean).reverse().concat([['Stay here', () => { L.hold = 6; }]]))]); return; }
    const f = L.ys.findIndex(y => Math.abs(y + base - P.y) < .7); if (f < 0 || (z - L.zc) * L.dir > .2) continue; if (f !== L.f || L.o < .3) acts.push(['E', L.want === f && L.want !== L.f ? 'The lift is coming' : 'Call the lift', () => { if (L.want === f && L.f === f) L.hold = 8; else if (L.want === L.f) L.want = f; c.toast('Lift', L.f === f ? 'The doors open.' : 'It comes from ' + liftName(L, L.near || 0).toLowerCase() + '.', 3); }]); return;
  }
}

/* ---------- round courts: rings of open decks round a middle open to the sky ---------- */
/* o: r0, r1 inner and outer edge; decks: upper floors that can be walked on; roof: level of the top ring; deck, col: colours; ways: covered ways [bearing, from, to, width, place of the door at its end, if it opens] that leave the ring;
   stairs: bearings of the open stairs outside the ring. A bearing t points to (sin t, cos t). Social Sciences follows visitor photos, the Business School a student video; the places of the stairs are an estimate */
const COURTS = [];
function roundCourt(A, cx, cz, { r0, r1, decks, roof, deck, col, n = 12, ways, stairs }) {
  const PI = Math.PI; flat3('rcFloor', 0x9b9f9e, { roughness: .45 }); flat3('rcUnder', 0xe9e5da); const H = 3.2, top = roof * H, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const ringG = (a, b, d) => { const q = new THREE.Shape(); q.absarc(0, 0, b, 0, PI * 2); const h = new THREE.Path(); h.absarc(0, 0, a, 0, PI * 2, true); q.holes.push(h); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false, curveSegments: 28 }).rotateX(-PI / 2); };
  const gaps = ways.map(w => [w[0], Math.asin(w[3] / 2 / r1)]).concat(stairs.map(t => [t, Math.asin(1.72 / r1)])), E = new Emit(), seg = []; E.segs = seg; E.cast = true;
  for (let f = 1; f <= roof; f++) { A.put(deck, ringG(r0, r1, .5), 0, f * H - .5, 0); if (f < roof) A.put('rcFloor', new THREE.RingGeometry(r0 + .25, r1, 48).rotateX(-PI / 2), 0, f * H + .012, 0); }
  for (let i = 0; i < n; i++) { const a = (i + .5) * 2 * PI / n; for (const r of [r0 + .4, r1 - .4]) { const x = Math.cos(a) * r, z = Math.sin(a) * r; A.cyl(col, .27, .27, top, x, 0, z, 12); A.hard(.5, .5, x, z, 0, top); } }
  const rail = (p, q, y, ins) => { // ins: a point on the side where people walk
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), ry = Math.atan2(q[0] - p[0], q[1] - p[1]), mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2; for (const h of [.3, .55, .8, 1.05]) A.box('white', h > 1 ? .06 : .04, h > 1 ? .06 : .04, l + .03, mx, y + h, mz, ry); A.box('white', .05, 1.05, .05, p[0], y, p[1], ry); const nx = -(q[1] - p[1]) / l, nz = (q[0] - p[0]) / l, e = Math.sign((ins[0] - p[0]) * nx + (ins[1] - p[1]) * nz) || 1; seg.push([p[0], p[1], q[0], q[1], y, y + 1.05, nx * e, nz * e]); };
  const pt = (t, r, s = 0) => [Math.sin(t) * r + Math.cos(t) * s, Math.cos(t) * r - Math.sin(t) * s];
  for (const f of decks) { const y = f * H;
    for (const [r, G] of [[r0 + .1, []], [r1 - .08, gaps]]) for (let i = 0; i < 48; i++) { const a = i * PI / 24, b = a + PI / 24, m = a + PI / 48; let lo = a, hi = b; for (const [t, h] of G) { const u = wrap(m - t), k = PI / 48; if (u - k < h && u + k > -h) { if (u > 0) lo = Math.max(lo, m - u + h); else hi = Math.min(hi, m - u - h); } } if (hi - lo > .01) rail(pt(lo, r), pt(hi, r), y, pt(m, (r0 + r1) / 2)); }
    for (const [t, a, b, w, door] of ways) { for (const s of [-1, 1]) rail(pt(t, r1 - .1, s * w / 2), pt(t, b, s * w / 2), y, pt(t, (r1 + b) / 2)); for (const [p, q] of door === undefined ? [[-w / 2, w / 2]] : [[-w / 2, door - 1.1], [door + 1.1, w / 2]]) seg.push([...pt(t, b, p), ...pt(t, b, q), y, y + 2.4]); }
  }
  for (const [t, a, b, w, door] of ways) for (let f = 1; f <= roof; f++) { const [x, z] = pt(t, (a + b) / 2); A.box(deck, w, .5, b - a, x, f * H - .5, z, t); if (decks.includes(f)) { A.box('rcFloor', w - .3, .02, b - a, x, f * H - .004, z, t); if (door !== undefined) { for (const e of [-1, 1]) { const [X, Z] = pt(t, b - .06, door + e * 1.2); A.box('white', .2, 2.55, .2, X, f * H, Z, t); } const [X, Z] = pt(t, b - .06, door); A.box('white', 2.6, .2, .2, X, f * H + 2.45, Z, t); continue; } const [X, Z] = pt(t, b - .12); A.box('rcUnder', w, 2.7, .12, X, f * H, Z, t); const [U, V] = pt(t, b - .2); A.box('dark', 1.9, 2.25, .08, U, f * H, V, t); A.box('white', .06, 2.25, .1, U, f * H, V, t); } }
  const R = Math.max(r1 + 1, ...ways.map(w => Math.hypot(w[2], w[3] / 2) + 1)); for (const f of decks) { const y = f * H + .01; E.fl.push(Object.assign([-R, R, -R, R, y, y, 0], { fn: (x, z) => { const r = Math.hypot(x, z); if (r > r0 && r < r1 + .1) return y; for (const [t, a, b, w, door] of ways) { const u = x * Math.sin(t) + z * Math.cos(t), v = x * Math.cos(t) - z * Math.sin(t); if (u > r0 && u < b + (door !== undefined && Math.abs(v - door) < 1.1 ? .6 : 0) && Math.abs(v) < w / 2) return y; } return -99; } })); }
  const base = { fl: roof, h: 0, o: {}, kind: 'court', gal: 0, dx: 0, dw: 2, court: 1 }; COURTS.push({ ...base, S: A, w: R * 2, d: R * 2, R, always: E });
  // open stairs with solid strings and white rails, one flight each way, under their own flat roof
  for (const t of stairs) { const [x, z] = pt(t, r1 - .15), S = siteG(cx + x, cz + z, t), e = new Emit(); e.cast = true; S.lift = A.lift || 0; e.court = () => { stairMats(); const ys = [.08, ...decks.map(f => f * H + .01)], D = 5.1, st = { rail: 'tubes', c: 'white', p: 'white', step: 'stStepG', wall: 'inWall' }; dogleg(e, { x0: -1.6, x1: 1.6, za: 0, up: 1, D, ys, st }); const s = e.stairs[0], m = ys[ys.length - 1];
      for (let f = 1; f < ys.length; f++) { e.box(deck, 0, ys[f] - .5, s.s0 / 2 - .2, 3.3, .49, s.s0 + .4); e.fl.push([-1.65, 1.65, -.6, s.s0 + .02, ys[f], ys[f], 0]); } for (const q of [-1.62, 1.62]) { e.sol.push([q - .04, q + .04, 0, D, .1, m + 1.05]); for (let f = 1; f < ys.length; f++) { const a = ys[f - 1], b = ys[f], h = (a + b) / 2, u = q < 0, p0 = [q, u ? a : b, s.s0], p1 = [q, h, s.s0 + s.run]; beam(e, deck, [q, p0[1] - .3, s.s0], [q, h - .3, s.s0 + s.run], .1, .42); railRun(e, st, p0, p1); railRun(e, st, p1, [q, h, D]); railRun(e, st, [q, b, 0], [q, b, s.s0]); } e.box(col, q, 0, D - .15, .34, top - .4, .34, true); }
      for (let f = 1; f < ys.length; f++) { const h = (ys[f - 1] + ys[f]) / 2; railRun(e, st, [-1.6, h, D - .03], [1.6, h, D - .03]); } e.sol.push([-1.6, 1.6, D - .04, D + .06, 1.4, m + 1]); e.box(deck, 0, top - .45, D / 2 - .1, 3.9, .44, D + .6); };
    COURTS.push({ ...base, S, w: 5, d: 13, R: 8, always: e }); }
}
/* the courts join the list of places after everything else, so that the numbers of the other buildings stay the same */
function addCourts() { for (const c of COURTS) { c.always.court?.(); c.id = places3D.length + 1; places3D.push(c); } }
function hitSegs(b, a, c, r, y) { // keeps a person off the rails of a round court, and on the inner side when a column pushes from behind
  for (const s of b.E.segs) { if (y + .5 >= s[5] || y + 1.6 <= s[4]) continue; const dx = s[2] - s[0], dz = s[3] - s[1], u = ((a - s[0]) * dx + (c - s[1]) * dz) / (dx * dx + dz * dz), t = Math.max(0, Math.min(1, u));
    if (s[6] !== undefined && u >= 0 && u <= 1 && y > s[4] - .3) { const v = (a - s[0]) * s[6] + (c - s[1]) * s[7]; if (v < r && v > -.8) { a += s[6] * (r - v); c += s[7] * (r - v); } continue; }
    const ex = a - s[0] - dx * t, ez = c - s[1] - dz * t, d = Math.hypot(ex, ez); if (d < r && d > 1e-5) { a = s[0] + dx * t + ex / d * r; c = s[1] + dz * t + ez / d * r; } } return [a, c];
}
