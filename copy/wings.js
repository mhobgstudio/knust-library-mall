/* Wings of the Away Transport coach. While the coach is in somebody's view it sprouts one of several pairs at random moments, flaps, holds them and folds them away again.
   Styles from the operator's pictures: ivory, white with green tips, glowing; gold follows the wing in their logo. Every feather is placed anew each frame, so the wing really unfolds. */
const WING_KIND = {
  ivory: { sets: [[1.24, 3.4, 2.5, 10.5, 0]], col: [0x8f8166, 0xe9dfc9, 0xfff8e8], tip: 0xf3ead6 },
  green: { sets: [[1.24, 3.4, 2.5, 9.8, 0], [1.0, 3.55, -4.7, 3.8, 0], [1.33, 2, -2.2, 3.6, 1], [1.33, 1.5, 5.4, 2.7, 1]], col: [0x85998f, 0xe6ece7, 0xffffff], tip: 0x138a60 },
  glow: { sets: [[1.3, 3.3, 2.9, 10, 0], [1.33, 2.3, -1.2, 6.2, 2], [1.28, 2.9, 5, 3.4, 2], [1.33, 1.2, -2, 1.6, 1], [1.33, 1.2, -3.4, 1.4, 1], [1.33, 1.3, 3.3, 1.8, 1]], col: [0xff9ae8, 0xc8fff4, 0xffffff], tip: 0xa8f4ff, glow: 1 },
  gold: { sets: [[1.24, 3.4, 2.5, 9.8, 0], [1.0, 3.55, -4.7, 3.8, 0]], col: [0x9a6206, 0xf5bd1c, 0xffe27a], tip: 0x0b7a48 }
};
// span and trailing direction of a wing for the right-hand side: outwards, up, forwards. 0 stands off the roof, 1 lies along the side, 2 is in between
const WING_WAY = [[[.52, .46, -.74], [.02, -.52, -.85]], [[.3, .42, -.86], [.12, -.86, -.5]], [[.4, .5, -.78], [.05, -.8, -.6]]].map(q => { const S = new THREE.Vector3(...q[0]).normalize(), D = new THREE.Vector3(...q[1]); D.addScaledVector(S, -D.dot(S)).normalize(); return [S, D]; });
const WINGS = { made: new Map(), feathers: [] };
{ // one wing of span 1: [place along the arm 0..1, length, width, angle folded, angle open, layer, tip colour share]
  const F = WINGS.feathers, row = (n, t0, t1, len, wid, a0, a1, layer, tip, off = 0) => { for (let i = 0; i < n; i++) { const k = i / (n - 1), t = t0 + (t1 - t0) * k; F.push([t, len(k), wid(k), .05 + k * .25, a0 + (a1 - a0) * Math.pow(k, 1.15), layer + (i % 2) * .15, tip, off, ((i * 37) % 11 - 5) / 5]); } };
  row(13, .5, 1, k => .4 + .13 * Math.sin(k * 2.4), k => .062, .42, 1.5, 0, 1); // primaries, spread like fingers
  row(15, .04, .52, k => .25 + .15 * k, k => .066, .02, .44, .3, .8); // secondaries
  for (const e of [1, -1]) { // the short feathers cover both faces
    row(16, .03, .97, k => .2 + .1 * Math.sin(k * 3), k => .078, .05, 1.36, e * 1.1, .45);
    row(17, .02, .95, k => .145 + .05 * Math.sin(k * 3), k => .076, .06, 1.25, e * 2.1, .2);
    row(18, .01, .94, k => .1 + .03 * Math.sin(k * 3), k => .07, .08, 1.15, e * 3.1, .08);
    row(19, 0, .93, k => .062 + .015 * Math.sin(k * 3), k => .062, .1, 1.05, e * 4, 0, -.018);
  }
}
function featherGeo(kind, share) { // a blade 1 long and 1 wide, curved, with a quill down the middle; share is how much of the tip is coloured
  const P = [], C = [], I = [], n = 12, a = new THREE.Color(kind.col[0]), b = new THREE.Color(kind.col[1]), c = new THREE.Color(kind.col[2]), t = new THREE.Color(kind.tip), k = new THREE.Color();
  for (let j = 0; j <= n; j++) { const v = j / n, w = share > .5 ? .5 * Math.pow(Math.sin(Math.PI * Math.min(1, .1 + v * .9) ** 1.25), .5) * (1 - .12 * v) : .5 * Math.pow(Math.max(0, 1 - Math.pow(v, 5)), .5) * (.55 + .45 * Math.min(1, v * 1.6)); for (let i = 0; i < 5; i++) { const u = i / 2 - 1; P.push(u * w, v - Math.abs(u) * .05 * v, .06 * v * v + (i === 2 ? .035 : 0) - .05 * u * u); k.copy(a).lerp(b, share > .5 ? Math.min(1, v * 1.6) : Math.min(1, Math.max(0, v * 1.7 - .5))); if (i === 2) k.lerp(c, .55); else if (i % 2 === 0) k.lerp(a, .42); if (v > .93) k.lerp(a, .2); if (share) k.lerp(t, Math.min(1, Math.max(0, (v - (1 - .47 * share)) / .3)) * (kind.glow ? .7 : .92)); C.push(k.r, k.g, k.b); } }
  for (let j = 0; j < n; j++) for (let i = 0; i < 4; i++) { const q = j * 5 + i; I.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function wingSet(name) { // the feathers of one style, drawn in a few batches (one for each share of tip colour)
  if (WINGS.made.has(name)) return WINGS.made.get(name); const kind = WING_KIND[name], G0 = new THREE.Group(), n = kind.sets.length * 2, by = new Map(); WINGS.feathers.forEach((f, i) => { if (!by.has(f[6])) by.set(f[6], []); by.get(f[6]).push(i); });
  const mat = kind.glow ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: name === 'gold' ? .38 : .8, metalness: name === 'gold' ? .35 : 0, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: .02 });
  stiff(mat); const veil = stiff(mat.clone()); veil.colorWrite = false; veil.depthWrite = veil.transparent = true; // drawn first while the wings are see-through, so that feathers behind feathers do not add up
  const parts = [...by].map(([share, list]) => { const m = new THREE.InstancedMesh(featherGeo(kind, share), mat, list.length * n); m.frustumCulled = false; m.castShadow = !kind.glow; m.customDepthMaterial = stiffShade; m.renderOrder = kind.glow ? 3 : 0; if (kind.glow) { const c = new THREE.Color(); for (let w = 0; w < n; w++) list.forEach((i, q) => m.setColorAt(w * list.length + q, c.setHSL(i % 5 === 2 ? .84 : .45 + .11 * WINGS.feathers[i][0] + .02 * WINGS.feathers[i][8], .85, .72 + .08 * WINGS.feathers[i][8]))); } G0.add(m);
    const back = new THREE.InstancedMesh(m.geometry, veil, m.count); back.instanceMatrix = m.instanceMatrix; back.frustumCulled = false; back.renderOrder = 2; back.visible = false; G0.add(back); return { m, list, back }; });
  let dust = null; if (kind.glow) { const p = new Float32Array(270); dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p, 3)), stiff(new THREE.PointsMaterial({ color: 0xe8fffb, size: .16, transparent: true, opacity: .9, depthWrite: false }))); dust.frustumCulled = false; G0.add(dust); }
  const s = { G0, kind, parts, dust, mat, thin: false }; WINGS.made.set(name, s); return s;
}
const wgM = new THREE.Matrix4(), wgA = Array.from({ length: 7 }, () => new THREE.Vector3());
function poseWings(s, open, flap, t) { // open 0 (gone) to 1 (spread); flap in radians
  const [S, D, N, dir, x, z, o] = wgA, F = WINGS.feathers, k = s.kind;
  for (const { m, list } of s.parts) { let q = 0; for (const [rx, ry, rz, L0, way] of k.sets) for (const e of [1, -1]) {
    const lag = Math.min(1, Math.max(0, open * 1.25 - (rz < 2 ? .12 : 0))), f = lag > 1 ? 1 : lag, L = L0 * (.12 + .88 * f), fl = flap * (way === 1 ? .45 : 1), cs = Math.cos(fl), sn = Math.sin(fl), base = WING_WAY[way];
    const turn = (v, r) => { r.set(v.x * cs - v.y * sn, v.x * sn + v.y * cs, v.z); r.x *= e; return r; }; turn(base[0], S); turn(base[1], D); N.crossVectors(S, D); if (N.y < 0 && way !== 1 || N.x * e < 0 && way === 1) N.negate();
    for (const i of list) { const g = F[i], u = g[0], bend = Math.sin(fl * 1.6 + .2) * u * u * .12, a = g[3] + (g[4] - g[3]) * f + Math.sin(t * 2.3 + u * 4 + g[8]) * .015, sa = Math.sin(a), ca = Math.cos(a), at = u * (.35 + .23 * f), lift = -Math.sin(u * 2.7) * .11 * f + g[7], l = g[1] * L * (.55 + .45 * f);
      dir.set(S.x * sa + D.x * ca, S.y * sa + D.y * ca, S.z * sa + D.z * ca); z.copy(N); if (g[5] < 0) z.negate(); z.addScaledVector(dir, -z.dot(dir)); x.crossVectors(dir, z).normalize(); z.crossVectors(x, dir).normalize(); const tw = .16 + g[8] * .05; z.multiplyScalar(Math.cos(tw)).addScaledVector(x, Math.sin(tw)); x.crossVectors(dir, z);
      o.set(rx * e, ry, rz).addScaledVector(S, at * L).addScaledVector(D, lift * L).addScaledVector(N, (g[5] * .0075 + bend) * L); const w = g[2] * L * (f < .02 ? 0 : 1); x.multiplyScalar(w); dir.multiplyScalar(f < .02 ? 0 : l); z.multiplyScalar(l * .5); wgM.makeBasis(x, dir, z).setPosition(o); m.setMatrixAt(q++, wgM); } }
    m.instanceMatrix.needsUpdate = true; }
  if (s.dust) { const p = s.dust.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const h = n => { const v = Math.sin(i * 12.9 + n * 78.2) * 43758.5; return v - Math.floor(v); }, q = (h(1) + t * (.06 + h(2) * .1)) % 1, e = i % 2 ? 1 : -1; p.setXYZ(i, e * (1.5 + h(3) * 4.6 * open), 2 + q * 6 * open, 2.6 - h(4) * 9); } p.needsUpdate = true; s.dust.material.opacity = .9 * open; }
}
function thinWings(s, on) { // the player sits in this coach: the road has to show through its wings
  if (s.thin === on) return; s.thin = on; const m = s.mat; m.opacity = on ? s.kind.glow ? .4 : .55 : s.kind.glow ? .62 : 1; m.transparent = on || !!s.kind.glow; m.needsUpdate = true; for (const p of s.parts) { p.back.visible = on; p.m.renderOrder = on || s.kind.glow ? 3 : 0; }
}
const wgF = new THREE.Frustum(), wgP = new THREE.Matrix4(), wgB = new THREE.Sphere(new THREE.Vector3(), 7);
function wingTick(cars, cam, dt, still, sound, mine) { // every coach has its own clock, which only runs while it is close enough and inside the picture
  for (const c of cars) { if (c.type !== 'coach') continue; const w = c.wings ||= { st: 'idle', t: 1 + Math.random() * 1.5, n: 0, age: 0 }; w.age += dt;
    const p = c.g.position, d = Math.hypot(p.x - cam.position.x, p.z - cam.position.z); wgB.center.set(p.x, c.ly + 2.5, p.z); let seen = false; if (d < 110) { wgP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); wgF.setFromProjectionMatrix(wgP); seen = c.g.visible && wgF.intersectsSphere(wgB); }
    if (w.st === 'idle') { if (!seen) continue; if ((w.t -= dt) > 0) continue; const all = Object.keys(WING_KIND).filter(k => k !== w.kind); w.kind = w.next || all[Math.floor(Math.random() * all.length)]; w.next = 0; w.set = wingSet(w.kind); c.g.add(w.set.G0); w.st = 'open'; w.t = 0; w.hold = 5 + Math.random() * 6; sound?.(d, c); }
    if (d > 160) { c.g.remove(w.set.G0); w.st = 'idle'; w.t = 1 + Math.random() * 2; continue; }
    w.t += dt; let o = 1; if (w.st === 'open') { const u = Math.min(1, w.t / 1.1), q = u - 1; o = 1 + 2.2 * q * q * q + 1.2 * q * q; if (u === 1) { w.st = 'hold'; w.t = 0; } } else if (w.st === 'hold') { if (w.t > w.hold) { w.st = 'fold'; w.t = 0; } } else { const u = Math.min(1, w.t / .9); o = 1 - u * u * (3 - 2 * u); if (u === 1) { c.g.remove(w.set.G0); w.st = 'idle'; w.t = 4 + Math.random() * 11; continue; } }
    const beat = still ? 0 : w.st === 'hold' ? Math.max(.1, 1 - w.t / 3.2) : .6; thinWings(w.set, c === mine); poseWings(w.set, o, still ? 0 : Math.sin(w.age * (2 + beat * 2.6)) * (.05 + .3 * beat) - .02, w.age);
  }
}
