// Geometry builder: merges thousands of boxes/quads into one BufferGeometry (one draw call)
// Attributes: position / normal / color / uv (facade coordinates: u = metres along the facade, v = height above ground; roofs u=-1) / wp (vec3: bay width, storey height, seed)
import * as THREE from 'three';

const _c = new THREE.Color();
export class GB {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.wp = []; }
  col(hex) { if (hex instanceof THREE.Color) return hex; return _c.set(hex).clone(); }
  // Quad (a,b,c,d counter-clockwise, seen from outside)
  quad(a, b, c, d, nrm, col, uvs = null, wp = [0, 0, 0]) {
    const C = this.col(col), U = uvs || [[-1, -1], [-1, -1], [-1, -1], [-1, -1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const v = [a, b, c, d][i]; this.p.push(v[0], v[1], v[2]); this.n.push(nrm[0], nrm[1], nrm[2]);
      this.c.push(C.r, C.g, C.b); this.uv.push(U[i][0], U[i][1]); this.wp.push(wp[0], wp[1], wp[2]);
    }
  }
  tri(a, b, c, nrm, col) {
    const C = this.col(col);
    for (const v of [a, b, c]) { this.p.push(...v); this.n.push(...nrm); this.c.push(C.r, C.g, C.b); this.uv.push(-1, -1); this.wp.push(0, 0, 0); }
  }
  // Axis-aligned box; wall/roof colours; with facade=true the walls get facade uvs (windows)
  box(x0, x1, y0, y1, z0, z1, wall, roof = wall, o = {}) {
    const W = this.col(wall), R = this.col(roof), wp = o.wp || [0, 0, 0], fac = !!o.facade;
    const fu = (u0, u1) => fac ? [[u0, y0], [u1, y0], [u1, y1], [u0, y1]] : null;
    const dx = x1 - x0, dz = z1 - z0;
    if (!o.noSides) {
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], W, fu(0, dx), wp);          // south +z
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], W, fu(0, dx), wp);         // north -z
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], W, fu(0, dz), wp);          // east +x
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], W, fu(0, dz), wp);         // west -x
    }
    if (!o.noTop) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], R);
    if (o.bottom) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], R);
  }
  // Horizontal quad (at height y)
  flat(x0, x1, z0, z1, y, col) { this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], col); }
  // Gabled roof (ridge along x or z)
  gable(x0, x1, z0, z1, y0, h, col, wallCol, alongX = true) {
    const C = this.col(col), Wc = this.col(wallCol);
    if (alongX) {
      const zm = (z0 + z1) / 2, yt = y0 + h, sl = Math.hypot(h, (z1 - z0) / 2), ny = ((z1 - z0) / 2) / sl, nz = h / sl;
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, yt, zm], [x0, yt, zm], [0, ny, nz], C);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, yt, zm], [x1, yt, zm], [0, ny, -nz], C);
      this.tri([x1, y0, z1], [x1, y0, z0], [x1, yt, zm], [1, 0, 0], Wc);
      this.tri([x0, y0, z0], [x0, y0, z1], [x0, yt, zm], [-1, 0, 0], Wc);
    } else {
      const xm = (x0 + x1) / 2, yt = y0 + h, sl = Math.hypot(h, (x1 - x0) / 2), ny = ((x1 - x0) / 2) / sl, nx = h / sl;
      this.quad([x1, y0, z1], [x1, y0, z0], [xm, yt, z0], [xm, yt, z1], [nx, ny, 0], C);
      this.quad([x0, y0, z0], [x0, y0, z1], [xm, yt, z1], [xm, yt, z0], [-nx, ny, 0], C);
      this.tri([x0, y0, z1], [x1, y0, z1], [xm, yt, z1], [0, 0, 1], Wc);
      this.tri([x1, y0, z0], [x0, y0, z0], [xm, yt, z0], [0, 0, -1], Wc);
    }
  }
  // Vertical cylinder (water towers, columns)
  cyl(x, z, r, y0, y1, col, seg = 10, top = true) {
    const C = this.col(col);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, am = (a0 + a1) / 2;
      const p0 = [x + Math.cos(a0) * r, z + Math.sin(a0) * r], p1 = [x + Math.cos(a1) * r, z + Math.sin(a1) * r];
      this.quad([p1[0], y0, p1[1]], [p0[0], y0, p0[1]], [p0[0], y1, p0[1]], [p1[0], y1, p1[1]], [Math.cos(am), 0, Math.sin(am)], C);
      if (top) this.tri([x, y1, z], [p1[0], y1, p1[1]], [p0[0], y1, p0[1]], [0, 1, 0], C);
    }
  }
  // Ellipse on the ground (pond, flower bed)
  disc(x, z, rx, rz, y, col, seg = 40) {
    const C = this.col(col);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      this.tri([x, y, z], [x + Math.cos(a1) * rx, y, z + Math.sin(a1) * rz], [x + Math.cos(a0) * rx, y, z + Math.sin(a0) * rz], [0, 1, 0], C);
    }
  }
  // Ring band on a plane (running track, pond bank)
  ring(x, z, rx0, rz0, rx1, rz1, y, col, seg = 48) {
    const C = this.col(col);
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      const q = (a, rx, rz) => [x + Math.cos(a) * rx, y, z + Math.sin(a) * rz];
      this.quad(q(a1, rx1, rz1), q(a0, rx1, rz1), q(a0, rx0, rz0), q(a1, rx0, rz0), [0, 1, 0], C);
    }
  }
  // Stadium track shape (semicircle at each end + straights)
  stadium(cx, cz, L, r0, r1, y, col, seg = 20) {
    const C = this.col(col), pts = a => a;
    const edge = (r) => {
      const P = [];
      for (let i = 0; i <= seg; i++) { const a = -Math.PI / 2 + i / seg * Math.PI; P.push([cx + L / 2 + Math.cos(a) * r, cz + Math.sin(a) * r]); }
      for (let i = 0; i <= seg; i++) { const a = Math.PI / 2 + i / seg * Math.PI; P.push([cx - L / 2 + Math.cos(a) * r, cz + Math.sin(a) * r]); }
      return P;
    };
    const A = edge(r0), B = edge(r1);
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      this.quad([B[j][0], y, B[j][1]], [B[i][0], y, B[i][1]], [A[i][0], y, A[i][1]], [A[j][0], y, A[j][1]], [0, 1, 0], C);
    }
    return pts;
  }
  // Rounded-corner prism (tower with radiused corners); facade uvs run along the perimeter in metres
  roundPrism(x0, x1, z0, z1, r, y0, y1, wall, roof = wall, o = {}) {
    const W = this.col(wall), R = this.col(roof), wp = o.wp || [0, 0, 0], fac = !!o.facade, seg = o.seg || 6;
    r = Math.min(r, (x1 - x0) / 2 - .01, (z1 - z0) / 2 - .01);
    const C = [[x1 - r, z1 - r, 0], [x0 + r, z1 - r, Math.PI / 2], [x0 + r, z0 + r, Math.PI], [x1 - r, z0 + r, Math.PI * 1.5]], P = [];
    for (const [cx, cz, a0] of C) for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI / 2; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); }
    let u = 0; const n = P.length;
    if (!o.noSides) for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      const uv = fac ? [[u + L, y0], [u, y0], [u, y1], [u + L, y1]] : null;
      this.quad([b[0], y0, b[1]], [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [nx, 0, nz], W, uv, wp); u += L;
    }
    if (!o.noTop) { const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; this.tri([cx, y1, cz], [b[0], y1, b[1]], [a[0], y1, a[1]], [0, 1, 0], R); } }
  }
  // Soft block: rounded plan corners AND a rounded (bevelled) top edge — a pebble/cushion instead of a box
  soft(x0, x1, y0, y1, z0, z1, col, o = {}) {
    const Cc = this.col(col), seg = o.seg || 5, rs = o.rs || 4;
    const hw = (x1 - x0) / 2, hd = (z1 - z0) / 2;
    const rc = Math.max(.01, Math.min(Math.min(hw, hd) * (o.round ?? .9), Math.min(hw, hd) - .002));
    const b = Math.max(.005, Math.min(rc * .95, (y1 - y0) * (o.dome ?? .5)));
    const C = [[x1 - rc, z1 - rc, 0], [x0 + rc, z1 - rc, Math.PI / 2], [x0 + rc, z0 + rc, Math.PI], [x1 - rc, z0 + rc, Math.PI * 1.5]];
    const ring = (e, y) => { const P = []; for (const [cx, cz, a0] of C) for (let i = 0; i <= seg; i++) { const a = a0 + i / seg * Math.PI / 2; P.push([cx + Math.cos(a) * (rc - e), y, cz + Math.sin(a) * (rc - e), Math.cos(a), Math.sin(a)]); } return P; };
    const rings = [[ring(0, y0), 0], [ring(0, y1 - b), 0]];
    for (let k = 1; k <= rs; k++) { const th = k / rs * Math.PI / 2; rings.push([ring(b * (1 - Math.cos(th)), y1 - b + b * Math.sin(th)), th]); }
    for (let r = 0; r < rings.length - 1; r++) { const [A, ta] = rings[r], [B, tb] = rings[r + 1], tm = (ta + tb) / 2, c = Math.cos(tm), s = Math.sin(tm);
      for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length, a = A[i], a2 = A[j], bb = B[i], b2 = B[j];
        if (Math.hypot(a2[0] - a[0], a2[2] - a[2]) < 1e-5 && Math.hypot(b2[0] - bb[0], b2[2] - bb[2]) < 1e-5) continue;
        const nx = (a[3] + a2[3]) / 2, nz = (a[4] + a2[4]) / 2, L = Math.hypot(nx, nz) || 1;
        this.quad([a2[0], a2[1], a2[2]], [a[0], a[1], a[2]], [bb[0], bb[1], bb[2]], [b2[0], b2[1], b2[2]], [nx / L * c, s, nz / L * c], Cc); } }
    const T = rings[rings.length - 1][0], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    for (let i = 0; i < T.length; i++) { const a = T[i], b2 = T[(i + 1) % T.length]; this.tri([cx, y1, cz], [b2[0], y1, b2[2]], [a[0], y1, a[2]], [0, 1, 0], Cc); }
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('wp', new THREE.Float32BufferAttribute(this.wp, 3));
    g.computeBoundingSphere();
    return g;
  }
}
