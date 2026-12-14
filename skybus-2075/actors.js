// Skybus, the fleet, riders, birds, the fold-out sky station and the cabin interior set
import * as THREE from 'three';
import { clamp, lerp, ss, eio, eo, hash } from '/core/lib.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { grimeMat } from './mats.js';
import { mergeGeometries as mergeG } from 'three/addons/utils/BufferGeometryUtils.js';

// every block is a soft rounded block: no hard box edges anywhere
const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r ?? Infinity, Math.min(w, h, d) * .48));


// —— Skybus livery: one shader on the hull (window band, teal stripe, solar roof cells, door seams) ——
export const LIV = { shimmer: { value: 0 }, sunX: { value: 0 } };
function liveryMaterial(o = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#f6f7f5', roughness: .28, metalness: .05, clearcoat: .8, clearcoatRoughness: .15 });
  m.onBeforeCompile = sh => {
    sh.uniforms.uShim = LIV.shimmer; sh.uniforms.uSunX = LIV.sunX;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform float uShim, uSunX; float gGlass = 0., gSolar = 0.;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fw = fwidth(vP.y) * 1.2;
        float band = smoothstep(.12 - fw, .12 + fw, vP.y) * (1. - smoothstep(1.05 - fw, 1.05 + fw, vP.y)) * step(abs(vP.x), 5.6);
        float shield = step(4.9, vP.x) * smoothstep(-.35, -.2, vP.y) * (1. - smoothstep(1.2, 1.3, vP.y));
        gGlass = max(band, shield);
        float stripe = smoothstep(-.62 - fw, -.62 + fw, vP.y) * (1. - smoothstep(-.32 - fw, -.32 + fw, vP.y));
        gSolar = step(1.48, vP.y) * step(abs(vP.x), 4.6);
        vec2 cell = fract(vec2(vP.x / .55, vP.z / .55));
        float grid = step(.06, cell.x) * step(.06, cell.y);
        vec3 solar = mix(vec3(.08, .1, .16), vec3(.12, .2, .42), grid) + vec3(.5, .7, 1.) * uShim * pow(max(0., 1. - abs(vP.x - uSunX) * .6), 3.) * grid;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .82, .78), stripe);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.04, .06, .08), gGlass);
        diffuseColor.rgb = mix(diffuseColor.rgb, solar, gSolar);
        float seam = (step(abs(abs(vP.x) - .95), .025) * step(vP.y, 1.1) * step(-1.6, vP.y)) * step(vP.z, -1.); diffuseColor.rgb *= 1. - seam * .7;`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .06, max(gGlass, gSolar));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .5, max(gGlass, gSolar * .6));');
  };
  return m;
}
const hullGeo = (() => { const g = new THREE.CapsuleGeometry(1.8, 8.4, 10, 28); g.rotateZ(Math.PI / 2); g.translate(0, 1.55, 0); return g; })();
// local y is measured from the hull centre in the shader (geometry is translated afterwards), so keep a centred copy for the shader
const hullGeoShader = (() => { const g = new THREE.CapsuleGeometry(1.8, 8.4, 10, 28); g.rotateZ(Math.PI / 2); return g; })();
const ductGeo = (() => { const g = new THREE.CylinderGeometry(1.08, 1.08, .42, 40, 1, true); const t = new THREE.TorusGeometry(1.08, .06, 8, 40); t.rotateX(Math.PI / 2); t.translate(0, .21, 0); const t2 = t.clone(); t2.translate(0, -.42, 0); return mergeG([g, t, t2]); })();
const discGeo = (() => { const g = new THREE.CircleGeometry(.95, 24); g.rotateX(-Math.PI / 2); return g; })();
const DUCTS = [[4.3, 2.9], [4.3, -2.9], [-4.3, 2.9], [-4.3, -2.9]];
const ductMat = new THREE.MeshStandardMaterial({ color: '#d9dde0', roughness: .3, metalness: .55, side: THREE.DoubleSide });
const discMat = new THREE.MeshBasicMaterial({ color: '#30363c', transparent: true, opacity: .35, depthWrite: false });
const strutMat = new THREE.MeshStandardMaterial({ color: '#c8cdd2', roughness: .35, metalness: .5 });

function numberTex(n) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#16c7bd'; x.beginPath(); x.arc(128, 128, 120, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = '900 150px Overpass'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 128, 140);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// A detailed Skybus (group origin = cabin floor level under the hull centre; +x = front; door on −z)
export function makeBus(num = 7) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(hullGeoShader, liveryMaterial()); body.position.y = 1.55; body.castShadow = true; body.receiveShadow = true; g.add(body);
  const ducts = [], discs = [];
  for (const [x, z] of DUCTS) {
    const d = new THREE.Mesh(ductGeo, ductMat); d.position.set(x, 2.6, z); d.castShadow = true; g.add(d); ducts.push(d);
    const s = new THREE.Mesh(discGeo, discMat); s.position.set(x, 2.6, z); g.add(s); discs.push(s);
    const st = new THREE.Mesh(RB(.4, .25, Math.abs(z) - 1.2), strutMat); st.position.set(x, 2.6, z / 2 + Math.sign(z) * .3); g.add(st);
  }
  for (const [x, z] of DUCTS) { const hub = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .2, 16), strutMat); hub.position.set(x, 2.6, z); g.add(hub);
    for (let k = 0; k < 5; k++) { const bl = new THREE.Mesh(RB(.9, .02, .16), new THREE.MeshStandardMaterial({ color: '#2b3036', roughness: .4, metalness: .5 })); bl.position.set(x, 2.6, z); bl.rotation.y = k * 1.2566; bl.geometry.translate(.5, 0, 0); g.add(bl); } }
  const lamp = new THREE.Mesh(RB(.06, .07, 1.6), new THREE.MeshBasicMaterial({ color: '#f4fbff', toneMapped: false })); lamp.position.set(6.02, .95, 0); g.add(lamp);
  const belly = new THREE.Mesh(new RoundedBoxGeometry(9.5, .3, 2.6, 2, .12), new THREE.MeshStandardMaterial({ color: '#8e979e', roughness: .4, metalness: .6 })); belly.position.set(0, -.12, 0); g.add(belly);
  const nm = new THREE.MeshBasicMaterial({ map: numberTex(num), transparent: true, toneMapped: false });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CircleGeometry(.42, 24), nm); p.position.set(3.6, .3, s * 1.79); p.rotation.y = s > 0 ? 0 : Math.PI; g.add(p); }
  // door opening (dark) on the −z side, grows with doorOpen
  const dsh = new THREE.Shape(); { const w = .9, h = 1.15, r = .42; dsh.moveTo(-w + r, -h); dsh.lineTo(w - r, -h); dsh.quadraticCurveTo(w, -h, w, -h + r); dsh.lineTo(w, h - r); dsh.quadraticCurveTo(w, h, w - r, h); dsh.lineTo(-w + r, h); dsh.quadraticCurveTo(-w, h, -w, h - r); dsh.lineTo(-w, -h + r); dsh.quadraticCurveTo(-w, -h, -w + r, -h); }
  const door = new THREE.Mesh(new THREE.ShapeGeometry(dsh, 10), new THREE.MeshStandardMaterial({ color: '#27333a', roughness: .5, emissive: '#d6ecff', emissiveIntensity: .14, side: THREE.DoubleSide }));
  door.position.set(0, 1.2, -1.805); door.rotation.y = Math.PI; door.scale.x = .001; g.add(door);
  // the folding ramp: two hinged segments under the door sill
  const rampMat = new THREE.MeshStandardMaterial({ color: '#dfe4e6', roughness: .5, metalness: .4 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: '#19d3c5', toneMapped: false });
  const r1 = new THREE.Group(), r2 = new THREE.Group();
  const mkSeg = (grp) => { const s = new THREE.Mesh(RB(1.7, .08, 1.75), rampMat); s.position.z = -.875; s.castShadow = true; grp.add(s);
    for (const e of [-1, 1]) { const l = new THREE.Mesh(RB(.06, .02, 1.7), stripeMat); l.position.set(e * .82, .05, -.875); grp.add(l); } return s; };
  mkSeg(r1); mkSeg(r2); r2.position.z = -1.75; r1.add(r2);
  r1.position.set(0, .3, -1.7); r1.visible = false; g.add(r1);
  // safety bubble
  const bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), bubbleMat()); bubble.scale.set(11, 5.2, 7.5); bubble.position.y = 1.6; bubble.visible = false; bubble.renderOrder = 5; g.add(bubble);
  g.userData = { body, ducts, discs, door, r1, r2, bubble, num };
  return g;
}
export function bubbleMat() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: 1 }, uHit: { value: 0 }, uCol: { value: new THREE.Color('#38c8ff') } },
    vertexShader: `varying vec3 vN, vV, vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN, vV, vP; uniform float uA, uHit; uniform vec3 uCol;
      void main(){ float f = pow(1. - abs(dot(vN, vV)), 2.2); float hex = step(.92, max(abs(sin(vP.x*14.)), abs(sin(vP.y*14.+vP.z*14.))));
        float a = (f * .75 + .06 + hex * .08 + uHit * (.25 + .4 * f)) * uA; gl_FragColor = vec4(uCol * (1. + uHit), a); }` });
}
export function setRamp(bus, unfold, width = 1) {   // unfold 0 = stowed, 1 = laid out
  const { r1, r2 } = bus.userData; r1.visible = unfold > .01;
  const a = clamp(unfold * 2), b = clamp(unfold * 2 - 1);
  r1.rotation.x = lerp(-Math.PI / 2, -.17, eio(a));      // swings down from upright
  r2.rotation.x = lerp(-Math.PI + .02, .0, eio(b)) * (a < 1 ? 1 : 1);   // second leaf unfolds
  r2.visible = unfold > .02;
  r1.scale.x = width;
}
export function spinRotors(bus, t, speed = 1) { bus.userData.discs.forEach((d, i) => { d.rotation.y = t * 40 * speed + i; d.material.opacity = .2 + .2 * speed; }); }

// —— the background fleet: instanced hulls and ducts ——
export function makeFleet(scene, N = 160) {
  const body = new THREE.InstancedMesh(hullGeoShader, liveryMaterial(), N);
  const duct = new THREE.InstancedMesh(ductGeo, ductMat, N * 4);
  body.castShadow = true; duct.castShadow = true; body.count = 0; duct.count = 0;
  scene.add(body, duct);
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), E = new THREE.Euler();
  function set(list) {   // list: [{x,y,z,yaw,bank}]
    let i = 0;
    for (const b of list) { if (i >= N) break;
      E.set(b.bank || 0, b.yaw, 0, 'YXZ'); Q.setFromEuler(E);
      M.compose(P.set(b.x, b.y + 1.55, b.z), Q, S); body.setMatrixAt(i, M);
      DUCTS.forEach(([dx, dz], k) => { M2.compose(P.set(dx, 2.6 - 1.55, dz), new THREE.Quaternion(), S); duct.setMatrixAt(i * 4 + k, M.clone().multiply(M2)); });
      i++; }
    body.count = i; duct.count = i * 4; body.instanceMatrix.needsUpdate = true; duct.instanceMatrix.needsUpdate = true;
  }
  return { body, duct, set };
}

// —— riders: model-railway figures, oversized for close-ups ——
const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 12);
export function makePerson(o = {}) {
  const g = new THREE.Group(), s = o.scale || 1.1;
  const fab = (c, sh = .5) => new THREE.MeshPhysicalMaterial({ color: c, roughness: .85, sheen: sh, sheenRoughness: .7, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), .3) });
  const shirt = fab(o.shirt || '#3b4f6b'), pants = fab(o.pants || '#2a2d33', .3), under = fab(o.under || '#e8e4dc', .3);
  const skin = new THREE.MeshPhysicalMaterial({ color: o.skin || '#c98d6a', roughness: .5, sheen: .35, sheenColor: new THREE.Color('#ffd8c0') });
  const hairM = new THREE.MeshPhysicalMaterial({ color: o.hair || '#2b1d16', roughness: .55, sheen: .8, sheenColor: new THREE.Color(o.hair || '#2b1d16').lerp(new THREE.Color('#ffffff'), .25) });
  const shoeM = new THREE.MeshStandardMaterial({ color: o.shoes || '#1d1e20', roughness: .45 });
  const dark = new THREE.MeshStandardMaterial({ color: '#141416', roughness: .3 });
  const root = new THREE.Group(); root.scale.setScalar(s); g.add(root);
  const lathe = (pts, m, seg = 28) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);
  // jacket over a shirt: two lathe shells, flattened front-to-back; open jacket front shows the shirt
  const torso = lathe([[0, .88], [.155, .9], [.17, .98], [.152, 1.1], [.17, 1.28], [.2, 1.39], [.2, 1.43], [.14, 1.48], [.07, 1.5], [0, 1.5]], shirt);
  torso.scale.set(1, 1, .6); torso.rotation.y = Math.PI / 2; root.add(torso);
  const placket = new THREE.Mesh(RB(.012, .42, .07), under); placket.position.set(.1, 1.24, 0); root.add(placket);
  const collar = lathe([[.07, 1.47], [.085, 1.5], [.075, 1.53]], shirt, 20); collar.scale.set(1, 1, .9); root.add(collar);
  const hips = new THREE.Mesh(new THREE.SphereGeometry(.155, 20, 12), pants); hips.scale.set(.75, .52, 1.05); hips.position.y = .93; root.add(hips);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(.042, .048, .1, 14), skin); neck.position.y = 1.55; root.add(neck);
  // head: skull, jaw, nose, ears, eyes, brows, hair
  const head = new THREE.Group(); head.position.y = 1.61; root.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.098, 28, 20), skin); skull.scale.set(1.08, 1.17, .9); skull.position.y = .06; head.add(skull);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(.07, 20, 14), skin); jaw.scale.set(1.05, .9, 1.05); jaw.position.set(.02, -.005, 0); head.add(jaw);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(.016, .045, 10), skin); nose.rotation.z = -Math.PI / 2 - .25; nose.position.set(.104, .045, 0); head.add(nose);
  for (const z of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), skin); ear.scale.set(.6, 1.2, .4); ear.position.set(-.005, .05, z * .089); head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.0105, 10, 8), dark); eye.position.set(.088, .075, z * .033); head.add(eye);
    const brow = new THREE.Mesh(RB(.008, .008, .032), hairM); brow.position.set(.094, .1, z * .034); brow.rotation.x = z * .12; head.add(brow);
  }
  const mouth = new THREE.Mesh(RB(.005, .006, .034), new THREE.MeshStandardMaterial({ color: '#7a3e34', roughness: .6 })); mouth.position.set(.094, .005, 0); head.add(mouth);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.106, 28, 16, 0, 6.3, 0, o.long ? 1.9 : 1.35), hairM); hair.scale.set(1.12, 1.16, .98); hair.position.set(-.014, .078, 0); hair.rotation.z = .42; head.add(hair);
  if (o.long) { const back = new THREE.Mesh(new THREE.CapsuleGeometry(.062, .16, 6, 12), hairM); back.position.set(-.07, -.03, 0); back.scale.set(.7, 1, 1.25); head.add(back); }
  if (o.beard) { const b = new THREE.Mesh(new THREE.SphereGeometry(.068, 16, 10, 0, 6.3, 1.2, 1.9), hairM); b.position.set(.025, .0, 0); head.add(b); }
  // limbs: upper + lower segments with knees and elbows
  const seg2 = (r0, r1, r2, l0, l1, m, endM) => {
    const top = new THREE.Group(), mid = new THREE.Group();
    const a = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, l0, 14), m); a.position.y = -l0 / 2; top.add(a);
    top.add(new THREE.Mesh(new THREE.SphereGeometry(r0, 14, 10), m));
    mid.position.y = -l0; top.add(mid); mid.add(new THREE.Mesh(new THREE.SphereGeometry(r1, 12, 8), m));
    const b = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, l1, 14), endM || m); b.position.y = -l1 / 2; mid.add(b);
    a.castShadow = b.castShadow = true; return { top, mid };
  };
  const mkLeg = z => { const L = seg2(.078, .058, .045, .44, .42, pants); L.top.position.set(0, .9, z); root.add(L.top);
    const sh = new THREE.Mesh(new RoundedBoxGeometry(.26, .08, .1, 3, .035), shoeM); sh.position.set(.055, -.44, 0); L.mid.add(sh); return L; };
  const mkArm = z => { const A = seg2(.05, .04, .033, .29, .27, shirt); A.top.position.set(0, 1.42, z); root.add(A.top);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, .03, 12), under); cuff.position.y = -.25; A.mid.add(cuff);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(.04, 12, 10), skin); hd.scale.set(.75, 1.2, .5); hd.position.y = -.32; A.mid.add(hd); A.hand = hd; return A; };
  const legL = mkLeg(.085), legR = mkLeg(-.085), armL = mkArm(.21), armR = mkArm(-.21);
  [torso, skull, jaw, hips, hair].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
  if (o.cane) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, .82), new THREE.MeshStandardMaterial({ color: '#4a2f1d', roughness: .45 })); c.position.set(.04, -.72, 0); armR.mid.add(c); }
  if (o.bag) { const b = new THREE.Mesh(new RoundedBoxGeometry(.3, .24, .1, 3, .03), new THREE.MeshStandardMaterial({ color: o.bag, roughness: .5 })); b.position.set(0, -.45, .06); armL.mid.add(b); }
  g.userData = { root, torso, head, legL: legL.top, legR: legR.top, kneeL: legL.mid, kneeR: legR.mid, armL: armL.top, armR: armR.top, elbL: armL.mid, elbR: armR.mid, s };
  return g;
}
export function pose(p, { walk = 0, phase = 0, sit = 0, wave = 0, lookY = 0 }) {   // walk 0..1 amplitude, phase in cycles; figure faces +x
  const u = p.userData, ph = phase * Math.PI * 2, a = Math.sin(ph) * .5 * walk;
  // hips swing, knees bend on the passing leg; sitting folds hip 90° and knee −90°
  u.legL.rotation.z = a * (1 - sit) + sit * 1.5; u.legR.rotation.z = -a * (1 - sit) + sit * 1.5;
  u.kneeL.rotation.z = -(Math.max(0, -Math.cos(ph)) * .8 * walk) * (1 - sit) - sit * 1.55;
  u.kneeR.rotation.z = -(Math.max(0, Math.cos(ph)) * .8 * walk) * (1 - sit) - sit * 1.55;
  u.armL.rotation.z = -a * .7 + sit * .35; u.armR.rotation.z = a * .7 + sit * .35 + wave * 2.4;
  u.elbL.rotation.z = .25 + sit * .9 + Math.max(0, a) * .4; u.elbR.rotation.z = .25 + sit * .9 + Math.max(0, -a) * .4 + wave * .6;
  u.armL.rotation.x = .07; u.armR.rotation.x = -.07;
  u.root.position.y = Math.abs(Math.cos(ph)) * .025 * walk - sit * .45;
  u.torso.rotation.z = 0; u.root.rotation.y = Math.sin(ph) * .05 * walk;
  u.head.rotation.y = lookY; u.head.rotation.z = -.04;
}
export function makeWheelchair(person) {
  const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: '#30343a', roughness: .4, metalness: .6 });
  const seat = new THREE.Mesh(RB(.6, .08, .55), m); seat.position.y = .62; g.add(seat);
  const back = new THREE.Mesh(RB(.08, .6, .55), m); back.position.set(-.3, .92, 0); g.add(back);
  const wheels = [];
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.38, .035, 8, 28), m); w.position.set(-.05, .4, s * .33); g.add(w); wheels.push(w);
    const sw = new THREE.Mesh(new THREE.TorusGeometry(.09, .03, 6, 12), m); sw.position.set(.32, .1, s * .22); g.add(sw); }
  person.position.set(-.05, .0, 0); pose(person, { sit: 1 }); person.userData.root.position.y = -.25; g.add(person);
  g.scale.setScalar(1.1); g.userData = { wheels }; return g;
}
export function makeStroller() {
  const g = new THREE.Group(); const m = new THREE.MeshPhysicalMaterial({ color: '#7d8f9a', roughness: .8, sheen: .5 }), f = new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: .4, metalness: .5 });
  const bas = new THREE.Mesh(RB(.7, .32, .45), m); bas.position.y = .55; g.add(bas);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 8, 0, 6.3, 0, 1.6), m); hood.position.set(-.18, .7, 0); hood.rotation.z = .5; g.add(hood);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, .7), f); handle.position.set(-.55, .82, 0); handle.rotation.z = .9; g.add(handle);
  const wheels = []; for (const x of [-.25, .25]) for (const z of [-.2, .2]) { const w = new THREE.Mesh(new THREE.TorusGeometry(.1, .018, 8, 18), f); w.position.set(x, .12, z); g.add(w); wheels.push(w); }
  g.scale.setScalar(1.1); g.userData = { wheels }; return g;
}
export function makeBird(seed) {
  const g = new THREE.Group(); const c = ['#6f6a64', '#8a7a68', '#5b5f66'][seed % 3];
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: .8 });
  const b = new THREE.Mesh(new THREE.SphereGeometry(.09, 12, 8), m); b.scale.set(1.5, 1, 1); b.position.y = .1; g.add(b);
  const h = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), m); h.position.set(.11, .19, 0); g.add(h);
  const k = new THREE.Mesh(new THREE.ConeGeometry(.015, .05, 6), new THREE.MeshStandardMaterial({ color: '#e0a020' })); k.rotation.z = -Math.PI / 2; k.position.set(.17, .19, 0); g.add(k);
  const t = new THREE.Mesh(RB(.12, .02, .06), m); t.position.set(-.15, .12, 0); t.rotation.z = .3; g.add(t);
  g.userData = { h, seed }; g.scale.setScalar(1.6); return g;
}

// —— canvas helpers (boards, screens, holograms) ——
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.userData = { c, x, draw, last: null };
  t.redraw = (...a) => { const k = JSON.stringify(a); if (k === t.userData.last) return; t.userData.last = k; x.clearRect(0, 0, w, h); draw(x, w, h, ...a); t.needsUpdate = true; };
  t.redraw(); return t;
}

// —— the fold-out sky station (hinge on the tower face) ——
export function makeStation(D) {
  const hinge = new THREE.Group(); hinge.position.set(0, D.y, D.z0);
  const w = D.x1 - D.x0, d = D.z1 - D.z0, cx = (D.x0 + D.x1) / 2;
  hinge.position.x = cx;
  const deckM = new THREE.MeshStandardMaterial({ color: '#eceae5', roughness: .6 });
  const deck = new THREE.Mesh(RB(w, .5, d), deckM); deck.position.set(0, -.25, d / 2); deck.castShadow = deck.receiveShadow = true; hinge.add(deck);
  const edge = new THREE.Mesh(RB(w, .06, .25), new THREE.MeshBasicMaterial({ color: '#19d3c5', toneMapped: false })); edge.position.set(0, .03, d - .2); hinge.add(edge);
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#cfe9f0', roughness: .05, transmission: 0, transparent: true, opacity: .28, metalness: .1, depthWrite: false });
  const railM = new THREE.MeshStandardMaterial({ color: '#bfc6cc', roughness: .3, metalness: .7 });
  const addRail = (x0, x1, z0, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); const p = new THREE.Mesh(RB(Math.max(L, .05), 1.1, .04), glassM); p.position.set((x0 + x1) / 2, .55, (z0 + z1) / 2); p.rotation.y = -Math.atan2(z1 - z0, x1 - x0); hinge.add(p);
    const r = new THREE.Mesh(RB(Math.max(L, .06), .06, .08), railM); r.position.set((x0 + x1) / 2, 1.12, (z0 + z1) / 2); r.rotation.y = p.rotation.y; hinge.add(r); return r; };
  const rx = STOP_REL(D);
  addRail(-w / 2, -w / 2, .2, d); addRail(w / 2, w / 2, .2, d);
  addRail(-w / 2, rx - 1.6, d - .05, d - .05); addRail(rx + 1.6, w / 2, d - .05, d - .05);
  const railFront = addRail(rx + 1.6, w / 2, d - .05, d - .05);   // a perch for the birds
  // canopy (posts + glass roof); the weather shield slides out from it
  for (const x of [-w / 2 + .5, w / 2 - .5]) { const p = new THREE.Mesh(RB(.15, 3.6, .15), railM); p.position.set(x, 1.8, .6); hinge.add(p); }
  const roof = new THREE.Mesh(RB(w, .08, d * .75), new THREE.MeshPhysicalMaterial({ color: '#d9f2f5', roughness: .1, transparent: true, opacity: .45, depthWrite: false })); roof.position.set(0, 3.6, d * .375); hinge.add(roof);
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 3.8, 24, 1, true, 0, Math.PI), new THREE.MeshPhysicalMaterial({ color: '#bdf3f0', roughness: .05, transparent: true, opacity: .5, emissive: '#19d3c5', emissiveIntensity: .25, side: THREE.DoubleSide, depthWrite: false }));
  shield.rotation.z = Math.PI / 2; shield.position.set(rx, 1.4, d); shield.scale.set(1, 1, .001); hinge.add(shield);
  // face ID arch over the boarding gap
  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.5, .09, 10, 40, Math.PI), new THREE.MeshStandardMaterial({ color: '#e9eef0', emissive: '#19d3c5', emissiveIntensity: .8, roughness: .3, metalness: .5 }));
  arch.position.set(rx, 0, d - .4); hinge.add(arch);
  const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(3, 2.6), new THREE.MeshBasicMaterial({ color: '#28f0d8', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
  scanPlane.position.set(rx, 1.3, d - .4); hinge.add(scanPlane);
  // arrival board: countdown + crowd meter
  const board = canvasTex(640, 400, drawBoard);
  const post = new THREE.Mesh(RB(.12, 2.4, .12), railM); post.position.set(rx - 4.2, 1.2, d - 1.2); hinge.add(post);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.5), new THREE.MeshBasicMaterial({ map: board, toneMapped: false })); scr.position.set(rx - 4.2, 2.6, d - 1.2); scr.rotation.y = .9; hinge.add(scr);
  const scrB = new THREE.Mesh(RB(2.5, 1.6, .08), new THREE.MeshStandardMaterial({ color: '#22262c', roughness: .3 })); scrB.position.copy(scr.position); scrB.rotation.y = .9; scrB.translateZ(-.05); hinge.add(scrB);
  hinge.userData = { deck, shield, arch, scanPlane, board, railFront, rx, d, w };
  return hinge;
}
const STOP_REL = D => 38 - (D.x0 + D.x1) / 2;

function drawBoard(x, w, h, secs = 6, fill = [.3, .8, .55], arrived = 0) {
  x.fillStyle = '#0e1720'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#19d3c5'; x.fillRect(0, 0, w, 10);
  x.fillStyle = '#fff'; x.font = '800 54px Overpass'; x.textBaseline = 'alphabetic';
  x.fillText('SKYBUS 7', 28, 78); x.font = '600 30px Overpass'; x.fillStyle = '#9fb3c8'; x.fillText('→ GARDEN QUARTER', 28, 118);
  x.textAlign = 'right'; x.fillStyle = arrived ? '#2bd96b' : '#ffd166'; x.font = '800 74px "Overpass Mono"';
  x.fillText(arrived ? 'NOW' : `${Math.max(0, Math.ceil(secs))} s`, w - 28, 96); x.textAlign = 'left';
  // progress strip
  const p = clamp(1 - secs / 40); x.fillStyle = '#25313c'; x.fillRect(28, 146, w - 56, 16); x.fillStyle = '#19d3c5'; x.fillRect(28, 146, (w - 56) * p, 16);
  // crowd meter: three upcoming buses
  x.fillStyle = '#9fb3c8'; x.font = '600 28px Overpass'; x.fillText('HOW FULL', 28, 214);
  const lab = ['7 · now', '7 · 3 min', '12 · 5 min'];
  fill.forEach((f, i) => { const y = 238 + i * 52, col = f < .5 ? '#2bd96b' : f < .75 ? '#ffd166' : '#ff5a4f';
    x.fillStyle = '#fff'; x.font = '600 28px Overpass'; x.fillText(lab[i], 28, y + 28);
    x.fillStyle = '#25313c'; x.fillRect(220, y + 6, 300, 26); x.fillStyle = col; x.fillRect(220, y + 6, 300 * f, 26);
    x.fillStyle = col; x.font = '700 26px Overpass'; x.fillText(f < .5 ? 'QUIET' : f < .75 ? 'BUSY' : 'FULL', 532, y + 28); });
}

// —— cabin interior set (inner cabin stays level; the hull ring banks around it) ——
export function makeCabin() {
  const g = new THREE.Group(), hull = new THREE.Group(); g.add(hull);
  const wallM = new THREE.MeshStandardMaterial({ color: '#eceeee', roughness: .45, side: THREE.DoubleSide });
  const floorM = grimeMat({ color: '#6b7177', roughness: .7, grime: .6, scale: 6 });
  const seatM = new THREE.MeshPhysicalMaterial({ color: '#3a4046', roughness: .9, sheen: .6, sheenRoughness: .8, sheenColor: new THREE.Color('#8fa3ad'), emissive: '#000000' });
  const shellM = new THREE.MeshStandardMaterial({ color: '#dfe2e3', roughness: .35, metalness: .2 }), pipeM = new THREE.MeshBasicMaterial({ color: '#2fb9ae' });
  const floor = new THREE.Mesh(RB(12, .1, 3.4), floorM); floor.position.y = -.05; floor.receiveShadow = true; g.add(floor);
  const aisle = new THREE.Mesh(RB(12, .01, .08), new THREE.MeshBasicMaterial({ color: '#19d3c5', toneMapped: false })); aisle.position.set(0, .01, 0); g.add(aisle);
  // hull: ceiling and window posts (banks)
  const ceil = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 12, 32, 1, true, Math.PI * .5 + .55, Math.PI - 1.1), wallM); ceil.rotation.z = Math.PI / 2; ceil.position.y = .9; hull.add(ceil);
  for (let x = -5.5; x <= 5.5; x += 1.375) for (const s of [-1, 1]) { const p = new THREE.Mesh(RB(.16, 1.3, .14), wallM); p.position.set(x, 1.55, s * 1.72); p.rotation.x = -s * .18; hull.add(p); }
  for (const s of [-1, 1]) { const lw = new THREE.Mesh(RB(12, .95, .1), wallM); lw.position.set(0, .48, s * 1.75); hull.add(lw); const top = new THREE.Mesh(RB(12, .12, .3), wallM); top.position.set(0, 2.25, s * 1.55); hull.add(top); }
  const light = new THREE.Mesh(RB(11, .04, .12), new THREE.MeshBasicMaterial({ color: '#dffcf8', toneMapped: false })); light.position.set(0, 2.62, 0); hull.add(light);
  // seats: 2 + 2 rows facing +x
  const seats = [];
  for (let i = 0; i < 4; i++) for (const z of [-1.2, -.6, .6, 1.2]) {
    const s = new THREE.Group(); s.position.set(-3 + i * 1.6, 0, z);
    const sm = seatM.clone();
    const cush = new THREE.Mesh(new RoundedBoxGeometry(.5, .13, .5, 3, .05), sm); cush.position.set(0, .48, 0); s.add(cush);
    const back = new THREE.Mesh(new RoundedBoxGeometry(.11, .74, .5, 3, .05), sm); back.position.set(-.26, .87, 0); back.rotation.z = -.12; s.add(back);
    const shell = new THREE.Mesh(new RoundedBoxGeometry(.05, .8, .52, 2, .02), shellM); shell.position.set(-.33, .87, 0); shell.rotation.z = -.12; s.add(shell);
    const pipe = new THREE.Mesh(RB(.012, .7, .012), pipeM); pipe.position.set(-.2, .87, .245); pipe.rotation.z = -.12; s.add(pipe);
    const head = new THREE.Mesh(new RoundedBoxGeometry(.1, .16, .3, 2, .04), sm); head.position.set(-.31, 1.28, 0); s.add(head);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.025, .03, .42, 10), shellM); leg.position.y = .21; s.add(leg);
    const glow = new THREE.Mesh(RB(.03, .02, .46), new THREE.MeshBasicMaterial({ color: '#19d3c5', transparent: true, opacity: 0, toneMapped: false })); glow.position.set(.26, .43, 0); s.add(glow);
    [cush, back, shell, head].forEach(m => { m.castShadow = true; m.receiveShadow = true; });
    s.userData = { cush, back, glow }; g.add(s); seats.push(s);
  }
  g.userData = { hull, seats, floor };
  return g;
}
