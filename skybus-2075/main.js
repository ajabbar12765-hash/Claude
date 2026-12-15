// SKYBUS — Aerolis 2075. A tilt-shift miniature product film.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { makePost } from './post.js';
import { makeSky } from './sky.js';
import { clamp, seg, lerp, ss, eio, eo, ei, hash, back, spring, monotone } from '/core/lib.js';
import { buildWorld, AV, ST, LANES, LANE_Y_X, laneYZ, HERO, DECK, STOP_X, BUS_Z, LAW, CEIL, makeSignal } from './world.js';
import { makeBus, makeFleet, setRamp, spinRotors, makePerson, pose, makeWheelchair, makeStroller, makeBird, makeStation, makeCabin, canvasTex, LIV, bubbleMat } from './actors.js';
import { SHOTS, DUR, shot, shotAt, VO, T, LINES } from './story.js';

// every block is a soft rounded block: no hard box edges anywhere
const RB = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r ?? Infinity, Math.min(w, h, d) * .48));


const W = 1920, H = 1080, QS = new URLSearchParams(location.search);
await document.fonts.load('800 60px Overpass'); await document.fonts.load('600 40px Overpass'); await document.fonts.load('600 40px "Overpass Mono"'); await document.fonts.load('700 40px "Noto Sans SC"', '欢迎伟');
await document.fonts.load('300 100px Overpass');

const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H);
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.getElementById('stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, W / H, .1, 9000);
const SS = +(QS.get('ss') || 1.5);
const post = makePost(renderer, scene, camera, W, H, { ssaa: SS, msaa: 4, ao: !QS.has('noao'), aoRadius: 2.2, aoThickness: 2.5, aoScale: 1.3, aoAmt: .7 });
post.bloom.strength = .25; post.bloom.threshold = 1.05; post.bloom.radius = .5;
const G = post.grade.uniforms; G.amt.value = .22; G.sat.value = 1.3; G.contrast.value = .12; G.warm.value = .2; G.lift.value = .025; G.expo.value = 1.05;   // bright, clean animated-feature grade

const world = buildWorld(scene);
const sky = makeSky(scene, renderer);
sky.sun.shadow.mapSize.set(2048, 2048);
const fleet = makeFleet(scene, 220);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// —— hero actors ——
const bus7 = makeBus(7); scene.add(bus7);
const bus12 = makeBus(12); scene.add(bus12);
const bus21 = makeBus(21); scene.add(bus21);
const busB = makeBus(4); scene.add(busB);          // the bus behind, in the safety-bubble shot
const station = makeStation(DECK); scene.add(station);
const SD = station.userData;
const maya = makePerson({ shirt: '#b5523f', pants: '#2b3445', skin: '#b9825e', hair: '#1d140f', bag: '#c99a3a', long: true });
const luis = makePerson({ shirt: '#4d6650', pants: '#3a3f47', skin: '#d6a07c', hair: '#3a2618' });
const ana = makePerson({ long: true, shirt: '#6a5070', pants: '#2a2d33', skin: '#8d5b3e', hair: '#120c09' });
const wei = makePerson({ shirt: '#8a7f6e', pants: '#4a525c', skin: '#e0b48f', hair: '#cfccc6', cane: true, beard: true });
const chair = makeWheelchair(ana), stroller = makeStroller();
const extras = [['#3b4f6b', '#2a2d33'], ['#b59a5a', '#3a3f47'], ['#8a5a6a', '#2b3a55']].map(([s, p], i) => makePerson({ shirt: s, pants: p, skin: ['#c98d6a', '#8d5b3e', '#e0b48f'][i] }));
scene.add(maya, luis, chair, stroller, wei, ...extras);
const birds = [0, 1, 2].map(i => { const b = makeBird(i); scene.add(b); return b; });
// drone that returns the lost bag
const drone = new THREE.Group(); {
  const m = new THREE.MeshStandardMaterial({ color: '#f2f4f5', roughness: .3 }), r = new THREE.MeshStandardMaterial({ color: '#19d3c5', emissive: '#19d3c5', emissiveIntensity: .6 });
  const b = new THREE.Mesh(RB(.5, .14, .5), m); drone.add(b);
  for (const [x, z] of [[.32, .32], [-.32, .32], [.32, -.32], [-.32, -.32]]) { const d = new THREE.Mesh(new THREE.TorusGeometry(.14, .025, 6, 16), r); d.rotation.x = Math.PI / 2; d.position.set(x, .05, z); drone.add(d); }
  const bag = new THREE.Mesh(RB(.35, .28, .12), new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: .6 })); bag.position.y = -.32; drone.add(bag);
  drone.scale.setScalar(1.25); scene.add(drone);
}
// cabin interior set, parked in the sky east of the city with its window side facing the towers
const cabin = makeCabin(); const CAB = V(470, 150, 40); cabin.position.copy(CAB); cabin.rotation.y = -Math.PI / 2; scene.add(cabin);
const CU = cabin.userData;
const cabLight = new THREE.PointLight('#fff6ea', 18, 14, 1.4); cabLight.position.set(0, 2.3, 0); cabin.add(cabLight);
const cMaya = makePerson({ shirt: '#b5523f', pants: '#2b3445', skin: '#b9825e', hair: '#1d140f', long: true }); cabin.add(cMaya);
const cAna = makeWheelchair(makePerson({ long: true, shirt: '#6a5070', pants: '#2a2d33', skin: '#8d5b3e', hair: '#120c09' })); cabin.add(cAna);
const cup = new THREE.Group(); { const c = new THREE.Mesh(new THREE.CylinderGeometry(.06, .05, .14, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#fff', roughness: .3, side: THREE.DoubleSide })); cup.add(c);
  const liq = new THREE.Mesh(new THREE.CircleGeometry(.056, 20), new THREE.MeshStandardMaterial({ color: '#4a2c1a', roughness: .1 })); liq.rotation.x = -Math.PI / 2; liq.position.y = .055; cup.add(liq);
  const tray = new THREE.Mesh(RB(.34, .03, .3), new THREE.MeshStandardMaterial({ color: '#d0d6d9', roughness: .4 })); tray.position.y = -.085; cup.add(tray); }
cabin.add(cup);
const holo = canvasTex(512, 320, drawHolo);
const holoP = new THREE.Mesh(new THREE.PlaneGeometry(.9, .56), new THREE.MeshBasicMaterial({ map: holo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); cabin.add(holoP);
const greetTex = ['Welcome, Maya', 'Bienvenido, Luis', '欢迎, 伟'].map((s, i) => canvasTex(512, 160, (x, w, h, on = 0) => {
  x.fillStyle = '#0e1720'; x.fillRect(0, 0, w, h); x.fillStyle = '#19d3c5'; x.fillRect(0, 0, w, 8);
  x.globalAlpha = on; x.fillStyle = '#fff'; x.font = i === 2 ? '700 64px "Noto Sans SC", Overpass' : '700 58px Overpass'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, w / 2, 92); x.globalAlpha = 1; }));
const greetP = greetTex.map((tx, i) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(.5, .16), new THREE.MeshBasicMaterial({ map: tx, toneMapped: false })); cabin.add(p); return p; });
const bagSeat = new THREE.Mesh(RB(.32, .26, .12), new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: .6, emissive: '#ffb000', emissiveIntensity: 0 })); cabin.add(bagSeat);

// —— law signs on the law tower's south face, west corner; plain signals on other towers ——
const signs = { stop: makeSignal('stop'), slow: makeSignal('slow'), high: makeSignal('high') };
signs.stop.position.set(LAW.x0 + 7, LANE_Y_X + 3, LAW.z1 + .3);
signs.slow.position.set(LAW.x0 + 7, laneYZ(80) + 2, LAW.z1 + .3);
signs.high.position.set(LAW.x0 + 7, CEIL - 1, LAW.z1 + .3);
Object.values(signs).forEach(s => scene.add(s));
const sceneryS = [];
for (const tw of world.towers) { if (tw.h < 100 || hash(tw.x0 * .3 + tw.z0) > .45 || (tw.x0 === LAW.x0)) continue;
  for (const [k, y] of [['stop', LANE_Y_X + 3], ['slow', 120], ['high', CEIL - 1]]) { if (y > tw.h * .74) continue; const s = makeSignal(k); s.scale.setScalar(.8); s.position.set(tw.x0 + 6, y, tw.z1 + .3); scene.add(s); sceneryS.push(s); } }
// TOO HIGH ceiling: a faint violet grid at 150 m around the law tower
const ceilMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 }, uC: { value: V(80, 0, 40) } },
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vW; uniform float uA; uniform vec3 uC; void main(){ vec2 g = abs(fract(vW.xz / 8.) - .5); float l = 1. - smoothstep(.0, .06, min(g.x, g.y)); float r = 1. - smoothstep(30., 110., length(vW.xz - uC.xz)); gl_FragColor = vec4(vec3(.55,.4,1.) * 1.4, (l * .7 + .06) * r * uA); }` });
const ceil = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), ceilMat); ceil.rotation.x = -Math.PI / 2; ceil.position.set(80, CEIL, 40); ceil.renderOrder = 6; scene.add(ceil);
// in-world title on the lane
const titleTex = canvasTex(2048, 256, (x, w, h, n = 0) => { x.font = '800 168px Overpass'; x.textAlign = 'left'; x.textBaseline = 'middle'; const s = 'SKYBUS · AEROLIS 2075'; let px = 60;
  for (let i = 0; i < s.length; i++) { x.fillStyle = i < n ? '#ffffff' : 'rgba(255,255,255,.08)'; x.fillText(s[i], px, 140); px += x.measureText(s[i]).width + 8; } });
const titleP = new THREE.Mesh(new THREE.PlaneGeometry(56, 7), new THREE.MeshBasicMaterial({ map: titleTex, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) }));
titleP.rotation.x = -Math.PI / 2; titleP.position.set(-122, LANE_Y_X + .08, 80); titleP.renderOrder = 4; scene.add(titleP);
// rain: a sun shower around the station
const RN = 4000, rainG = new THREE.BufferGeometry(), rainP = new Float32Array(RN * 6), rainSeed = [];
for (let i = 0; i < RN; i++) rainSeed.push([hash(i * 1.1) * 80 - 2, hash(i * 2.3 + 7), hash(i * 3.7 + 3) * 70 + 40]);
rainG.setAttribute('position', new THREE.BufferAttribute(rainP, 3));
const rain = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: '#e9f4ff', transparent: true, opacity: .55, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);

// —— helpers ——
const proj = (v) => { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H, ok: p.z < 1 && p.z > -1 }; };
const lookAt = (pos, tgt, fov = 30) => { camera.position.copy(pos); camera.fov = fov; camera.up.set(0, 1, 0); camera.lookAt(tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); };
const cabW = (x, y, z) => cabin.localToWorld(V(x, y, z));
const stepT = (t, s) => t;   // smooth, continuous motion (no time-lapse stutter)
// clock (seconds since 06:00) at the start of each shot: morning rush → noon
const C0 = { ground: 6000, rise: 6260, track: 6460, dock: 6640, station: 6700, ramp: 6707, prio: 6713, faceid: 6716, seat: 6724, liftoff: 6728, cabin: 6740, roof: 6760, laws: 8400, toohigh: 8460, bubble: 9800, autoland: 9830, rain: 11400, lostseat: 11420, lostback: 11500, final: 15600, end: 15900 };
const clockAt = (t, s) => C0[s.id] + (t - s.t0) * s.k;
const fmt = c => { const m = Math.floor(c / 60) + 360; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// background fleet: buses along every lane (world time wt)
function fleetAt(wt, hide) {
  const list = [];
  LANES.forEach((L, li) => {
    for (const dir of [1, -1]) {
      const n = 7, sp = L.L / n, v = 17 + (li % 3) * 2;
      for (let k = 0; k < n; k++) {
        const s = ((k * sp + li * 37 + (dir > 0 ? 0 : 50) + dir * v * wt) % L.L + L.L) % L.L - L.L / 2;
        const off = dir * 3.2;
        let p = L.axis === 'x' ? { x: s, y: L.y, z: L.c + off, yaw: dir > 0 ? 0 : Math.PI } : { x: L.c - off, y: L.y, z: s, yaw: dir > 0 ? -Math.PI / 2 : Math.PI / 2 };
        if (hide && hide(p)) continue;
        list.push(p);
      }
    }
  });
  fleet.set(list);
}
const nearStation = p => Math.abs(p.z - 80) < 5 && Math.abs(p.y - LANE_Y_X) < 3 && Math.abs(p.x - STOP_X) < 90;

// hero bus helpers
const BUSY = (kneel = 0) => DECK.y - .3 + lerp(.57, .2, kneel);
function placeBus(b, x, y, z, yaw = 0, bank = 0) { b.position.set(x, y, z); b.rotation.set(0, yaw, 0); b.rotateX(bank); b.visible = true; }
function rampFor(b, unfold, widen = 0) {
  const sill = b.position.y + .3, drop = sill - DECK.y; const ang = Math.asin(clamp(drop / 3.4, -1, 1));
  const u = b.userData; setRamp(b, unfold, lerp(1, 1.55, widen));
  if (unfold > .999) { u.r1.rotation.x = -ang; u.r2.rotation.x = 0; }
  else if (unfold > .5) u.r1.rotation.x = Math.min(u.r1.rotation.x, lerp(Math.PI / 2, -ang, eio(clamp(unfold * 2))) );
}
function doorOpen(b, o) { b.userData.door.scale.x = Math.max(.001, o); }
// deck coordinates (world) for people on the platform
const deckP = (x, z) => V(x, DECK.y, z);
function placePerson(p, pos, yaw, o = {}) { p.position.copy(pos); p.rotation.y = yaw; p.visible = true; pose(p, o); }

// —— the overlay (subtitles, feature badges, time-lapse clock, callouts, end card) ——
const ov = document.getElementById('ov'), g = ov.getContext('2d');
const voDur = id => (window.VOD && window.VOD[id]) || 4;
export const SUBS = VO.map((v, i) => ({ t0: v.t - .05, t1: Math.min(v.t + Math.max(voDur(v.id) + .6, 1.8), VO[i + 1] ? VO[i + 1].t - .12 : DUR), text: v.text }));
window.SUBS = SUBS;
function rr(x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function subtitle(t) {
  const s = SUBS.find(s => t >= s.t0 && t < s.t1); if (!s) return null;
  const a = Math.min(seg(t, s.t0, s.t0 + .15), 1 - seg(t, s.t1 - .15, s.t1));
  const lines = s.text.split('\n'); g.font = '600 38px Overpass';
  const w = Math.max(...lines.map(l => g.measureText(l).width)) + 64, h = 30 + lines.length * 48, x = (W - w) / 2, y = H - 92 - h;
  g.globalAlpha = a * .9; g.fillStyle = '#0f2233'; rr(x, y, w, h, 14); g.fill();
  g.globalAlpha = a; g.fillStyle = '#19d3c5'; rr(x + 18, y, w - 36, 5, 3); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; lines.forEach((l, i) => g.fillText(l, W / 2, y + 56 + i * 48));
  g.globalAlpha = 1; return s;
}
let featNo = {}; { let n = 0; for (const s of SHOTS) if (s.badge && !Object.values(featNo).includes(s.badge)) { n++; featNo[s.id] = s.badge; } }
function badge(t, s) {
  if (!s.badge) return null; const a = seg(t, s.t0 + .1, s.t0 + .45) * (1 - seg(t, s.t1 - .2, s.t1));
  g.save(); g.globalAlpha = a; g.font = '700 22px "Overpass Mono"'; const txt = s.badge, w = g.measureText(txt).width + 52;
  const x = 64 - (1 - eo(seg(t, s.t0 + .1, s.t0 + .5))) * 30, y = 58;
  g.fillStyle = 'rgba(15,34,51,.82)'; rr(x, y, w, 46, 8); g.fill(); g.fillStyle = '#19d3c5'; g.fillRect(x, y, 6, 46);
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(txt, x + 26, y + 24); g.restore();
  return { text: txt, x0: x, y0: y, x1: x + w, y1: y + 46 };
}
function clockHud(t, s) {
  if (s.id === 'end') return; const c = clockAt(t, s), k = s.k;
  g.save(); g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(15,34,51,.7)'; rr(W - 330, 56, 266, 82, 10); g.fill();
  g.fillStyle = '#fff'; g.font = '600 40px "Overpass Mono"'; g.fillText(fmt(c), W - 90, 100);
  g.font = '600 19px "Overpass Mono"'; g.fillStyle = k > 1 ? '#ffd166' : '#2bd96b'; g.fillText(k > 1 ? `×${k} TIME-LAPSE` : '×1 REAL TIME', W - 90, 126); g.restore();
}
function tag(p, text, col = '#2bd96b', a = 1, sub = null) {   // a callout tag above a world point
  if (!p.ok || a <= 0) return null; g.save(); g.globalAlpha = a; g.font = '700 26px Overpass'; const w = Math.max(g.measureText(text).width, sub ? (g.font = '600 18px "Overpass Mono"', g.measureText(sub).width) : 0) + 40;
  g.font = '700 26px Overpass'; const h = sub ? 70 : 46, x = p.x - w / 2, y = p.y - h - 26;
  g.fillStyle = 'rgba(12,24,34,.88)'; rr(x, y, w, h, 10); g.fill(); g.fillStyle = col; g.fillRect(x, y + h - 4, w, 4);
  g.beginPath(); g.moveTo(p.x - 9, y + h); g.lineTo(p.x + 9, y + h); g.lineTo(p.x, y + h + 14); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, p.x, y + 24);
  if (sub) { g.font = '600 18px "Overpass Mono"'; g.fillStyle = col; g.fillText(sub, p.x, y + 52); }
  g.restore(); return { text: text + (sub || ''), x0: x, y0: y, x1: x + w, y1: y + h, pass: true };
}
function chips(t, s) {   // "No card / No ticket / No phone" — struck through one by one
  const items = ['CARD', 'TICKET', 'PHONE'], ts = [.3 + .14, .3 + .92, .3 + 1.9].map(d => s.t0 + d);
  g.save(); g.font = '700 26px Overpass'; let x = W / 2 - 330;
  items.forEach((it, i) => { const a = seg(t, ts[i], ts[i] + .2) * (1 - seg(t, s.t0 + 4.2, s.t0 + 4.6)); if (a <= 0) { x += 220; return; }
    g.globalAlpha = a; g.fillStyle = 'rgba(12,24,34,.85)'; rr(x, 700, 200, 60, 30); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it, x + 100, 731);
    const k = eo(seg(t, ts[i] + .2, ts[i] + .45)); g.strokeStyle = '#ff5a4f'; g.lineWidth = 6; g.beginPath(); g.moveTo(x + 22, 730); g.lineTo(x + 22 + 156 * k, 730); g.stroke(); x += 220; });
  g.restore();
}
function drawHolo(x, w, h, p = 0, eta = 4) {
  x.strokeStyle = 'rgba(40,240,216,.9)'; x.lineWidth = 3; x.strokeRect(6, 6, w - 12, h - 12);
  x.strokeStyle = 'rgba(40,240,216,.25)'; x.lineWidth = 2; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(i * w / 8, 10); x.lineTo(i * w / 8, h - 10); x.stroke(); } for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(10, i * h / 5); x.lineTo(w - 10, i * h / 5); x.stroke(); }
  const P = [[50, 250], [160, 250], [160, 150], [330, 150], [330, 80], [450, 80]];
  x.strokeStyle = 'rgba(40,240,216,1)'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); P.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.stroke();
  // moving dot along the polyline
  const L = []; let tot = 0; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); L.push(d); tot += d; }
  let r = p * tot, i = 0; while (i < L.length - 1 && r > L[i]) { r -= L[i]; i++; } const u = clamp(r / L[i]); const dx = lerp(P[i][0], P[i + 1][0], u), dy = lerp(P[i][1], P[i + 1][1], u);
  x.fillStyle = '#fff'; x.beginPath(); x.arc(dx, dy, 13, 0, 7); x.fill(); x.fillStyle = 'rgba(40,240,216,1)'; x.beginPath(); x.arc(450, 80, 16, 0, 7); x.fill();
  x.fillStyle = '#e8fffb'; x.font = '700 40px Overpass'; x.textAlign = 'right'; x.fillText(`${eta} MIN`, w - 30, h - 36); x.font = '600 24px Overpass'; x.fillText('GARDEN QUARTER', w - 30, h - 80);
}

// —— per-shot direction ——
// returns { pos, tgt, fov, focus (world point for focus + band), aper, bw, amp, mix, span }
function direct(t, s) {
  const u = (t - s.t0) / s.d, lt = t - s.t0, st = stepT(t, s), wt = clockAt(st, s);
  // defaults: everyone hidden unless the shot places them
  for (const o of [bus7, bus12, bus21, busB, maya, luis, chair, stroller, wei, drone, ...extras, ...birds]) o.visible = false;
  SD.board.redraw(0, [.35, .8, .55], 1); rain.visible = false; bagSeat.visible = false; ceilMat.uniforms.uA.value = 0; world.lanes.mat.uniforms.uA.value = 1; titleP.visible = false;
  bus7.userData.bubble.visible = busB.userData.bubble.visible = false;
  SD.shield.scale.z = .001; SD.shield.visible = false; SD.scanPlane.material.opacity = 0;
  [bus7, bus12, bus21, busB].forEach(b => { setRamp(b, 0); doorOpen(b, 0); spinRotors(b, t); });
  world.jam.update(wt);
  let hide = null, D;
  const deckOpen = (s.id === 'dock') ? eio(seg(t, T.dockOpen, T.dockOpen + 1.6)) : 1;
  station.rotation.x = (1 - deckOpen) * -Math.PI / 2;
  switch (s.id) {
    case 'ground': case 'rise': {
      const tt = t, a = ss(seg(tt, T.crane, shot('rise').t1));
      const p0 = V(-70, 52, 80.5), p1 = V(-150, 150, 82);
      const pos = p0.clone().lerp(p1, a); pos.y += Math.sin(a * Math.PI) * 30;
      const tg = V(-10, 0, 80).lerp(V(-10, 84, 80), ss(seg(tt, T.crane + .4, shot('rise').t1)));
      const focusP = V(-14, 0, 80).lerp(V(-50, 90, 80), a);
      D = { pos, tgt: tg, fov: lerp(34, 32, a), focus: focusP, aper: lerp(2500, 6000, a), bw: lerp(.06, .07, a), amp: 30, mix: .55, span: 260 };
      world.lanes.mat.uniforms.uA.value = ss(seg(tt, T.crane + 1, T.crane + 3.4));
      break;
    }
    case 'track': {
      const bx = lerp(-190, -78, lt / s.d); placeBus(bus7, bx, LANE_Y_X - .3 + .57, BUS_Z, 0);
      titleP.visible = true; titleTex.redraw(Math.floor(clamp((t - T.title) / (8 * .25)) * 21 + (t > T.title ? 1 : 0)));
      hide = p => Math.abs(p.z - BUS_Z) < 2 && Math.abs(p.x - bx) < 40 && p.y === LANE_Y_X;
      D = { pos: V(bx - 62, 122, 82), tgt: V(bx + 14, 88, 78), fov: 30, focus: bus7.position.clone().add(V(0, 1.5, 0)), aper: 6000, bw: .05, amp: 30, mix: .6, span: 180 };
      break;
    }
    case 'dock': {
      const k = eio(u); hide = nearStation;
      D = { pos: V(lerp(112, 92, k), lerp(128, 112, k), lerp(176, 150, k)), tgt: V(36, 92, 66), fov: 26, focus: V(38, 90, 69), aper: 5000, bw: .05, amp: 28, mix: .6, span: 150 };
      break;
    }
    case 'station': {
      hide = nearStation;
      const arr = eo(seg(t, T.busIn - 5.2, T.busIn)); placeBus(bus7, lerp(-40, STOP_X, arr), BUSY(), BUS_Z, 0); spinRotors(bus7, t, lerp(1, .5, arr));
      SD.board.redraw(+(T.busIn - t).toFixed(0), [.35, .8, .55], t >= T.busIn ? 1 : 0);
      placePerson(maya, deckP(39.5, 69.8), Math.PI / 2 + .3, { lookY: -.4 });
      placePerson(wei, deckP(41.6, 68.6), Math.PI / 2 + .1, {});
      chair.visible = true; chair.position.copy(deckP(36.2, 69.2)); chair.rotation.y = Math.PI / 2 + .2;
      placePerson(luis, deckP(43.4, 70.1), Math.PI / 2 + .5, {}); stroller.visible = true; stroller.position.copy(deckP(43.6, 71.3)); stroller.rotation.y = Math.PI / 2 + .5;
      const dr = ss(u) * 1.2;
      D = { pos: V(48.5 - dr, 92.2, 75.2), tgt: V(35, 91.1, 69.6), fov: 30, focus: deckP(38, 70.5).add(V(0, 1.2, 0)), aper: 140, bw: .07, amp: 26, mix: .55, span: 40 };
      break;
    }
    case 'ramp': {
      hide = nearStation;
      const kneel = ss(seg(t, T.widen, T.widen + 1.2));
      placeBus(bus7, STOP_X, BUSY(kneel), BUS_Z, 0); spinRotors(bus7, t, .3);
      doorOpen(bus7, ss(seg(t, T.rampOut - .3, T.rampOut + .4)));
      rampFor(bus7, ss(seg(t, T.rampOut, T.rampDown)), ss(seg(t, T.widen, T.widen + 1.2)));
      const w = seg(t, T.wheel, T.wheel + 1.6);
      chair.visible = true; chair.rotation.y = Math.PI / 2; chair.position.copy(deckP(STOP_X, lerp(69.4, 72.6, ss(w)))); chair.position.y += Math.max(0, (chair.position.z - 72) / 3.4) * .3;
      chair.userData.wheels.forEach(wh => wh.rotation.z = -ss(w) * 6);
      placePerson(maya, deckP(39.8, 68.2), Math.PI / 2, {}); placePerson(wei, deckP(41.4, 67.6), Math.PI / 2, {});
      placePerson(luis, deckP(35.6, 68.4), Math.PI / 2, {}); stroller.visible = true; stroller.position.copy(deckP(35.6, 69.6)); stroller.rotation.y = Math.PI / 2;
      D = { pos: V(STOP_X + 10.5, 93.0, 72.2), tgt: V(STOP_X - .5, 90.2, 73.4), fov: 34, focus: V(STOP_X, 90.6, 73.4), aper: 110, bw: .08, amp: 24, mix: .55, span: 40 };
      break;
    }
    case 'prio': {
      const gl = ss(seg(t, T.prioGlow, T.prioGlow + .4)), fold = eio(seg(t, T.prioFold, T.prioFold + .7));
      CU.seats.forEach((st, i) => { const pr = i === 0 || i === 1; st.userData.glow.material.color.set(pr ? '#ffc23a' : '#19d3c5'); st.userData.glow.material.opacity = pr ? gl * .9 : 0;
        st.userData.cush.material.emissive.set(pr ? '#a06a10' : '#000000').multiplyScalar(gl * .5); st.userData.cush.rotation.z = pr ? fold * 1.45 : 0; st.userData.cush.position.x = pr ? -fold * .2 : 0; st.userData.cush.position.y = .48 + (pr ? fold * .2 : 0); });
      cAna.visible = true; cAna.position.set(lerp(-1.4, -3.05, eo(seg(t, T.prioFold + .5, s.t1))), 0, -.9); cAna.rotation.y = 0;
      cMaya.visible = false; cup.visible = holoP.visible = false;
      D = { pos: cabW(.9, 1.75, 1.2), tgt: cabW(-3.0, .55, -.9), fov: 40, focus: cabW(-3, .6, -.9), aper: 30, bw: .1, amp: 22, mix: .45, span: 30, cabin: true };
      break;
    }
    case 'faceid': {
      hide = nearStation; placeBus(bus7, STOP_X, BUSY(1), BUS_Z, 0); doorOpen(bus7, 1); rampFor(bus7, 1, 1); spinRotors(bus7, t, .3);
      const who = [[maya, 0], [wei, 1], [luis, 2]];
      const archZ = DECK.z1 - .4;
      const walker = (p, i, extra) => { const ts = T.scan[i]; const zz = lerp(66.8, 75.4, clamp((t - ts + 2.2) / 4.2)); const moving = t > ts - 2.2 && t < ts + 2.0;
        placePerson(p, deckP(STOP_X + (i - 1) * .25, zz), Math.PI / 2 * 0 - Math.PI / 2 * -1 * 0 + Math.PI * 1.5, { walk: moving ? 1 : 0, phase: (t - ts) * 1.7 });
        p.rotation.y = -Math.PI / 2; if (zz > DECK.z1) p.position.y += (zz - DECK.z1) / 3.4 * .2; p.visible = zz < 75.3; if (extra) extra(zz); };
      who.forEach(([p, i]) => walker(p, i, i === 2 ? (zz) => { stroller.visible = zz < 75; stroller.position.set(STOP_X + .25, p.position.y, zz + 1.0); stroller.rotation.y = -Math.PI / 2; } : null));
      const sc = T.scan.reduce((m, ts) => Math.max(m, 1 - Math.abs(t - ts) / .35), 0); SD.scanPlane.material.opacity = clamp(sc) * .35;
      SD.arch.material.emissive.set(sc > .2 ? '#2bd96b' : '#19d3c5'); SD.arch.material.emissiveIntensity = .8 + sc * 2;
      D = { pos: V(STOP_X + 6.8, 92.7, 67.6), tgt: V(STOP_X + .4, 91.3, archZ), fov: 34, focus: V(STOP_X, 91.2, archZ), aper: 70, bw: .1, amp: 22, mix: .45, span: 40 };
      break;
    }
    case 'seat': {
      CU.seats.forEach(st => { st.userData.glow.material.opacity = 0; st.userData.cush.rotation.z = 0; st.userData.cush.position.set(0, .48, 0); });
      [CU.seats[8], CU.seats[9], CU.seats[10]].forEach((st, i) => { const on = ss(seg(t, T.greet[i], T.greet[i] + .3)); st.userData.glow.material.color.set('#19d3c5'); st.userData.glow.material.opacity = on * .9;
        const gp = greetP[i]; gp.position.copy(st.position).add(V(-.34, 1.02, 0)); gp.rotation.set(0, -Math.PI / 2, 0); greetTex[i].redraw(+on.toFixed(2)); gp.visible = true; });
      cAna.visible = false; cMaya.visible = false; cup.visible = holoP.visible = false;
      const rk = ss(seg(t, s.t0 + .2, s.t0 + 2.4));
      const f = cabW(-.2, 1.1, lerp(-1.2, .6, rk));
      D = { pos: cabW(-2.4, 1.6, .25), tgt: cabW(1.6, .95, -.1), fov: 38, focus: f, aper: 22, bw: .09, amp: 22, mix: .35, span: 30, cabin: true };
      break;
    }
    case 'liftoff': {
      const k = ei(seg(t, T.lift, s.t1 + 1.5));
      placeBus(bus7, STOP_X + k * 18, BUSY() + k * 7, BUS_Z, 0); spinRotors(bus7, t, .5 + k);
      rampFor(bus7, 1 - ss(seg(t, s.t0, T.lift - .4)), 0); doorOpen(bus7, 1 - ss(seg(t, s.t0 + .6, T.lift - .2)));
      hide = nearStation;
      const rail = SD.railFront; birds.forEach((b, i) => { b.visible = true; const p = station.localToWorld(V(rail.position.x - 2 + i * .9, 1.17, SD.d - .05)); b.position.copy(p); b.rotation.y = -Math.PI / 2 + (i - 1) * .4 + Math.sin(t * 1.3 + i * 2) * .25;
        b.userData.h.rotation.z = Math.sin(t * 3 + i) > .7 ? .3 : 0; b.position.y += Math.abs(Math.sin(t * 2.2 + i)) > .97 ? .03 : 0; });
      placePerson(luis, deckP(44, 68.4), Math.PI / 2 + .6, { wave: ss(seg(t, T.lift, T.lift + .8)) * (.5 + .5 * Math.sin(t * 8)) * .3 });
      const cr = ss(seg(t, T.lift, s.t1));
      D = { pos: V(52.5, 92.0, 68.2), tgt: V(43.5, 91.3 + cr * 3.5, 73.2), fov: 32, focus: station.localToWorld(V(rail.position.x - 1.2, 1.2, SD.d)), aper: 120, bw: .07, amp: 26, mix: .5, span: 40 };
      break;
    }
    case 'cabin': {
      const bank = Math.sin(clamp((t - T.bank) / 4) * Math.PI) * .24;
      CU.hull.rotation.x = bank;
      CU.seats.forEach(st => { st.userData.glow.material.opacity = 0; st.userData.cush.rotation.z = 0; st.userData.cush.position.set(0, .48, 0); });
      greetP.forEach(p => p.visible = false);
      cMaya.visible = true; cMaya.position.set(CU.seats[12].position.x + .05, 0, -1.2); cMaya.rotation.y = 0; pose(cMaya, { sit: 1, lookY: -.3 });
      cup.visible = true; cup.position.set(CU.seats[12].position.x + .45, .78, -1.45);
      holoP.visible = true; holoP.position.set(CU.seats[12].position.x + .9, 1.25, -1.0); holoP.rotation.set(0, -Math.PI / 2 + .35, 0); holo.redraw(+(clamp(lt / s.d) * .6 + .2).toFixed(3), 4);
      holoP.material.opacity = ss(seg(t, s.t0 + 3.4, s.t0 + 3.9));
      cAna.visible = false;
      D = { pos: cabW(4.1, 1.5, .75), tgt: cabW(1.7, .95, -1.3), fov: 42, focus: cabW(1.55, 1.0, -1.3), aper: 26, bw: .12, amp: 20, mix: .35, span: 30, cabin: true, bank };
      break;
    }
    case 'roof': {
      const bx = lerp(-20, 20, u); placeBus(bus7, bx, 120, 80, 0, Math.sin(u * 3) * .04);
      LIV.shimmer.value = 1; LIV.sunX.value = lerp(-5, 5, ss(u));
      hide = p => Math.abs(p.x - bx) < 30 && Math.abs(p.z - 80) < 8;
      D = { pos: V(bx - 8, 145, 80 + 16), tgt: V(bx + 1, 120, 80), fov: 30, focus: bus7.position.clone().add(V(0, 3, 0)), aper: 900, bw: .07, amp: 26, mix: .5, span: 60 };
      break;
    }
    case 'laws': {
      const yk = monotone([[s.t0, 82], [T.stop, 93], [T.slow, 121], [T.tooHigh + .25, 150], [s.t1, 154]]), y = yk(t);
      D = { pos: V(LAW.x0 - 6, y + 3, LAW.z1 + 34), tgt: V(LAW.x0 + 9, y + .5, LAW.z1), fov: 30, focus: V(LAW.x0 + 7, y, LAW.z1), aper: 900, bw: .09, amp: 26, mix: .5, span: 120 };
      break;
    }
    case 'toohigh': {
      ceilMat.uniforms.uA.value = .35 + .65 * ss(seg(t, T.breach - .4, T.breach));
      const up = ss(seg(t, s.t0, T.breach + .5)), dn = eio(seg(t, T.breach + 1.2, T.corrected));
      const y = 120 + up * 38 - dn * 38, zz = lerp(118, 40, u);
      placeBus(bus12, 80 - 3.2, y, zz, Math.PI / 2, 0); bus12.rotation.z = (up - dn) * 0 ; spinRotors(bus12, t, 1.2);
      D = { pos: V(18, 176, 196), tgt: V(90, 140, 68), fov: 30, focus: lerp(0, 1, ss(seg(t, T.breach + .2, T.breach + 1))) > .5 ? bus12.position.clone() : signs.high.position.clone(), aper: 3500, bw: .08, amp: 26, mix: .55, span: 160, y };
      break;
    }
    case 'bubble': {
      const zz = lerp(30, -50, u), gap = 22 - 14 * ss(seg(t, s.t0, T.bump)) + 9 * eo(seg(t, T.bump, s.t1));
      placeBus(bus7, 80 - 3.2, 120, zz, Math.PI / 2); placeBus(busB, 80 - 3.2, 120, zz + gap, Math.PI / 2);
      for (const b of [bus7, busB]) { b.userData.bubble.visible = true; const h = Math.exp(-Math.pow((t - T.bump) / .25, 2)); b.userData.bubble.material.uniforms.uHit.value = h; }
      hide = p => Math.abs(p.x - (80 - 3.2)) < 2 && p.y === 120 && Math.abs(p.z - zz) < 60;
      const rot = u * .5;
      D = { pos: V(80 + Math.sin(rot) * 6, 205, zz + 10 + Math.cos(rot) * 6), tgt: V(80, 120, zz + 10), fov: 30, focus: V(77, 121, zz + 10), aper: 5000, bw: .1, amp: 26, mix: .55, span: 120, up: V(Math.sin(rot + Math.PI), 0, -Math.cos(rot)) };
      break;
    }
    case 'autoland': {
      const k = eio(seg(t, T.alert + .3, T.landed));
      const p = V(80 - 3.2, 120, 64).lerp(V(STOP_X + 18, BUSY(), BUS_Z), k); p.y = lerp(120, BUSY(), ss(clamp(k * 1.15)));
      placeBus(bus21, p.x, p.y, p.z, lerp(Math.PI / 2, 0, ss(seg(k, .2, .8))), Math.sin(k * Math.PI) * .08); spinRotors(bus21, t, 1);
      hide = nearStation;
      D = { pos: V(118, 132, 168), tgt: V(56, 100, 72), fov: 30, focus: bus21.position.clone(), aper: 3500, bw: .08, amp: 26, mix: .55, span: 140 };
      break;
    }
    case 'rain': {
      hide = nearStation; placeBus(bus7, STOP_X, BUSY(), BUS_Z, 0); doorOpen(bus7, 1); rampFor(bus7, 1, 0); spinRotors(bus7, t, .3);
      SD.shield.scale.z = Math.max(.001, eo(seg(t, T.shield, T.shield + .8))); SD.shield.visible = SD.shield.scale.z > .02;
      rain.visible = true; const ra = ss(seg(t, T.rainIn, T.rainIn + .5)); rain.material.opacity = .5 * ra;
      const fall = (stepT(t, s) - s.t0) * 4 * 9;
      for (let i = 0; i < RN; i++) { const [x, yy, z] = rainSeed[i]; const y = 82 + ((yy * 30 - fall) % 30 + 30) % 30; rainP.set([x, y, z, x + .05, y + .8, z], i * 6); }
      rainG.attributes.position.needsUpdate = true;
      placePerson(wei, deckP(STOP_X - .1, lerp(68.2, 73.5, seg(t, T.shield, s.t1 + 1))), -Math.PI / 2, { walk: 1, phase: t * 1.6 });
      placePerson(maya, deckP(35, 69), Math.PI / 2, {});
      D = { pos: V(64, 101, 92), tgt: V(39, 91, 72), fov: 28, focus: V(38, 91, 73), aper: 900, bw: .07, amp: 26, mix: .55, span: 60 };
      break;
    }
    case 'lostseat': {
      cMaya.visible = false; cAna.visible = false; cup.visible = holoP.visible = false; greetP.forEach(p => p.visible = false); CU.hull.rotation.x = 0;
      bagSeat.visible = true; bagSeat.position.copy(CU.seats[12].position).add(V(.02, .67, 0)); bagSeat.material.emissiveIntensity = .9 * ss(seg(t, T.bagLeft, T.bagLeft + .3)) * (.7 + .3 * Math.sin(t * 9));
      D = { pos: cabW(3.6, 1.55, .3), tgt: cabW(1.8, .65, -1.1), fov: 36, focus: cabW(1.8, .7, -1.2), aper: 24, bw: .1, amp: 22, mix: .35, span: 30, cabin: true };
      break;
    }
    case 'lostback': {
      bagSeat.visible = false; hide = nearStation;
      placeBus(bus7, STOP_X, BUSY(), BUS_Z, 0); doorOpen(bus7, 1); spinRotors(bus7, t, .3);
      const k = eio(seg(t, s.t0, T.bagBack));
      drone.visible = true; drone.position.copy(V(STOP_X, 92.4, 75.4).lerp(V(STOP_X + 1.2, 92.2, 70.4), k)); drone.position.y += Math.sin(t * 6) * .04; drone.children.slice(1, 5).forEach((r, i) => r.rotation.z = t * 30 + i);
      placePerson(maya, deckP(STOP_X + 1.2, 69.6), Math.PI / 2 + .9, { wave: ss(seg(t, T.bagBack, T.bagBack + .4)) * .45 });
      D = { pos: V(STOP_X + 7.5, 92.6, 75.6), tgt: V(STOP_X + .4, 91.6, 71.2), fov: 32, focus: V(STOP_X + 1.2, 91.8, 70.4), aper: 110, bw: .08, amp: 24, mix: .5, span: 40 };
      break;
    }
    case 'final': {
      const k = ei(seg(t, s.t0, s.t1)) * .6 + ss(seg(t, s.t0, s.t1)) * .4, h = 130 * Math.pow(1400 / 130, k);
      const tilt = ss(seg(t, s.t0, s.t1 - 1));
      const pos = V(40 + (1 - tilt) * 60, h, 40 + (1 - tilt) * h * .9 + .01);
      D = { pos, tgt: V(40, 60, 40), fov: 34, focus: V(40, 90, 40), aper: lerp(5000, 0, ss(seg(t, T.untilt, T.untilt + 2))), bw: lerp(.07, .5, ss(seg(t, T.untilt, T.untilt + 2))), amp: 30, mix: lerp(.55, 0, ss(seg(t, T.untilt, T.untilt + 2))), span: 600, rise: true };
      break;
    }
    default: D = { pos: V(40, 1400, 40.01), tgt: V(40, 0, 40), fov: 34, focus: V(40, 90, 40), aper: 0, bw: .5, amp: 0, mix: 0, span: 600 };
  }
  fleetAt(wt, hide);
  world.lanes.mat.uniforms.uT.value = wt;
  return { D, wt };
}

// —— render ——
let lastTexts = [];
function render(t) {
  t = clamp(t, 0, DUR - 1e-4);
  const s = shotAt(t);
  const { D, wt } = direct(t, s);
  camera.near = D.cabin ? .05 : (D.aper < 300 ? .1 : 1); camera.far = 9000;
  if (D.up) { camera.position.copy(D.pos); camera.up.copy(D.up); camera.fov = D.fov; camera.lookAt(D.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
  else lookAt(D.pos, D.tgt, D.fov);
  // sun: cheat the azimuth per shot so the faces we see are front-lit
  const cd = D.tgt.clone().sub(D.pos); const yawDeg = Math.atan2(cd.x, -cd.z) * 180 / Math.PI;
  const az = (yawDeg + 180 + 38) % 360;
  sky.apply(clockAt(stepT(t, s), s), D.focus, D.span, { az, fog: D.cabin ? .0002 : .0011 });
  scene.environmentIntensity = .55;
  // focus + band follow the subject
  const fd = D.focus.distanceTo(camera.position), sp = proj(D.focus);
  const dof = post.dof; dof.focus = fd; dof.aper = D.aper; dof.maxCoc = 30;
  dof.band = { y: clamp(1 - sp.y / H, .15, .85), w: D.bw, amp: D.amp, mix: D.mix, tilt: 0, pow: 1.2 };
  G.fade.value = 1;
  post.composer.render();
  // overlay
  g.clearRect(0, 0, W, H); lastTexts = [];
  if (s.id === 'end') {
    const a = ss(seg(t, s.t0, s.t0 + .6));
    g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(0, 0, W, H);
    const ta = ss(seg(t, s.t0 + .5, s.t0 + 1.3)); g.globalAlpha = ta;
    g.fillStyle = '#10202e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '300 104px Overpass';
    const txt = 'Festival of Learning'; let tr = 14; const wds = [...txt].reduce((a, c) => a + g.measureText(c).width + tr, -tr);
    const ty = H / 2 - 50;
    let x = W / 2 - wds / 2; for (const c of txt) { g.textAlign = 'left'; g.fillText(c, x, ty); x += g.measureText(c).width + tr; }
    g.fillStyle = '#19d3c5'; g.fillRect(W / 2 - 60 * ta, ty + 86, 120 * ta, 4);
    // author credit, fades in just after the title
    const na = ss(seg(t, s.t0 + 1.1, s.t0 + 1.9)); g.globalAlpha = na;
    g.fillStyle = '#41525f'; g.font = '400 50px Overpass';
    const nm = 'Amaar G. Jabbar', ntr = 6; const nw = [...nm].reduce((a, c) => a + g.measureText(c).width + ntr, -ntr);
    x = W / 2 - nw / 2; for (const c of nm) { g.fillText(c, x, ty + 170 + (1 - na) * 10); x += g.measureText(c).width + ntr; }
    g.globalAlpha = 1;
    lastTexts.push({ id: 'card', text: txt, x0: W / 2 - wds / 2, y0: ty - 60, x1: W / 2 + wds / 2, y1: ty + 60 });
    lastTexts.push({ id: 'name', text: nm, x0: W / 2 - nw / 2, y0: ty + 140, x1: W / 2 + nw / 2, y1: ty + 200 });
    return;
  }
  // a white flash-through at the end of the final rise (into the card)
  if (s.id === 'rain') rainOverlay(t, s);
  callouts(t, s, D);
  const b = badge(t, s); if (b) lastTexts.push({ id: 'badge_' + s.id, ...b, pass: true });
  clockHud(t, s);
  subtitle(t);
}
function rainOverlay(t, s) {
  const a = ss(seg(t, T.rainIn, T.rainIn + .5)) * (1 - ss(seg(t, s.t1 - .25, s.t1))); if (a <= 0) return;
  const st = Math.floor((t - s.t0) * 12) / 12; g.save(); g.lineCap = 'round';
  for (let i = 0; i < 520; i++) { const near = hash(i * 3.1) < .25, len = near ? 70 : 34, sp = near ? 2600 : 1500;
    const x0 = hash(i * 1.7) * (W + 300) - 150, y0 = ((hash(i * 2.9) * (H + 200) + st * sp) % (H + 200)) - 100;
    g.strokeStyle = `rgba(235,245,255,${(near ? .32 : .5) * a})`; g.lineWidth = near ? 3.5 : 1.6;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 - len * .18, y0 + len); g.stroke();
    if (hash(i * 5.3 + Math.floor(st * 12)) > .985) { g.fillStyle = `rgba(255,250,230,${.8 * a})`; g.beginPath(); g.arc(x0, y0 + len, 2.5, 0, 7); g.fill(); } }
  g.restore();
}
function callouts(t, s, D) {
  const put = r => { if (r) lastTexts.push({ id: 'tag_' + s.id + lastTexts.length, ...r }); };
  if (s.id === 'faceid') {
    chips(t, s);
    const names = [['FARE PAID · MAYA', 'FACE ID ✓'], ['FARE PAID · MR WEI', 'SENIOR PASS ✓'], ['FARE PAID · LUIS +1', 'FAMILY FARE ✓']];
    [maya, wei, luis].forEach((p, i) => { const a = ss(seg(t, T.scan[i], T.scan[i] + .2)) * (1 - ss(seg(t, T.scan[i] + 1.6, T.scan[i] + 1.9))); if (a > 0) put(tag(proj(p.position.clone().add(V(0, 2.25, 0))), '✓ ' + names[i][0], '#2bd96b', a, names[i][1])); });
  }
  if (s.id === 'station') { const a = ss(seg(t, s.t0 + 1.2, s.t0 + 1.6)); put(tag(proj(station.localToWorld(V(SD.rx - 4.2, 3.5, SD.d - 1.2))), 'ARRIVING IN', '#ffd166', a * (1 - ss(seg(t, s.t1 - .6, s.t1))), 'LIVE COUNTDOWN · HOW FULL')); }
  if (s.id === 'ramp') { const a = ss(seg(t, T.widen, T.widen + .3)); put(tag(proj(V(STOP_X, 91.4, 73.6)), 'ACCESSIBLE MODE', '#19d3c5', a, 'WIDER · LOWER · GENTLER')); }
  if (s.id === 'prio') { const a = ss(seg(t, T.prioGlow + .2, T.prioGlow + .5)); put(tag(proj(cabW(-3, 1.1, -.9)), 'PRIORITY SPACE', '#ffc23a', a, 'SEATS FOLD AWAY')); }
  if (s.id === 'liftoff') { const a = ss(seg(t, T.lift + .3, T.lift + .7)); const db = Math.round(lerp(31, 38, ss(seg(t, T.lift, T.lift + 1))));
    put(tag(proj(bus7.position.clone().add(V(0, 4.6, 0))), `${db} dB`, '#19d3c5', a, 'QUIETER THAN A LIBRARY')); }
  if (s.id === 'cabin') { const a = ss(seg(t, T.bank + .4, T.bank + .8)) * (1 - ss(seg(t, s.t1 - .4, s.t1))); const deg = Math.abs(D.bank * 180 / Math.PI).toFixed(0);
    put(tag(proj(cabW(1.75, 1.05, -1.45)), 'CABIN 0.0°', '#2bd96b', a, `HULL BANK ${deg}°`)); }
  if (s.id === 'roof') { const a = ss(seg(t, s.t0 + .3, s.t0 + .7)); put(tag(proj(bus7.position.clone().add(V(0, 4.2, 0))), 'SOLAR SKIN', '#ffd166', a, '100% SUN-POWERED')); }
  if (s.id === 'toohigh') { const br = t > T.breach && t < T.corrected, ok = t >= T.corrected; const alt = Math.round(D.y);
    const a = ss(seg(t, T.breach - .2, T.breach)); if (a > 0) put(tag(proj(bus12.position.clone().add(V(0, 5, 0))), ok ? '✓ BACK IN LANE' : '⚠ TOO HIGH', ok ? '#2bd96b' : '#8f6bff', a, `ALTITUDE ${alt} m · MAX 150 m`));
    const st = signs.high.userData; st.mat.emissiveIntensity = br ? (Math.floor(t * 6) % 2 ? 2.2 : .4) : .5; }
  if (s.id === 'laws') { for (const [k, tt] of [['stop', T.stop], ['slow', T.slow], ['high', T.tooHigh]]) { const S = signs[k], st = S.userData; const on = Math.exp(-Math.pow((t - tt - .15) / .35, 2));
      st.mat.emissiveIntensity = .4 + on * 1.6; S.scale.setScalar(1 + on * .12);
      st.lamps.forEach((l, i) => l.material.color.set(['#ff3b30', '#ffb300', '#2bd96b'][i]).multiplyScalar(i === (k === 'stop' ? 0 : k === 'slow' ? 1 : 2) ? 1 + on * 2 : .25)); } }
  else for (const k in signs) { signs[k].scale.setScalar(1); if (s.id !== 'toohigh') signs[k].userData.mat.emissiveIntensity = .5; }
  if (s.id === 'bubble') { const a = ss(seg(t, T.bump - .1, T.bump + .1)) * (1 - ss(seg(t, s.t1 - .3, s.t1))); put(tag(proj(bus7.position.clone().lerp(busB.position, .5).add(V(0, 4, 0))), 'SAFE DISTANCE KEPT', '#38c8ff', a, 'MIN GAP 12 m')); }
  if (s.id === 'autoland') { const landed = t >= T.landed; const a = ss(seg(t, T.alert, T.alert + .2));
    put(tag(proj(bus21.position.clone().add(V(0, 4.6, 0))), landed ? '✓ LANDED SAFELY' : '⚠ AUTO-LAND', landed ? '#2bd96b' : '#ffb300', a, landed ? 'DOCK 7B' : 'NEAREST DOCK: 7B')); }
  if (s.id === 'rain') { const a = ss(seg(t, T.shield + .3, T.shield + .6)); put(tag(proj(V(STOP_X, 94.5, 72.5)), 'WEATHER SHIELD', '#19d3c5', a, 'CLOSES IN 0.8 s')); }
  if (s.id === 'lostseat') { const a = ss(seg(t, T.bagLeft + .1, T.bagLeft + .4)); put(tag(proj(cabW(CU.seats[12].position.x, 1.0, CU.seats[12].position.z)), 'ITEM LEFT BEHIND', '#ffb300', a, 'OWNER: MAYA · SEAT 13')); }
  if (s.id === 'lostback') { const a = ss(seg(t, T.bagBack, T.bagBack + .3)); put(tag(proj(maya.position.clone().add(V(0, 2.4, 0))), '✓ RETURNED TO MAYA', '#2bd96b', a)); }
}

// —— sound and cue events (for the mixer) ——
function events() {
  const E = [];
  for (const s of SHOTS) E.push({ t: s.t0, type: 'cut', shot: s.id, k: s.k });
  E.push({ t: T.crane, type: 'rise' }, { t: T.title, type: 'title' }, { t: T.dockOpen, type: 'dock' }, { t: T.tapeStop, type: 'tapestop' }, { t: T.chime, type: 'chime' });
  for (let i = 6; i >= 1; i--) E.push({ t: T.busIn - i, type: 'tick' });
  E.push({ t: T.busIn - 3.5, type: 'busin' }, { t: T.busIn, type: 'dockbus' }, { t: T.rampOut - .3, type: 'door' }, { t: T.rampOut, type: 'ramp' }, { t: T.rampDown, type: 'clack' }, { t: T.widen, type: 'servo' }, { t: T.wheel, type: 'wheels' });
  E.push({ t: T.prioGlow, type: 'ting' }, { t: T.prioFold, type: 'fold' });
  T.scan.slice(0, 3).forEach(ts => E.push({ t: ts, type: 'scan' }));
  T.greet.forEach((ts, i) => E.push({ t: ts, type: 'greet', i }));
  E.push({ t: T.birdsHush, type: 'birds' }, { t: T.lift, type: 'lift' }, { t: T.bank, type: 'bank' }, { t: shot('cabin').t0 + 3.4, type: 'holo' });
  E.push({ t: shot('roof').t0 + .3, type: 'glint' });
  E.push({ t: T.stop + .15, type: 'relay', i: 0 }, { t: T.slow + .15, type: 'relay', i: 1 }, { t: T.tooHigh + .15, type: 'relay', i: 2 });
  E.push({ t: T.breach, type: 'alarm' }, { t: T.corrected, type: 'resolve' }, { t: T.bump, type: 'bump' }, { t: T.alert, type: 'alert' }, { t: T.landed, type: 'landed' });
  E.push({ t: T.rainIn, type: 'rain' }, { t: T.shield, type: 'shield' }, { t: T.bagLeft, type: 'bag' }, { t: T.bagBack, type: 'returned' }, { t: T.untilt, type: 'untilt' }, { t: T.card, type: 'card' });
  for (const v of VO) E.push({ t: v.t, type: 'vo', id: v.id });
  return E.sort((a, b) => a.t - b.t);
}

// voice durations (for subtitles), then go
const vd = await fetch('voices/dur.json').then(r => r.json()).catch(() => ({}));
window.VOD = vd; SUBS.length = 0; VO.forEach((v, i) => SUBS.push({ t0: v.t - .05, t1: Math.min(v.t + Math.max((vd[v.id] || 4) + .6, 1.8), VO[i + 1] ? VO[i + 1].t - .12 : DUR), text: v.text }));
window.DUR = DUR; window.EV = events();
window.render = render;
window.TEXTS = (t) => { render(t); return lastTexts; };
render(0);
window.READY = true;
