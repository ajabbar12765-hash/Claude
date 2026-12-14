// Aerolis 2075: garden towers mixed with a busy downtown, a jammed ground street, glowing sky lanes, tower signals and law signs.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { GB } from './geo.js';
import { buildingMaterial, CURB, grimeMat } from './mats.js';
import { mulberry, hash } from '/core/lib.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

export const AV = [-320, -240, -160, -80, 0, 80, 160, 240, 320];   // avenues (x)
export const ST = [-320, -240, -160, -80, 0, 80, 160, 240, 320];   // streets (z)
export const RW = 18;                                     // road width
export const LANE_Y_X = 90;                               // lanes along streets (x direction)
export const laneYZ = x => (Math.round(x / 80) % 2 === 0 ? 60 : 120);   // lanes along avenues alternate 60 / 120 m
export const LANE_W = 14;
export const HERO = { x0: 14, x1: 66, z0: 18, z1: 66, h: 176 };          // hero tower (station on its south face)
export const DECK = { x0: 28, x1: 48, y: 90, z0: 66, z1: 72 };            // the fold-out sky station
export const STOP_X = 38, BUS_Z = 77;                                      // where Skybus 7 stops (eastbound lane)
export const LAW = { x0: 96, x1: 142, z0: 22, z1: 66, h: 172 };            // tower carrying STOP / SLOW DOWN / TOO HIGH
export const CEIL = 150;

const FAC = ['#d9d2c4', '#cfc5b2', '#e2ddd3', '#b9c2c0', '#9aa9aa', '#c49a84', '#cdb58a', '#a8735a', '#8f9caa', '#d6c7a6', '#bdb6aa', '#94604e', '#6f7882', '#c8c3bb'];
const GARDEN = ['#e4e0d8', '#dad6cd', '#e9e6e0', '#d3d8d4', '#ddd5c6'];
const GREENS = ['#3f5a2a', '#4d6a30', '#35502a', '#5a7536', '#2f4a28', '#61713a'];

export function buildWorld(scene) {
  const R = mulberry(2075);
  const bld = new GB(), plain = new GB(), glow = new GB();
  const towers = [], trees = [], shrubs = [];

  // —— ground: asphalt, pavements, markings ——
  const ext = 380;
  plain.flat(-ext - 200, ext + 200, -ext - 200, ext + 200, 0, '#45474b');
  for (const x of AV) for (let z = -ext; z < ext; z += 9) plain.box(x - .15, x + .15, .02, .03, z, z + 4.5, '#e9e6dc');
  for (const z of ST) for (let x = -ext; x < ext; x += 9) plain.box(x, x + 4.5, .02, .03, z - .15, z + .15, '#e9e6dc');
  for (const z of ST) { plain.box(-ext, ext, .02, .03, z - 4.6, z - 4.4, '#d8c25a'); plain.box(-ext, ext, .02, .03, z + 4.4, z + 4.6, '#d8c25a'); }

  const blocks = [];
  for (let i = 0; i < AV.length - 1; i++) for (let j = 0; j < ST.length - 1; j++)
    blocks.push({ x0: AV[i] + RW / 2, x1: AV[i + 1] - RW / 2, z0: ST[j] + RW / 2, z1: ST[j + 1] - RW / 2 });

  function tower(x0, x1, z0, z1, h, garden, o = {}) {
    const fh = 3.6, wall = o.wall || (garden ? GARDEN[Math.floor(R() * GARDEN.length)] : FAC[Math.floor(R() * FAC.length)]);
    const ty = o.ty ?? (garden ? (R() < .5 ? 2 : 1) : (R() < .5 ? 0 : 3));
    const rc = o.r ?? (garden ? 5 + R() * 5 : 3 + R() * 5);   // every tower has soft, rounded corners
    const crown = garden && !o.noCrown && (x1 - x0) > 26 ? Math.min(30, h * .22) : 0, ins = 3.5;
    bld.roundPrism(x0, x1, z0, z1, rc, CURB, h - crown, wall, '#8e8b85', { facade: true, wp: [ty === 2 ? 1.8 : 2.4, fh, ty * 1000 + R() * 97] });
    // podium: a recessed, darker glass lobby at street level
    bld.roundPrism(x0 + .8, x1 - .8, z0 + .8, z1 - .8, Math.max(.3, rc - .8), CURB, CURB + .02, '#3c4247', '#3c4247', { noTop: true });
    let cx0 = x0, cx1 = x1, cz0 = z0, cz1 = z1;
    if (crown) { cx0 += ins; cx1 -= ins; cz0 += ins; cz1 -= ins;
      bld.roundPrism(cx0, cx1, cz0, cz1, rc + 2, h - crown, h, '#9fb2bf', '#7d8a92', { facade: true, wp: [1.5, fh, 2000 + R() * 97] });
      plain.soft(x0 - .2, x1 + .2, h - crown - .1, h - crown + .6, z0 - .2, z1 + .2, '#cfccc5', { round: (rc + .2) / (Math.min(x1 - x0, z1 - z0) / 2 + .2), dome: .9, seg: 6, rs: 3 }); }
    { const rr = (crown ? rc + 2 : rc) + .3; plain.soft(cx0 - .3, cx1 + .3, h - .4, h + 1.4, cz0 - .3, cz1 + .3, crown ? '#c9cdd0' : wall, { round: rr / (Math.min(cx1 - cx0, cz1 - cz0) / 2 + .3), dome: .9, seg: 6, rs: 4 }); }   // a rounded, cushioned roof edge
    for (let k = 0; k < 3; k++) { const ax = cx0 + 4 + R() * (cx1 - cx0 - 10), az = cz0 + 4 + R() * (cz1 - cz0 - 10); plain.soft(ax, ax + 1.8 + R() * 2, h + 1.2, h + 2.4 + R() * 1.5, az, az + 1.6 + R() * 2, ['#9d9891', '#b6b2ab', '#7f7b76'][k], { round: .45, dome: .4 }); }
    if (R() < .5) plain.cyl(cx0 + (cx1 - cx0) * .7, cz0 + 5, .18, h + 1.2, h + 10 + R() * 8, '#8a8d90', 8);
    plain.soft(cx0 + (cx1 - cx0) * .3, cx1 - (cx1 - cx0) * .3, h, h + 5, cz0 + (cz1 - cz0) * .3, cz1 - (cz1 - cz0) * .35, '#b9b4aa', { round: .5, dome: .5 });
    if (garden) {
      plain.roundPrism(cx0 + 1, cx1 - 1, cz0 + 1, cz1 - 1, Math.max(.5, rc - 1), h + .1, h + .5, '#56603c', '#56603c', { noSides: false });
      for (let k = 0; k < 6; k++) trees.push([cx0 + 3 + R() * (cx1 - cx0 - 6), h + .8, cz0 + 3 + R() * (cz1 - cz0 - 6), 1.6 + R() * 1.4]);
      // terraces every 4 floors: a rounded slab, a planter lip and hedges in uneven clumps along the straight runs
      const step = fh * 4, off = R() * step, d = 1.6;
      for (let y = 18 + off; y < h - crown - 8; y += step) {
        if (o.skipY && Math.abs(y - o.skipY) < 4.5) continue;
        plain.soft(x0 - d, x1 + d, y, y + .45, z0 - d, z1 + d, '#e3e0d9', { round: (rc + d) / (Math.min(x1 - x0, z1 - z0) / 2 + d), dome: 1, seg: 6, rs: 3 });
        const s0 = rc + d;   // straight runs start after the corner arcs
        plain.soft(x0 - d + s0, x1 + d - s0, y + .45, y + .75, z1 + d - .12, z1 + d, '#bdb8ae', { seg: 3, rs: 2 }); plain.soft(x0 - d + s0, x1 + d - s0, y + .45, y + .75, z0 - d, z0 - d + .12, '#bdb8ae', { seg: 3, rs: 2 });
        const hedge = (ax, bx, az, bz) => { const L = Math.max(bx - ax, bz - az), along = (bx - ax) >= (bz - az); let p = 0;
          while (p < L) { const sl = 1.2 + R() * 3.4, gap = R() < .35 ? .6 + R() * 2.2 : 0; if (R() < .82) { const hh = .45 + R() * .75;
            const c = GREENS[Math.floor(R() * GREENS.length)];
            if (along) plain.soft(ax + p, Math.min(bx, ax + p + sl), y + .45, y + hh, az, bz, c, { round: 1, dome: .7, seg: 4, rs: 3 }); else plain.soft(ax, bx, y + .45, y + hh, az + p, Math.min(bz, az + p + sl), c, { round: 1, dome: .7, seg: 4, rs: 3 }); }
            if (R() < .35) shrubs.push([along ? ax + p + sl / 2 : (ax + bx) / 2, y + .5, along ? (az + bz) / 2 : az + p + sl / 2, .5 + R() * .7]);
            p += sl + gap; } };
        hedge(x0 - d + s0, x1 + d - s0, z1 + d - .9, z1 + d - .15); hedge(x0 - d + s0, x1 + d - s0, z0 - d + .15, z0 - d + .9);
        hedge(x1 + d - .9, x1 + d - .15, z0 - d + s0, z1 + d - s0); hedge(x0 - d + .15, x0 - d + .9, z0 - d + s0, z1 + d - s0);
        for (let k = 0; k < 2; k++) shrubs.push([x1 + d - .9 * R(), y + .5, z1 + d - .9 * R(), .6 + R() * .6]);   // a shrub where the corner turns
        if (R() < .5) for (let k = 0; k < 2; k++) trees.push([x0 + s0 + R() * (x1 - x0 - 2 * s0), y + .5, z1 + d - .6, .9 + R() * .6]);
      }
    } else {
      // downtown: shopfront awnings at street level, rooftop clutter
      const AW = ['#9c3b30', '#3c6b52', '#36577e', '#b8913a', '#a8643a', '#5d4766'][Math.floor(R() * 6)];
      plain.soft(x0 + rc, x1 - rc, 4, 4.4, z1 - .4, z1 + 1.6, AW, { round: .35, dome: .9, rs: 3 }); plain.soft(x0 + rc, x1 - rc, 4, 4.4, z0 - 1.6, z0 + .4, AW, { round: .35, dome: .9, rs: 3 });
      for (let k = 0; k < 3; k++) { const x = x0 + 2 + R() * (x1 - x0 - 6), z = z0 + 2 + R() * (z1 - z0 - 6); plain.soft(x, x + 2.5, h + 1.2, h + 3, z, z + 2, '#9d9891', { round: .45, dome: .4 }); }
    }
    towers.push({ x0, x1, z0, z1, h, garden });
  }

  for (const b of blocks) {
    plain.soft(b.x0, b.x1, 0, CURB, b.z0, b.z1, '#b5b1a8', { round: .1, dome: .6, rs: 2 });
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    if (cx === 40 && cz === 40) { tower(HERO.x0, HERO.x1, HERO.z0, HERO.z1, HERO.h, true, { wall: '#e9e6e0', ty: 2, r: 7, skipY: 90 }); continue; }
    if (cx === 120 && cz === 40) { tower(LAW.x0, LAW.x1, LAW.z0, LAW.z1, LAW.h, false, { wall: '#b9c4cb', ty: 2, r: 4 }); continue; }
    const r = hash(cx * .013 + cz * .071);
    const dist = Math.hypot(cx, cz);
    if (r < .55) {   // one garden tower with a pocket park
      const w = 30 + R() * 14, d = 30 + R() * 14, x0 = b.x0 + 4 + R() * (b.x1 - b.x0 - w - 8), z0 = b.z0 + 4 + R() * (b.z1 - b.z0 - d - 8);
      tower(x0, x0 + w, z0, z0 + d, 100 + R() * 90 - dist * .05, true);
      plain.soft(b.x0 + 2, b.x1 - 2, CURB, CURB + .2, b.z0 + 2, b.z0 + 6, '#566b35', { round: .9, dome: .8, rs: 2 });
    } else {         // busy downtown: 2–4 colourful mid-rises
      const nx = 2, nz = R() < .5 ? 1 : 2, gw = (b.x1 - b.x0) / nx, gd = (b.z1 - b.z0) / nz;
      for (let a = 0; a < nx; a++) for (let c = 0; c < nz; c++)
        tower(b.x0 + a * gw + 2, b.x0 + (a + 1) * gw - 2, b.z0 + c * gd + 2, b.z0 + (c + 1) * gd - 2, 28 + R() * 55, false);
    }
    for (let k = 0; k < 5; k++) trees.push([b.x0 + 2 + R() * (b.x1 - b.x0 - 4), CURB, b.z1 - 1.5, 1.4 + R()]);
  }

  // —— the hero station: fixed parts (canopy posts stay with the deck in main.js) ——
  const bmesh = new THREE.Mesh(bld.build(), buildingMaterial()); bmesh.castShadow = bmesh.receiveShadow = true; scene.add(bmesh);
  const pmesh = new THREE.Mesh(plain.build(), grimeMat({ vc: true, roughness: .85, grime: 1, scale: 1 })); pmesh.castShadow = pmesh.receiveShadow = true; scene.add(pmesh);

  // —— trees (one instanced mesh) ——
  // a clumpy crown: three displaced blobs merged, flat-ish shading broken by noise
  const blob = (r, ox, oy, oz, sd) => { const g = new THREE.IcosahedronGeometry(r, 3); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const n = 1 + .22 * Math.sin(x * 5.1 + sd) * Math.sin(y * 4.3 + sd * 2) * Math.sin(z * 4.7 - sd) + .1 * Math.sin(x * 13 + y * 11 + z * 9 + sd);
      p.setXYZ(i, x * n + ox, y * n * .9 + oy, z * n + oz); } g.computeVertexNormals(); return g; };
  const crownGeo = BufferGeometryUtils.mergeGeometries([blob(.8, 0, .15, 0, 1), blob(.6, .45, -.1, .25, 2), blob(.55, -.4, -.05, -.3, 3), blob(.5, .05, .55, -.1, 4)]);
  const leafMat = grimeMat({ roughness: .95, grime: 1.4, scale: 3 });
  const all = [...trees.map(t => [...t, 1]), ...shrubs.map(t => [...t, 0])];
  const tm = new THREE.InstancedMesh(crownGeo, leafMat, all.length);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.05, .08, 1, 6), new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: .9 }), trees.length);
  const M = new THREE.Matrix4(), C = new THREE.Color(), Q = new THREE.Quaternion(), YA = new THREE.Vector3(0, 1, 0);
  let ti = 0;
  all.forEach(([x, y, z, s, isTree], i) => { Q.setFromAxisAngle(YA, hash(i * 3.3) * 6.28);
    const lift = isTree ? s * 1.25 : s * .45;
    M.compose(new THREE.Vector3(x, y + lift, z), Q, new THREE.Vector3(s, s * (isTree ? 1.05 : .7), s)); tm.setMatrixAt(i, M);
    tm.setColorAt(i, C.set(GREENS[Math.floor(hash(i * 1.7) * GREENS.length)]).multiplyScalar(.85 + hash(i) * .3));
    if (isTree) { M.compose(new THREE.Vector3(x, y + s * .5, z), Q, new THREE.Vector3(s, s, s)); trunk.setMatrixAt(ti++, M); } });
  tm.castShadow = true; tm.receiveShadow = true; trunk.castShadow = true; scene.add(tm, trunk);

  return { towers, lanes: buildLanes(scene), jam: buildJam(scene) };
}

// —— Sky lanes: glowing ribbons with edge lights, dashed centre line and chevrons ——
export const LANES = [];
function buildLanes(scene) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uA: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uT, uA;
      void main(){ float u = vUv.x, v = vUv.y;   // u: metres along, v: 0..1 across
        float fw = fwidth(v) * 1.5;
        float edge = smoothstep(.018 + fw, .018 - fw, abs(v - .03)) + smoothstep(.018 + fw, .018 - fw, abs(v - .97));
        float dash = step(fract(u / 12.), .55) * smoothstep(.012 + fw, .012 - fw, abs(v - .5));
        float chev = 0.; { float k = fract(u / 48.); float p = abs(v - .5) * 2.; chev = step(abs(k * 8. - .5 - p * .6), .12) * step(p, .7) * step(fract(u / 240.), .2); }
        float pulse = .5 + .5 * sin(u * .08 - uT * 3.);
        vec3 teal = vec3(.45, .95, .95);
        vec3 col = mix(vec3(.75, .9, .95), teal, .6) * (.6 + edge * 1.4 + pulse * .1) + vec3(1.) * (dash + chev) * .6;
        float a = (.055 + .02 * pulse + edge * .7 + (dash + chev) * .45) * uA;
        gl_FragColor = vec4(col, a); }`,
  });
  const g = new THREE.Group();
  const L = 720;
  for (const z of ST) {     // along x
    const geo = new THREE.PlaneGeometry(L, LANE_W); geo.rotateX(-Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i));
    const m = new THREE.Mesh(geo, mat); m.position.set(0, LANE_Y_X, z); m.renderOrder = 2; g.add(m);
    LANES.push({ axis: 'x', c: z, y: LANE_Y_X, L });
  }
  for (const x of AV) {     // along z
    const geo = new THREE.PlaneGeometry(L, LANE_W); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI / 2);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L, uv.getY(i));
    const m = new THREE.Mesh(geo, mat); m.position.set(x, laneYZ(x), 0); m.renderOrder = 2; g.add(m);
    LANES.push({ axis: 'z', c: x, y: laneYZ(x), L });
  }
  // speed-limit numbers painted on the lanes
  const num = n => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.strokeStyle = '#fff'; x.lineWidth = 16; x.beginPath(); x.arc(128, 128, 104, 0, 7); x.stroke();
    x.fillStyle = '#fff'; x.font = '800 120px Overpass'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 128, 140);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const mk = (tex) => new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: .6, toneMapped: false });
  const m60 = mk(num('60')), m30 = mk(num('30'));
  for (const z of ST) for (let x = -300; x <= 300; x += 120) {
    const slow = z === 80 && Math.abs(x - 40) < 70;
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5), slow ? m30 : m60); p.rotation.x = -Math.PI / 2; p.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2; p.position.set(slow ? x + 10 * s : x + 40 * s, LANE_Y_X + .05, z + 3.5 * s); p.renderOrder = 3; g.add(p); }
  }
  for (const x of AV) for (let z = -300; z <= 300; z += 120) for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4.5), m60); p.rotation.x = -Math.PI / 2; p.rotation.z = s > 0 ? Math.PI : 0; p.position.set(x + 3.5 * s, laneYZ(x) + .05, z + 40 * s); p.renderOrder = 3; g.add(p);
  }
  scene.add(g);
  return { group: g, mat };
}

// —— the ground jam: instanced cars on the streets, crawling ——
function buildJam(scene) {
  const R = mulberry(7);
  const CC = ['#e8e8e4', '#c9ccd0', '#9da2a8', '#2a2d33', '#1d2b45', '#7a1f22', '#3f4a52', '#d8d2c2', '#5b6770', '#e8e8e4', '#2a2d33'];
  const cars = [];
  for (const z of ST) for (const lane of [-6.6, -2.2, 2.2, 6.6]) for (let x = -360; x < 360; x += 5.6 + R() * 2.4) cars.push({ axis: 'x', x, z: z + lane, dir: lane > 0 ? 1 : -1, ph: R() * 10 });
  for (const x of AV) for (const lane of [-6.6, -2.2, 2.2, 6.6]) for (let z = -360; z < 360; z += 5.6 + R() * 2.4) {
    if (ST.some(s => Math.abs(z - s) < 10)) continue;
    cars.push({ axis: 'z', x: x + lane, z, dir: lane > 0 ? 1 : -1, ph: R() * 10 });
  }
  // soft, rounded car bodies (a pebble body and a domed glasshouse), no hard edges
  const lower = new RoundedBoxGeometry(4.4, .8, 1.86, 4, .36); lower.translate(0, .55, 0);
  const upper = new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2); upper.scale(1.35, .62, .8); upper.translate(-.25, .9, 0);
  const geo = BufferGeometryUtils.mergeGeometries([lower, upper].map(g => g.index ? g.toNonIndexed() : g));
  const im = new THREE.InstancedMesh(geo, new THREE.MeshPhysicalMaterial({ roughness: .32, metalness: .35, clearcoat: .7 }), cars.length);
  const C = new THREE.Color(); cars.forEach((c, i) => im.setColorAt(i, C.set(CC[Math.floor(R() * CC.length)])));
  im.castShadow = true; im.receiveShadow = true; scene.add(im);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0);
  function update(wt) {   // stop-and-go crawl: a few metres a minute
    cars.forEach((c, i) => {
      const crawl = Math.max(0, Math.sin(wt * .05 + c.ph)) * 1.5 + wt * .02;
      if (c.axis === 'x') { V.set(c.x + c.dir * crawl % 5, 0, c.z); Q.setFromAxisAngle(Y, c.dir > 0 ? 0 : Math.PI); }
      else { V.set(c.x, 0, c.z + c.dir * crawl % 5); Q.setFromAxisAngle(Y, Math.PI / 2); }
      M.compose(V, Q, S1); im.setMatrixAt(i, M);
    });
    im.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { im, update };
}

// —— signs: canvas textures (STOP octagon, SLOW DOWN triangle, the new TOO HIGH shield-hexagon) ——
export function signTexture(kind, lit = 1) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 640; const x = c.getContext('2d');
  x.clearRect(0, 0, 512, 640); x.lineJoin = 'round';
  const poly = (pts) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); };
  if (kind === 'stop') {
    const P = []; for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; P.push([256 + Math.cos(a) * 236, 300 + Math.sin(a) * 236]); }
    poly(P); x.fillStyle = '#d7262b'; x.fill(); x.lineWidth = 18; x.strokeStyle = '#fff'; x.stroke();
    x.fillStyle = '#fff'; x.font = '900 138px Overpass'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('STOP', 256, 312);
  } else if (kind === 'slow') {
    poly([[256, 40], [492, 470], [20, 470]]); x.fillStyle = '#f5a623'; x.fill(); x.lineWidth = 20; x.strokeStyle = '#fff'; x.stroke();
    x.strokeStyle = '#1d1d1f'; x.lineWidth = 26; x.lineCap = 'round'; poly([[176, 210], [256, 290], [336, 210]]); x.stroke(); x.beginPath(); x.moveTo(176, 290); x.lineTo(256, 370); x.lineTo(336, 290); x.stroke();
    x.fillStyle = '#fff'; x.font = '900 70px Overpass'; x.textAlign = 'center'; x.fillText('SLOW', 256, 560); x.fillText('DOWN', 256, 625);
  } else {
    // TOO HIGH — new design: a blue-violet shield-hexagon, an arrow striking a ceiling bar, a MAX 150 m plate
    const P = [[256, 20], [470, 110], [470, 380], [256, 500], [42, 380], [42, 110]];
    const gr = x.createLinearGradient(0, 20, 0, 500); gr.addColorStop(0, '#6a4cf0'); gr.addColorStop(1, '#2d47d8');
    poly(P); x.fillStyle = gr; x.fill(); x.lineWidth = 18; x.strokeStyle = '#fff'; x.stroke();
    x.fillStyle = '#fff'; x.fillRect(136, 112, 240, 22);               // the ceiling bar
    x.beginPath(); x.moveTo(256, 150); x.lineTo(206, 214); x.lineTo(238, 214); x.lineTo(238, 300); x.lineTo(274, 300); x.lineTo(274, 214); x.lineTo(306, 214); x.closePath(); x.fill();   // arrow hitting it
    x.lineWidth = 10; x.lineCap = 'round'; x.strokeStyle = '#fff';
    for (const s of [-1, 1]) { x.beginPath(); x.moveTo(256 + s * 74, 156); x.lineTo(256 + s * 104, 186); x.stroke(); x.beginPath(); x.moveTo(256 + s * 132, 150); x.lineTo(256 + s * 160, 160); x.stroke(); }
    x.font = '900 82px Overpass'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText('TOO HIGH', 256, 400);
    x.fillStyle = '#fff'; x.beginPath(); x.roundRect(106, 520, 300, 96, 16); x.fill();
    x.fillStyle = '#2d2f8f'; x.font = '800 64px Overpass'; x.fillText('MAX 150 m', 256, 590);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

// A sign panel with its signal bar (three lamps) mounted on a tower face (facing +z)
export function makeSignal(kind) {
  const g = new THREE.Group();
  const tex = signTexture(kind);
  const mat = new THREE.MeshStandardMaterial({ map: tex, transparent: true, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .35, roughness: .5, alphaTest: .05 });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), mat); panel.position.set(0, 0, .5); g.add(panel);
  const bar = new THREE.Mesh(new RoundedBoxGeometry(2, 7, 1, 4, .45), new THREE.MeshStandardMaterial({ color: '#23262c', roughness: .4, metalness: .4 })); bar.position.set(6, 0, .5); g.add(bar);
  const lamps = ['#ff3b30', '#ffb300', '#2bd96b'].map((c, i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(.7, 20), new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); m.position.set(6, 2.2 - i * 2.2, 1.02); g.add(m); return m; });
  g.userData = { panel, mat, lamps, kind };
  return g;
}
