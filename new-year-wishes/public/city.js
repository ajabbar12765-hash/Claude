// Karachi in 3D: the Mazar-e-Quaid, Icon Tower, Habib Bank Plaza and Clifton beach, lit by the
// real time of day there and by whatever is exploding overhead.
import {
  AdditiveBlending, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, Color, ColorManagement, ConeGeometry,
  CylinderGeometry, DoubleSide, Euler, ExtrudeGeometry, FrontSide, Group, InstancedBufferAttribute, InstancedMesh, LatheGeometry,
  LinearSRGBColorSpace, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Points, Quaternion, Reflector, Scene,
  ShaderMaterial, Shape, SphereGeometry, Vector2, Vector3, Vector4, WebGLRenderer, mergeGeometries,
} from './vendor/three.js';
import { hue } from './genes.js';
import { RISE, isHeavy, lifeOf, particles, seeded } from './shapes.js';

// Colours below are authored for the screen, so three's colour conversion stays off.
ColorManagement.enabled = false;

const PIVOT = new Vector3(0, 13, -20);
const MODE = { plain: 0, windows: 1, cylinder: 2, marble: 3, glow: 4, ground: 5, foliage: 6, leaf: 7, lawn: 8 };
const HBL = { x: -25, z: -30, r: 3.7 };

/* ---------- Light through the day ---------- */

// Sun height in degrees, then sky top, middle, horizon, sunlight, ambient and how lit the city is.
const DAY = [
  [-16, '#040716', '#0c1335', '#43324f', '#000000', '#1c2448', 1],
  [-7, '#0b1540', '#33366e', '#b9675f', '#1b1020', '#3a3c68', 1],
  [-1, '#1a3673', '#77689a', '#f09a62', '#c4623a', '#6c6388', 0.85],
  [8, '#1c5193', '#6698c4', '#f1cfa2', '#ffcb8d', '#8794b4', 0.12],
  [32, '#1a5aa2', '#5c9dd0', '#cfe0e4', '#fff0d6', '#a2b3cd', 0],
].map(([at, ...rest]) => ({ at, lit: rest.pop(), c: rest.map((h) => new Color(h)) }));

/** Height and side of the sun over Karachi, good to about a degree. */
export function sunOver(ms) {
  const d = new Date(ms);
  const day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5;
  const rad = Math.PI / 180;
  const tilt = -23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365) * rad;
  const lat = 24.86 * rad;
  const hour = ((ms / 36e5) % 24) + 67.0 / 15 - 0.03;
  const angle = (hour - 12) * 15 * rad;
  const alt = Math.asin(Math.sin(lat) * Math.sin(tilt) + Math.cos(lat) * Math.cos(tilt) * Math.cos(angle)) / rad;
  return { alt, evening: Math.sin(angle) > 0 };
}

/* ---------- Shared shader code ---------- */

const COMMON = /* glsl */ `
  precision highp float;
  uniform vec3 uTop, uMid, uHor, uSun, uAmb, uSunDir;
  uniform float uLit, uTime;
  uniform vec4 uBurst[4];
  uniform vec3 uBurstC[4];
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
  vec3 haze(vec3 dir){ dir = normalize(dir); return uHor + vec3(.95, .5, .24) * uLit * .24 * (.45 + .55 * exp(-dir.x * dir.x * 5.)) + uSun * .22 * pow(max(dot(normalize(vec3(dir.x, 0., dir.z)), normalize(vec3(uSunDir.x, 0., uSunDir.z))), 0.), 6.); }
  vec3 fogged(vec3 c, vec3 wp){
    float d = distance(wp, cameraPosition);
    float f = smoothstep(95., 420., d) * exp(-max(wp.y, 0.) * .012);
    return mix(c, haze(wp - cameraPosition), f);
  }
`;

const SOLID_V = /* glsl */ `
  attribute vec3 iCol;
  attribute vec2 iInfo;
  varying vec3 vP, vN, vCol;
  varying vec2 vInfo;
  void main(){
    vec4 p = vec4(position, 1.);
    vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix * p;
      n = mat3(instanceMatrix) * n;
    #endif
    p = modelMatrix * p;
    vP = p.xyz;
    vN = normalize(mat3(modelMatrix) * n);
    vCol = iCol; vInfo = iInfo;
    gl_Position = projectionMatrix * viewMatrix * p;
  }`;

const SOLID_F = /* glsl */ `
  ${COMMON}
  varying vec3 vP, vN, vCol;
  varying vec2 vInfo;
  void main(){
    vec3 n = normalize(vN);
    float seed = vInfo.x;
    int mode = int(vInfo.y + .5);
    vec3 base = vCol;
    vec3 glow = vec3(0.);

    if (mode == ${MODE.windows} || mode == ${MODE.cylinder}) {
      float u; vec2 size = vec2(.62, .82);
      if (mode == ${MODE.cylinder}) { u = atan(vP.x - (${HBL.x.toFixed(1)}), vP.z - (${HBL.z.toFixed(1)})) * ${HBL.r.toFixed(1)}; size = vec2(.58, .9); }
      else u = dot(vP, normalize(vec3(-n.z, 0., n.x) + 1e-5));
      if (abs(n.y) < .5) {
        vec2 q = vec2(u, vP.y) / size + seed * 37.;
        vec2 cell = floor(q), f = fract(q);
        float w = max(fwidth(q.x), fwidth(q.y));
        float pane = smoothstep(.16, .16 + w, f.x) * smoothstep(.84, .84 - w, f.x) * smoothstep(.2, .2 + w, f.y) * smoothstep(.78, .78 - w, f.y);
        float r = hash(cell + seed * 91.);
        float share = mix(.2, .52, fract(seed * 7.7));
        float on = step(r, share);
        float blur = smoothstep(.35, 1.1, w);
        base = mix(base, base * vec3(.42, .5, .62), mix(pane, .4, blur));
        vec3 bulb = mix(vec3(1., .72, .38), vec3(.86, .93, 1.), step(.8, hash(cell + 3.1)));
        glow = bulb * mix(pane * on * (.55 + .6 * hash(cell + 9.)), share * .36, blur) * uLit;
      }
    } else if (mode == ${MODE.marble}) {
      // Stone courses, faded out before they can shimmer
      float u = dot(vP, normalize(vec3(-n.z, 0., n.x) + 1e-5));
      vec2 q = vec2(u / 1.15, vP.y / .62);
      q.x += .5 * mod(floor(q.y), 2.);
      vec2 w = fwidth(q);
      vec2 f = abs(fract(q) - .5);
      float joint = max(smoothstep(.46 - w.x, .5, f.x), smoothstep(.43 - w.y, .5, f.y)) * (1. - smoothstep(.25, .8, max(w.x, w.y)));
      float side = step(abs(n.y), .75) * step(seed, .5); // the dome is smooth
      base *= mix(1., (1. - .1 * joint) * (.95 + .08 * hash(floor(q) + 2.)), side);
      // Floodlights at the foot of the walls: warm below, falling away into the night
      float up = clamp((vP.y - 4.) / 15., 0., 1.);
      glow = base * vec3(1., .82, .6) * uLit * mix(.8, mix(.3, .46, step(.5, seed)), sqrt(up)) * (.3 + .7 * max(n.z, 0.)) * (1. - .4 * max(n.y, 0.));
    } else if (mode == ${MODE.leaf}) {
      base *= .72 + .5 * noise(vP.xy * 2.7 + vP.z * 1.9);
      glow = base * vec3(1., .72, .4) * uLit * .3 * (.35 + .65 * max(n.z, 0.));
    } else if (mode == ${MODE.lawn}) {
      base *= .9 + .12 * step(.5, fract(vP.x / 3.)) + .1 * noise(vP.xz * 3.);
      glow = base * vec3(1., .74, .42) * uLit * .34 * noise(vP.xz * .3);
    } else if (mode == ${MODE.glow}) {
      glow = vCol * uLit; base = vCol * .55;
    } else if (mode == ${MODE.foliage}) {
      n = normalize(vec3(n.x * .3, 1., .5)); glow = base * vec3(1., .7, .4) * uLit * .22;
    } else if (mode == ${MODE.ground}) {
      if (vP.z > -11.) {
        float wet = smoothstep(-3.2, .4, vP.z + noise(vP.xz * .35) * 1.2);
        base = mix(vec3(.80, .69, .52), vec3(.40, .34, .29), wet) * (.93 + .1 * noise(vP.xz * 2.2));
        glow = vec3(1., .66, .34) * uLit * .16 * smoothstep(-2., -10., vP.z);
      } else {
        vec2 g = abs(fract((vP.xz + vec2(0., 13.)) / 11. + .5) - .5) * 11.;
        float road = (1. - smoothstep(1.1, 1.5, min(g.x, g.y))) * (1. - smoothstep(130., 260., distance(vP, cameraPosition)));
        base = mix(vec3(.50, .45, .39), vec3(.21, .21, .23), road);
        glow = vec3(1., .6, .27) * uLit * road * (.3 + .4 * noise(vP.xz * .22));
      }
    }

    float up = .62 + .38 * n.y;
    vec3 light = uAmb * up + uSun * max(dot(n, uSunDir), 0.);
    light *= mix(.62, 1., smoothstep(0., 7., vP.y + n.y * 7.)); // cheap contact shade
    vec3 street = vec3(1., .58, .27) * uLit * .42 * exp(-max(vP.y, 0.) * .3);
    vec3 flash = vec3(0.);
    for (int i = 0; i < 4; i++) {
      vec3 d = uBurst[i].xyz - vP;
      float a = uBurst[i].w / (1. + dot(d, d) * .0011);
      flash += uBurstC[i] * a * (.22 + .78 * max(dot(n, normalize(d)), 0.));
    }
    vec3 c = base * (light + street + flash) + glow;
    gl_FragColor = vec4(fogged(c, vP), 1.);
  }`;

const SKY_V = /* glsl */ `
  varying vec3 vD;
  void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`;

const SKY_F = /* glsl */ `
  ${COMMON}
  varying vec3 vD;
  void main(){
    vec3 d = normalize(vD);
    float h = max(d.y, 0.);
    vec3 c = mix(haze(d), uMid, smoothstep(0., .2, h));
    c = mix(c, uTop, smoothstep(.12, .58, h));
    float s = max(dot(d, uSunDir), 0.);
    c += uSun * (pow(s, 900.) * 2.2 + pow(s, 28.) * .24);
    vec2 q = d.xz / (h + .22);
    float cloud = noise(q * 1.5 + uTime * .006) * .55 + noise(q * 3.6 - uTime * .008) * .3 + noise(q * 8.) * .15;
    cloud = smoothstep(.52, .86, cloud) * smoothstep(.03, .2, h);
    c = mix(c, uHor * .55 + uAmb * .5 + uSun * .22, cloud * mix(.5, .2, uLit));
    vec2 g = vec2(atan(d.x, -d.z) * 95., d.y * 110.);
    vec2 cell = floor(g);
    float r = hash(cell);
    vec2 at = vec2(hash(cell + 4.), hash(cell + 8.)) * .7 + .15;
    float star = smoothstep(.13, 0., length(fract(g) - at)) * step(.9, r) * (.45 + .55 * sin(uTime * 1.3 + r * 400.));
    float dark = 1. - smoothstep(.02, .3, dot(uTop, vec3(.33)));
    c += vec3(.86, .91, 1.) * star * dark * smoothstep(.06, .4, h) * (1. - cloud) * 1.1;
    for (int i = 0; i < 4; i++) {
      vec3 b = normalize(uBurst[i].xyz - cameraPosition);
      c += uBurstC[i] * uBurst[i].w * .085 * pow(max(dot(d, b), 0.), 14.);
    }
    gl_FragColor = vec4(c, 1.);
  }`;

const SEA = {
  name: 'Sea',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv4; varying vec3 vP;
    void main(){ vUv4 = textureMatrix * vec4(position, 1.); vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: /* glsl */ `
    ${COMMON}
    uniform sampler2D tDiffuse;
    varying vec4 vUv4; varying vec3 vP;
    void main(){
      float dist = distance(vP, cameraPosition);
      float t = uTime;
      vec2 p = vP.xz;
      vec2 a = vec2(noise(p * vec2(.32, .8) + vec2(t * .35, t * .5)), noise(p * vec2(.4, .95) + vec2(-t * .4, t * .42) + 9.)) - .5;
      vec2 b = vec2(noise(p * vec2(1.3, 3.1) + vec2(t * .8, -t * .7)), noise(p * vec2(1.1, 2.6) - vec2(t * .7, t * .9) + 5.)) - .5;
      vec2 n = a * .65 + b * .35;
      vec2 uv = vUv4.xy / vUv4.w + n * vec2(.035, .11) * clamp(60. / dist, .25, 1.4);
      vec3 mirror = texture2D(tDiffuse, clamp(uv, .002, .998)).rgb;
      vec3 view = normalize(cameraPosition - vP);
      float fres = .3 + .62 * pow(1. - max(view.y, 0.), 4.);
      vec3 deep = mix(uTop, uMid, .3) * vec3(.42, .56, .62);
      vec3 c = mix(deep, mirror, fres);
      c += uSun * pow(max(n.x + n.y, 0.) * 1.9, 5.) * .5;
      float edge = vP.z - 1.2 - sin(t * .5 + p.x * .09) * 1.1 - noise(vec2(p.x * .3, t * .2)) * 1.6;
      float foam = smoothstep(.9, .0, abs(edge)) * (.45 + .55 * noise(p * 3.)) + smoothstep(.35, 0., abs(edge - 3.4 - noise(vec2(p.x * .2, 4.)) * 2.)) * .35 * noise(p * 2.);
      c = mix(c, (uAmb + uSun * .4) * 1.02 + vec3(.16, .11, .07) * uLit, foam * .75);
      gl_FragColor = vec4(c, 1.);
    }`,
};

// Small round lights: street lamps, bulbs, cars and the lanterns on the water.
const LAMP_V = /* glsl */ `
  attribute vec3 iCol; attribute vec4 iMove; // speed along x, along z, twinkle, size
  uniform float uTime, uLit, uPx, uFloor; varying vec3 vC;
  void main(){
    vec3 p = position;
    if (iMove.x != 0.) p.x = mod(p.x + uTime * iMove.x + 130., 260.) - 130.;
    if (iMove.y != 0.) p.z = -13. - mod(-p.z - 13. - uTime * iMove.y, 150.);
    if (uFloor > 0.) p.y += sin(uTime * .9 + position.x * 3.) * .09;
    vec4 v = viewMatrix * modelMatrix * vec4(p, 1.);
    float on = max(uLit, uFloor);
    vC = iCol * on * (1. - iMove.z * (.5 + .5 * sin(uTime * 4. + position.x * 7. + position.z)));
    gl_Position = projectionMatrix * v;
    gl_PointSize = on > .02 ? max(iMove.w * uPx / -v.z, 1.2) : 0.;
  }`;
const LAMP_F = /* glsl */ `
  precision highp float; varying vec3 vC;
  void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 5.) * .55 + smoothstep(.32, .12, r); gl_FragColor = vec4(vC * a * (1. - smoothstep(.85, 1., r)), 1.); }`;

const SPARK_V = /* glsl */ `
  attribute vec3 iInfo; // colour, random, place in the tail (0 is the head)
  uniform vec3 uO, uA, uB; uniform float uT, uR, uLife, uFall, uTail, uPx, uCrackle, uSize;
  varying vec4 vC;
  void main(){
    float lag = iInfo.z;
    float t = max(uT - lag * uTail, 0.);
    float e = 1. - exp(-2.9 * t);
    vec3 p = uO + position * uR * e; p.y -= uFall * uR * t * t;
    vec4 v = viewMatrix * vec4(p, 1.);
    float fade = smoothstep(uLife, uLife * .42, uT + iInfo.y * .35);
    float tw = uT > 1. ? .68 + .32 * sin(uT * 19. + iInfo.y * 60.) : 1.;
    vec3 c = mix(uA, uB, iInfo.x);
    c = mix(c, vec3(1.), .6 * exp(-uT * 5.) + .22 * (1. - lag));
    float crack = uCrackle * step(uLife * .38, uT) * step(.93, fract(iInfo.y * 47. + floor(uT * 22.) * .37)) * step(lag, .01);
    vC = vec4(c * fade * tw * pow(1. - lag, 1.6) * .95 + vec3(1., .95, .85) * crack * fade * 1.6, 1.);
    gl_Position = projectionMatrix * v;
    gl_PointSize = max(uSize * (1. - lag * .55) * (1. + crack * .9) * uPx / -v.z, 1.);
  }`;
const SPARK_F = /* glsl */ `
  precision highp float; varying vec4 vC;
  void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 4.5) * .5 + smoothstep(.42, .1, r) * .8; gl_FragColor = vec4(vC.rgb * a * (1. - smoothstep(.8, 1., r)), 1.); }`;
const ROCKET_V = /* glsl */ `
  attribute float iLag; uniform vec3 uFrom, uTo; uniform float uT, uPx; varying vec3 vC;
  void main(){
    float q = clamp(uT - iLag * .2, 0., 1.);
    vec3 p = mix(uFrom, uTo, 1. - pow(1. - q, 2.2));
    p.x += sin(q * 26.) * .12;
    vec4 v = viewMatrix * vec4(p, 1.);
    vC = mix(vec3(1., .93, .8), vec3(1., .5, .16), iLag) * (1. - iLag) * step(.001, uT) * (1. - smoothstep(.93, 1., uT));
    gl_Position = projectionMatrix * v; gl_PointSize = (1.5 - iLag) * uPx / -v.z;
  }`;
const HALO_V = /* glsl */ `
  uniform vec3 uO; uniform float uR; varying vec2 vQ;
  void main(){ vQ = position.xy; vec4 v = viewMatrix * vec4(uO, 1.); v.xy += position.xy * uR * 2.1; gl_Position = projectionMatrix * v; }`;
const HALO_F = /* glsl */ `
  precision highp float; uniform vec3 uA; uniform float uI; varying vec2 vQ;
  void main(){ float r = length(vQ); gl_FragColor = vec4(uA * uI * pow(max(1. - r, 0.), 2.4), 1.); }`;

/* ---------- Building blocks ---------- */

const rgb = (hex) => new Color(hex);

/** Give a geometry the colour and mode the solid shader needs. */
function paint(geo, hex, mode = MODE.plain, seed = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const c = rgb(hex);
  const col = new Float32Array(n * 3);
  const info = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    col.set([c.r, c.g, c.b], i * 3);
    info.set([seed, mode], i * 2);
  }
  g.setAttribute('iCol', new BufferAttribute(col, 3));
  g.setAttribute('iInfo', new BufferAttribute(info, 2));
  return g;
}
const box = (w, h, d, x, y, z, hex, mode, seed) => paint(new BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex, mode, seed);
const flat = (geo) => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.computeVertexNormals();
  return g;
};

/** The park rises in three terraces from the road to the Mazar. */
const PARK = { x: 18, front: -16, back: -56, steps: [[-16, 0.6], [-21.5, 1.6], [-27, 2.6]] };
const parkY = (z) => PARK.steps.reduce((y, [from, h]) => (z <= from ? h : y), 0);

function park(rnd) {
  const parts = [];
  const W = PARK.x;
  const stone = '#b9ab97';
  PARK.steps.forEach(([z, h], i) => {
    const end = PARK.steps[i + 1]?.[0] ?? PARK.back;
    const d = z - end;
    const mid = (z + end) / 2;
    const under = PARK.steps[i - 1]?.[1] ?? 0;
    parts.push(box(W * 2, h, d, 0, 0, mid, '#64794a', MODE.lawn));
    // Retaining wall, a hedge along it and a path behind that
    parts.push(box(W * 2 + 0.3, h + 0.12, 0.35, 0, 0, z, stone, MODE.marble));
    for (const s of [-1, 1]) {
      parts.push(box(W - 4.4, 0.6, 0.7, (s * (W + 4)) / 2, h, z - 0.75, '#435f38', MODE.leaf));
      parts.push(box(W - 3.2, 0.05, 0.9, (s * (W + 3.2)) / 2, h, z - 2.4, '#c6b699'));
    }
    // Steps up the middle, either side of the water
    for (let k = 0; k < 4; k++) parts.push(box(6.2, ((h - under) * (k + 1)) / 4, 0.4, 0, under, z + 1.4 - k * 0.4, '#cdbfa9', MODE.marble));
    parts.push(box(6.2, 0.06, d, 0, h, mid, '#c6b699'));
    if (i < 2) {
      parts.push(box(2, 0.16, d - 1.6, 0, h, mid, stone, MODE.marble));
      parts.push(box(1.6, 0.2, d - 2, 0, h, mid, '#6fb3c6', MODE.glow));
      for (let k = 0; k < 3; k++) parts.push(paint(new CylinderGeometry(0.03, 0.17, 1.5, 6).translate(0, h + 0.85, end + 1.2 + k * ((d - 2.4) / 2)), '#e6f1f4', MODE.marble, 1));
    }
  });
  for (let i = 0; i < 26; i++) {
    const z = PARK.front - 1 - rnd() * 14;
    const x = (rnd() < 0.5 ? -1 : 1) * (i % 3 ? 1.5 + rnd() * 1.4 : 5 + rnd() * 11);
    parts.push(box(0.22, 0.62 + rnd() * 0.2, 0.18, x, parkY(z), z, ['#e9e4da', '#33506e', '#8c3b3b', '#d9a441', '#3d3a45', '#5c8a6b'][i % 6]));
  }
  return parts;
}

function mazar() {
  const parts = [];
  const marble = '#ddd2c0';
  const trim = '#cbbda7';
  parts.push(box(23, 0.7, 20, 0, 0, 0, '#b3a591', MODE.marble));
  parts.push(box(18, 0.9, 16, 0, 0.7, 0, trim, MODE.marble));
  const floor = 1.6;
  // The walls lean inwards, as the real ones do
  const H = 8.8;
  const bottom = 6;
  const top = 5.05;
  parts.push(paint(flat(new CylinderGeometry(top * Math.SQRT2, bottom * Math.SQRT2, H, 4, 1, false)).rotateY(Math.PI / 4).translate(0, floor + H / 2, 0), marble, MODE.marble));
  const arch = (w, h) => {
    const s = new Shape();
    s.moveTo(-w, 0);
    s.lineTo(-w * 0.96, h * 0.5);
    s.quadraticCurveTo(-w * 0.86, h * 0.8, 0, h);
    s.quadraticCurveTo(w * 0.86, h * 0.8, w * 0.96, h * 0.5);
    s.lineTo(w, 0);
    return s;
  };
  const deep = (shape, depth) => new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
  const lean = Math.atan((bottom - top) / H);
  for (let side = 0; side < 4; side++) {
    const place = (geo, out) => geo.translate(0, 0, out).rotateX(-lean).translate(0, floor, bottom).rotateY((side * Math.PI) / 2);
    // A raised surround leaves the doorway sunk into the wall
    const surround = arch(2.75, 7.5);
    surround.holes.push(arch(1.95, 6.5));
    parts.push(paint(place(deep(surround, 0.55), 0), trim, MODE.marble));
    parts.push(paint(place(deep(arch(1.98, 6.55), 0.03), 0), '#b8793a', MODE.glow));
    for (let i = -2; i <= 2; i++) parts.push(paint(place(new BoxGeometry(0.1, 5.6 - Math.abs(i) * 0.9, 0.1).translate(i * 0.64, 2.8 - Math.abs(i) * 0.45, 0), 0.16), '#3d2d20'));
    for (let i = 1; i <= 7; i++) parts.push(paint(place(new BoxGeometry(i > 5 ? 2.2 : 3.7, 0.1, 0.1).translate(0, i * 0.72, 0), 0.16), '#3d2d20'));
  }
  parts.push(box(10.7, 0.3, 10.7, 0, floor + H, 0, trim, MODE.marble));
  parts.push(box(10.2, 0.45, 10.2, 0, floor + H + 0.3, 0, marble, MODE.marble));
  const spring = floor + H + 0.75;
  parts.push(paint(new CylinderGeometry(4.75, 4.85, 0.5, 40).translate(0, spring + 0.25, 0), trim, MODE.marble));
  const profile = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * (Math.PI / 2);
    profile.push(new Vector2(Math.max(4.6 * Math.cos(a) ** 0.92, 0.001), 5 * Math.sin(a)));
  }
  parts.push(paint(new LatheGeometry(profile, 40).translate(0, spring + 0.5, 0), marble, MODE.marble, 1));
  parts.push(paint(new CylinderGeometry(0.06, 0.16, 1.9, 8).translate(0, spring + 6.3, 0), '#c9a055'));
  return parts.map((g) => g.scale(0.92, 0.92, 0.92).translate(0, parkY(-39), -39));
}

/** A broad shade tree, the kind that lines the paths of the real park. */
function tree() {
  const parts = [paint(new CylinderGeometry(0.13, 0.22, 1.9, 6).translate(0, 0.95, 0), '#5f4a37')];
  for (const [x, y, z, r, c] of [[0, 2.7, 0, 1.25, '#4f7040'], [0.85, 2.35, 0.3, 0.9, '#5a7a48'], [-0.8, 2.4, -0.2, 0.95, '#48683d'], [0.1, 2.3, 0.85, 0.85, '#62814e'], [-0.1, 3.45, -0.1, 0.8, '#5f7e4b']])
    parts.push(paint(new SphereGeometry(r, 9, 7).scale(1, 0.82, 1).translate(x, y, z), c, MODE.leaf));
  return mergeGeometries(parts);
}

function towers() {
  const parts = [];
  const slab = (pts, depth) => {
    const s = new Shape();
    s.moveTo(...pts[0]);
    for (const p of pts.slice(1)) p.length === 4 ? s.quadraticCurveTo(...p) : s.lineTo(...p);
    return new ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 });
  };
  // Bahria Icon: a tall sail beside a shorter one on a shared podium
  const ix = 23;
  const iz = -33;
  parts.push(box(19, 4.2, 10, ix + 7, 0, iz + 3, '#7e8797', MODE.windows, 0.31));
  parts.push(paint(slab([[0, 4], [7.2, 4], [7.2, 44], [4.8, 42.5, 2.6, 38.5], [0.6, 36, 0, 33]], 6).translate(ix, 0, iz), '#6f86a3', MODE.windows, 0.62));
  parts.push(paint(slab([[0, 4], [6, 4], [6, 24], [5.2, 28.5, 0, 31]], 5.4).translate(ix + 9.4, 0, iz + 0.6), '#7890a8', MODE.windows, 0.83));
  parts.push(box(0.35, 41, 6.3, ix + 7.1, 4, iz + 3, '#dfe5ea', MODE.marble));
  parts.push(box(0.3, 6, 0.3, ix + 6.9, 44, iz + 3, '#9aa3ad'));
  // Habib Bank Plaza: a ribbed drum
  const { x, z, r } = HBL;
  parts.push(box(13, 3.2, 11, x, 0, z + 1, '#a8967e', MODE.windows, 0.4));
  parts.push(paint(new CylinderGeometry(r, r, 23, 40, 1, true).translate(x, 14.5, z), '#8d7d69', MODE.cylinder, 0.47));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    parts.push(paint(new BoxGeometry(0.2, 23, 0.34).rotateY(a).translate(x + Math.sin(a) * r, 14.5, z + Math.cos(a) * r), '#d6c6ac'));
  }
  parts.push(paint(new CylinderGeometry(r + 0.35, r + 0.35, 1.1, 40).translate(x, 26.4, z), '#cdbda3'));
  parts.push(paint(new CylinderGeometry(r * 0.62, r * 0.62, 2.2, 28).translate(x, 28, z), '#b9a88f'));
  parts.push(box(0.16, 5, 0.16, x, 29, z, '#9aa3ad'));
  return parts;
}

function beach(rnd) {
  const parts = [];
  parts.push(box(300, 0.75, 0.7, 0, 0, -11.3, '#cbbfae')); // promenade wall
  const cloth = ['#d8483e', '#f0b23c', '#2f8f8a', '#e8e2d4', '#3f6fb0', '#e07b39'];
  for (let i = 0; i < 9; i++) {
    const x = -46 + i * 11.5 + rnd() * 3;
    const z = -8.2 + rnd() * 1.4;
    const c = cloth[i % cloth.length];
    parts.push(box(2.5, 1.05, 1.5, x, 0, z, '#7a5a40'));
    parts.push(box(2.3, 0.95, 0.1, x, 1.05, z - 0.5, '#ffbe6b', MODE.glow));
    for (const sx of [-1.15, 1.15]) parts.push(box(0.09, 2.3, 0.09, x + sx, 0, z + 0.7, '#54402f'));
    parts.push(paint(flat(new ConeGeometry(2.15, 0.95, 4)).rotateY(Math.PI / 4).scale(1, 1, 0.72).translate(x, 2.75, z), c));
  }
  for (let i = 0; i < 12; i++) {
    const x = -50 + rnd() * 100;
    const z = -5.6 + rnd() * 2.2;
    parts.push(box(0.07, 1.7, 0.07, x, 0, z, '#e6ddcc'));
    parts.push(paint(flat(new ConeGeometry(1.25, 0.55, 8)).translate(x, 1.8, z), cloth[(i * 2 + 1) % cloth.length]));
  }
  for (let i = 0; i < 70; i++) {
    const h = 0.62 + rnd() * 0.22;
    parts.push(box(0.22, h, 0.18, -55 + rnd() * 110, 0, -9.6 + rnd() * 7.6, ['#e9e4da', '#33506e', '#8c3b3b', '#d9a441', '#3d3a45', '#5c8a6b'][i % 6]));
  }
  return parts;
}

function camel(cloth) {
  const hide = '#b98a58';
  const parts = [];
  const ball = (sx, sy, sz, x, y, z) => parts.push(paint(new SphereGeometry(1, 10, 8).scale(sx, sy, sz).translate(x, y, z), hide));
  ball(0.95, 0.46, 0.4, 0, 1.75, 0);
  ball(0.42, 0.42, 0.3, -0.05, 2.18, 0);
  const neck = new CylinderGeometry(0.13, 0.2, 1.25, 7).rotateZ(-0.62).translate(1.15, 2.2, 0);
  parts.push(paint(neck, hide));
  ball(0.33, 0.16, 0.15, 1.68, 2.72, 0);
  for (const [x, z] of [[0.6, 0.2], [0.6, -0.2], [-0.62, 0.2], [-0.62, -0.2]]) parts.push(paint(new CylinderGeometry(0.1, 0.07, 1.6, 6).translate(x, 0.8, z), hide));
  parts.push(box(0.95, 0.12, 0.92, -0.02, 2.12, 0, cloth));
  parts.push(box(0.8, 0.5, 0.05, -0.02, 1.66, 0.42, cloth));
  parts.push(box(0.8, 0.12, 0.06, -0.02, 1.6, 0.44, '#f3c552'));
  return mergeGeometries(parts);
}

function palm() {
  const parts = [paint(new CylinderGeometry(0.11, 0.2, 4.4, 6).translate(0, 2.2, 0), '#7c6248')];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const leaf = new PlaneGeometry(0.62, 2.5, 1, 4);
    const p = leaf.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const s = (p.getY(v) + 1.25) / 2.5;
      p.setXYZ(v, p.getX(v) * (1 - s * 0.75) * (0.4 + s * 1.6 * (1 - s) + 0.4), 4.4 + 0.75 * s - 1.65 * s * s, s * 2.2);
    }
    leaf.computeVertexNormals();
    parts.push(paint(leaf.rotateY(a), i % 2 ? '#4f7a43' : '#5f8a4c', MODE.foliage));
  }
  return mergeGeometries(parts);
}

/* ---------- The scene ---------- */

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class City {
  constructor(canvas, clock = Date.now) {
    this.canvas = canvas;
    this.clock = clock;
    this.still = matchMedia('(prefers-reduced-motion: reduce)');
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = LinearSRGBColorSpace;
    this.scene = new Scene();
    this.camera = new PerspectiveCamera(36, 1, 1, 900);
    this.aim = new PerspectiveCamera(36, 1, 1, 900);
    this.live = [];
    this.mode = 'hero';
    this.dark = 0;
    this.darkGoal = 0;
    this.now = 0;
    this.look = { yaw: 0, el: 0 };
    this.lookGoal = { yaw: 0, el: 0 };
    this.view = null;
    this.quality = 1;
    this.slow = 0;
    this.onReady = null;
    this.small = Math.min(innerWidth, innerHeight) < 700;

    this.u = {
      uTop: { value: new Color() }, uMid: { value: new Color() }, uHor: { value: new Color() }, uSun: { value: new Color() }, uAmb: { value: new Color() },
      uSunDir: { value: new Vector3(0, 1, 0) }, uLit: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 },
      uBurst: { value: Array.from({ length: 4 }, () => new Vector4()) }, uBurstC: { value: Array.from({ length: 4 }, () => new Color()) },
    };
    this.build();
    this.drag();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.still.addEventListener('change', () => this.run());
    this.resize();
    this.view = this.still.matches ? this.goal() : { yaw: -0.62, el: 0.42, dist: 330, sx: 0, sy: 0.05 };
    this.from = { ...this.view };
    this.intro = this.still.matches ? 1 : 0;
    this.run();
  }

  build() {
    const { scene, u } = this;
    const rnd = seeded(1947);
    const solid = (side = FrontSide) => new ShaderMaterial({ uniforms: u, vertexShader: SOLID_V, fragmentShader: SOLID_F, side });
    const skin = solid();
    const add = (geo, mat = skin) => {
      const m = new Mesh(geo, mat);
      m.frustumCulled = false;
      scene.add(m);
      return m;
    };

    const dome = add(new SphereGeometry(1, 32, 24), new ShaderMaterial({ uniforms: u, vertexShader: SKY_V, fragmentShader: SKY_F, side: BackSide, depthWrite: false }));
    dome.renderOrder = -1;

    const land = new PlaneGeometry(900, 460).rotateX(-Math.PI / 2).translate(0, 0, -228);
    add(paint(land, '#8a7a66', MODE.ground));
    add(mergeGeometries([...park(rnd), ...mazar(), ...towers(), ...beach(rnd)]));

    this.blocks(rnd, skin);
    this.greenery(rnd, solid(DoubleSide), skin);
    this.lights(rnd);
    this.lanterns();

    this.camels = ['#b3372f', '#2d6f8f', '#c98a1f', '#7a3b74'].map((c, i) => {
      const m = add(camel(c));
      m.scale.setScalar(1.15);
      m.userData = { x: -34 + i * 19, z: -3.2 - (i % 2) * 1.5, dir: i % 2 ? -1 : 1 };
      return m;
    });

    const size = this.small ? 512 : 1024;
    const sea = new Reflector(new PlaneGeometry(900, 330), { shader: SEA, textureWidth: size, textureHeight: size, multisample: 0, clipBias: 0.002 });
    sea.rotateX(-Math.PI / 2);
    sea.position.set(0, 0.02, 164);
    Object.assign(sea.material.uniforms, u);
    sea.frustumCulled = false;
    scene.add(sea);
    this.sea = sea;
  }

  /** The ordinary city: concrete blocks on a street grid, with water tanks on the roofs. */
  blocks(rnd, skin) {
    const homes = [];
    const tanks = [];
    const tints = ['#c9b79c', '#b7a68e', '#d8cbb6', '#a99a87', '#bfae9d', '#9fa3a6', '#cdbba7', '#b59f8b', '#8f9aa6', '#d2c2a3'];
    const wide = this.small ? 9 : 14;
    const deep = this.small ? 11 : 15;
    for (let gx = -wide; gx <= wide; gx++)
      for (let gz = 0; gz < deep; gz++) {
        const cx = gx * 11 + 5.5;
        const cz = -18.5 - gz * 11;
        const reserved = (Math.abs(cx) < 19 && cz > -55) || (cx > 20 && cx < 44 && cz > -40) || (cx < -16 && cx > -34 && cz > -40);
        if (reserved) continue;
        const centre = Math.exp(-((cx / 85) ** 2)) * Math.exp(-(((cz + 85) / 55) ** 2));
        const split = rnd() < 0.72 ? 2 : 1;
        for (let a = 0; a < split; a++)
          for (let b = 0; b < split; b++) {
            const cell = 8.3 / split;
            const w = cell * (0.72 + rnd() * 0.22);
            const d = cell * (0.72 + rnd() * 0.22);
            const tall = split === 1 && rnd() < 0.2 + centre * 0.5;
            const h = tall ? 13 + rnd() * 13 + centre * 14 : 2.6 + rnd() ** 1.7 * 7 + centre * 5;
            const x = cx - 4.15 + cell * (a + 0.5);
            const z = cz - 4.15 + cell * (b + 0.5);
            homes.push([x, h, z, w, d, tints[Math.floor(rnd() * tints.length)], rnd()]);
            if (!tall && rnd() < 0.75) tanks.push([x + (rnd() - 0.5) * w * 0.5, h, z + (rnd() - 0.5) * d * 0.5, rnd()]);
          }
      }
    const cube = () => {
      const g = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
      g.deleteAttribute('uv');
      return g;
    };
    const m = new Matrix4();
    const make = (list, write) => {
      const g = cube();
      const col = new Float32Array(list.length * 3);
      const info = new Float32Array(list.length * 2);
      const mesh = new InstancedMesh(g, skin, list.length);
      list.forEach((it, i) => {
        const { hex, seed, mode } = write(it);
        const c = rgb(hex);
        col.set([c.r, c.g, c.b], i * 3);
        info.set([seed, mode], i * 2);
        mesh.setMatrixAt(i, m);
      });
      g.setAttribute('iCol', new InstancedBufferAttribute(col, 3));
      g.setAttribute('iInfo', new InstancedBufferAttribute(info, 2));
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    };
    make(homes, ([x, h, z, w, d, hex, seed]) => (m.makeScale(w, h, d).setPosition(x, 0, z), { hex, seed, mode: MODE.windows }));
    make(tanks, ([x, h, z, k]) => (m.makeScale(0.8 + k * 0.4, 0.7 + k * 0.3, 0.8).setPosition(x, h, z), { hex: k < 0.4 ? '#3c6e9c' : '#8b7f72', seed: 0, mode: MODE.plain }));
    this.tall = homes.filter(([, h]) => h > 22);
  }

  greenery(rnd, mat, skin) {
    const spots = [];
    for (let i = 0; i < 26; i++) spots.push([-72 + i * 5.8 + rnd() * 1.5, -12.2, 0.85 + rnd() * 0.35]);
    for (const side of [-1, 1])
      for (const [i, z] of [-18, -23.6, -29.4].entries()) spots.push([side * 4.3, z, 0.62 + rnd() * 0.1, PARK.steps[i][1]]);
    const mesh = new InstancedMesh(palm(), mat, spots.length);
    const m = new Matrix4();
    const q = new Quaternion();
    spots.filter(([x]) => Math.abs(x) > 3.5).forEach(([x, z, s, y = 0], i) => {
      q.setFromEuler(new Euler(0, rnd() * 6, (rnd() - 0.5) * 0.14));
      mesh.setMatrixAt(i, m.compose(new Vector3(x, y, z), q, new Vector3(s, s, s)));
    });
    mesh.count = spots.filter(([x]) => Math.abs(x) > 3.5).length;
    mesh.frustumCulled = false;
    this.scene.add(mesh);

    // Shade trees in the park: small by the road, taller at the sides and behind the Mazar
    const shade = [];
    for (const side of [-1, 1]) {
      const plant = (x, z, s) => shade.push([side * x, z, s]);
      for (const x of [8, 12, 16]) {
        plant(x, -19.6, 0.6);
        plant(x + 0.6, -25.2, 0.72);
      }
      for (let z = -31; z > -47; z -= 4) {
        plant(15.6, z, 1.1);
        plant(12.6, z - 2, 0.85);
      }
      for (const x of [2.5, 7, 11.5, 16]) plant(x, -51 - (x % 3), 1.45);
    }
    const trees = new InstancedMesh(tree(), skin, shade.length);
    shade.forEach(([x, z, k], i) => {
      const size = k * (0.88 + rnd() * 0.26);
      q.setFromEuler(new Euler(0, rnd() * 6, 0));
      trees.setMatrixAt(i, m.compose(new Vector3(x + (rnd() - 0.5), parkY(z), z + (rnd() - 0.5)), q, new Vector3(size, size, size)));
    });
    trees.frustumCulled = false;
    this.scene.add(trees);
  }

  points(list, floor = 0) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(list.flatMap((l) => l.p)), 3));
    g.setAttribute('iCol', new BufferAttribute(new Float32Array(list.flatMap((l) => { const c = rgb(l.c); return [c.r, c.g, c.b]; })), 3));
    g.setAttribute('iMove', new BufferAttribute(new Float32Array(list.flatMap((l) => [l.vx ?? 0, l.vz ?? 0, l.tw ?? 0, l.s ?? 1])), 4));
    const mat = new ShaderMaterial({ uniforms: { ...this.u, uFloor: { value: floor } }, vertexShader: LAMP_V, fragmentShader: LAMP_F, blending: AdditiveBlending, depthWrite: false, transparent: true });
    const pts = this.sized(new Points(g, mat));
    pts.frustumCulled = false;
    this.scene.add(pts);
    return pts;
  }

  /** Points are sized in pixels, and the sea's mirror is a different size from the screen. */
  sized(pts) {
    pts.onBeforeRender = (renderer, _scene, camera) => {
      const target = renderer.getRenderTarget();
      const h = target ? target.height : renderer.domElement.height;
      this.u.uPx.value = (h * camera.projectionMatrix.elements[5]) / 2;
      pts.material.uniformsNeedUpdate = true;
    };
    return pts;
  }

  lights(rnd) {
    const list = [];
    for (let x = -130; x <= 130; x += 6.5) list.push({ p: [x, 3.4, -12.1], c: '#ffb765', s: 1.5 });
    // Lamps along the park paths
    for (const side of [-1, 1]) {
      for (const z of [-17.4, -20.4, -22.9, -26, -28.4]) list.push({ p: [side * 3.4, parkY(z) + 1.3, z], c: '#ffc27a', s: 1 });
      for (const [z, h] of PARK.steps) for (const x of [7, 11.5, 16]) list.push({ p: [side * x, h + 1.3, z - 2.4], c: '#ffc27a', s: 0.9 });
    }
    // Festoon bulbs along the beach
    for (let x = -60; x < 60; x += 8)
      for (let k = 0; k < 11; k++) {
        const s = k / 11;
        list.push({ p: [x + s * 8, 3.7 - Math.sin(s * Math.PI) * 1.1, -9.9], c: ['#ffd28a', '#ff9d5c', '#ffe7b8'][k % 3], s: 0.5, tw: 0.25 });
      }
    for (let i = 0; i < 54; i++) {
      const way = i % 2 ? 1 : -1;
      list.push({ p: [-130 + rnd() * 260, 0.7, -13.4 - (way > 0 ? 0 : 1.1)], c: way > 0 ? '#ffe9c4' : '#ff4a36', s: 0.85, vx: way * (5 + rnd() * 5) });
    }
    for (const x of [-55, -44, 44, 55, 66, -66])
      for (let i = 0; i < 8; i++) list.push({ p: [x + (i % 2 ? 0.5 : -0.5), 0.7, -14 - rnd() * 140], c: i % 2 ? '#ffe9c4' : '#ff4a36', s: 0.85, vz: (i % 2 ? 1 : -1) * (4 + rnd() * 4) });
    list.push({ p: [29.9, 50.2, -30], c: '#ff4030', s: 2, tw: 0.9 }, { p: [HBL.x, 34, HBL.z], c: '#ff4030', s: 1.6, tw: 0.9 });
    for (const [x, h, z] of this.tall.slice(0, 16)) list.push({ p: [x, h + 0.4, z], c: '#ff4030', s: 1.1, tw: 0.8 });
    this.points(list);
  }

  /** One paper lantern on the water for every sealed wish. */
  lanterns() {
    const list = Array.from({ length: 160 }, (_, i) => {
      const spread = 9 + Math.sqrt(i + 1) * 4.2;
      const a = i * 2.39996;
      return { p: [Math.cos(a) * spread, 0.45, 24 + Math.sin(a) * spread * 0.36], c: i % 5 ? '#ffb24d' : '#ff8a5c', s: 1.9, tw: 0.22 };
    });
    this.lamps = this.points(list, 0.75);
    this.fuses = 0;
  }

  set fuses(n) {
    this.lamps.geometry.setDrawRange(0, Math.min(n, 160));
  }

  /* ---------- Camera ---------- */

  goal() {
    const wide = this.wide;
    const g = { yaw: this.lookGoal.yaw, el: 0.03 + this.lookGoal.el, dist: wide ? 118 : 124, sx: 0, sy: wide ? 0.165 : 0.16 };
    if (this.mode === 'maker') {
      if (wide) g.sx = 0.17;
      else g.sy = -0.17;
    }
    if (this.mode === 'sky') {
      g.dist += 12;
      g.sy = wide ? 0.24 : 0.23;
    }
    return g;
  }

  place(cam, v) {
    const c = Math.cos(v.el);
    cam.position.set(PIVOT.x + v.dist * Math.sin(v.yaw) * c, PIVOT.y + v.dist * Math.sin(v.el), PIVOT.z + v.dist * Math.cos(v.yaw) * c);
    cam.lookAt(PIVOT);
    // Shifting the frame instead of tilting keeps the towers upright
    cam.setViewOffset(this.w, this.h, -v.sx * this.w, -v.sy * this.h, this.w, this.h);
    cam.updateMatrixWorld();
  }

  setView(mode) {
    this.mode = mode;
    if (this.still.matches) this.paintStill();
  }

  drag() {
    const { canvas } = this;
    let last = null;
    canvas.addEventListener('pointerdown', (e) => {
      last = [e.clientX, e.clientY];
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('held');
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!last) return;
      const k = 1.5 / Math.min(this.w, 900);
      this.lookGoal.yaw = clamp(this.lookGoal.yaw - (e.clientX - last[0]) * k, -0.75, 0.75);
      this.lookGoal.el = clamp(this.lookGoal.el + (e.clientY - last[1]) * k, 0, 0.62);
      last = [e.clientX, e.clientY];
      if (this.still.matches) this.paintStill();
    });
    for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { last = null; canvas.classList.remove('held'); });
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.w = w;
    this.h = h;
    this.wide = w >= 900;
    const cap = this.small ? 1.75 : 1.6;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap) * this.quality);
    this.renderer.setSize(w, h, false);
    for (const cam of [this.camera, this.aim]) {
      cam.aspect = w / h;
      cam.fov = this.wide ? 36 : clamp(66 - (w / h) * 26, 38, 56);
      cam.updateProjectionMatrix();
    }
    if (this.still.matches && this.view) this.paintStill();
  }

  /* ---------- Fireworks ---------- */

  /** x is a fraction of the width, y of the sky's height, both as seen on screen. */
  launch(g, { x = 0.5, y = 0.4, scale = 1, delay = 0 } = {}) {
    const cam = this.aim;
    const v = this.goal();
    this.place(cam, v);
    const forward = new Vector3();
    cam.getWorldDirection(forward);
    const eye = new Vector3(forward.x, 0, forward.z).normalize().multiplyScalar(5000).add(cam.position);
    const horizon = eye.project(cam).y;
    const ray = new Vector3(x * 2 - 1, 1 - y * (1 - horizon), 0.5).unproject(cam).sub(cam.position).normalize();
    const depth = v.dist * 0.95;
    const to = ray.multiplyScalar(depth / ray.dot(forward)).add(cam.position);
    const tall = 2 * depth * Math.tan((cam.fov * Math.PI) / 360);
    const room = Math.min((this.w / this.h) * (this.wide ? 0.52 : 0.95), 0.8) * tall;
    const r = room * 0.27 * (0.86 + g.size * 0.07) * scale;
    const from = new Vector3(to.x + (Math.random() - 0.5) * 9, 0.4, 7);
    const right = new Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
    const up = new Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const item = this.burst(g, from, to, r, right, up, forward);
    item.t0 = this.now + delay;
    if (this.still.matches) {
      item.keep = true;
      this.live.push(item);
      while (this.live.length > 5) this.drop(this.live[0]);
      this.darkGoal = 1;
      this.paintStill();
    } else {
      this.live.push(item);
      this.darkGoal = 1;
    }
  }

  burst(g, from, to, r, right, up, forward) {
    const TAIL = 10;
    const parts = particles(g);
    const pos = new Float32Array(parts.length * TAIL * 3);
    const info = new Float32Array(parts.length * TAIL * 3);
    const d = new Vector3();
    parts.forEach((p, i) => {
      d.set(0, 0, 0).addScaledVector(right, p.x).addScaledVector(up, -p.y).addScaledVector(forward, p.z);
      for (let k = 0; k < TAIL; k++) {
        pos.set([d.x, d.y, d.z], (i * TAIL + k) * 3);
        info.set([p.c, p.k, k / TAIL], (i * TAIL + k) * 3);
      }
    });
    const a = new Color().setHSL(hue(g.outer) / 360, 0.95, 0.58);
    const b = new Color().setHSL(hue(g.inner) / 360, 0.95, 0.6);
    const glowing = (vertexShader, fragmentShader, uniforms) =>
      new ShaderMaterial({ vertexShader, fragmentShader, uniforms, blending: AdditiveBlending, depthWrite: false, transparent: true });
    const heavy = isHeavy(g);
    const uT = { value: 0 };

    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('iInfo', new BufferAttribute(info, 3));
    const sparks = this.sized(new Points(geo, glowing(SPARK_V, SPARK_F, {
      uO: { value: to }, uA: { value: a }, uB: { value: b }, uT, uR: { value: r }, uLife: { value: lifeOf(g) }, uFall: { value: heavy ? 0.13 : 0.035 },
      uTail: { value: heavy ? 0.6 : 0.36 }, uCrackle: { value: g.crackle }, uSize: { value: Math.max(r * 0.068, 0.7) }, uPx: this.u.uPx,
    })));
    const halo = new Mesh(new PlaneGeometry(2, 2), glowing(HALO_V, HALO_F, { uO: { value: to }, uR: { value: r }, uA: { value: a }, uI: { value: 0 } }));

    const trail = new BufferGeometry();
    trail.setAttribute('position', new BufferAttribute(new Float32Array(34 * 3), 3));
    trail.setAttribute('iLag', new BufferAttribute(Float32Array.from({ length: 34 }, (_, i) => i / 34), 1));
    const rocket = this.sized(new Points(trail, glowing(ROCKET_V, LAMP_F, { uFrom: { value: from }, uTo: { value: to }, uT: { value: 0 }, uPx: this.u.uPx })));

    const group = new Group();
    group.add(halo, sparks, rocket);
    for (const o of group.children) o.frustumCulled = false;
    group.visible = false;
    this.scene.add(group);
    return { g, group, halo, sparks, rocket, to, a, r, uT, life: lifeOf(g), t0: 0, light: 0 };
  }

  drop(item) {
    this.live = this.live.filter((f) => f !== item);
    this.scene.remove(item.group);
    for (const o of item.group.children) {
      o.geometry.dispose();
      o.material.dispose();
    }
  }

  clear() {
    for (const f of [...this.live]) this.drop(f);
    if (this.still.matches) this.paintStill();
  }

  /* ---------- Time ---------- */

  daylight() {
    const { alt, evening } = sunOver(this.clock());
    // Night falls over the city whenever something launches, then the real hour returns.
    const at = alt + (Math.min(alt, -15) - alt) * ease(this.dark);
    let i = DAY.findIndex((d) => d.at > at);
    if (i < 0) i = DAY.length - 1;
    const hi = DAY[Math.max(i, 0)];
    const lo = DAY[Math.max(i - 1, 0)];
    const k = hi === lo ? 0 : clamp((at - lo.at) / (hi.at - lo.at), 0, 1);
    ['uTop', 'uMid', 'uHor', 'uSun', 'uAmb'].forEach((name, j) => this.u[name].value.lerpColors(lo.c[j], hi.c[j], k));
    this.u.uLit.value = lo.lit + (hi.lit - lo.lit) * k;
    const side = evening ? -1 : 1;
    const h = (clamp(at, -4, 60) * Math.PI) / 180;
    this.u.uSunDir.value.set(side * Math.cos(h) * 0.8, Math.sin(h), at < 14 ? -0.42 : 0.55).normalize();
    this.isNight = at < -4;
  }

  update(t) {
    this.now = t;
    this.u.uTime.value = t % 3600;
    for (const f of [...this.live]) {
      const s = f.keep ? RISE + 0.8 : t - f.t0;
      f.group.visible = s >= 0;
      if (s < 0) continue;
      const open = s - RISE;
      if (open > f.life + 0.2) {
        this.drop(f);
        continue;
      }
      f.rocket.visible = open < 0;
      f.sparks.visible = f.halo.visible = open >= 0;
      f.rocket.material.uniforms.uT.value = Math.max(s, 0.002) / RISE;
      f.uT.value = Math.max(open, 0);
      f.light = open < 0 ? 0 : (0.55 * Math.exp(-open * 3.4) + 0.5 * Math.max(0, 1 - open / f.life)) * Math.min(1.5, f.r / 14);
      f.halo.material.uniforms.uI.value = open < 0 ? 0 : 0.12 * Math.max(0, 1 - open / f.life) + 0.42 * Math.exp(-open * 5);
    }
    const bright = this.live.filter((f) => f.light > 0).sort((p, q) => q.light - p.light);
    for (let i = 0; i < 4; i++) {
      const f = bright[i];
      if (f) {
        this.u.uBurst.value[i].set(f.to.x, f.to.y, f.to.z, f.light * 2);
        this.u.uBurstC.value[i].copy(f.a);
      } else this.u.uBurst.value[i].w = 0;
    }
    for (const c of this.camels) {
      const d = c.userData;
      const x = d.x + d.dir * ((t * 0.45) % 60);
      c.position.set(((x + 150) % 100) - 50, Math.abs(Math.sin(t * 1.7 + d.x)) * 0.07, d.z);
      c.rotation.set(0, d.dir > 0 ? 0 : Math.PI, Math.sin(t * 1.7 + d.x) * 0.025);
    }
    if (!this.live.length && this.mode !== 'sky') this.darkGoal = 0;
  }

  render(cam = this.camera) {
    this.daylight();
    this.renderer.render(this.scene, cam);
  }

  paintStill() {
    if (!this.w) return;
    this.dark = this.live.length || this.mode === 'sky' ? 1 : 0;
    this.look = { ...this.lookGoal };
    this.view = this.goal();
    this.place(this.camera, this.view);
    this.update(12);
    this.render();
    this.ready();
  }

  refresh() {
    if (this.still.matches) this.paintStill();
  }

  ready() {
    if (this.onReady) {
      this.onReady();
      this.onReady = null;
    }
  }

  run() {
    cancelAnimationFrame(this.frame);
    if (this.still.matches) return this.paintStill();
    let last = 0;
    const loop = (ms) => {
      this.frame = requestAnimationFrame(loop);
      const gap = ms - last;
      const busy = this.live.length || this.intro < 1 || this.canvas.classList.contains('held');
      if (!busy && gap < 30) return; // a calm sea only needs 30fps
      last = ms;
      const dt = Math.min(gap / 1000, 0.1);
      this.watch(gap);
      this.dark = clamp(this.dark + Math.sign(this.darkGoal - this.dark) * dt * (this.darkGoal ? 1.1 : 0.35), 0, 1);

      const goal = this.goal();
      goal.yaw += Math.sin(ms / 9000) * 0.045;
      if (this.intro < 1) {
        this.intro = Math.min(1, this.intro + dt / 4.6);
        const k = ease(this.intro);
        for (const key of Object.keys(goal)) this.view[key] = this.from[key] + (goal[key] - this.from[key]) * k;
      } else {
        const k = 1 - Math.exp(-3.4 * dt);
        for (const key of Object.keys(goal)) this.view[key] += (goal[key] - this.view[key]) * k;
      }
      this.place(this.camera, this.view);
      this.update(ms / 1000);
      this.render();
      this.ready();
    };
    this.frame = requestAnimationFrame(loop);
  }

  /** Lower the resolution on devices that cannot keep up. */
  watch(gap) {
    if (gap > 200) return;
    this.slow = this.slow * 0.95 + (gap > 38 ? 1 : 0) * 0.05;
    if (this.slow > 0.6 && this.quality > 0.7) {
      this.quality *= 0.75;
      this.slow = 0;
      this.resize();
    }
  }

  /** One still of this firework over the city at night, as a w by h canvas. */
  capture(g, w, h) {
    const keep = { live: this.live, view: this.view, dark: this.dark, mode: this.mode, w: this.w, h: this.h, wide: this.wide, look: this.lookGoal };
    for (const f of keep.live) f.group.visible = false;
    Object.assign(this, { live: [], dark: 1, mode: 'sky', w, h, wide: false, lookGoal: { yaw: 0, el: 0.02 } });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    for (const cam of [this.camera, this.aim]) {
      cam.aspect = w / h;
      cam.fov = 52;
      cam.updateProjectionMatrix();
    }
    const view = this.goal();
    this.place(this.camera, view);
    const forward = new Vector3();
    this.camera.getWorldDirection(forward);
    const tall = 2 * view.dist * Math.tan((52 * Math.PI) / 360);
    const to = new Vector3(0, 13 + tall * 0.34, -14);
    const f = this.burst(g, new Vector3(0, 0, 7), to, ((tall * w) / h) * 0.35, new Vector3(1, 0, 0), new Vector3(0, 1, 0), forward);
    f.keep = true;
    this.live = [f];
    this.update(this.now);
    this.render();
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    out.getContext('2d').drawImage(this.canvas, 0, 0);
    this.drop(f);
    Object.assign(this, { live: keep.live, view: keep.view, dark: keep.dark, mode: keep.mode, wide: keep.wide, lookGoal: keep.look });
    this.resize();
    if (this.still.matches) this.paintStill();
    return out;
  }
}
