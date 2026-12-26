/* --------------------------------------------------------------------------
   SPECIAL DAYS - BOUQUET (Three.js)
   The centerpiece of an event with centerpiece: 'bouquet', in place of the
   particle heart (SpecialEventsHeart), same contract: create(panel, options)
   → { start, destroy }.

   Two bouquets, picked by the event's theme:
     blossom → Sophia, the flower of the day they became a couple, in every
               stage from bud to full bloom, with a few white tana
     lilac   → hydrangea drifting from blue to lilac, under a clear film
   Everything is built in code (petals, folded paper, ribbon), in small steps
   while the seal is still on screen. On opening, two butterflies fly round from
   the foot to the top: the paper appears in their wake and the flowers open.
   Drag to turn it; let go and it turns back to face her.
   Reduced motion: the finished bouquet, still, redrawn only while dragged.
   No photos: the day downloads no photo data at all.
   -------------------------------------------------------------------------- */

const SpecialEventsBouquet = (function () {
  'use strict';

  const TAU = Math.PI * 2, GOLDEN = Math.PI * (3 - Math.sqrt(5));
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
  const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ── The bouquets ───────────────────────────────────────────────────────
  const VARIANTS = {
    // 8/3: Sophia, the flowers of the day they became a couple, with a touch of white tana
    sophia: { open: 24, half: 20, buds: 20, skirt: 30, sprigs: [1, 2, 1, 3, 1, 2, 1], leaves: 7, tissue: '#f2bccb', sheets: ['#ecdfd6', '#e9c3cc'], ribbon: '#ff9dbf' },
    // 20/10: hydrangea, the flower of gratitude. One family of colour that drifts from blue to lilac across the bouquet
    hydrangea: { heads: true, leaves: 0, tissue: '#e6e1ec', sheets: ['#efebe6', '#e6e2ea'], film: '#eef0ff', ribbon: '#a7b4f0', hues: ['#6c8cd8', '#9290dd', '#b78ad4'], pale: '#c3cdee' }
  };

  // ── Shadow between petals (as light that gets in from around) ──────────
  const GRID = 64;
  const RAYS = Array.from({ length: 26 }, (_, i) => { const y = 1 - 2 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y), w = i * GOLDEN; return [r * Math.cos(w), y, r * Math.sin(w)]; });
  class Shade {
    constructor(half) { this.h = half; this.w = 2 * half / GRID; this.g = new Uint8Array(GRID ** 3); }
    cell(x, y, z) { const h = this.h, w = this.w, i = Math.floor((x + h) / w), j = Math.floor((y + h) / w), k = Math.floor((z + h) / w); return i < 0 || j < 0 || k < 0 || i >= GRID || j >= GRID || k >= GRID ? -1 : (k * GRID + j) * GRID + i; }
    mark(p) { const c = this.cell(p[0], p[1], p[2]); if (c >= 0) this.g[c] = 1; }
    at(p, n) {
      let open = 0, all = 0; const w = this.w;
      for (const d of RAYS) {
        const c = dot(d, n); if (c < 0.1) continue;
        const weight = c * (0.55 + 0.45 * d[1]); all += weight; let free = 1;
        for (let s = 1.9; s < 15; s += 1.1) { const i = this.cell(p[0] + d[0] * s * w, p[1] + d[1] * s * w, p[2] + d[2] * s * w); if (i < 0) break; if (this.g[i]) { free = 0.75 * smooth(4, 15, s); break; } }
        open += weight * free;
      }
      return all ? clamp(1.05 * Math.pow(open / all, 0.75)) : 1;
    }
  }

  // ── Surfaces → geometry ────────────────────────────────────────────────
  function normalAt(P, a, b) { const e = 0.01; return norm(cross(sub(P(a + e, b), P(a - e, b)), sub(P(a, b + e), P(a, b - e)))); }
  class Builder {
    constructor() { this.pos = []; this.nor = []; this.col = []; this.uv = []; this.idx = []; this.dense = []; }
    surface(P, color, na, nb, facing) {
      const base = this.pos.length / 3;
      for (let j = 0; j <= nb * 2; j++) for (let i = 0; i <= na * 2; i++) this.dense.push(P(-1 + i / na, j / (nb * 2)));
      for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) {
        const a = -1 + 2 * i / na, b = j / nb;
        this.pos.push(...P(a, b)); this.nor.push(...(facing || normalAt(P, a, clamp(b, 0.012, 1)))); this.col.push(...color(a, b)); this.uv.push(this.open === false ? a * 0.5 : a, b);
      }
      for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const k = base + j * (na + 1) + i; this.idx.push(k, k + 1, k + na + 1, k + 1, k + na + 2, k + na + 1); }
    }
    tube(C, radius, color, ns = 10, nr = 6) {
      const base = this.pos.length / 3, along = norm(sub(C(1), C(0))), ref = Math.abs(along[0]) < 0.6 ? [1, 0, 0] : [0, 0, 1];
      for (let j = 0; j <= ns; j++) {
        const s = j / ns, c = C(s), d = norm(sub(C(Math.min(1, s + 0.02)), C(Math.max(0, s - 0.02)))), u = norm(cross(d, ref)), v = cross(d, u);
        for (let i = 0; i <= nr; i++) { const w = i / nr * TAU, n = [0, 1, 2].map(k => u[k] * Math.cos(w) + v[k] * Math.sin(w)), r = radius(s); this.pos.push(...[0, 1, 2].map(k => c[k] + n[k] * r)); this.nor.push(...n); this.col.push(...color(s)); this.uv.push(0, 0); }
      }
      for (let j = 0; j < ns; j++) for (let i = 0; i < nr; i++) { const k = base + j * (nr + 1) + i; this.idx.push(k, k + 1, k + nr + 1, k + 1, k + nr + 2, k + nr + 1); }
    }
    // A flower: brought to radius 1 with its face at a known height, then shaded
    finish({ radius, face, floor = 0.3, shade = true }) {
      if (radius) {
        const rs = []; let top = -9; for (let i = 0; i < this.pos.length; i += 3) { rs.push(Math.hypot(this.pos[i], this.pos[i + 2])); top = Math.max(top, this.pos[i + 1]); }
        rs.sort((a, b) => a - b); const k = radius / rs[Math.floor(rs.length * 0.97)], y = face - top * k;
        const fit = p => [p[0] * k, p[1] * k + y, p[2] * k];
        for (let i = 0; i < this.pos.length; i += 3) this.pos.splice(i, 3, ...fit(this.pos.slice(i, i + 3)));
        this.dense = this.dense.map(fit);
      }
      const g = new THREE.BufferGeometry(), ao = [], S = new Shade(radius ? 1.7 : 3.2);
      if (shade) this.dense.forEach(p => S.mark(p));
      for (let i = 0; i < this.pos.length; i += 3) { const p = this.pos.slice(i, i + 3), n = this.nor.slice(i, i + 3); ao.push(...(shade ? [lerp(floor, 1, S.at(p, n)), lerp(floor, 1, S.at(p, mul3(n, -1)))] : [1, 1])); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col.map(c => Math.pow(c, 2.2)), 3)); g.setAttribute('aAo', new THREE.Float32BufferAttribute(ao, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
      g.setIndex(this.idx); return g;
    }
  }

  // ── Sophia ─────────────────────────────────────────────────────────────
  // From the photo: hot pink, paler toward the lips and on the outer petals, a crowded ruffled heart
  const PINK = { deep: hex('#a50c4a'), body: hex('#ea3580'), lip: hex('#ff9cc6'), outer: hex('#ff8fbc') };
  const GREEN = { stem: hex('#6f9a4c'), sepal: hex('#86ad58'), tip: hex('#b9cf84'), leaf: hex('#4f7a45'), leafDeep: hex('#2f5434') };
  const STAGES = {
    open: { count: 58, spread: 1.22, length: [0.86, 1.02, 1.0], mid: [0.04, 0.66, 1.1], lip: [0.55, 1.15, 0.7], half: [0.52, 0.70, 1.0], bowl: [0.35, 1.32, 0.8], loose: 0.17, frill: 0.030 },
    half: { count: 32, spread: 1.15, length: [0.82, 1.04, 1], mid: [-0.02, 0.24, 1.3], lip: [0.35, 0.95, 1.1], half: [0.95, 0.82, 1], bowl: [0.45, 1.16, 0.7], loose: 0.09, frill: 0.020 },
    bud: { count: 8, spread: 1, length: [1.05, 0.96, 1], mid: [-0.20, -0.06, 1], lip: [0.05, 0.42, 1.5], half: [1.70, 1.15, 0.6], bowl: [0.85, 0.98, 1], loose: 0, frill: 0.008 }
  };
  const between = (r, t) => lerp(r[0], r[1], Math.pow(t, r[2]));
  function sophia(stage, fine) {
    const k = STAGES[stage], B = new Builder();
    for (let i = 0; i < k.count; i++) {
      const t = Math.pow(i / (k.count - 1), k.spread), phi = i * GOLDEN + (rnd() - 0.5) * 0.35, w1 = rnd() * TAU, w2 = rnd() * TAU;
      const length = between(k.length, t) * (0.95 + rnd() * 0.10), mid = between(k.mid, t) + (rnd() - 0.5) * 0.10, lip = between(k.lip, t), half = between(k.half, t), bowl = between(k.bowl, t), r0 = 0.02 + 0.10 * t;
      // Inner petals of an open Sophia stand loose, in small curls turned this way and that
      const off = k.loose * 2.0 * Math.sqrt(t) * (1 - smooth(0.32, 0.70, t)), turn = k.loose ? (rnd() - 0.5) * 1.5 * (1 - smooth(0.1, 0.6, t)) : 0, notch = 0.03 + rnd() * 0.05, tone = 0.95 + rnd() * 0.09;
      const top = a => 1 - 0.20 * Math.pow(Math.abs(a), 3.2) - notch * Math.exp(-(a * a) / 0.03) * smooth(0.2, 0.7, t);
      const P = (a, f) => {
        const b = f * top(a), N = 14, h = b / N; let r = r0, y = 0;
        for (let q = 0; q < N; q++) {
          const s = (q + 0.5) * h, over = clamp((s - 0.60) / 0.40, 0, 1.2);
          const al = (s < 0.38 ? lerp(bowl, mid, smooth(0, 0.38, s)) : mid) + lip * Math.pow(over, 1.7) + 0.35 * t * Math.pow(Math.abs(a), 4) * smooth(0.4, 1, s);
          r += Math.sin(al) * h * length; y += Math.cos(al) * h * length;
        }
        const ruffle = k.frill * (Math.sin(a * 4.2 + w1) + 0.5 * Math.sin(a * 7.5 + w2)) * smooth(0.5, 1, f) * (0.6 + 0.5 * t);
        r = Math.max(0.01, r + 0.04 * a * (0.25 + t) * smooth(0, 0.5, f) + ruffle);
        const w = phi + turn + a * half * (0.45 + 0.55 * smooth(0, 0.6, f));
        return [r * Math.cos(w) + off * Math.cos(phi), y + ruffle * 0.8, r * Math.sin(w) + off * Math.sin(phi)];
      };
      const color = (a, f) => {
        const body = mix3(mix3(PINK.deep, PINK.body, smooth(0.10, 0.70, f)), PINK.outer, 0.55 * smooth(0.55, 1, t) * smooth(0.2, 0.9, f));
        const edge = smooth(0.70, 1, f) * 0.62 + 0.18 * smooth(0.75, 1, Math.abs(a));
        return mul3(mix3(body, PINK.lip, clamp(edge)), tone);
      };
      const big = t > 0.45 ? 1 : 0;
      B.surface(P, color, fine ? 9 + 5 * big : 7 + 3 * big, fine ? 10 + 2 * big : 8);
    }
    const bud = stage === 'bud';
    for (let i = 0; i < 5; i++) {
      const phi = i * TAU / 5 + 0.3, curl = 0.15 + rnd() * 0.4;
      B.surface((a, b) => {
        const W = (bud ? 0.13 : 0.17) * Math.pow(Math.sin(Math.PI * Math.pow(clamp(b), 0.5)), 0.9) + 0.008, r = 0.08 + (bud ? 0.27 * Math.sin(b * 2.1) + curl * 0.5 * b ** 3 : 0.60 * b), y = -0.07 + (bud ? 0.86 * b : 0.10 * b);
        return [r * Math.cos(phi) - a * W * Math.sin(phi), y, r * Math.sin(phi) + a * W * Math.cos(phi)];
      }, (a, b) => mix3(GREEN.sepal, GREEN.tip, b), 4, 8);
    }
    B.surface((a, b) => [0.30 * b * Math.cos(a * Math.PI), 0.30 * (1 - b * b) - 0.05, 0.30 * b * Math.sin(a * Math.PI)], () => PINK.deep, 10, 3);
    B.tube(s => [0, 0.04 - s * (bud ? 1.5 : 0.5), 0], s => bud ? lerp(0.19, 0.055, smooth(0, 0.22, s)) : 0.10, () => GREEN.stem, 8, 7);
    return B.finish({ radius: 1, face: bud ? 1.5 : 0.42, floor: bud ? 0.5 : 0.16 });
  }

  function daisy() {
    const B = new Builder(), n = 15;
    for (let i = 0; i < n; i++) {
      const phi = i * TAU / n + (rnd() - 0.5) * 0.10, len = 0.94 + rnd() * 0.12, sag = 0.02 + rnd() * 0.10;
      B.surface((a, b) => { const W = 0.155 * Math.pow(Math.sin(Math.PI * (0.12 + 0.80 * b)), 0.6), r = 0.20 + 0.80 * len * b; return [r * Math.cos(phi) - a * W * Math.sin(phi), 0.14 * b - sag * b * b - 0.03 * a * a + (i % 2) * 0.02, r * Math.sin(phi) + a * W * Math.cos(phi)]; }, (a, b) => mix3(hex('#f3ecd2'), hex('#fffdf8'), smooth(0, 0.35, b)), 3, 5);
    }
    B.surface((a, b) => { const v = b * 1.5, w = a * Math.PI, bump = 1 + 0.05 * Math.sin(w * 9) * Math.sin(b * 16); return [0.33 * Math.sin(v) * Math.cos(w) * bump, 0.06 + 0.24 * Math.cos(v) * bump, 0.33 * Math.sin(v) * Math.sin(w) * bump]; }, (a, b) => mix3(hex('#ffd23c'), hex('#e79a1a'), b), 14, 6);
    B.tube(s => [0, -s * 2.2, 0], () => 0.05, () => GREEN.stem, 2, 5);
    return B.finish({ radius: 1, face: 0.3, floor: 0.6 });
  }
  function floret(raise, spread) {
    const B = new Builder();
    for (let i = 0; i < 4; i++) {
      const phi = i * TAU / 4 + (rnd() - 0.5) * 0.22, len = 0.90 + rnd() * 0.20, up = raise + (rnd() - 0.5) * spread, curl = 0.10 + rnd() * 0.24, fold = 0.05 + rnd() * 0.20, twist = (rnd() - 0.5) * 0.30, w1 = rnd() * TAU, broad = 0.60 + rnd() * 0.10, lift = (i % 2) * 0.04;
      B.surface((a, b) => {
        const r = len * (0.52 - 0.48 * Math.cos(Math.PI * b)), W = broad * len * Math.pow(Math.max(0, Math.sin(Math.PI * b)), 0.82), s = a * W;
        const out = r * Math.cos(up) + curl * 0.35 * r * r, y = lift + r * Math.sin(up) - curl * r * r * r + fold * a * a * Math.sin(Math.PI * b) + twist * s * r + 0.030 * Math.sin(a * 4.5 + w1) * r + 0.018 * Math.sin(b * 9 + w1 * 2 + a * 2);
        return [out * Math.cos(phi) - s * Math.sin(phi), y, out * Math.sin(phi) + s * Math.cos(phi)];
      }, () => [1, 1, 1], 8, 8);
    }
    const from = B.uv.length; B.surface((a, b) => { const v = b * 1.6, w = a * Math.PI; return [0.075 * Math.sin(v) * Math.cos(w), 0.03 + 0.085 * Math.cos(v), 0.075 * Math.sin(v) * Math.sin(w)]; }, () => [1, 1, 1], 6, 3); for (let i = from; i < B.uv.length; i++) B.uv[i] = 0;
    return B.finish({ radius: 1, face: 0.20, floor: 0.30 });
  }
  // An unopened tana: a green cup with a little yellow showing
  function tanaBud() {
    const B = new Builder();
    B.surface((a, b) => { const v = b * 2.5, w = a * Math.PI; return [0.8 * Math.sin(v) * Math.cos(w), 0.75 * Math.cos(v), 0.8 * Math.sin(v) * Math.sin(w)]; }, (a, b) => mix3(hex('#e8d565'), hex('#8fae55'), smooth(0.18, 0.42, b)), 10, 8);
    B.tube(s => [0, -0.6 - s * 6, 0], () => 0.11, () => GREEN.stem, 2, 5);
    return B.finish({ shade: false });
  }
  function leaf() {
    const B = new Builder(), width = b => 0.30 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(clamp(b), 0.8))), 0.9) + 0.012;
    B.surface((a, b) => { const W = width(b); return [a * W, b * 1.9 * Math.cos(0.25 * b), 0.42 * b * b + 0.35 * W * a * a + 0.012 * Math.sin(b * 26) * Math.abs(a)]; }, (a, b) => mul3(mix3(GREEN.leafDeep, GREEN.leaf, smooth(0.02, 0.8, Math.abs(a))), Math.abs(a) < 0.06 ? 1.35 : 0.85 + 0.15 * Math.sin(b * 50 - Math.abs(a) * 9) * 0.5), 8, 16);
    return B.finish({ shade: false });
  }

  // ── Where things stand ─────────────────────────────────────────────────
  // The head of the bouquet is a shallow dome turned toward the viewer; the stems go straight down
  const TILT = 0.74, HEAD = [0, 0.42, 0.18], DISC = 1.14, SWELL = 0.38, TIE = [0, -1.22, -0.12], LOW = -2.62, HIGH = 1.95;
  const AX = [0, Math.cos(TILT), Math.sin(TILT)], AZ = [0, -Math.sin(TILT), Math.cos(TILT)];
  const head = (x, h, z) => [HEAD[0] + x, HEAD[1] + AX[1] * h + AZ[1] * z, HEAD[2] + AX[2] * h + AZ[2] * z];
  const swell = rho => SWELL * (1 - (rho / DISC) ** 2);
  // Seven heads pressed together until they read as one billowing cloud that fills the paper. Each floret is as
  // wide as a quarter of its head; they jostle, so every one looks its own way, and older ones sit darker behind.
  // Colour comes in drifts, not floret by floret, with a few patches still green-white and young.
  const FLAT = 0.84;
  function arrangeHeads(v) {
    const out = [], heads = [[-0.68, 0.24, 0.57, 0.02], [-0.06, 0.70, 0.56, -0.03], [0.68, 0.32, 0.58, 0.01], [0.62, -0.40, 0.55, 0.03], [-0.02, -0.68, 0.52, 0.00], [-0.62, -0.46, 0.52, 0.02], [0.03, 0.04, 0.54, 0.06]].map(([x, z, R, up]) => ({ x, z, R, h: swell(Math.hypot(x, z)) - 0.36 + up }));
    const axis = local => [0, 1, 2].map(k => (k === 0 ? local[0] : 0) + AX[k] * local[1] + AZ[k] * local[2]);
    const drift = (x, y, z, k) => 0.5 + 0.5 * Math.sin(x * 2.3 + k + 1.4 * Math.sin(z * 2.1 + k * 2.0) + y * 1.7), hues = v.hues.map(hex), pale = hex(v.pale);
    const kinds = ['floretA', 'floretB', 'floretC', 'floretD', 'floretE'], taken = [];
    for (const [layer, gap] of [[1, 0.200], [0.80, 0.235]]) heads.forEach((c, n) => {
      const N = Math.round(4 * Math.PI * (c.R * layer) ** 2 / (gap * gap * 0.80)), turn = rnd() * TAU;
      for (let i = 0; i < N; i++) {
        const y = 1 - 2 * (i + 0.5) / N; if (y < -0.75) break;
        const q = Math.sqrt(1 - y * y), w = i * GOLDEN + turn, d = norm([q * Math.cos(w) + (rnd() - 0.5) * 0.12, y + (rnd() - 0.5) * 0.12, q * Math.sin(w) + (rnd() - 0.5) * 0.12]);
        const r = c.R * layer * (0.95 + rnd() * 0.10) * (1 + 0.05 * Math.sin(w * 2 + n) * q), p = [c.x + d[0] * r, c.h + d[1] * r * FLAT, c.z + d[2] * r];
        if (heads.some((o, m) => m !== n && Math.hypot(p[0] - o.x, (p[1] - o.h) / FLAT, p[2] - o.z) < o.R * (layer === 1 ? 0.93 : 0.72)) || taken.some(o => Math.hypot(p[0] - o[0], p[1] - o[1], p[2] - o[2]) < gap * 0.66)) continue;
        const far = Math.hypot(p[0], p[2]); if (far > 1.21) continue; if (far > 1.15) { p[0] *= 1.15 / far; p[2] *= 1.15 / far; }
        taken.push(p); const pressed = Math.min(...heads.map((o, m) => m === n ? 9 : Math.hypot(p[0] - o.x, (p[1] - o.h) / FLAT, p[2] - o.z) / o.R));
        const tone = clamp(drift(p[0], p[1], p[2], 0.6) * 0.62 + (p[0] + 1) * 0.19 + (rnd() - 0.5) * 0.16) * 2, hue = tone < 1 ? mix3(hues[0], hues[1], tone) : mix3(hues[1], hues[2], tone - 1), wash = 0.04 + 0.38 * smooth(0.45, 1, drift(p[2], p[0], p[1], 3.1)) + rnd() * 0.12;
        const cream = clamp(smooth(0.72, 1, drift(p[0] * 1.5, p[2], p[1], 5.2 + n * 0.4)) * 0.50 + (rnd() < 0.05 ? 0.25 : 0)), j = 0.62;
        out.push({ kind: kinds[Math.floor(rnd() * 5)], at: head(...p), dir: axis(norm([d[0] + (rnd() - 0.5) * j, d[1] + 0.10 + (rnd() - 0.5) * j, d[2] + (rnd() - 0.5) * j])), spin: rnd() * TAU, size: 0.146 + rnd() * 0.034, color: mul3(mix3(mix3(hue, pale, wash), hex('#efe6f7'), smooth(0.16, 0.46, cream) * lerp(0.35, 0.92, smooth(0.95, 1.2, pressed))), 0.80 + rnd() * 0.13), bloom: [cream, (layer === 1 ? 1 : 0.45) * lerp(0.42, 1, smooth(0.88, 1.30, pressed))], ball: [...head(c.x, c.h, c.z), c.R] });
      }
    });
    // Tana the way it grows: sprays of different sizes standing out of the hollows, open flowers and buds together
    const top = (x, z) => Math.max(-0.1, ...heads.map(c => { const d = Math.hypot(x - c.x, z - c.z); return d < c.R ? c.h + FLAT * Math.sqrt(c.R * c.R - d * d) : -0.1; }));
    for (const [x, z, open, buds] of [[-0.40, 0.50, 6, 2], [0.34, 0.60, 2, 1], [0.40, -0.12, 4, 1], [-0.36, -0.18, 1, 1], [0.22, -0.66, 2, 1], [0.66, -0.62, 1, 1], [-0.34, -0.92, 1, 0], [-1.06, -0.12, 3, 2], [1.04, -0.02, 3, 1], [0.42, 1.04, 1, 0]]) for (let i = 0; i < open + buds; i++) {
      const w = i * GOLDEN + x * 9, o = 0.072 * Math.sqrt(i + 0.3) * (0.8 + rnd() * 0.5), X = x + o * Math.cos(w), Z = z + o * Math.sin(w), bud = i >= open;
      out.push({ kind: bud ? 'tanaBud' : 'tana', at: head(X, top(x, z) + 0.05 + rnd() * (bud ? 0.03 : 0.08), Z), dir: axis(norm([x * 0.45 + o * 3.2 * Math.cos(w) + (rnd() - 0.5) * 0.5, 1, z * 0.45 + o * 3.2 * Math.sin(w) + (rnd() - 0.5) * 0.5])), spin: rnd() * TAU, size: bud ? 0.018 + rnd() * 0.009 : 0.064 + rnd() * 0.020, tint: 1 });
    }
    return out;
  }
  function arrange(v) {
    if (v.heads) return arrangeHeads(v);
    const list = [];
    for (let i = 0; i < v.open; i++) list.push({ kind: i % 2 ? 'openA' : 'openB', r: lerp(0.255, 0.185, i / v.open) });
    for (let i = 0; i < v.half; i++) list.push({ kind: 'half', r: 0.108 + rnd() * 0.070, rim: rnd() });
    // Packed like coins on a plate: pushed apart wherever they touch
    list.forEach((f, i) => { const q = Math.sqrt((((i * 7) % list.length) + 0.5) / list.length) * DISC, w = i * GOLDEN * 3 + rnd(); f.x = q * Math.cos(w); f.z = q * Math.sin(w); });
    for (let n = 0; n < 420; n++) {
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4, want = (a.r + b.r) * 0.90;
        if (d < want) { const m = (want - d) / d * 0.5, ka = b.r / (a.r + b.r) * 2, kb = 2 - ka; a.x -= dx * m * ka * 0.5; a.z -= dz * m * ka * 0.5; b.x += dx * m * kb * 0.5; b.z += dz * m * kb * 0.5; }
      }
      for (const f of list) { const d = Math.hypot(f.x, f.z), max = DISC * (1 - 0.09 * (f.rim || 0)) - f.r * 0.55; if (d > max) { f.x *= max / d; f.z *= max / d; } }
    }
    const gapSpot = room => { let best = null, most = -9; for (let i = 0; i < 260; i++) { const q = Math.sqrt(rnd()) * DISC, w = rnd() * TAU, x = q * Math.cos(w), z = q * Math.sin(w); let free = 9; for (const f of list) free = Math.min(free, Math.hypot(f.x - x, f.z - z) - f.r); free += (rnd() - 0.5) * 0.02; if (free > most) { most = free; best = { x, z }; } } return Object.assign(best, { r: room }); };
    const room = s => Math.min(...list.map(f => Math.hypot(f.x - s.x, f.z - s.z) - f.r * 0.80));
    for (let i = 0; i < v.buds; i++) { const s = gapSpot(0.045); if (room(s) > 0.02) list.push(Object.assign(s, { kind: 'bud', size: 0.072 + rnd() * 0.030, up: 0.02 + rnd() * 0.05 })); }
    const edge = [];
    for (let i = 0; i < v.skirt; i++) { const w = (i + (rnd() - 0.5) * 0.7) / v.skirt * TAU, bud = rnd() < 0.30, q = 1.00 + rnd() * 0.12; edge.push({ x: q * Math.cos(w), z: q * Math.sin(w), r: 0.10, kind: bud ? 'bud' : 'half', size: bud ? 0.080 + rnd() * 0.030 : 0.115 + rnd() * 0.050, up: -0.01 - rnd() * 0.10 }); }
    for (const n of v.sprigs) {
      list.filter(q => q.kind === 'gap').forEach(q => { q.r = 0.34 + rnd() * 0.10; }); const s = gapSpot(0.13), turn = rnd() * TAU;
      list.push({ x: s.x, z: s.z, r: s.r, kind: 'gap' });
      for (let k = 0; k < n; k++) { const w = turn + k * (1.7 + rnd() * 1.2), o = n === 1 ? 0 : k * 0.062 + 0.034 + rnd() * 0.02; list.push({ x: s.x + o * Math.cos(w), z: s.z + o * Math.sin(w), r: 0.03, kind: 'tana', size: (n === 1 ? 0.068 : 0.054) + rnd() * 0.016, up: 0.05 + rnd() * 0.10 }); }
    }
    for (const [w, q, size, up] of [[1.40, 1.05, 0.135, -0.04], [1.17, 1.08, 0.118, -0.07]]) edge.push({ x: q * Math.cos(w), z: q * Math.sin(w), r: 0.10, kind: 'half', size, up });
    return list.concat(edge).filter(f => f.kind !== 'gap').map(f => {
      const rho = Math.hypot(f.x, f.z), lean = 0.62 * rho / DISC, w = Math.atan2(f.z, f.x), j = f.kind === 'bud' ? 0.5 : f.kind === 'tana' ? 0.55 : 0.30;
      const local = norm([Math.cos(w) * Math.sin(lean) + (rnd() - 0.5) * j, Math.cos(lean), Math.sin(w) * Math.sin(lean) + (rnd() - 0.5) * j]);
      const dir = [0, 1, 2].map(k => (k === 0 ? local[0] : 0) + AX[k] * local[1] + AZ[k] * local[2]), h = swell(rho) + (f.up || 0) + (f.kind === 'tana' ? 0.05 + rnd() * 0.05 : (rnd() - 0.5) * 0.07);
      return { kind: f.kind, at: head(f.x, h, f.z), dir, spin: rnd() * TAU, size: f.size || f.r * (f.soft ? 1.05 : 1.10), tint: 0.80 + rnd() * 0.24, pale: rnd() < 0.35 ? rnd() * 0.9 : 0 };
    });
  }

  // ── Paper ──────────────────────────────────────────────────────────────
  const X3 = [1, 0, 0], BASE = head(0, -0.22, 0), RIM = 1.24, NECK = 0.31, HALF = 0.50, RHO0 = 0.62;
  const spine = u => u <= 0 ? [TIE[0], TIE[1] + u, TIE[2]] : u >= 1 ? [0, 1, 2].map(k => BASE[k] + AX[k] * (u - 1)) : [0, 1, 2].map(k => lerp(TIE[k], BASE[k], u));
  const facingAt = u => { const s = clamp(u); return norm([0, lerp(1, AX[1], s), lerp(0, AX[2], s)]); };
  const girth = u => u <= 0 ? NECK : u >= 1 ? RIM - 0.25 * smooth(1.15, 1.45, u) : lerp(NECK, RIM, u) * 0.985;
  // Where a point is relative to the bouquet: how far up (u), which way round (w), how far out (r)
  function locate(x, y, z) {
    let lo = -1.3, hi = 2.6;
    for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2, c = spine(m), n = facingAt(m); if ((x - c[0]) * n[0] + (y - c[1]) * n[1] + (z - c[2]) * n[2] > 0) lo = m; else hi = m; }
    const u = (lo + hi) / 2, c = spine(u), side = cross(X3, facingAt(u)), a = x - c[0], b = (y - c[1]) * side[1] + (z - c[2]) * side[2];
    return { u, w: Math.atan2(b, a), r: Math.hypot(a, b) };
  }
  const ringPoint = (u, w, r) => { const c = spine(u), side = cross(X3, facingAt(u)); return [c[0] + r * Math.cos(w), c[1] + side[1] * r * Math.sin(w), c[2] + side[2] * r * Math.sin(w)]; };
  const MW = 72, MU = 60, newStack = () => new Float32Array(MW * MU);
  const slot = (w, u) => clamp(Math.floor((u + 1.2) / 3.6 * MU), 0, MU - 1) * MW + ((Math.floor(w / TAU * MW) % MW) + MW) % MW;

  // The outside of everything wrapped so far, widened by one cell and smoothed, so sheets neither show through nor ripple
  function outside(stack) {
    const at = (m, i, j) => m[clamp(j, 0, MU - 1) * MW + (i + MW) % MW], pass = (src, mix) => { const out = newStack(); for (let j = 0; j < MU; j++) for (let i = 0; i < MW; i++) { const near = []; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) near.push(at(src, i + x, j + y)); out[j * MW + i] = mix(near); } return out; };
    const mean = a => { const seen = a.filter(v => v > 0); return seen.length ? seen.reduce((s, v) => s + v, 0) / seen.length : 0; };
    const m = pass(pass(pass(stack, a => Math.max(...a)), mean), mean);
    return (w, u) => { const x = w / TAU * MW - 0.5, y = (u + 1.2) / 3.6 * MU - 0.5, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, I = ((i % MW) + MW) % MW; return lerp(lerp(at(m, I, j), at(m, I + 1, j), fx), lerp(at(m, I, j + 1), at(m, I + 1, j + 1), fx), fy); };
  }

  // A straight line from the handle past the rim: s is the distance along it
  function ray(w) {
    const n = ringPoint(0, w, NECK), m = ringPoint(1, w, RIM), d = sub(m, n), L = Math.hypot(...d), dir = mul3(d, 1 / L), out = norm(sub(ringPoint(1, w, RIM + 1), m));
    const across = norm(cross(dir, cross(out, dir)));
    return { L, at: (s, off) => s < 0 ? [n[0] + across[0] * off, n[1] + s, n[2] + across[2] * off] : [0, 1, 2].map(k => n[k] + dir[k] * s + across[k] * off) };
  }
  // The sheet's edge between its corners is straight on the flat paper, so on the bouquet it dips and rises
  function edgeLine(corners) {
    const flat = corners.map(([w, up]) => { const r = RHO0 + ray(w).L + up, a = w * HALF; return [r * Math.cos(a), r * Math.sin(a)]; });
    return w => {
      let i = 0; while (i < corners.length - 2 && (w - corners[i + 1][0]) * Math.sign(corners[1][0] - corners[0][0]) > 0) i++;
      const [p, q] = [flat[i], flat[i + 1]], e = [q[0] - p[0], q[1] - p[1]], a = w * HALF, d = [Math.cos(a), Math.sin(a)];
      return (p[0] * e[1] - p[1] * e[0]) / (d[0] * e[1] - d[1] * e[0]) - RHO0;
    };
  }

  function drape(stack, { corners, whole = false, up = 0, lean = 0, folds = 5, crisp = 1, gap = 0.008, layer = 0, roll = 0, loose = 0.03, weight = 0.35, stiff = 0.55, memory = 0.10, rough = 0.35, cols = 41 }) {
    const rows = 32, N = cols * rows, id = (i, j) => j * cols + i, p = new Float32Array(N * 3), q = new Float32Array(N * 3), links = [];
    const waves = Array.from({ length: 4 }, () => [2 + rnd() * 7, rnd() * TAU, 0.4 + rnd() * 0.6]);
    const ws = []; // columns, with one exactly on every corner so that corners stay sharp
    if (whole) for (let i = 0; i < cols; i++) ws.push(-Math.PI + TAU * i / (cols - 1));
    else { const span = corners[corners.length - 1][0] - corners[0][0], at = corners.map(c => Math.round((c[0] - corners[0][0]) / span * (cols - 1))); for (let k = 0; k < corners.length - 1; k++) for (let i = at[k]; i < at[k + 1]; i++) ws.push(lerp(corners[k][0], corners[k + 1][0], (i - at[k]) / (at[k + 1] - at[k]))); ws.push(corners[corners.length - 1][0]); }
    const edge = whole ? w => ray(w).L - lean * Math.sin(w) + up * (0.82 + 0.10 * Math.sin(w * 5 + waves[0][1]) + 0.08 * Math.sin(w * 11 + waves[1][1])) : edgeLine(corners);
    // A few firm pleats running up from where the hand holds it
    const w0 = ws[0], w1 = ws[cols - 1], pleats = whole && !layer ? [] : Array.from({ length: folds }, (_, k) => [lerp(w0, w1, (k + 0.5 + (rnd() - 0.5) * 0.7) / folds), 0.07 + rnd() * 0.08, (rnd() < 0.5 ? -1 : 1) * (0.018 + rnd() * 0.030) * crisp, 0.45 + rnd() * 0.75]), sway = rnd() * TAU;
    const design = (i, j) => {
      const w = ws[i], R = ray(w), end = edge(w), s = lerp(-0.10, end, j / (rows - 1)), t = s / R.L;
      let off = 0.012 * layer + 0.05 * Math.sin(w * (whole ? 2 : 2.1) + sway) * smooth(0.2, 1.2, t);
      for (const [c, width, deep, fade] of pleats) off += deep * Math.max(0, 1 - Math.abs(w - c) / width) * smooth(0, 0.15, t) * (1 - smooth(fade, fade + 0.5, t));
      off += 0.10 * Math.pow(Math.max(0, t - 1), 1.5) * (whole ? 0.5 : 1);
      // Front sheets are turned over softly along the top
      let along = s; if (roll) { const e = clamp((s - (end - roll)) / roll), a = e * 2.5; along = Math.min(s, end - roll) + roll * Math.sin(a) / 2.5; off += roll * (1 - Math.cos(a)) / 2.5; }
      return R.at(along, off);
    };
    const flat = []; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) flat.push(design(i, j));
    const dist = (a, b) => Math.hypot(...sub(flat[a], flat[b])), link = (a, b, rest, k) => links.push(a, b, rest, k), ex = 1 + loose;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const c = id(i, j);
      if (i + 1 < cols) link(c, id(i + 1, j), dist(c, id(i + 1, j)) * ex, 1);
      if (j + 1 < rows) link(c, id(i, j + 1), dist(c, id(i, j + 1)) * (whole ? 1.08 : 1), 1);
      if (i + 1 < cols && j + 1 < rows) { link(c, id(i + 1, j + 1), dist(c, id(i + 1, j + 1)) * (1 + loose * 0.6), 0.35); link(id(i + 1, j), id(i, j + 1), dist(id(i + 1, j), id(i, j + 1)) * (1 + loose * 0.6), 0.35); }
      if (i + 2 < cols) link(c, id(i + 2, j), dist(c, id(i + 2, j)) * ex, stiff);
      if (j + 2 < rows) link(c, id(i, j + 2), dist(c, id(i, j + 2)), stiff);
    }
    if (whole) for (let j = 0; j < rows; j++) { link(id(cols - 1, j), id(0, j), 0.0001, 1); link(id(cols - 2, j), id(1, j), dist(id(0, j), id(1, j)) * 2 * ex, stiff); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const a = whole ? Math.sin(ws[i]) : -1 + 2 * i / (cols - 1), s = j / rows; let o = 0; for (const [fr, ph, k] of waves) o += k * Math.sin(a * fr + ph + s * 0.8);
      const m = id(i, j), L = locate(...flat[m]), P = ringPoint(L.u, L.w, L.r + rough * ((0.006 + 0.030 * s) * o + (rnd() - 0.5) * 0.05)); for (let k = 0; k < 3; k++) p[m * 3 + k] = q[m * 3 + k] = P[k];
    }
    const STEPS = whole ? 64 : 44, under = outside(stack);
    for (let n = 0; n < STEPS; n++) {
      const g = -0.00042 * weight;
      for (let c = 0; c < N; c++) for (let k = 0; k < 3; k++) { const m = c * 3 + k, v = (p[m] - q[m]) * 0.88; q[m] = p[m]; p[m] += v + (k === 1 ? g : 0) + (flat[c][k] - p[m]) * memory; }
      for (let it = 0; it < 3; it++) for (let l = 0; l < links.length; l += 4) {
        const a = links[l] * 3, b = links[l + 1] * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, m = (d - links[l + 2]) / d * 0.5 * links[l + 3];
        p[a] += dx * m; p[a + 1] += dy * m; p[a + 2] += dz * m; p[b] -= dx * m; p[b + 1] -= dy * m; p[b + 2] -= dz * m;
      }
      if (n % 2 || n === STEPS - 1) for (let c = 0; c < N; c++) {
        const m = c * 3, L = locate(p[m], p[m + 1], p[m + 2]); if (L.u > 2.1) continue;
        const min = Math.max(L.u < 0 ? 0.28 : girth(L.u), under(L.w, L.u) + gap); if (L.r >= min) continue;
        const o = ringPoint(L.u, L.w, min); for (let k = 0; k < 3; k++) { p[m + k] = o[k]; q[m + k] += (o[k] - q[m + k]) * 0.5; }
      }
    }
    if (roll) { /* the turned edge hangs outside: it must not push the next sheet away */ }
    for (let j = 0; j < rows - (roll ? 5 : 0); j++) for (let i = 0; i < cols; i++) { const c = id(i, j) * 3, L = locate(p[c], p[c + 1], p[c + 2]), s = slot(L.w, L.u); stack[s] = Math.max(stack[s], Math.min(L.r, girth(L.u) + (L.u > 1.1 ? 0.60 : 0.16))); }
    return { p, cols, rows, whole };
  }

  // The settled sheet as a smooth mesh, twice as fine (curves through the points, not straight lines)
  Builder.prototype.cloth = function ({ p, cols, rows, whole }, color) {
    const base = this.pos.length / 3, C = (cols - 1) * 2 + 1, R = (rows - 1) * 2 + 1, out = new Float32Array(C * R * 3);
    const at = (i, j, k) => p[(clamp(j, 0, rows - 1) * cols + (whole ? ((i % (cols - 1)) + cols - 1) % (cols - 1) : clamp(i, 0, cols - 1))) * 3 + k];
    const half = (a, b, c, d) => (-a + 9 * b + 9 * c - d) / 16, rowMid = (i, j, k) => half(at(i - 1, j, k), at(i, j, k), at(i + 1, j, k), at(i + 2, j, k));
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) for (let k = 0; k < 3; k++) { const i0 = i >> 1, j0 = j >> 1, get = jj => i & 1 ? rowMid(i0, jj, k) : at(i0, jj, k); out[(j * C + i) * 3 + k] = j & 1 ? half(get(j0 - 1), get(j0), get(j0 + 1), get(j0 + 2)) : get(j0); }
    const P = (i, j) => { const m = (clamp(j, 0, R - 1) * C + (whole ? (i + C - 1) % (C - 1) : clamp(i, 0, C - 1))) * 3; return [out[m], out[m + 1], out[m + 2]]; };
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
      const a = -1 + 2 * i / (C - 1), b = j / (R - 1), v = P(i, j);
      this.pos.push(...v); this.dense.push(v); this.nor.push(...norm(cross(sub(P(i + 1, j), P(i - 1, j)), sub(P(i, j + 1), P(i, j - 1))))); this.col.push(...color(a, b)); this.uv.push(whole ? a * 0.5 : a, b);
      if (i < C - 1 && j < R - 1) { const c = base + j * C + i; this.idx.push(c, c + 1, c + C, c + 1, c + C + 1, c + C); }
    }
  };

  // Corners as [way round, height above the rim]; π/2 is the front, π the left, 0 the right, -π/2 behind
  // 8/3: pointed sheets crossed in a V. 20/10: one white sheet drawn round into a soft bowl, a sheer film outside it
  const CROSSED = [
    { part: 'tissue', tone: 'tissue', whole: true, up: 0.22, loose: 0.16, stiff: 0.03, memory: 0.050, rough: 1.5, weight: 0.3, cols: 92 },
    { part: 'back', tone: 1, layer: 1, corners: [[-2.95, 0.10], [-2.30, 0.80], [-0.95, 0.62], [-0.30, 0.06]] },
    { part: 'back', tone: 0, layer: 2, corners: [[-2.75, 0.05], [-2.02, 0.62], [-0.72, 0.90], [-0.05, 0.10]] },
    { part: 'paper', tone: 1, layer: 3, roll: 0.10, corners: [[4.35, 0.12], [3.62, 0.56], [2.10, 0.26], [1.30, 0.20]] },
    { part: 'paper', tone: 1, layer: 4, roll: 0.10, corners: [[-1.20, 0.12], [-0.40, 0.54], [1.02, 0.26], [1.85, 0.18]] },
    { part: 'paper', tone: 0, layer: 5, roll: 0.13, corners: [[4.60, 0.05], [3.30, 0.72], [2.20, 0.26], [1.02, -0.98]] },
    { part: 'paper', tone: 0, layer: 6, roll: 0.13, corners: [[-1.45, 0.05], [0.10, 0.54], [1.10, 0.12], [1.96, -0.88]] }
  ];

  const ROUND = [
    { part: 'tissue', tone: 'tissue', whole: true, up: 0.16, lean: 0.05, loose: 0.14, stiff: 0.03, memory: 0.055, rough: 1.3, weight: 0.3, cols: 92 },
    { part: 'paper', tone: 0, whole: true, layer: 3, up: 0.34, lean: 0.17, folds: 12, crisp: 2.1, loose: 0.02, stiff: 0.65, memory: 0.15, rough: 0.15, cols: 92 },
    { part: 'film', tone: 'film', whole: true, layer: 6, up: 0.50, lean: 0.20, folds: 13, gap: 0.030, loose: 0.04, stiff: 0.45, memory: 0.12, rough: 0.35, cols: 92 }
  ];

  // ── Handle, wings, ribbon ──────────────────────────────────────────────
  function wrapping(v, cloths, sheets) {
    const paper = new Builder(), back = new Builder(), tissue = new Builder(), film = new Builder(), silk = new Builder(), FRONT = Math.PI / 2, parts = { paper, back, tissue, film };
    for (const k in parts) parts[k].open = false;
    tissue.surface((a, b) => { const q = Math.max(0.001, b * DISC * (v.heads ? 1.0 : 0.90)), w = a * Math.PI; return head(q * Math.cos(w), swell(q) - 0.32 - 0.16 * b * b, q * Math.sin(w)); }, () => v.heads ? hex('#4b4585') : mul3(mix3(GREEN.leafDeep, GREEN.leaf, 0.25), 0.55), 24, 6);
    cloths.forEach((c, i) => { const s = sheets[i], base = hex(v[s.tone] || v.sheets[s.tone]); parts[s.part].cloth(c, (a, b) => mul3(base, 0.97 + 0.03 * b)); });

    // The tube: wound once and a bit, its last edge straight down the front, cut a little askew
    const tube = (from, turns, r0, len, askew, tone, lift) => paper.surface((a, b) => {
      const k = (a + 1) / 2, w = from + k * turns * TAU, free = Math.pow(smooth(0.80, 1, k), 2) * b, r = r0 + 0.028 * k + 0.11 * smooth(0, 0.8, b) + lift * free + 0.014 * Math.sin(w * 3 + b * 4) * (0.4 + b) + 0.034 * (Math.abs(Math.sin(w * 6.5 + 0.6 * Math.sin(w * 2))) - 0.5) * Math.exp(-b * 3.2);
      const y = TIE[1] + 0.10 - b * (len + askew * Math.cos(w - FRONT - 0.5) + 0.05 * Math.abs(Math.sin(w * 1.5)));
      return [TIE[0] + r * Math.cos(w), y, TIE[2] + r * 0.94 * Math.sin(w)];
    }, (a, b) => mul3(hex(tone), 0.95 + 0.05 * b), 96, 20);
    paper.open = true; tube(FRONT + 2.6, 1.0, 0.295, 1.36, 0.06, v.sheets[1], 0.02); tube(FRONT - 0.55, 1.14, 0.322, 1.24, -0.10, v.sheets[0], 0.05); paper.open = false;

    if (v.film) { // the film falls on below the ribbon as a short sheer skirt
      film.open = true; film.surface((a, b) => { const w = FRONT + Math.PI + a * Math.PI, r = 0.37 + 0.25 * Math.pow(b, 1.1) + (0.012 + 0.050 * b) * Math.sin(w * 9 + 0.8 * Math.sin(w * 2)) + 0.03 * Math.sin(w * 4 + 1) * b; return [TIE[0] + r * Math.cos(w), TIE[1] + 0.06 - b * (0.98 + 0.05 * Math.sin(w * 5) + 0.06 * Math.sin(w * 2 + 1)), TIE[2] + r * 0.9 * Math.sin(w)]; }, () => hex(v.film), 130, 16);
    }
    const O = ringPoint(0, FRONT, NECK + 0.10);
    // Ribbon: narrow flat satin, several loops falling from one knot and three long tails
    const S = hex(v.ribbon), light = mix3(S, [1, 1, 1], 0.28), K = [0, TIE[1] - 0.02, O[2] + 0.13];
    silk.surface((a, b) => { const w = a * Math.PI, h = (b - 0.5) * 0.17, r = (v.film ? 0.425 : 0.485) + 0.012 * Math.cos((b - 0.5) * 9) + 0.008 * Math.sin(w * 7 + b * 5); return [TIE[0] + r * Math.cos(w), TIE[1] - 0.02 + h + 0.012 * Math.sin(w * 3), TIE[2] + r * Math.sin(w)]; }, (a, b) => mix3(S, light, 0.35 + 0.35 * Math.sin(b * 6.0 + a * 5)), 72, 6);
    const shine = (a, b, k) => mix3(S, light, 0.5 + 0.5 * Math.sin(b * 7 + k));
    const loop = (angle, len, w0, depth, k, puff = 0.10) => silk.surface((a, b) => {
      const m = Math.sin(Math.PI * b), D = [Math.sin(angle), -Math.cos(angle)], N = [Math.cos(angle), Math.sin(angle)], w = w0 * (0.20 + 0.80 * Math.pow(m, 0.7)), l = len * Math.pow(m, 0.80) * (1 - 0.10 * a * a), sagging = 0.16 * m * m * Math.abs(D[0]);
      const side = a * w * (0.82 + 0.18 * Math.cos(TAU * b)) + puff * Math.sin(TAU * b) * Math.pow(m, 0.6);
      return [K[0] + D[0] * l + N[0] * side, K[1] + D[1] * l + N[1] * side - sagging, K[2] + depth + 0.115 * Math.cos(Math.PI * b) * Math.pow(m, 0.5) + 0.06 * m + 0.030 * a * Math.sin(b * 5 + k) + 0.010 * Math.sin(a * 5 + k) * (1 - m)];
    }, (a, b) => shine(a, b, k), 8, 40);
    if (v.film) { loop(-1.42, 0.56, 0.115, 0.03, 0, 0.09); loop(1.26, 0.48, 0.108, 0.04, 1, 0.08); loop(-0.42, 0.30, 0.070, 0.08, 2, 0.05); }
    else {
    loop(-1.40, 0.48, 0.092, 0.03, 0, 0.08); loop(1.24, 0.41, 0.086, 0.04, 1, 0.07); loop(0.38, 0.29, 0.060, 0.08, 2, 0.05); }
    const tail = (x, len, w0, wave, k) => silk.surface((a, b) => {
      const s = b * len, tw = 0.5 * Math.sin(b * 3.4 + wave) * b, slant = b > 0.97 ? a * 0.05 : 0;
      return [K[0] + x * Math.pow(b, 0.8) + 0.05 * Math.sin(b * 4.2 + wave) * b + a * w0 * Math.cos(tw), K[1] - s + slant, K[2] + 0.02 - 0.05 * b + 0.06 * Math.sin(b * 5 + wave) * b + a * w0 * Math.sin(tw)];
    }, (a, b) => shine(a, b, k), 5, 40);
    if (v.film) { tail(-0.36, 1.48, 0.082, 0.9, 0); tail(0.30, 1.28, 0.078, 3.0, 2); tail(-0.02, 0.92, 0.070, 4.4, 4); }
    else {
    tail(-0.34, 1.50, 0.070, 0.6, 0); tail(0.27, 1.16, 0.066, 2.4, 2); tail(0.03, 0.86, 0.058, 4.2, 4); }
    silk.surface((a, b) => { const w = a * Math.PI; return [K[0] + 0.058 * Math.cos(w), K[1] + (b - 0.5) * 0.13, K[2] + 0.075 + 0.045 * Math.sin(w)]; }, () => S, 12, 5);
    return { paper, back, tissue, silk, film };
  }

  // ── Light ──────────────────────────────────────────────────────────────
  // A small lit room for soft reflections: a warm window above, the site's pink and violet at the sides
  function makeRoom(renderer) {
    const s = new THREE.Scene(), add = (color, power, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#57405a'), side: THREE.BackSide })));
    add('#fff1ea', 4.2, -4, 8, 6, 9, 6); add('#ff9cc6', 2.6, 9, 2, 1, 5, 9); add('#a77bff', 2.2, -9, 0, -3, 5, 9); add('#ffe0d6', 1.4, 0, -7, 6, 9, 4);
    const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0.04); p.dispose(); return rt;
  }

  const START = 0.4, SPAN = 5.6, DONE = START + SPAN + 1.6, num = v => v.toFixed(3);
  const EDGE = { value: null };
  const vec = a => `vec3(${a.map(num).join(',')})`;
  // One material for everything grown or made of cloth: standard light, plus light through thin petals,
  // the soft shadow between petals, and appearing as the butterfly passes
  function material(time, options) {
    const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, envMapIntensity: 1.0 }, options.standard));
    m.onBeforeCompile = s => {
      s.uniforms.uT = time; s.uniforms.uEdge = EDGE;
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        ${options.floret ? 'attribute vec4 aBall; attribute vec2 aBloom; varying vec3 vBloom;' : ''} attribute vec2 aAo; varying vec2 vAo; varying vec2 vPetal; varying float vWhen, vDeep; varying vec3 vRest; uniform float uT;
        float whenAt(float y) { return clamp((y - (${num(LOW)})) / ${num(HIGH - LOW)}, 0.0, 1.0); }`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAo = aAo; vPetal = uv;
        #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz; vWhen = whenAt(root.y);
          float g = clamp((uT - ${num(START)} - vWhen * ${num(SPAN)}) / 1.5, 0.0, 1.0); g = 1.0 - pow(1.0 - g, 3.0);
          transformed *= vec3(mix(0.35, 1.0, g), 1.0, mix(0.35, 1.0, g)) * g;            // opens as it grows
          vRest = (instanceMatrix * vec4(position, 1.0)).xyz;
          vec3 q = vRest - ${vec(HEAD)}; float h = dot(q, ${vec(AX)}), rho = length(q - ${vec(AX)} * h);
          ${options.floret ? `vec3 b = vRest - aBall.xyz; b += ${vec(AX)} * dot(b, ${vec(AX)}) * ${num(1 / FLAT - 1)}; vBloom = vec3(aBloom, length(b) / aBall.w);` : ''}
          vDeep = ${options.floret ? '1.0' : `smoothstep(-0.34, -0.02, h - ${num(SWELL)} * (1.0 - rho * rho / ${num(DISC * DISC)}))`};
        #else
          vRest = position; vWhen = whenAt(position.y); vDeep = 1.0;
        #endif`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        ${options.floret ? 'varying vec3 vBloom;' : ''} varying vec2 vAo; varying vec2 vPetal; varying float vWhen, vDeep; varying vec3 vRest; uniform float uT; uniform vec4 uEdge;
        float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y); }
        float hash3(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        ${options.grown ? '' : `float shown = (uT - ${num(START)} - vWhen * ${num(SPAN)} - 0.15) / 0.8; if (shown < 1.0 && hash3(floor(vRest * 85.0)) > shown) discard;`}
        ${options.edge ? 'float lip = max(vPetal.y, abs(vPetal.x) * step(0.62, vPetal.y)); diffuseColor.rgb = mix(diffuseColor.rgb, uEdge.rgb, uEdge.a * smoothstep(0.984, 0.989, lip));' : ''}
        ${options.clear ? 'diffuseColor.a = 0.34 + 0.55 * smoothstep(0.955, 0.985, vPetal.y) + 0.10 * noise2(vRest.xy * 3.0 + vRest.z);' : ''}
        float ao = gl_FrontFacing ? vAo.x : vAo.y; ao *= mix(0.40, 1.0, vDeep);
        ${options.floret ? `float side = abs(vPetal.x), up = vPetal.y;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.85, 0.56), clamp(0.55 * (1.0 - smoothstep(0.0, 0.42, up)) + 0.55 * vBloom.x * (1.0 - 0.55 * smoothstep(0.45, 0.95, max(up, side * 0.9))), 0.0, 1.0));
        diffuseColor.rgb *= 1.0 - 0.08 * (sin(vPetal.x * 24.0 * (1.2 - up)) * 0.5 + 0.5) * smoothstep(0.1, 0.4, up) * (1.0 - smoothstep(0.75, 0.95, up)) - 0.10 * (1.0 - smoothstep(0.0, 0.06, side)) * (1.0 - up);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.88, 0.92), 0.34 * max(smoothstep(0.62, 1.0, side), smoothstep(0.76, 1.0, up)));
        ao *= mix(0.16, 1.0, smoothstep(0.70, 1.04, vBloom.z)) * vBloom.y;
        diffuseColor.rgb = mix(pow(diffuseColor.rgb, vec3(1.35)) * vec3(0.52, 0.47, 0.80), diffuseColor.rgb, ao); ao = mix(0.30, 1.0, ao);` : ''}
        ${options.petal ? `// Fine veins running up the petal, and a colour that deepens in shadow instead of going black
        float vein = sin(vPetal.x * 46.0 + sin(vPetal.y * 9.0) * 0.6) * 0.5 + 0.5; diffuseColor.rgb *= 1.0 - 0.07 * vein * smoothstep(0.15, 0.7, vPetal.y) * (1.0 - smoothstep(0.8, 1.0, vPetal.y));
        vec3 deep = pow(diffuseColor.rgb, vec3(1.5)) * 0.62; diffuseColor.rgb = mix(deep, diffuseColor.rgb, ao); ao = mix(0.42, 1.0, ao);` : ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${options.edge ? `{
          vec2 k = vec2(vRest.x + vRest.z * 0.6, vRest.y - vRest.z * 0.5) * ${options.crease > 0.005 ? '5.5' : '2.4'}; float h = 0.0, m = 1.0;
          for (int i = 0; i < 3; i++) { h += m * abs(noise2(k) - 0.5); k = mat2(1.6, 1.2, -1.2, 1.6) * k + 3.7; m *= 0.55; }
          h *= ${options.crease.toFixed(4)};
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), tanA = cross(sy, normal), tanB = cross(normal, sx); float det = dot(sx, tanA); det *= gl_FrontFacing ? 1.0 : -1.0;
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * tanA + dFdy(h) * tanB));
        }` : ''}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao * ao; reflectedLight.directDiffuse *= mix(0.55, 1.0, ao); reflectedLight.directSpecular *= ao;
        #if NUM_DIR_LIGHTS > 0
          float through = pow(max(dot(-geometry.normal, directionalLights[0].direction), 0.0), 1.2) * ${num(options.through)};
          float rim = pow(1.0 - max(dot(geometry.normal, geometry.viewDir), 0.0), 3.0) * ${num(options.sheen)};
          reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * 0.318 * through * ao + mix(diffuseColor.rgb, vec3(1.0, 0.62, 0.80), 0.35) * rim * ao;
        #endif`)
        // Bright paper rolls off gently instead of burning out
        .replace('#include <tonemapping_fragment>', 'float peak = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)); if (peak > 0.62) gl_FragColor.rgb *= (0.62 + 0.36 * (1.0 - exp(-(peak - 0.62) / 0.50))) / peak;');
    };
    m.customProgramCacheKey = () => JSON.stringify(options);
    return m;
  }

  // ── Scene ──────────────────────────────────────────────────────────────
  function create(panel, { canvas, reducedMotion = false, theme = 'blossom' }) {
    const v = theme === 'lilac' ? VARIANTS.hydrangea : VARIANTS.sophia;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); }
    catch (err) { console.warn('[SpecialEvents] No WebGL for the bouquet, showing the words only:', err); panel.style.display = 'none'; return { start() {}, destroy() {} }; }
    const small = window.matchMedia('(max-width: 768px)').matches;
    renderer.setClearColor(0x000000, 0); renderer.outputEncoding = THREE.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60), bouquet = new THREE.Group(), time = { value: reducedMotion ? 99 : 0 };
    scene.add(bouquet);
    const room = makeRoom(renderer); scene.environment = room.texture;
    const key = new THREE.DirectionalLight('#fff0e8', 2.05); key.position.set(-2.6, 5.2, 4.6); key.castShadow = true;
    key.shadow.mapSize.setScalar(small ? 2048 : 4096); Object.assign(key.shadow.camera, { left: -2.7, right: 2.7, top: 3, bottom: -3, near: 1, far: 14 }); key.shadow.bias = -0.0009; key.shadow.normalBias = 0.032; key.shadow.radius = 3;
    bouquet.add(key); bouquet.add(key.target);
    const back = new THREE.DirectionalLight('#c08bff', 0.9); back.position.set(3, 2.5, -4); scene.add(back);
    const warm = new THREE.DirectionalLight('#ff9fc4', 0.45); warm.position.set(4, 0, 3); scene.add(warm);

    const PETAL = { petal: true, grown: true, through: 0.75, sheen: 0.16, standard: { roughness: 0.58 } };
    const mats = {
      petal: material(time, PETAL), floret: material(time, { petal: false, floret: true, grown: true, through: 0.45, sheen: 0.10, standard: { roughness: 0.78 } }), small: material(time, { petal: false, grown: true, through: 0.5, sheen: 0.10, standard: { roughness: 0.7 } }),
      paper: material(time, { petal: false, grown: false, edge: true, crease: 0.0045, through: 0.30, sheen: 0.03, standard: { roughness: 0.92, envMapIntensity: 0.95 } }), tissue: material(time, { petal: false, grown: false, edge: true, crease: 0.016, through: 0.55, sheen: 0.10, standard: { roughness: 0.70 } }), film: material(time, { petal: false, grown: false, edge: true, clear: true, crease: 0.010, through: 0.60, sheen: 0.55, standard: { roughness: 0.36, transparent: true, opacity: 0.34, depthWrite: false, emissive: new THREE.Color('#b3aef0'), emissiveIntensity: 0.62 } }), voile: material(time, { petal: false, grown: false, through: 0.60, sheen: 0.40, standard: { roughness: 0.50, transparent: true, opacity: 0.84 } }), silk: material(time, { petal: false, grown: false, through: 0.35, sheen: 0.30, standard: { roughness: 0.34, envMapIntensity: 1.25 } })
    };
    const geos = {}, made = []; let shadowAt = null, ready = false, dead = false;
    const tanaAndLeaves = () => { geos.tana = daisy(); geos.leaf = leaf(); };
    const flowerSteps = v.heads ? [
      () => { seed = 17; tanaAndLeaves(); }, () => { seed = 41; geos.floretA = floret(0.18, 0.30); geos.floretB = floret(0.38, 0.40); }, () => { geos.floretC = floret(0.58, 0.40); geos.floretD = floret(0.85, 0.35); geos.floretE = floret(0.45, 0.95); geos.tanaBud = tanaBud(); }
    ] : [
      () => { seed = 11; geos.openA = sophia('open', !small); }, () => { seed = 29; geos.openB = sophia('open', !small); }, () => { seed = 5; geos.half = sophia('half', !small); }, () => { seed = 17; geos.bud = sophia('bud', false); tanaAndLeaves(); }
    ];
    const cloths = [], stack = newStack(), sheets = v.film ? ROUND : CROSSED;
    const paperSteps = sheets.map((s, i) => () => { seed = 301 + i * 37; cloths[i] = drape(stack, small ? Object.assign({}, s, { cols: s.whole ? 72 : 33 }) : s); });
    function tie() {
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), color = new THREE.Color();
      seed = 101;
      const groups = {}; for (const f of arrange(v)) (groups[f.kind] = groups[f.kind] || []).push(f);
      // Leaves: only a few, looking out between the flowers and the tissue
      groups.leaf = Array.from({ length: v.leaves }, (_, i) => { const w = -Math.PI * (0.04 + 0.92 * (i + rnd() * 0.5) / v.leaves), d = [Math.cos(w) * 0.62, 0.78, Math.sin(w) * 0.62]; return { at: head(1.06 * Math.cos(w), -0.26, 1.06 * Math.sin(w)), dir: [0, 1, 2].map(k => (k === 0 ? d[0] : 0) + AX[k] * d[1] + AZ[k] * d[2]), spin: rnd() * TAU, size: 0.15 + rnd() * 0.07, tint: 0.9 + rnd() * 0.3 }; });
      for (const kind of Object.keys(groups).filter(k => groups[k].length)) {
        const list = groups[kind], mesh = new THREE.InstancedMesh(geos[kind], /floret/.test(kind) ? mats.floret : /open|half|^bud/.test(kind) ? mats.petal : mats.small, list.length);
        list.forEach((f, i) => { Q.setFromUnitVectors(Y, D.set(...norm(f.dir))).multiply(Q2.setFromAxisAngle(Y, f.spin)); mesh.setMatrixAt(i, M.compose(new THREE.Vector3(...f.at), Q, new THREE.Vector3(f.size, f.size, f.size))); mesh.setColorAt(i, f.color ? color.setRGB(...f.color).convertSRGBToLinear() : color.setRGB(f.tint * (1 + 0.06 * (f.pale || 0)), f.tint * (0.92 + rnd() * 0.12 + 0.95 * (f.pale || 0) * (/open|half/.test(kind) ? 1 : 0)), f.tint * (1 + 0.32 * (f.pale || 0) * (/open|half/.test(kind) ? 1 : 0)))); });
        if (list[0].ball) { geos[kind].setAttribute('aBall', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f => f.ball)), 4)); geos[kind].setAttribute('aBloom', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(f => f.bloom)), 2)); }
        mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; bouquet.add(mesh); made.push(mesh);
      }
      const w = wrapping(v, cloths, sheets), gilt = new THREE.Color(v.edge || '#fff6f2').convertSRGBToLinear(); EDGE.value = new THREE.Vector4(gilt.r, gilt.g, gilt.b, v.edge ? 1 : 0.55);
      for (const k of ['paper', 'back', 'tissue', 'silk', 'film']) { if (!w[k].idx.length) continue; const g = w[k].finish({ floor: k === 'silk' ? 0.50 : 0.40 }), mesh = new THREE.Mesh(g, k === 'silk' && v.film ? mats.voile : mats[k] || mats.paper); mesh.own = true; mesh.castShadow = k !== 'back' && k !== 'film' && !(k === 'silk' && v.film); mesh.receiveShadow = true; mesh.frustumCulled = false; bouquet.add(mesh); made.push(mesh); }
      bouquet.updateMatrixWorld(true); renderer.shadowMap.needsUpdate = true; ready = true; if (reducedMotion) requestDraw();
    }
    // One step at a time with a breath in between, so the seal and the falling petals keep moving
    const queue = [...flowerSteps, ...paperSteps, tie];
    (function step() { if (dead || !queue.length) return; queue.shift()(); setTimeout(step, 20); }());

    // Two butterflies and the dust of their wings, one pink and violet, one blue
    const px = { value: 1 }, glow = (attribute, uniforms, vertex, fragment) => new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, vertexShader: `attribute float ${attribute}; ${vertex}`, fragmentShader: fragment });
    const WINGS = [{ mid: [1.0, 0.58, 0.80], rim: [0.70, 0.42, 0.95], dust: [0.86, 0.56, 1.0], turn: 0, late: 0 }, { mid: [0.52, 0.84, 1.0], rim: [0.30, 0.48, 0.98], dust: [0.50, 0.78, 1.0], turn: Math.PI, late: 0.35 }];
    const flock = WINGS.map((look, which) => {
      const n = small ? 1500 : 2400, p = new Float32Array(n * 3), k = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let x, y; const lower = rnd() < 0.42;
        if (i < n * 0.06) { x = (rnd() - 0.5) * 0.05; y = (rnd() - 0.5) * 0.9; }
        else { const w = rnd() * TAU, r = Math.sqrt(rnd()), ex = Math.cos(w) * (lower ? 0.34 : 0.50) * r, ey = Math.sin(w) * 0.40 * r, rot = lower ? -0.5 : 0.55; x = Math.max(0.03, (lower ? 0.36 : 0.52) + ex * Math.cos(rot) - ey * Math.sin(rot)) * (rnd() < 0.5 ? -1 : 1); y = (lower ? -0.42 : 0.40) + ex * Math.sin(rot) + ey * Math.cos(rot); k[i] = r; }
        p.set([x, y, 0], i * 3);
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.BufferAttribute(k, 1));
      const m = new THREE.Points(g, glow('aK', { uT: time, uPx: px, uMid: { value: new THREE.Vector3(...look.mid) }, uRim: { value: new THREE.Vector3(...look.rim) }, uBeat: { value: which * 1.3 } }, 'uniform float uT, uPx, uBeat; varying float vK; void main() { float f = 0.12 + 0.80 * abs(sin(uT * (7.5 - uBeat * 0.6) + uBeat)); vec3 q = vec3(position.x * cos(f), position.y, abs(position.x) * sin(f)); vK = aK; vec4 v = modelViewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * 0.016 / -v.z; }',
        'uniform vec3 uMid, uRim; varying float vK; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; vec3 c = mix(vec3(1.0, 0.97, 0.99), uMid, smoothstep(0.1, 0.65, vK)); c = mix(c, uRim, smoothstep(0.72, 0.97, vK)); gl_FragColor = vec4(c, smoothstep(0.5, 0.2, d)); }'));
      m.scale.setScalar(which ? 0.112 : 0.130); m.frustumCulled = false; m.visible = !reducedMotion; scene.add(m); return m;
    });
    const DUST = 640, dust = { p: new Float32Array(DUST * 3), v: new Float32Array(DUST * 3), life: new Float32Array(DUST), tone: new Float32Array(DUST * 3), i: 0 }, dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dust.p, 3)); dustGeo.setAttribute('aTone', new THREE.BufferAttribute(dust.tone, 3)); dustGeo.setAttribute('aLife', new THREE.BufferAttribute(dust.life, 1));
    const dustPoints = new THREE.Points(dustGeo, glow('aLife', { uPx: px }, 'attribute vec3 aTone; uniform float uPx; varying float vL; varying vec3 vTone; void main() { vL = aLife; vTone = aTone; vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * 0.018 / -v.z; }', 'varying float vL; varying vec3 vTone; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5 || vL <= 0.0) discard; gl_FragColor = vec4(mix(vTone, vec3(1.0, 0.92, 0.95), vL * 0.7), vL * smoothstep(0.5, 0.1, d)); }'));
    dustPoints.frustumCulled = false; scene.add(dustPoints);

    // ── View ─────────────────────────────────────────────────────────────
    const view = { yaw: 0, y: 0, pitch: 0, p: 0 };
    let fit = 10, running = false, raf = null, last = 0;
    const listeners = new AbortController(), pointers = new Map();
    function layout() {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; const f = Math.tan(camera.fov * Math.PI / 360);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
      fit = Math.max(2.55 / f, 2.12 / (f * camera.aspect)) + 0.9; px.value = h * renderer.getPixelRatio() / (2 * f);
    }
    const V = new THREE.Vector3(), W = new THREE.Vector3(), prev = new THREE.Vector3(), inv = new THREE.Matrix4(), m0 = new THREE.Matrix4(), s0 = new THREE.Matrix4();
    function butterflyAt(t, look, out) {
      const s = clamp((t - START - look.late) / SPAN, -0.08, 1), w = -2.0 + s * 12 + look.turn, r = lerp(0.95, 1.80, smooth(0.1, 0.55, s)) * lerp(1, 0.80, smooth(0.8, 1, s)); out.set(Math.cos(w) * r, LOW + (HIGH - LOW + 0.1) * s, 0.5 + Math.sin(w) * r);
      // Afterwards each keeps to its own side of the bouquet, wandering up and down, never in front of the flowers
      const over = t - START - look.late - SPAN, side = look.turn ? -1 : 1, a = t * 0.55 + look.turn * 0.8; if (over > 0) { W.set(side * (1.46 + 0.16 * Math.sin(a * 1.3)), 1.05 + 0.62 * Math.sin(a * 0.8 + 0.6) + 0.07 * Math.sin(t * 2.3 + look.turn), 0.55 + 0.35 * Math.cos(a)); out.lerp(W, smooth(0, 2.4, over)); }
      return out;
    }
    function draw(dt) {
      const t = time.value; if (!reducedMotion) time.value += dt;
      if (!pointers.size) { view.yaw *= Math.exp(-dt * 0.9); view.pitch *= Math.exp(-dt * 0.9); }        // let go, and it turns back to face her
      view.y += (view.yaw - view.y) * (1 - Math.exp(-dt * 9)); view.p += (view.pitch - view.p) * (1 - Math.exp(-dt * 9));
      const sway = reducedMotion ? 0 : 1;
      camera.position.set(0, -0.33, fit); camera.lookAt(0, -0.33, 0);
      bouquet.rotation.set(view.p + 0.02 * sway * Math.sin(t * 0.8), view.y + 0.13 * sway * Math.sin(t * 0.5), 0.012 * sway * Math.sin(t * 0.63)); bouquet.updateMatrixWorld(true);
      // The key light turns with the bouquet, so its shadows are drawn once and then only carried along
      if (shadowAt) key.shadow.matrix.copy(s0).multiply(inv.copy(m0).multiply(inv.copy(bouquet.matrixWorld).invert()));
      if (!reducedMotion) {
        flock.forEach((wings, which) => { const look = WINGS[which]; prev.copy(wings.position); butterflyAt(t, look, V); wings.position.copy(V); const vx = V.x - prev.x; wings.rotation.set(-0.25, clamp(vx * 12, -0.7, 0.7), clamp(-vx * 16, -0.9, 0.9));
        if (dt > 0) for (let n = 0; n < (t < DONE ? 4 : 1); n++) { const i = dust.i = (dust.i + 1) % DUST; dust.life[i] = 1; dust.tone.set(look.dust, i * 3); dust.p.set([V.x + (Math.random() - 0.5) * 0.16, V.y + (Math.random() - 0.5) * 0.16, V.z + (Math.random() - 0.5) * 0.16], i * 3); dust.v.set([(Math.random() - 0.5) * 0.18 - vx * 2, -0.10 - Math.random() * 0.16, (Math.random() - 0.5) * 0.18], i * 3); } });
        for (let i = 0; i < DUST; i++) if (dust.life[i] > 0) { dust.life[i] = Math.max(0, dust.life[i] - dt * 0.55); for (let a = 0; a < 3; a++) dust.p[i * 3 + a] += dust.v[i * 3 + a] * dt; }
        dustGeo.attributes.aTone.needsUpdate = dustGeo.attributes.position.needsUpdate = dustGeo.attributes.aLife.needsUpdate = true;
      }
      renderer.render(scene, camera);
      if (!shadowAt) { shadowAt = true; m0.copy(bouquet.matrixWorld); s0.copy(key.shadow.matrix); }
    }
    function frame(now) { raf = requestAnimationFrame(frame); const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now; if (ready) draw(dt); }
    function requestDraw() { if (running && ready && !raf) raf = requestAnimationFrame(() => { raf = null; draw(1); }); }

    // ── Hands ────────────────────────────────────────────────────────────
    function listen() {
      const on = (type, fn) => panel.addEventListener(type, fn, { signal: listeners.signal });
      on('pointerdown', e => { if (e.target.closest('button')) return; try { panel.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is already gone */ } pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); panel.classList.add('is-grabbing'); });
      on('pointermove', e => {
        const p = pointers.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
        view.yaw = clamp(view.yaw + dx * 0.006, -1.0, 1.0); view.pitch = clamp(view.pitch + dy * 0.005, -0.45, 0.55); if (reducedMotion) requestDraw();
      });
      const drop = e => { if (!pointers.delete(e.pointerId)) return; if (!pointers.size) panel.classList.remove('is-grabbing'); };
      on('pointerup', drop); on('pointercancel', drop); window.addEventListener('resize', () => { layout(); if (reducedMotion) requestDraw(); }, { signal: listeners.signal });
    }

    return {
      start() { if (running || dead) return; running = true; layout(); listen(); if (reducedMotion) { requestDraw(); return; } last = performance.now(); raf = requestAnimationFrame(frame); },
      destroy() { dead = true; running = false; cancelAnimationFrame(raf); listeners.abort(); made.forEach(o => { if (o.own) o.geometry.dispose(); if (o.dispose) o.dispose(); }); Object.values(geos).forEach(g => g.dispose()); Object.values(mats).forEach(m => m.dispose()); [room, dustGeo, dustPoints.material, ...flock.flatMap(b => [b.geometry, b.material])].forEach(o => o.dispose()); renderer.dispose(); renderer.forceContextLoss(); },
    };
  }

  return { create };
})();
