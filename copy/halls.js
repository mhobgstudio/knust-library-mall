/* University Hall (Katanga) and Independence Hall were drawn by the same hand in 1959 to 1961: two long wings round a lawn, and behind each wing small blocks with
   stairs, showers and toilets, joined on by a short pierced wall. Places and sizes: map outlines (Overture Maps, 16 Dec 2026). Colours and floors: visitors' photographs.
   Estimated: window sizes, and that every block looks like the two that are on a photograph. */
function washBlock(x, z, rot, fl, c) { // frame: +z points away from the wing, whose wall is 4.6 m behind the middle
  const S = site(x, z, rot), h = fl * 3.2 + .9, W = 7.4, D = 5.2, hw = W / 2, hd = D / 2; S.box(c.wall, W, h, D, 0, 0, 0, 0, true);
  for (const e of [-1, 1]) { S.box('white', .34, h + .25, .34, e * hw, 0, hd); S.box('white', .34, h + .25, .34, e * hw, 0, -hd); } S.box('white', W + .34, .34, D + .34, 0, h, 0);
  for (let f = 0; f < fl; f++) { const y = f * 3.2 + 1.9; S.box('dark', W - 1, .85, .1, 0, y, hd + .02); for (let i = 1; i < 5; i++) S.box(c.fr, .08, .85, .14, -hw + .5 + i * (W - 1) / 5, y, hd + .03); S.box('dark', .1, .8, 1.5, hw + .02, y, .4); }
  for (const e of [-1, 1]) { const X = e * 1.9; S.box(c.link, .25, h - .9, 2.6, X, 0, -hd - 1.1, 0, true); for (let f = 0; f < fl * 3; f++) for (let k = 0; k < 3; k++) S.put('dark', new THREE.CylinderGeometry(.09, .09, .3, 8).rotateZ(Math.PI / 2), X, .9 + f * 1.05, -hd - .5 - k * .65 - (f % 2) * .25); }
  S.box('grey', 4.1, .2, 2.7, 0, h - .9, -hd - 1.1); S.cyl('black2', .85, .85, 1.5, -1.5, h + .34, 0, 14);
}
function hallBlocks() {
  const r = .943, k = { wall: 'kaYel', link: 'kaYel', fr: 'kaCream' }, q = { wall: 'kaCream', link: 'inBurg', fr: 'inBurg' };
  for (const [x, z] of [[236.6, 449.3], [208.4, 487.3], [183.6, 523.6]]) washBlock(x, z, r + Math.PI, 2, k); for (const [x, z] of [[300.8, 492.8], [273.4, 531.6], [247.2, 568]]) washBlock(x, z, r, 3, k);
  for (const z of [17.4, 61.4, 107]) { washBlock(265.4 + z * .012, z, -Math.PI / 2, 2, q); washBlock(341.4 + z * .008, z + (z > 100 ? 2 : 0), Math.PI / 2, 3, q); }
}
