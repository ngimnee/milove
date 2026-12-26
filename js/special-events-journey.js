/* --------------------------------------------------------------------------
   SPECIAL DAYS - A JOURNEY THROUGH THE GALAXY (Three.js, full screen)
   -------------------------------------------------------------------------- */

const SpecialEventsJourney = (function () {
  'use strict';
  const TAU = Math.PI * 2, FOV = 50, CARD = { w: 2.4, h: 3.0 }, MAX_SMALL = 36;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const smoother = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
  const outExpo = t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t));
  let seed = 20; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255);
  const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

  // Seconds from the tap on the seal. An event's duration must leave time to read after plan().auto
  const GATHER = [1.2, 6.2], BURST = 7.5, TOUR = 9.0, STOP = 1.8, LAST = 0.8, READ = 14; // READ: the least time the words stay once the candle is out
  const plan = n => { const end = TOUR + n * STOP + LAST; return { end, wide: end + 2.8, cake: end + 6.4, candle: end + 6.6, auto: end + 12.6 }; };

  // Colours by event theme; what a theme leaves out comes from `rosegold`
  const TINTS = {
    rosegold: {
      dust: { core: '#fff0e2', inner: '#ffc9a8', mid: '#ff7fa8', outer: '#9a68e8', cool: '#86d6ff' },
      night: [[0.022, 0.010, 0.040], [0.230, 0.050, 0.115], [0.105, 0.045, 0.215], [0.012, 0.115, 0.135], [0.200, 0.075, 0.040]], // the dark, then four clouds
      heart: { spark: '#fff3ee', from: '#ff4f86', to: '#ffb3b0' }, star: '#ffb8a8', orbit: '#ffccbd',
      card: { edge: '#ffdbcc', halo: '#ff8080', far: '#db8099' },
      cake: { sponge: ['#ff8f9f', '#ffa58c'], cream: '#fff1e4', trim: '#ff5f8f', gold: '#ffd59a', icing: '#fff7f0', tiers: ['#ffb3bd', '#ff9db0'], china: '#ffe9e4', bead: '#ffffff', pearl: '#ff5f86', stripe: '#f55c85' }
    },
    rose: {
      dust: { core: '#fff1e6', inner: '#ffc4b0', mid: '#ff6f9f', outer: '#a565e6', cool: '#ffd79a' },
      night: [[0.026, 0.009, 0.034], [0.250, 0.040, 0.105], [0.130, 0.040, 0.190], [0.070, 0.035, 0.170], [0.215, 0.080, 0.050]],
      heart: { spark: '#fff3ee', from: '#ff3f78', to: '#ffa3b4' }, star: '#ffb8b0', orbit: '#ffe3dc',
      card: { edge: '#ffe0d6', halo: '#ff7a94', far: '#d8789c' }
    },
    aurora: {
      dust: { core: '#eefaff', inner: '#a8ecff', mid: '#79aeff', outer: '#9a70ee', cool: '#ff9fd0' },
      night: [[0.012, 0.014, 0.046], [0.050, 0.060, 0.190], [0.120, 0.045, 0.215], [0.010, 0.115, 0.135], [0.160, 0.045, 0.115]],
      card: { edge: '#d3eeff', halo: '#58a8ff', far: '#7f97d8' },
      cake: { sponge: ['#7fbcf8', '#93ccfb'], cream: '#d8edff', trim: '#6f8df5', gold: '#ffd9a4', icing: '#cfe9ff', tiers: ['#6fb6ff', '#8accff'], china: '#c4e0ff', bead: '#cde8ff', pearl: '#5c86f0', stripe: '#5a8ef0' }
    }
  };
  const glsl = c => `vec3(${(typeof c === 'string' ? rgb(c) : c).map(v => v.toFixed(3)).join(', ')})`;

  // ── Shapes made of points ──────────────────────────────────────────────
  function heartPoint() {
    let a, sn; do { a = rnd() * TAU; sn = Math.sin(a); const X = 16 * sn ** 3, Y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.4, dX = 48 * sn * sn * Math.cos(a), dY = -13 * sn + 10 * Math.sin(2 * a) + 6 * Math.sin(3 * a) + 4 * Math.sin(4 * a); if (rnd() * 420 < Math.abs(X * dY - Y * dX)) break; } while (true);
    const s = Math.pow(rnd(), 0.46), side = rnd() < 0.5 ? -1 : 1, x = 16 * sn ** 3 / 17, y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.4) / 17, puff = 0.50 * Math.pow(1 - s * s, 0.55) * side * (0.9 + rnd() * 0.12);
    return { p: [x * s * 2.1, y * s * 2.1, puff * 2.1], n: [x * s * 0.9, y * s * 0.9, side * Math.sqrt(1 - s * s * 0.85)], s };
  }
  // Two tiers, cream beads round every rim, icing that runs down in drips, one candle
  const TIERS = [{ r: 2.05, y: -2.05, h: 1.25 }, { r: 1.30, y: -0.80, h: 1.05 }], TOP = 0.25, CANDLE = { r: 0.085, h: 0.95 }, WICK = TOP + CANDLE.h + 0.05;
  function cakePoint(i, n, tint) {
    const q = i / n, sponge = tint.sponge.map(rgb), cream = rgb(tint.cream), rose = rgb(tint.trim), gold = rgb(tint.gold);
    const on = (tier, w, h, r, c, normal) => ({ p: [r * Math.cos(w), h, r * Math.sin(w)], n: normal || [Math.cos(w), 0, Math.sin(w)], c, tier });
    if (q < 0.50) { // the sides
      const k = rnd() < 0.62 ? 0 : 1, T = TIERS[k], w = rnd() * TAU, h = rnd(), drip = 0.24 + 0.13 * Math.sin(w * (k ? 9 : 13)) + 0.07 * Math.sin(w * (k ? 5 : 7) + 1.7), icing = 1 - h < drip, band = Math.abs(h - 0.16) < 0.03;
      const shade = 0.72 + 0.28 * h; return on(k, w, T.y + h * T.h, T.r + (icing ? 0.05 : 0), icing ? cream : band ? gold : sponge[k].map(v => v * shade));
    }
    if (q < 0.66) { const k = rnd() < 0.5 ? 0 : 1, T = TIERS[k], in0 = k ? 0 : TIERS[1].r, r = Math.sqrt(lerp(in0 * in0, T.r * T.r, rnd())); return on(k, rnd() * TAU, T.y + T.h + 0.01, r, mix(cream, rose, 0.10 + 0.12 * rnd()), [0, 1, 0]); }
    if (q < 0.87) { // piped beads
      const row = [[2.02, -0.80, 26, 0.150], [2.12, -2.00, 30, 0.145], [1.27, 0.25, 17, 0.135], [1.36, -0.76, 19, 0.115]][Math.floor(rnd() * 4)], j = Math.floor(rnd() * row[2]), w = j / row[2] * TAU, u = rnd() * TAU, v = Math.acos(2 * rnd() - 1), d = [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
      return { p: [row[0] * Math.cos(w) + d[0] * row[3], row[1] + 0.04 + d[1] * row[3], row[0] * Math.sin(w) + d[2] * row[3]], n: d, c: (j % 2 ? cream : mix(rose, cream, 0.35)).map(x => x * (0.74 + 0.30 * d[1])) };
    }
    if (q < 0.93) { const w = rnd() * TAU, h = rnd(), stripe = (h * 5 + w / TAU) % 1 < 0.45; return on(2, w, TOP + h * CANDLE.h, CANDLE.r, stripe ? rose : cream); }
    const w = rnd() * TAU, r = 2.25 + 0.35 * Math.sqrt(rnd()); return on(3, w, -2.06, r, mix(gold, cream, rnd() * 0.6).map(v => v * 0.75), [0, 1, 0]);
  }

  // The belt of photos round the heart, when the journey ends there
  const BELT = { main: 6.7, scale: 0.58, from: 5.9, to: 12.6, turn: 0.075 };

  // ── Shaders ────────────────────────────────────────────────────────────
  const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }`;
  const ROUND = `float corner(vec2 uv, vec2 size, float r) { vec2 q = abs(uv - 0.5) * size - size * 0.5 + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }`;
  const DOT = `float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; float glow = pow(1.0 - d * 2.0, 2.2) + 0.75 * smoothstep(0.20, 0.06, d);`;
  // Nothing may stand between the viewer and the cake
  const CLEAR = `float inTheWay(vec3 p) { vec3 l = -uCam; float s = max(dot(p - uCam, l) / dot(l, l), 0.0), R = 3.5 * max(s, 0.35); return uClear * max(1.0 - smoothstep(R, R * 1.18, length(p - uCam - l * s)), 1.0 - smoothstep(1.0, 1.12, s)); }
    vec3 lifted(vec3 p, float k) { float r = length(p.xz); p.xz *= mix(1.0, max(r, 10.0) / max(r, 0.01), uClear); p.y += uClear * mix(0.5, 5.5, k); return p; }`;

  /**
   * @param {HTMLElement} root the special day's overlay
   * @param {{ img: HTMLImageElement, focus: number[]|null }[]} photos the main photos, one stop each
   * @param {{ load: () => Promise<HTMLImageElement>, focus: number[]|null }[]} thumbs small photos for the far parts (up to 36)
   * @param {Element|null} before the canvas goes in front of this element
   * @param {string} wish the line under the burning candle, or under the heart
   * @param {Function} onBlow runs once, when the candle goes out or the heart is touched
   * @param {string} theme the event's theme: picks the colours
   * @param {string} finale where the flight ends: 'cake' (with a candle) or 'heart' (the photos circle it)
   */
  function create(root, { photos, thumbs = [], before = null, wish = '', onBlow, theme = '', finale = 'cake', reducedMotion = false }) {
    if (!photos.length) return null;
    const loving = finale === 'heart';
    thumbs = thumbs.slice(0, MAX_SMALL);
    const tint = Object.assign({}, TINTS.rosegold, TINTS[theme]), dust = {}, CELLS = Math.max(1, Math.ceil(Math.sqrt(thumbs.length)));
    for (const k of Object.keys(tint.dust)) dust[k] = rgb(tint.dust[k]);
    const canvas = document.createElement('canvas'); canvas.className = 'se-journey-canvas'; canvas.setAttribute('aria-hidden', 'true'); root.insertBefore(canvas, before);
    let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (err) { canvas.remove(); console.warn('[SpecialEvents] No WebGL for the journey:', err); return null; }
    // Its shaders need WebGL 2 (every phone since about 2021): older ones get the heart
    if (!renderer.capabilities.isWebGL2) { renderer.dispose(); canvas.remove(); return null; }
    const small = window.matchMedia('(max-width: 768px)').matches, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 260), n = photos.length, at = plan(n);
    const hint = document.createElement('p'); hint.className = 'se-journey-hint'; hint.textContent = wish; root.append(hint); root.classList.add('se-journey');
    const U = { uT: { value: 0 }, uPx: { value: 1 }, uCam: { value: new THREE.Vector3() }, uClear: { value: 0 }, uWords: { value: 0 }, uWave: { value: 9 }, uLit: { value: 0 }, uBelt: { value: 0 }, uBeltW: { value: 0 }, uPulse: { value: 0 }, uLow: { value: 0 }, uFoot: { value: 0 }, uFootX: { value: 9 } };
    const trash = [], keep = o => { trash.push(o); return o; };
    const attr = (g, name, list, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    const points = (g, vertex, fragment, extra = {}) => { const m = keep(new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, extra), vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), o = new THREE.Points(keep(g), m); o.frustumCulled = false; o.renderOrder = 2; scene.add(o); return o; };

    // The night: slow clouds of the day's colours that wake when the heart opens
    const sky = { uAwake: { value: 0 }, uAz: { value: 0 }, uEl: { value: 0 }, uAspect: { value: 1 } };
    { const g = keep(new THREE.PlaneGeometry(2, 2)), m = keep(new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, sky), depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uT, uAwake, uAz, uEl, uAspect; ${NOISE}
        float cloud(vec2 p, vec2 c, float r) { return exp(-dot(p - c, p - c) / (r * r)); }
        void main() { vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0); float a = uAz; vec2 q = p + vec2(0.0, uEl * 0.25);
          q += 0.09 * vec2(sin(q.y * 5.3 + uT * 0.11 + sin(q.x * 3.1)), sin(q.x * 4.7 - uT * 0.09 + sin(q.y * 6.1)));
          vec3 c = ${glsl(tint.night[0])} * (1.0 + 0.75 * (1.0 - vUv.y));
          c += uAwake * (${glsl(tint.night[1])} * cloud(q, vec2(0.34 * sin(a + 0.6), 0.22), 0.27) + ${glsl(tint.night[2])} * cloud(q, vec2(0.40 * sin(a + 2.7), -0.10), 0.30)
             + ${glsl(tint.night[3])} * cloud(q, vec2(0.42 * sin(a + 4.4), 0.34), 0.24) + ${glsl(tint.night[4])} * cloud(q, vec2(0.30 * sin(a + 5.6), -0.34), 0.24));
          c += (hash(gl_FragCoord.xy + uT) - 0.5) / 160.0; gl_FragColor = vec4(c, 1.0); }` })), o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = -10; scene.add(o); }

    // Far stars
    { const N = small ? 700 : 1300, p = [], k = []; for (let i = 0; i < N; i++) { const y = 2 * rnd() - 1, w = rnd() * TAU, r = Math.sqrt(1 - y * y), R = 95 + rnd() * 40; p.push(r * Math.cos(w) * R, y * R, r * Math.sin(w) * R); k.push(rnd()); }
      const g = new THREE.BufferGeometry(); attr(g, 'position', p, 3); attr(g, 'aSeed', k, 1);
      points(g, 'attribute float aSeed; uniform float uT, uPx; varying float vA; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * (0.0022 + 0.0050 * pow(aSeed, 6.0)); vA = (0.35 + 0.65 * aSeed) * (0.65 + 0.35 * sin(uT * (0.6 + aSeed * 2.0) + aSeed * 40.0)); }', `varying float vA; void main() { ${DOT} gl_FragColor = vec4(vec3(1.0, 0.93, 0.95) * glow, vA * 0.8); }`); }

    // The galaxy's dust: three soft arms, thrown out of the heart
    { const N = small ? 11000 : 19000, p = [], c = [], k = [];
      for (let i = 0; i < N; i++) { const f = Math.pow(rnd(), 0.72), r = 4.4 + 21 * f, arm = Math.floor(rnd() * 3) / 3 * TAU, off = (rnd() + rnd() + rnd() - 1.5) * 0.85, w = arm + Math.log(r) * 2.3 + off, thick = (rnd() + rnd() - 1) * lerp(0.9, 1.6, f);
        p.push(r * Math.cos(w), thick, r * Math.sin(w)); let col = f < 0.35 ? mix(dust.inner, dust.mid, f / 0.35) : mix(dust.mid, dust.outer, (f - 0.35) / 0.65); if (rnd() < 0.09) col = dust.cool; if (rnd() < 0.18) col = mix(col, dust.core, 0.75); c.push(...col); k.push(rnd()); }
      const g = new THREE.BufferGeometry(); attr(g, 'position', p, 3); attr(g, 'aCol', c, 3); attr(g, 'aSeed', k, 1);
      points(g, `attribute vec3 aCol; attribute float aSeed; uniform float uT, uPx, uWave; varying vec3 vC; varying float vA;
        void main() { float r = length(position.xz), w = atan(position.z, position.x), s = clamp((uT - ${BURST.toFixed(2)} - r * 0.028) / 2.4, 0.0, 1.0), e = 1.0 - pow(2.0, -9.0 * s);
          w += (1.0 - e) * 2.4 + uT * 0.16 / sqrt(r); vec3 p = vec3(cos(w) * r * e, position.y * e + 0.10 * sin(uT * 0.7 + aSeed * 30.0), sin(w) * r * e);
          float wave = exp(-pow((r - uWave * 24.0) / 1.6, 2.0)) * step(0.001, uWave) * step(uWave, 1.2);
          vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; float big = 0.030 + 0.075 * pow(aSeed, 9.0); gl_PointSize = min(uPx * big * (1.0 + wave) / -v.z, uPx * 0.02) + 0.8 + 1.9 * smoothstep(18.0, 50.0, -v.z);
          vC = aCol * (1.0 + wave * 1.6); vA = (1.0 + 0.5 * smoothstep(18.0, 50.0, -v.z)) * step(0.001, s) * smoothstep(0.6, 3.0, -v.z) * (0.55 + 0.45 * sin(uT * (1.0 + aSeed * 2.5) + aSeed * 50.0)) * (0.62 + 0.38 * aSeed); }`, `varying vec3 vC; varying float vA; void main() { ${DOT} gl_FragColor = vec4(vC * glow, vA); }`); }

    { const N = 420, p = [], c = [], k = []; for (let i = 0; i < N; i++) { const f = Math.pow(rnd(), 0.8), r = 5 + 18 * f, w = Math.floor(rnd() * 3) / 3 * TAU + Math.log(r) * 2.3 + (rnd() + rnd() - 1) * 0.55; p.push(r * Math.cos(w), (rnd() - 0.5) * 0.8, r * Math.sin(w)); c.push(...(f < 0.4 ? mix(dust.inner, dust.mid, f / 0.4) : mix(dust.mid, dust.outer, (f - 0.4) / 0.6))); k.push(rnd()); }
      const g = new THREE.BufferGeometry(); attr(g, 'position', p, 3); attr(g, 'aCol', c, 3); attr(g, 'aSeed', k, 1);
      points(g, `attribute vec3 aCol; attribute float aSeed; uniform float uT, uPx; varying vec3 vC; varying float vA; void main() { float r = length(position.xz), w = atan(position.z, position.x), s = clamp((uT - ${BURST.toFixed(2)} - r * 0.028) / 2.6, 0.0, 1.0), e = 1.0 - pow(2.0, -9.0 * s); w += (1.0 - e) * 2.4 + uT * 0.16 / sqrt(r);
          vec4 v = viewMatrix * vec4(cos(w) * r * e, position.y * e, sin(w) * r * e, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = min(uPx * (3.0 + 3.0 * aSeed) / -v.z, uPx * 0.42); vC = aCol; vA = step(0.001, s) * smoothstep(5.0, 16.0, -v.z) * mix(0.030, 0.150, smoothstep(18.0, 45.0, -v.z)); }`,
        'varying vec3 vC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC, vA * pow(max(0.0, 1.0 - d), 1.6)); }'); }

    // The heart, which later settles into the cake
    const core = { uG: { value: 0 }, uM: { value: 0 }, uYaw: { value: 0 }, uBeat: { value: 0 }, uHot: { value: 0 }, uFlame: { value: 0 }, uSolid: { value: 0 } };
    { const N = small ? 13000 : 20000, spark = rgb(tint.heart.spark), from0 = rgb(tint.heart.from), to0 = rgb(tint.heart.to), from = [], heart = [], hn = [], cake = [], cn = [], ch = [], cc = [], k = [];
      for (let i = 0; i < N; i++) { const h = heartPoint(), c = cakePoint(i, N, tint.cake), y = 2 * rnd() - 1, w = rnd() * TAU, r = Math.sqrt(1 - y * y), R = 5 + 11 * rnd();
        from.push(r * Math.cos(w) * R, y * R, r * Math.sin(w) * R); heart.push(...h.p); hn.push(...h.n); cake.push(...c.p); cn.push(...c.n);
        const v = rnd(); ch.push(...(v < 0.14 ? spark : mix(from0, to0, Math.pow(rnd(), 1.3)))); cc.push(...c.c); k.push(rnd()); }
      const g = new THREE.BufferGeometry(); attr(g, 'position', from, 3); attr(g, 'aHeart', heart, 3); attr(g, 'aHn', hn, 3); attr(g, 'aCake', cake, 3); attr(g, 'aCn', cn, 3); attr(g, 'aCh', ch, 3); attr(g, 'aCc', cc, 3); attr(g, 'aSeed', k, 1);
      points(g, `attribute vec3 aHeart, aHn, aCake, aCn, aCh, aCc; attribute float aSeed; uniform float uT, uPx, uG, uM, uYaw, uBeat, uHot, uFlame, uSolid; uniform vec3 uCam; varying vec3 vC; varying float vA;
        mat2 turn(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
        void main() { float g = clamp(uG * 1.6 - aSeed * 0.6, 0.0, 1.0); g = g * g * (3.0 - 2.0 * g); float m = clamp(uM * 1.7 - aSeed * 0.7, 0.0, 1.0); m = m * m * (3.0 - 2.0 * m);
          vec3 a = position; a.xz *= turn((1.0 - g) * 2.0 + uT * 0.15); vec3 h = aHeart * (1.0 + uBeat); vec3 hn = aHn; h.xz *= turn(uYaw); hn.xz *= turn(uYaw);
          vec3 p = mix(a, h, g); float mid = sin(m * 3.14159); vec3 q = mix(p, aCake + aCn * 0.05, m); q.xz *= turn(mid * 1.5); q.xz *= 1.0 + mid * 0.45; q.y += mid * 0.7 * (aSeed - 0.3);
          vec4 v = viewMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * v; vec3 n = normalize(mix(hn, aCn, m)), look = normalize(uCam - q); float face = dot(n, look), seen = mix(0.45 + 0.55 * smoothstep(-0.2, 0.7, face), smoothstep(-0.05, 0.25, face), m); seen = mix(0.75, seen, g);
          float tw = 0.60 + 0.40 * sin(uT * (1.4 + aSeed * 3.0) + aSeed * 60.0);
          float warm = uFlame * exp(-length(q - vec3(0.0, ${WICK.toFixed(2)}, 0.0)) * 0.55);
          vec3 lit = aCc * (0.42 + 0.34 * max(dot(n, normalize(vec3(-0.4, 0.8, 0.6))), 0.0) + 1.25 * warm * vec3(1.0, 0.82, 0.62)); vC = mix(aCh * (0.66 + 0.26 * uHot), lit, m);
          float size = mix(0.050 + 0.070 * pow(aSeed, 8.0), 0.050, m); gl_PointSize = min(uPx * size / -v.z, uPx * 0.02) + 0.7; vA = seen * mix(tw, 0.80 + 0.20 * tw, m) * mix(0.62 + 0.22 * g, 0.62, m) * (1.0 - uSolid * mix(1.0, 0.45, step(0.90, aSeed))) * smoothstep(0.0, 0.10, uG + 0.04) * smoothstep(0.8, 2.5, -v.z); }`,
        `varying vec3 vC; varying float vA; void main() { ${DOT} gl_FragColor = vec4(vC * glow, vA); }`, core); }

    // The star of the first whisper: it calls the dust in, and stays as the light inside the heart
    const star = { uA: { value: 0 }, uRay: { value: 1 } };
    const spark = (() => { const m = keep(new THREE.ShaderMaterial({ uniforms: star, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uA, uRay; void main() { vec2 p = (vUv - 0.5) * 2.0; float d = length(p), edge = smoothstep(1.0, 0.55, d); float g = 0.55 * exp(-d * 9.0) + 0.9 * exp(-d * d * 900.0) + 0.16 * exp(-d * 3.2); float r = uRay * (exp(-abs(p.x) * 90.0) * exp(-abs(p.y) * 6.5) + exp(-abs(p.y) * 90.0) * exp(-abs(p.x) * 8.5)); gl_FragColor = vec4((${glsl(tint.star)} * g + ${glsl(tint.dust.core)} * r * 0.9) * edge * uA, 1.0); }` })), o = new THREE.Mesh(keep(new THREE.PlaneGeometry(7, 7)), m); o.renderOrder = 3; scene.add(o); return o; })();

    // Two thin orbits of light round the heart
    const orbits = { uShow: { value: 0 } };
    { const p = [], k = []; for (let o = 0; o < 2; o++) { const N = loving ? 1500 : 520; for (let i = 0; i < N; i++) { const f = i / N; if (loving && (f * (o ? 40 : 34)) % 1 > 0.60) continue; p.push(o, f, rnd()); k.push(rnd()); } }
      const g = new THREE.BufferGeometry(); attr(g, 'position', p, 3); attr(g, 'aSeed', k, 1);
      points(g, `attribute float aSeed; uniform float uT, uPx, uShow; varying float vA; void main() { float o = position.x, w = position.y * 6.28318, R = mix(2.75, 3.35, o) + (aSeed - 0.5) * 0.05 + ${loving ? '0.25' : '0.0'}; vec3 p = vec3(cos(w) * R, (position.z - 0.5) * 0.05, sin(w) * R);
          float a = mix(1.05, -0.75, o), b = uT * mix(0.35, -0.27, o); p.yz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.yz; p.xz = mat2(cos(b), -sin(b), sin(b), cos(b)) * p.xz;
          float run = fract(position.y - uT * mix(0.16, -0.12, o)); vA = uShow * ${loving ? '(0.50 + 0.50 * pow(run, 3.0))' : '(0.16 + 0.84 * pow(run, 5.0))'}; vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * ${loving ? '(0.060 + 0.030 * run)' : '(0.030 + 0.055 * pow(run, 8.0))'} / -v.z + 0.6; }`,
        `varying float vA; void main() { ${DOT} gl_FragColor = vec4(${glsl(tint.orbit)} * glow, vA); }`, orbits); }

    // ── Photos ───────────────────────────────────────────────────────────
    const cover = (ctx, img, focus, x, y, w, h) => { const f = focus || [0.5, 0.45], k = Math.max(w / img.naturalWidth, h / img.naturalHeight) * (f[2] || 1), sw = w / k, sh = h / k; ctx.drawImage(img, clamp(f[0] * img.naturalWidth - sw / 2, 0, img.naturalWidth - sw), clamp(f[1] * img.naturalHeight - sh / 2, 0, img.naturalHeight - sh), sw, sh, x, y, w, h); };
    const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#5a2b48'); g.addColorStop(1, '#8a4a5e'); x.fillStyle = g; x.fillRect(0, 0, w, h); const t = keep(new THREE.CanvasTexture(c)); t.anisotropy = 4; return { c, x, t }; };
    const stops = photos.map((_, i) => { const w = Math.PI / 2 - i * 0.60, r = 12.2 + (i % 2) * 1.1, y = [0.5, -0.5, 0.9, 0, -0.7, 0.6, -0.3, 0.8, 0.1][i % 9]; return { w, r, y, skew: (i % 2 ? 1 : -1) * 0.13 }; });
    const cards = photos.map((photo, i) => {
      const s = sheet(small ? 512 : 768, small ? 640 : 960), u = { map: { value: s.t }, uShow: { value: 1 }, uDim: { value: 1 } };
      const m = keep(new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, u), side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform sampler2D map; uniform float uShow, uDim, uT; varying vec2 vUv; ${ROUND} void main() { float d = corner(vUv, vec2(${CARD.w}, ${CARD.h.toFixed(1)}), 0.17), px = fwidth(d); vec3 c = texture2D(map, vUv).rgb * uDim;
          float sweep = exp(-pow((vUv.x + vUv.y * 0.5 - fract(uT * 0.13) * 4.0 + 0.6) / 0.09, 2.0)); c += ${glsl(tint.card.edge)} * sweep * 0.10;
          c = mix(c, ${glsl(tint.card.edge)}, smoothstep(-0.050 - px, -0.050 + px, d) * 0.92); gl_FragColor = vec4(c, (1.0 - smoothstep(-px, px, d)) * uShow); }` }));
      const o = new THREE.Mesh(keep(new THREE.PlaneGeometry(CARD.w, CARD.h)), m); o.renderOrder = 0; o.frustumCulled = false; scene.add(o);
      const paint = () => { if (!photo.img.naturalWidth) return; cover(s.x, photo.img, photo.focus, 0, 0, s.c.width, s.c.height); s.t.needsUpdate = true; }; if (photo.img.complete) paint(); photo.img.addEventListener('load', paint, { once: true });
      return { o, u, home: new THREE.Vector3(), q: new THREE.Quaternion(), delay: i * 0.05 };
    });
    // A soft light behind the photo being looked at
    const halo = (() => { const m = keep(new THREE.ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vUv; uniform float uA; ${ROUND} void main() { float d = corner(vUv, vec2(5.4, 6.0), 1.67) + 1.5; gl_FragColor = vec4(${glsl(tint.card.halo)}, uA * 0.42 * exp(-max(d, 0.0) * 2.6) * smoothstep(1.5, 0.9, d)); }` })), o = new THREE.Mesh(keep(new THREE.PlaneGeometry(5.4, 6.0)), m); o.renderOrder = 1; scene.add(o); return o; })();

    // The many small ones, all from one sheet
    const cw = 256, ch = 320, atlas = sheet(cw * CELLS, ch * CELLS), swarmCount = clamp(thumbs.length * 3, 40, small ? 75 : 100); let swarm = null, dead = false;
    (async () => { let k = 0; for (const th of thumbs) { if (dead) return; try { const img = await th.load(); cover(atlas.x, img, th.focus, (k % CELLS) * cw, Math.floor(k / CELLS) * ch, cw, ch); k++; if (k % 4 === 0 || k === thumbs.length) atlas.t.needsUpdate = true; } catch (err) { /* one missing photo leaves its cell plain */ } await new Promise(r => setTimeout(r, 30)); } if (dead) return; atlas.t.needsUpdate = true; if (swarm && k) swarm.material.uniforms.uCells.value = k; if (reducedMotion && running) draw(clock, 0); })();

    // ── Camera ───────────────────────────────────────────────────────────
    const TH = Math.tan(FOV * Math.PI / 360); let aspect = 1, W = 1, H = 1; const fitTo = (w, h, sw, sh) => Math.max(w / sw / (2 * TH * aspect), h / sh / (2 * TH));
    const portrait = () => aspect < 0.95;
    const spread = places => { const cells = thumbs.length, used = []; return places.map((p, i) => { let best = 0, far = -1; for (let c = 0; c < cells; c++) { let near = 99 + ((c * 7 + i * 3) % cells) * 0.01; used.forEach((u, j) => { if (u === c) near = Math.min(near, Math.hypot(places[j][0] - p[0], places[j][1] - p[1], places[j][2] - p[2])); }); if (near > far) { far = near; best = c; } } used.push(best); return best; }); };
    function buildSwarm() {
      if (swarm || !thumbs.length) return; const D = fitTo(CARD.w, CARD.h, 0.76, 0.60), g = keep(new THREE.InstancedBufferGeometry()), base = keep(new THREE.PlaneGeometry(1, 1.25)); g.index = base.index; g.setAttribute('position', base.attributes.position); g.setAttribute('uv', base.attributes.uv);
      const p = [], k = []; let tries = 0; const lanes = stops.map(s => { const c = [Math.cos(s.w), Math.sin(s.w)]; return [c[0] * s.r, s.y, c[1] * s.r, c[0] * (s.r + D), s.y + 0.2, c[1] * (s.r + D)]; });
      const taken = []; while (p.length / 3 < swarmCount && tries++ < 6000) { const r = 6 + 19 * Math.pow(rnd(), 0.8), w = rnd() * TAU, x = r * Math.cos(w), z = r * Math.sin(w), y = (rnd() + rnd() - 1) * 3.4;
        if (lanes.some(l => { const d = [l[3] - l[0], l[4] - l[1], l[5] - l[2]], q = [x - l[0], y - l[1], z - l[2]], s = clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2)); return Math.hypot(q[0] - d[0] * s, q[1] - d[1] * s, q[2] - d[2] * s) < 2.5; }) || taken.some(o => Math.hypot(o[0] - x, o[1] - y, o[2] - z) < 1.35)) continue; taken.push([x, y, z]); p.push(x, y, z); k.push(rnd()); }
      const real = taken.length; if (loving) for (let i = 0, N = small ? 130 : 190; i < N; i++) { const w = (i * 0.6180339 % 1) * TAU, r = 13.2 + 7.5 * rnd(), q = [r * Math.cos(w), (rnd() + rnd() - 1) * 1.1, r * Math.sin(w)]; taken.push(q); p.push(...q); k.push(rnd()); }
      g.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(p), 3)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(k), 1)); g.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(spread(taken)), 1)); g.instanceCount = k.length;
      if (loving) { const slot = new Float32Array(taken.length * 3), order = taken.slice(0, real).map((o, i) => [Math.atan2(o[2], o[0]), i]).sort((a, b) => a[0] - b[0]);
        order.forEach(([w, i], j) => { const to = -Math.PI + (j + 0.5) / order.length * TAU; let r = Math.sqrt(lerp(BELT.from ** 2, BELT.to ** 2, (j * 0.6180339) % 1)); const turnTo = Math.PI / 2 - to, step = TAU / n, near = Math.abs(((turnTo % step) + step) % step - step / 2); if (near > step / 2 - 0.24 && r < 8.4) r = 8.4 + (r - BELT.from) * 0.8;
          slot[i * 3] = Math.atan2(Math.sin(to - w), Math.cos(to - w)); slot[i * 3 + 1] = r; slot[i * 3 + 2] = (rnd() - 0.5) * 1.5; }); for (let i = real; i < taken.length; i++) { slot[i * 3 + 1] = -Math.hypot(taken[i][0], taken[i][2]); slot[i * 3 + 2] = taken[i][1]; } g.setAttribute('aSlot', new THREE.InstancedBufferAttribute(slot, 3)); }
      const m = keep(new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, { map: { value: atlas.t }, uCells: { value: thumbs.length } }), alphaToCoverage: true,
        vertexShader: `attribute vec3 aPos, aSlot; attribute float aSeed, aCell; uniform float uT, uClear, uCells, uWords, uBelt, uBeltW, uPulse, uLow, uFoot, uFootX; uniform vec3 uCam; varying vec2 vUv, vCell; varying float vA, vFar; ${CLEAR}
          float overWords(vec4 c) { vec2 n = c.xy / max(c.w, 0.01); return uWords * smoothstep(-0.12, -0.03, n.x) * (1.0 - smoothstep(0.84, 0.92, n.x)) * (1.0 - smoothstep(0.94, 1.10, n.y)); }
          float byHeart(vec3 p) { vec3 l = -uCam; float s = max(dot(p - uCam, l) / dot(l, l), 0.0), R = 2.35 * s; return uBelt * (1.0 - smoothstep(R, R * 1.4, length(p - uCam - l * s))); }
          float low(vec4 c) { vec2 n = c.xy / max(c.w, 0.01); return max(uLow * (1.0 - smoothstep(0.08, 0.20, n.y)), uFoot * (1.0 - smoothstep(-0.66, -0.50, n.y)) * (1.0 - smoothstep(uFootX, uFootX + 0.12, abs(n.x)))); }
          void main() { vUv = uv; float c = mod(aCell, uCells); vCell = vec2(mod(c, ${CELLS}.0), floor(c / ${CELLS}.0)); float r = length(aPos.xz), w = atan(aPos.z, aPos.x), s = clamp((uT - ${BURST.toFixed(2)} - aSeed * 0.45) / 2.2, 0.0, 1.0), e = 1.0 - pow(2.0, -9.0 * s); w += (1.0 - e) * 1.6; ${loving ? 'float j = clamp(uBelt * 1.5 - fract(aSeed * 5.1) * 0.5, 0.0, 1.0); j = j * j * (3.0 - 2.0 * j); w += aSlot.x * j + uBeltW; r = mix(r, abs(aSlot.y) * (1.0 + 0.09 * uPulse), j);' : ''}
            vec3 p = vec3(cos(w) * r * e, aPos.y * e + 0.14 * sin(uT * 0.6 + aSeed * 40.0), sin(w) * r * e); ${loving ? 'p.y = mix(p.y, aSlot.z + 0.10 * sin(uT * 0.8 + aSeed * 40.0), j);' : 'p = lifted(p, fract(aSeed * 3.7));'} vec4 v = viewMatrix * vec4(p, 1.0); float a = (aSeed - 0.5) * 0.35 + 0.05 * sin(uT * 0.5 + aSeed * 20.0), size = (0.72 + 0.62 * fract(aSeed * 7.3)) * ${loving ? '(aSlot.y < 0.0 ? 0.85 * j : 1.0) * (1.0 - byHeart(p)) * (1.0 - low(projectionMatrix * v))' : '(1.0 - inTheWay(p))'} * (1.0 - overWords(projectionMatrix * v)) * mix(1.0, 1.35, smoothstep(24.0, 50.0, -v.z)); v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * size * (0.15 + 0.85 * e);
            gl_Position = projectionMatrix * v; vFar = smoothstep(14.0, 60.0, -v.z); vA = step(0.001, s) * smoothstep(1.4, 3.0, -v.z) * step(0.03, size); if (vA < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv, vCell; varying float vA, vFar; ${ROUND} void main() { float d = corner(vUv, vec2(1.0, 1.25), 0.09), px = fwidth(d); vec2 q = (vCell + vec2(vUv.x, 1.0 - vUv.y) * 0.98 + 0.01) / ${CELLS}.0; vec3 c = texture2D(map, vec2(q.x, 1.0 - q.y)).rgb;
            c = mix(c, ${glsl(tint.card.edge)}, smoothstep(-0.030 - px, -0.030 + px, d) * 0.85); c = mix(c * 0.86, ${glsl(tint.card.far)}, vFar * 0.45); gl_FragColor = vec4(c, (1.0 - smoothstep(-px, px, d)) * vA); }` }));
      swarm = new THREE.Mesh(g, m); swarm.frustumCulled = false; scene.add(swarm);
    }

    // ── The cake ─────────────────────────────────────────────────────────
    // Solid under the points: sponge, icing that runs over the edge, piped cream, pearls, a striped candle
    const cake = new THREE.Group(); cake.visible = false; scene.add(cake);
    const dough = (color, { gloss = 0.25, stripe = 0, soft = 0 } = {}) => keep(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: Object.assign({ uCol: { value: new THREE.Vector3(...rgb(color)) }, uGloss: { value: gloss }, uStripe: { value: stripe }, uSoft: { value: soft } }, U, { uFlame: core.uFlame, uSolid: core.uSolid }),
      vertexShader: 'varying vec3 vP, vN, vV; varying vec2 vUv; void main() { vUv = uv; vec4 p = vec4(position, 1.0); vec3 n = normal;\n#ifdef USE_INSTANCING\n p = instanceMatrix * p; n = mat3(instanceMatrix) * n;\n#endif\n vP = p.xyz; vN = n; vec4 v = viewMatrix * p; vV = v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: `varying vec3 vP, vN, vV; varying vec2 vUv; uniform vec3 uCol, uCam; uniform float uGloss, uStripe, uFlame, uSolid, uT, uSoft; float h3(vec3 p) { return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.5453); }
        void main() { float rise = (vP.y + 2.3) / 3.7, grain = h3(floor(vP * 26.0)); if (uSolid < 1.0 && rise * 0.75 + grain * 0.25 > uSolid * 1.05) discard;
          vec3 n = normalize(vN), look = normalize(uCam - vP); if (dot(n, look) < 0.0) n = -n; vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), look)), key = normalize(-0.55 * side + vec3(0.0, 0.75, 0.0) + 0.55 * look), back = normalize(0.9 * side + vec3(0.0, 0.25, 0.0) - 0.45 * look);
          vec3 col = uCol; if (uStripe > 0.5) col = mix(vec3(1.0, 0.96, 0.92), ${glsl(tint.cake.stripe)}, smoothstep(0.42, 0.50, abs(fract(vUv.y * 5.0 + vUv.x) - 0.5) * 2.0 - 0.02));
          float r = length(vP.xz), ao = mix(1.0, 0.80 + 0.20 * smoothstep(1.30, 1.75, r), smoothstep(-0.95, -0.80, vP.y) * step(vP.y, -0.60) * step(1.28, r)); ao *= 0.78 + 0.22 * smoothstep(-2.15, -1.55, vP.y);
          vec3 f = vec3(0.0, ${(WICK + 0.35).toFixed(2)}, 0.0) - vP; float fd = length(f); vec3 fl = f / fd;
          float diff = pow(max(dot(n, key) * 0.62 + 0.38, 0.0), 1.4); vec3 c = col * (vec3(0.300, 0.215, 0.275) + uSoft * vec3(1.0, 0.80, 0.86) * 0.75 + vec3(0.66, 0.60, 0.60) * diff * (1.0 - uSoft * 0.8)) * ao;
          c += col * vec3(1.0, 0.62, 0.36) * uFlame * 1.35 * max(dot(n, fl) * 0.75 + 0.25, 0.0) / (1.0 + fd * fd * 0.55) * mix(ao, 1.0, 0.5);
          c += vec3(0.80, 0.36, 0.62) * pow(max(dot(n, back), 0.0), 2.0) * 0.30 * ao + vec3(1.0, 0.72, 0.78) * pow(1.0 - max(dot(n, look), 0.0), 3.0) * 0.20;
          c += uGloss * (vec3(1.0, 0.95, 0.92) * pow(max(dot(n, normalize(key + look)), 0.0), 46.0) * 0.7 + vec3(1.0, 0.72, 0.45) * uFlame * pow(max(dot(n, normalize(fl + look)), 0.0), 30.0) * 0.6);
          c += vec3(1.0, 0.65, 0.60) * smoothstep(0.12, 0.0, uSolid * 1.05 - rise * 0.75 - grain * 0.25) * step(uSolid, 0.999); gl_FragColor = vec4(c, 1.0); }` }));
    const add = (g, m) => { const o = new THREE.Mesh(keep(g), m); o.frustumCulled = false; cake.add(o); return o; };
    const lathe = (pts, m) => add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 96), m);
    const grid = (P, nu, nv) => { const p = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { p.push(...P(i / nu, j / nv)); uv.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } const g = new THREE.BufferGeometry(); attr(g, 'position', p, 3); attr(g, 'uv', uv, 2); g.setIndex(ix); g.computeVertexNormals(); return g; };
    const many = (g, m, list) => { const o = new THREE.InstancedMesh(keep(g), m, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(); list.forEach((b, i) => o.setMatrixAt(i, M.compose(new THREE.Vector3(...b.p), Q.setFromEuler(E.set(0, b.w || 0, 0)), new THREE.Vector3(b.s, b.s * (b.tall || 1), b.s)))); o.frustumCulled = false; cake.add(o); };
    const ring = (count, r, y, s, extra = {}) => Array.from({ length: count }, (_, i) => { const w = (i + (extra.shift || 0)) / count * TAU; return Object.assign({ p: [r * Math.cos(w), y, r * Math.sin(w)], w: -w, s }, extra); });
    if (!loving) { const cream = dough(tint.cake.icing, { gloss: 0.30 }), blush = dough(tint.cake.tiers[0], { gloss: 0.2 }), rose = dough(tint.cake.tiers[1], { gloss: 0.2 }), china = dough(tint.cake.china, { gloss: 0.8 }), bead = dough(tint.cake.bead, { gloss: 0.9, soft: 0.34 }), pearl = dough(tint.cake.pearl, { gloss: 1.0 }), gold = dough('#ffcf9c', { gloss: 0.9 });
      const plateY = TIERS[0].y; lathe([[0, plateY - 0.12], [2.20, plateY - 0.12], [2.62, plateY + 0.02], [2.60, plateY + 0.04], [2.30, plateY - 0.03], [0, plateY - 0.03]], china); lathe([[2.60, plateY + 0.035], [2.645, plateY + 0.03], [2.65, plateY + 0.06], [2.60, plateY + 0.06], [2.60, plateY + 0.035]], gold);
      TIERS.forEach((T, k) => { const c = 0.10, y0 = T.y, y1 = T.y + T.h; lathe([[T.r, y0], [T.r, y1 - c], [T.r - 0.3 * c, y1 - 0.3 * c], [T.r - c, y1], [0, y1]], k ? rose : blush);
        const drips = Array.from({ length: k ? 11 : 16 }, (_, i) => ({ w: (i + (rnd() - 0.5) * 0.25) / (k ? 11 : 16) * TAU, len: 0.12 + rnd() * 0.36, wide: 0.095 / T.r * (1 + rnd() * 0.30) })), R = T.r + 0.055, top = y1 + 0.055;
        const down = w => { let d = 0.12 + 0.02 * Math.sin(w * 5); for (const q of drips) { let a = Math.abs(w - q.w) % TAU; a = Math.min(a, TAU - a) / q.wide; d += q.len * Math.exp(-Math.pow(a / 1.35, 4)); } return d; };
        add(grid((u, v) => { const w = u * TAU, L = down(w); let r, y; if (v < 0.35) { r = lerp(0, R - 0.12, v / 0.35); y = top; } else if (v < 0.55) { const a = (v - 0.35) / 0.2 * Math.PI / 2; r = R - 0.12 + 0.12 * Math.sin(a); y = top - 0.12 + 0.12 * Math.cos(a); } else { const s = (v - 0.55) / 0.45; y = top - 0.12 - s * L; const end = smooth(0.72, 1, s); r = R + 0.030 * smooth(0.3, 0.8, s) * clamp((L - 0.13) * 4) - 0.075 * end * end; } return [r * Math.cos(w), y, r * Math.sin(w)]; }, 300, 26), cream); });
      const dollop = grid((u, v) => { const w = u * TAU, r = Math.pow(1 - v, 0.62) * (1 + 0.17 * Math.cos(6 * (w + v * 2.4))) * (0.80 + 0.35 * Math.sin(Math.min(1, v * 3) * 1.57)); return [r * Math.cos(w), v * 1.55, r * Math.sin(w)]; }, 42, 14), ball = new THREE.SphereGeometry(1, 18, 12);
      const t0 = TIERS[0].y + TIERS[0].h + 0.05, t1 = TOP + 0.05;
      many(dollop, cream, ring(18, 1.80, t0, 0.165)); many(dollop, cream, ring(11, 1.05, t1, 0.150)); many(ball, pearl, ring(18, 1.80, t0 + 0.27, 0.062)); many(ball, pearl, ring(11, 1.05, t1 + 0.245, 0.056)); many(ball, bead, [...ring(44, 2.10, plateY + 0.08, 0.125), ...ring(30, 1.36, t0 + 0.05, 0.095)]); many(ball, gold, ring(34, 2.075, plateY + 0.52, 0.030)); 
      add(new THREE.CylinderGeometry(CANDLE.r, CANDLE.r, CANDLE.h, 24, 24).translate(0, TOP + CANDLE.h / 2, 0), dough('#ffffff', { gloss: 0.5, stripe: 1 })); add(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 6).translate(0, TOP + CANDLE.h + 0.05, 0), dough('#3a2230')); many(dollop, cream, [{ p: [0, TOP + 0.05, 0], s: 0.19 }]); }

    // ── The flame and its smoke ──────────────────────────────────────────
    const fire = { uOn: { value: 0 }, uLean: { value: 0 } };
    const flame = (() => { const m = keep(new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, fire), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vUv; uniform float uT, uOn, uLean; ${NOISE} void main() { vec2 p = (vUv - vec2(0.5, 0.36)) * vec2(4.0, 4.0); float y = p.y; p.x += (noise(vec2(y * 1.6 - uT * 3.0, uT * 0.6)) - 0.5) * 0.22 * smoothstep(-0.1, 1.0, y) - uLean * max(y, 0.0) * 0.9;
          float h = 0.95 * uOn, w = 0.20 * smoothstep(-0.18, 0.08, y) * (1.0 - smoothstep(0.02, h, y)) * uOn + 0.001, body = smoothstep(1.0, 0.35, abs(p.x) / w) * step(-0.18, y) * step(y, h); vec3 c = mix(vec3(1.0, 0.93, 0.70), vec3(1.0, 0.50, 0.16), smoothstep(0.1, 0.85, y)) * body * 1.25;
          float g = exp(-dot(p, p) * 1.5) * uOn; c += vec3(1.0, 0.55, 0.30) * g * (0.42 + 0.05 * sin(uT * 9.0)); gl_FragColor = vec4(c * smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x) * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.85, vUv.y), 1.0); }` })), o = new THREE.Mesh(keep(new THREE.PlaneGeometry(2.4, 2.4)), m); o.position.set(0, WICK + 0.34, 0); o.renderOrder = 4; scene.add(o); return o; })();
    const smoke = { uGone: { value: -1 } };
    { const p = [], k = []; for (let i = 0; i < 90; i++) { p.push(0, 0, 0); k.push(i / 90); } const g = new THREE.BufferGeometry(); attr(g, 'position', p, 3); attr(g, 'aSeed', k, 1);
      points(g, `attribute float aSeed; uniform float uPx, uGone; varying float vA; void main() { float a = uGone - aSeed * 1.6; vec3 p = vec3(0.0, ${WICK.toFixed(2)}, 0.0) + vec3(0.16 * sin(a * 2.6 + aSeed * 2.0) * a, a * 0.75, 0.10 * cos(a * 2.1) * a); vA = step(0.0, a) * step(0.0, uGone) * smoothstep(2.4, 0.2, a) * 0.16; vec4 v = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = uPx * (0.10 + 0.22 * max(a, 0.0)) / -v.z; }`,
        'varying float vA; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.95, 0.85, 0.90), vA * smoothstep(0.5, 0.0, d)); }', smoke); }

    // Where the camera is, as an angle round the middle, a distance from it and a height
    const A = new THREE.Vector3(), L = new THREE.Vector3(), Z = new THREE.Vector3(), q0 = new THREE.Quaternion();
    let raf = null, last = 0, clock = 0, running = false, blownAt = null, told = false, asked = false, yaw = 0, pitch = 0, yawTo = 0, pitchTo = 0;
    const spot = (w, r, y, lw, lr, ly) => ({ w, r, y, lw, lr, ly }), blend = (a, b, k) => { const o = {}; for (const f of Object.keys(a)) o[f] = lerp(a[f], b[f], k); return o; };
    function shotAt(t) {
      const D = fitTo(CARD.w, CARD.h, 0.76, 0.60), near = fitTo(4.4, 4.4, 0.62, 0.40), stop = i => { const s = stops[i]; return spot(s.w + s.skew, s.r + D, s.y + 0.25, s.w, s.r, s.y + (portrait() ? 0.28 : 0.10)); };
      const first = spot(Math.PI / 2, lerp(near * 1.5, near, smooth(0, BURST, t)), 0.35, Math.PI / 2, 0, 0.05);
      if (t < BURST - 0.1) return first;
      if (t < TOUR + 0.2) { const k = smoother((t - BURST + 0.1) / (TOUR - BURST + 0.3)); return blend(first, stop(0), k); }
      const last = stops[n - 1].w, wideR = fitTo(38, 30, portrait() ? 1.65 : 1.02, 1.05), el = portrait() ? 0.98 : 0.60, wide = spot(last - 1.1, wideR * Math.cos(el), wideR * Math.sin(el), last - 1.1, 0, 0);
      if (t < at.end) { const q = (t - TOUR - 0.2) / STOP, i = Math.min(n - 1, Math.floor(q)), u = q - i; if (i >= n - 1) { const s = stop(n - 1); s.r -= 0.5 * smooth(0, 2, u); return s; } const k = smoother((u - 0.42) / 0.58), s = blend(stop(i), stop(i + 1), k); s.r += 1.1 * Math.sin(Math.PI * k) - 0.35 * Math.sin(Math.PI * clamp(u / 0.42)) * 0.5; return s; }
      if (t < at.wide + 0.5) { const s = stop(n - 1); s.r -= 0.45; return blend(s, wide, smoother((t - at.end) / (at.wide + 0.5 - at.end))); }
      const words = blownAt === null ? 0 : smooth(0.4, 2.6, t - blownAt), cakeR = lerp(fitTo(5.6, 5.2, 0.74, 0.50), fitTo(5.6, 5.4, portrait() ? 0.80 : 0.40, portrait() ? 0.40 : 0.62), words), drift = -Math.max(0, t - at.wide) * 0.045, tilt = 0.30, cake = spot(wide.w - 1.3 + drift, cakeR * Math.cos(tilt), cakeR * Math.sin(tilt) - 0.4, wide.w - 1.3 + drift, 0, -0.45);
      if (loving) { const tall = portrait(), up = lerp(tall ? 0.38 : 0.31, tall ? 0.24 : 0.27, words), R = lerp(fitTo(4.4, 4.4, tall ? 0.50 : 0.30, tall ? 0.40 : 0.36), fitTo(4.4, 4.4, tall ? 0.44 : 0.26, tall ? 0.215 : 0.36), words), w = wide.w - 1.5 + drift; Object.assign(cake, spot(w, R * Math.cos(up), R * Math.sin(up), w, 0, 0)); }
      return blend(wide, cake, smoother((t - at.wide - 0.5) / (at.cake - at.wide - 0.5)));
    }
    function layout() { W = root.clientWidth || innerWidth; H = root.clientHeight || innerHeight; const ratio = Math.min(devicePixelRatio || 1, small ? 1.75 : 2); renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); aspect = W / H; camera.aspect = aspect; U.uPx.value = H * ratio / (2 * TH); sky.uAspect.value = aspect; buildSwarm(); }

    function draw(t, dt) {
      U.uT.value = t; const s = shotAt(t); yaw = lerp(yaw, yawTo, 1 - Math.exp(-dt * 7)); pitch = lerp(pitch, pitchTo, 1 - Math.exp(-dt * 7));
      // In the tour a drag looks around the photo; by the cake it walks round it
      const free = smooth(at.wide, at.cake, t), hand = 0.10; const w = s.w - yaw * free + Math.sin(t * 0.5) * 0.004;
      A.set(Math.cos(w) * s.r, s.y + Math.sin(t * 0.7) * hand + pitch * 5 * free, Math.sin(w) * s.r); L.set(Math.cos(s.lw) * s.lr, s.ly, Math.sin(s.lw) * s.lr);
      if (free < 1) { Z.subVectors(A, L).applyAxisAngle(camera.up, yaw * (1 - free)); Z.y += pitch * 4 * (1 - free); A.copy(L).add(Z); }
      camera.position.copy(A); camera.lookAt(L); U.uCam.value.copy(A); sky.uAz.value = Math.atan2(A.z, A.x); sky.uEl.value = Math.atan2(A.y, Math.hypot(A.x, A.z));
      const words = blownAt === null ? 0 : smoother((t - blownAt - 0.4) / 2.2), sx = portrait() ? 0 : 0.21 * words, sy = portrait() ? 0.235 * words : 0; camera.setViewOffset(W, H, sx * W, sy * H, W, H); U.uWords.value = portrait() ? 0 : words; U.uLow.value = portrait() ? words : 0; if (loving) { U.uFoot.value = smooth(at.cake - 1.6, at.cake - 0.2, t) * (1 - words); U.uFootX.value = portrait() ? 9 : 0.36; }

      core.uG.value = smooth(GATHER[0], GATHER[1], t); core.uM.value = loving ? 0 : clamp((t - at.wide - 0.6) / 3.0); core.uHot.value = smooth(BURST - 0.6, BURST, t);
      const beat = t < BURST ? Math.exp(-Math.pow((t - BURST + 0.75) / 0.12, 2)) * 0.10 + Math.exp(-Math.pow((t - BURST + 0.05) / 0.14, 2)) * 0.22 : 0.045 * Math.pow(Math.max(0, Math.sin(t * 4.6)), 6); core.uBeat.value = beat + 0.9 * smooth(at.end + 0.6, at.wide, t) * (1 - smooth(at.wide + 0.4, at.wide + (loving ? 3 : 1.4), t));
      const since = blownAt === null ? -1 : t - blownAt; if (loving) { U.uPulse.value = since < 0 ? 0 : Math.exp(-Math.pow((since - 0.18) / 0.14, 2)) + 0.75 * Math.exp(-Math.pow((since - 0.62) / 0.20, 2)); core.uBeat.value += 0.24 * U.uPulse.value; core.uHot.value += 0.9 * U.uPulse.value; U.uBelt.value = clamp((t - at.wide - 0.3) / 3.4); U.uBeltW.value = BELT.turn * Math.max(0, t - at.wide - 0.3); }
      core.uYaw.value = sky.uAz.value - Math.PI / 2 + (t < BURST ? (1 - smooth(GATHER[0] + 2, BURST - 0.8, t)) * 4.5 : 0.30 * Math.sin(t * 0.8));
      orbits.uShow.value = smooth(0.6, 2.6, t) * (loving ? 1 : 1 - smooth(at.wide + 0.4, at.wide + 1.6, t)); sky.uAwake.value = 0.16 * smooth(0, 3, t) + 0.84 * smooth(BURST - 0.1, BURST + 1.6, t);
      U.uClear.value = loving ? 0 : smooth(at.wide + 0.4, at.cake - 0.8, t); U.uWave.value = blownAt !== null && t - blownAt < 3 ? (t - blownAt) / 2.2 : t > BURST && t < BURST + 2.4 ? (t - BURST) / 1.9 : 9;

      star.uA.value = smooth(0.2, 1.4, t) * (0.88 + 0.12 * Math.sin(t * 5.1)) * lerp(1, 0.55, smooth(BURST, TOUR, t)) * (1 + 1.6 * Math.exp(-Math.pow((t - BURST) / 0.35, 2))) * (loving ? 1 + 0.35 * smooth(at.wide + 1, at.cake, t) + 1.4 * U.uPulse.value : 1 - smooth(at.wide + 0.6, at.wide + 1.8, t)); star.uRay.value = 1 - 0.75 * smooth(GATHER[0] + 2.5, GATHER[1], t); spark.quaternion.copy(camera.quaternion); core.uSolid.value = loving ? 0 : smooth(at.wide + 2.2, at.cake + 0.2, t); cake.visible = core.uSolid.value > 0;
      cards.forEach((c, i) => { const st = stops[i], e = outExpo((t - BURST - c.delay) / 2.0), turn = (1 - e) * 1.4; c.o.visible = e > 0.001; if (!c.o.visible) return;
        c.home.set(Math.cos(st.w + turn) * st.r * e, st.y * e + 0.06 * Math.sin(t * 0.8 + i * 2), Math.sin(st.w + turn) * st.r * e); c.o.position.copy(c.home); c.o.scale.setScalar(0.12 + 0.88 * e);
        const far = smooth(at.end + 0.4, at.wide, t); Z.set(Math.cos(st.w + st.skew * 1.6) * 40, st.y + 0.5, Math.sin(st.w + st.skew * 1.6) * 40); c.o.lookAt(Z); if (far > 0) { q0.copy(camera.quaternion); c.o.quaternion.slerp(q0, far); } c.o.rotateZ(0.025 * Math.sin(t * 0.6 + i));
        const mine = Math.max(0, 1 - Math.abs((t - TOUR - 0.2) / STOP - 0.35 - i) * 1.1), wall = U.uClear.value; let way = 0; if (loving && U.uBelt.value > 0) { const j = smoother(clamp((t - at.wide - 0.3 - i * 0.07) / 2.7)), w = st.w + (Math.PI / 2 - i * TAU / n - st.w) * j + U.uBeltW.value, r = lerp(st.r, BELT.main * (1 + 0.09 * U.uPulse.value), j); c.o.position.set(Math.cos(w) * r, lerp(st.y, 0.35 * Math.sin(i * 2.4), j) + 0.06 * Math.sin(t * 0.8 + i * 2), Math.sin(w) * r); c.o.scale.setScalar(lerp(1, BELT.scale, j));
          const l2 = A.lengthSq(), k = Math.max(0, -(Z.copy(c.o.position).sub(A).dot(A)) / l2); way = U.uBelt.value * (1 - smooth(2.6 * k, 3.6 * k, Z.addScaledVector(A, k).length())); Z.copy(c.o.position).project(camera); way = Math.max(way, U.uLow.value * (1 - smooth(0.12, 0.24, Z.y)), U.uFoot.value * (1 - smooth(-0.60, -0.44, Z.y)) * (1 - smooth(U.uFootX.value, U.uFootX.value + 0.12, Math.abs(Z.x))), U.uWords.value * smooth(-0.26, -0.14, Z.x)); } else if (wall > 0) { c.o.position.y += wall * (2.2 + (i % 3) * 1.5); const l2 = A.lengthSq(), k = Math.max(0, -(Z.copy(c.o.position).sub(A).dot(A)) / l2), R = 4.6 * Math.max(k, 0.35); way = wall * Math.max(1 - smooth(R, R * 1.18, Z.addScaledVector(A, k).length()), 1 - smooth(1.0, 1.12, k)); if (U.uWords.value > 0) { Z.copy(c.o.position).project(camera); way = Math.max(way, U.uWords.value * smooth(-0.26, -0.14, Z.x) * (1 - smooth(1.0, 1.1, Z.x)) * (1 - smooth(1.12, 1.3, Z.y))); } }
        c.o.scale.multiplyScalar(Math.max(0.001, 1 - way)); c.o.visible = way < 0.98; c.u.uDim.value = lerp(0.72 + 0.30 * smooth(0, 0.5, mine), 0.92, far); });
      const lit = clamp(Math.round((t - TOUR - 0.2) / STOP - 0.35), 0, n - 1), on = 1 - Math.abs((t - TOUR - 0.2) / STOP - 0.35 - lit) * 1.9; halo.material.uniforms.uA.value = t > TOUR - 1 && t < at.end + 0.6 ? clamp(lit === n - 1 && t > TOUR + (n - 0.6) * STOP ? 1 - smooth(at.end, at.end + 0.6, t) : on) : 0; halo.position.copy(cards[lit].o.position); halo.quaternion.copy(cards[lit].o.quaternion); halo.translateZ(-0.06);

      const lighting = loving ? 0 : smooth(at.candle, at.candle + 0.7, t), out = blownAt === null ? 1 : 1 - smooth(0.12, 0.42, t - blownAt); fire.uOn.value = lighting * out; fire.uLean.value = blownAt === null ? 0 : smooth(0, 0.3, t - blownAt) * 1.6; core.uFlame.value = lighting * out * (0.92 + 0.08 * Math.sin(t * 11)) + (blownAt === null ? 0 : 0.42 * smooth(0.5, 1.8, t - blownAt)); flame.quaternion.copy(camera.quaternion); smoke.uGone.value = blownAt === null || loving ? -1 : t - blownAt - 0.3;
      if (!asked && t > at.candle + 0.5) { asked = true; hint.classList.add('is-on'); } if (blownAt === null && t > at.auto) blow(); if (blownAt !== null && !told && t > blownAt + 1.1) { told = true; root.classList.add('is-told'); }
      renderer.render(scene, camera);
    }
    function blow() { if (blownAt !== null || U.uT.value < at.candle + 0.5) return false; blownAt = U.uT.value; hint.classList.remove('is-on'); if (onBlow) onBlow(); return true; }

    // ── Running ──────────────────────────────────────────────────────────
    const off = new AbortController(), signal = off.signal, hands = new Map();
    function frame(now) { raf = requestAnimationFrame(frame); const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; clock += dt; if (!hands.size) { yawTo *= Math.exp(-dt * (clock > at.cake ? 0.25 : 1.6)); pitchTo *= Math.exp(-dt * 1.2); } draw(clock, dt); }
    function listen() {
      root.addEventListener('pointerdown', e => { if (e.target.closest('button, .se-letter')) return; hands.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); }, { signal });
      root.addEventListener('pointermove', e => { const p = hands.get(e.pointerId); if (!p) return; const round = clock > at.cake; yawTo += (e.clientX - p.x) / W * (round ? 3.2 : 1.1); if (!round) yawTo = clamp(yawTo, -0.5, 0.5); pitchTo = clamp(pitchTo + (e.clientY - p.y) / H * 0.9, -0.25, 0.45); p.x = e.clientX; p.y = e.clientY; }, { signal });
      const up = e => { const p = hands.get(e.pointerId); if (!p) return; hands.delete(e.pointerId); if (e.type === 'pointerup' && Math.hypot(e.clientX - p.x0, e.clientY - p.y0) < 10) blow(); }; root.addEventListener('pointerup', up, { signal }); root.addEventListener('pointercancel', up, { signal }); window.addEventListener('resize', () => { layout(); if (reducedMotion) draw(clock, 0); }, { signal });
      root.addEventListener('keydown', e => { if (e.target === root && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); blow(); } }, { signal });
    }
    // Every shader is compiled while the seal is still on screen, so nothing stutters later
    layout(); renderer.compile(scene, camera); draw(0, 0);
    return {
      atOnce: true, // the controller starts it with the tap on the seal, not after the prelude
      start() { if (running || dead) return; running = true; layout(); listen(); if (reducedMotion) { clock = at.candle + 3; blownAt = clock - 20; asked = told = true; draw(clock, 1); root.classList.add('is-told'); return; } last = performance.now(); raf = requestAnimationFrame(frame); },
      // Seconds it still needs before the day may close: a phone that stutters runs behind the event's own clock
      timeLeft() { return blownAt === null ? Math.max(0, at.auto - clock) + READ : blownAt + READ - clock; },
      destroy() { dead = true; cancelAnimationFrame(raf); off.abort(); trash.forEach(o => o.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); hint.remove(); }
    };
  }

  return { create };
})();
