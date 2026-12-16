/* --------------------------------------------------------------------------
   SPECIAL DAYS - CHRISTMAS TREE (one canvas, one turntable)
   The centerpiece of an event with centerpiece: 'tree', in place of the
   particle heart (SpecialEventsHeart), same contract: create(panel, options)
   → { start, destroy }, same camera, turntable and drag-to-turn.

   A cone of glowing points in four tiers, two light garlands spiralling up
   it, fairy lights and baubles, and a small beating heart on top that turns
   with the tree. It stands on a mound of soft snow with a short trunk;
   round it lie gifts made of light (shaded faces, ribbon, bow), in three
   groups of two plus one on its own, one of them tied with a heart.
   On opening the lights switch on from the roots up, then the heart ignites.
   A tap on the tree sends a wave of light up it and the heart beats hard.
   Colours: the event's theme picks a palette (noel → emerald, noel-ice → ice).
   Reduced motion: everything lit at once, no turning, shimmer or garland
   runners; one still frame that only redraws while dragged by hand.
   No photos: the day downloads no photo data at all.
   -------------------------------------------------------------------------- */

const SpecialEventsTree = (function () {
  'use strict';

  const TAU = Math.PI * 2;
  const SMALL_SCREEN_QUERY = '(max-width: 768px)';
  const SMALL_SCREEN_DENSITY = 0.55;
  const MAX_PIXEL_RATIO = { small: 1.5, large: 2 };
  const MAX_FRAME_SECONDS = 0.05;
  const SPRITE_PX = 32;
  const SPRITE_SPREAD = 3;
  const REFERENCE_UNIT_PX = 94;

  // No photo ring any more: the floor sits lower and the scene is drawn larger
  const FLOOR_SHARE = 0.74;
  const UNIT_SHARE = 0.4;
  const CAMERA = { tilt: 0.56, distance: 7 };

  const TREE = { base: 0.2, top: 1.5, radius: 0.6, tiers: 4, turns: 4.2 };
  const TRUNK = { radius: 0.075, from: 0.02, to: 0.26 };
  const TOPPER = { y: 1.62, scale: 0.13, depth: 0.45, beat: 0.09, beatEvery: 1.35 };
  const MOUND = { radius: 1.12, height: 0.11 };
  // Gifts in three groups (plus one lone gift) round the tree, about 120° apart but not exactly (123° / 117° / 120°),
  // so it never reads as a drawn-up pattern; an odd count also never lines up front-and-back
  // like four would. As it turns, one group is in front and the other two show at the sides.
  // In a group the boxes stand side by side along the rim, touching (gap), each turned a
  // little (turn) so they look set down by hand, not lined up. Sizes are deliberately unequal.
  //   along: how far it is pushed sideways along the rim (+ = next box to the right of the first)
  //   out:   how far out from the group's distance (+ = toward the viewer when the group is in front)
  //   color: index in the palette's gifts
  const GIFT_GROUPS = [
    {
      angle: 0.95, dist: 0.86,
      boxes: [
        // A wide, low red box carrying a small gold one, and a tall cream box right against it
        { w: 0.4, d: 0.32, h: 0.18, color: 0, turn: 0.06,
          stack: { w: 0.22, d: 0.19, h: 0.14, ox: -0.04, oz: 0.01, turn: 0.4, color: 2 } },
        { w: 0.2, d: 0.2, h: 0.34, color: 1, turn: -0.14, side: -1, out: -0.02 }
      ]
    },
    {
      angle: 0.95 + 2.15, dist: 0.88,
      boxes: [
        // The pink gift with the heart, and a small gold one leaning in beside it
        { w: 0.29, d: 0.29, h: 0.24, color: 3, turn: -0.08, heart: true },
        { w: 0.18, d: 0.16, h: 0.13, color: 2, turn: 0.32, side: 1, out: 0.05 }
      ]
    },
    {
      angle: 0.95 + 4.2, dist: 0.84,
      boxes: [
        // A wine-red cube with a bow, and a flat silver box lying beside it
        { w: 0.25, d: 0.24, h: 0.22, color: 4, turn: 0.18 },
        { w: 0.3, d: 0.22, h: 0.1, color: 5, turn: -0.22, side: -1, out: 0.05 }
      ]
    },
    {
      // A lone gift in the gap between the wine-red group and the red one, nearer the first and
      // a little in toward the trunk, set down at a slant: the one that does not line up
      angle: 5.85, dist: 0.79,
      boxes: [
        { w: 0.21, d: 0.21, h: 0.19, color: 6, turn: 0.62 }
      ]
    }
  ];
  const GIFT_GAP = 0.03;

  // Resolves the groups into gifts with a world position (x, z) and turn (yaw)
  function layoutGifts() {
    const gifts = [];
    for (const group of GIFT_GROUPS) {
      const radial = [Math.cos(group.angle), Math.sin(group.angle)];
      const tangent = [-Math.sin(group.angle), Math.cos(group.angle)];
      const baseYaw = -(group.angle + Math.PI / 2);   // the box's width runs along the rim
      const first = group.boxes[0];
      group.boxes.forEach((box, i) => {
        const along = i === 0 ? 0 : box.side * ((first.w + box.w) / 2 + GIFT_GAP);
        const out = box.out || 0;
        gifts.push(Object.assign({}, box, {
          x: radial[0] * (group.dist + out) + tangent[0] * along,
          z: radial[1] * (group.dist + out) + tangent[1] * along,
          dist: group.dist + out,
          yaw: baseYaw + (box.turn || 0),
          stack: box.stack ? Object.assign({}, box.stack, { yaw: box.stack.turn || 0 }) : null
        }));
      });
    }
    return gifts;
  }
  // Opening: gifts and snow first, then the lights climb (h per second), then the heart
  const LIGHT_UP = { giftsAt: 0.15, giftStagger: 0.18, treeAt: 0.6, speed: 0.75, soft: 0.12 };
  const TOPPER_ON = 0.6 + 1 / 0.75 + 0.2;
  const WAVE = { speed: 1.1, width: 0.09, boost: 2.2 };
  const HALO = { radius: 1.2, count: 140, speed: 0.35 };
  const SPIN = { auto: TAU / 20, turnsPerWidth: 0.6, settle: 1.1, max: TAU * 1.5, staleMs: 100 };
  const TAP = { px: 6, ms: 350 };
  const TRAIL = 7;
  const EDGE_FADE_PX = 14;
  const BRIGHTNESS = 0.8;

  const PALETTES = {
    emerald: {
      deep: ['#0b7a52', '#0f8f60', '#0a6b47'],
      mid: ['#18b77c', '#22c98a', '#14a86f'],
      light: ['#7dffc6', '#b8ffe0', '#4ef0a6'],
      lights: ['#ffe8a3', '#fff4d6', '#ffd27a'],
      garland: ['#ffd36e', '#ffe9a8'],
      garland2: ['#ff6f9c', '#ffb3cb'],
      ornaments: ['#ff3b6b', '#ff6f9c', '#ffcf6e', '#ff2a55'],
      bloom: '#18c486',
      snow: ['#ffffff', '#f1f8ff', '#d7ecff'],
      halo: ['#ffd36e', '#ffe9a8'],
      gifts: [
        { body: '#d61f4c', edge: '#ff8aa6', ribbon: '#ffd36e' },
        { body: '#f2dcae', edge: '#fff7e2', ribbon: '#ff3b6b' },
        { body: '#e0a43a', edge: '#ffe6a0', ribbon: '#d61f4c' },
        { body: '#ff5f8f', edge: '#ffc2d6', ribbon: '#fff4d6' },
        { body: '#9c1840', edge: '#e0567c', ribbon: '#ffd36e' },
        { body: '#e6edf5', edge: '#ffffff', ribbon: '#d61f4c' },
        { body: '#1f9e6a', edge: '#7fe8b8', ribbon: '#ff3b6b' }
      ]
    },
    ice: {
      deep: ['#0e6f8c', '#127fa0', '#0b5d78'],
      mid: ['#22b8d6', '#33cfe6', '#1aa3c4'],
      light: ['#a8f6ff', '#d6fbff', '#6fe9ff'],
      lights: ['#fff4fb', '#ffd6ea', '#ffffff'],
      garland: ['#ff8fc2', '#ffc2dd'],
      garland2: ['#c9a6ff', '#e6d6ff'],
      ornaments: ['#ff5fa2', '#ff8fc2', '#b98cff', '#ffffff'],
      bloom: '#2ec5e0',
      snow: ['#ffffff', '#eefcff', '#d0f2ff'],
      halo: ['#ff8fc2', '#a8f6ff'],
      gifts: [
        { body: '#3fb8dc', edge: '#b6f1ff', ribbon: '#ffffff' },
        { body: '#ff7fb6', edge: '#ffc9de', ribbon: '#ffffff' },
        { body: '#b48cff', edge: '#e2d2ff', ribbon: '#fff4fb' },
        { body: '#f2fbff', edge: '#ffffff', ribbon: '#ff5fa2' },
        { body: '#5b6cf0', edge: '#b9c2ff', ribbon: '#a8f6ff' },
        { body: '#ffd6ea', edge: '#ffffff', ribbon: '#b48cff' },
        { body: '#e0c3ff', edge: '#ffffff', ribbon: '#ff5fa2' }
      ]
    }
  };
  // Which palette each Christmas theme (css/special-events.css) uses
  const THEME_PALETTES = { noel: 'emerald', 'noel-ice': 'ice' };
  const HEART_COLORS = { rose: '#ff2a70', pink: '#ff6f9c', core: '#fff2f6' };
  const TRUNK_COLORS = ['#8a5524', '#b97a3a', '#d9a05b'];

  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const clamp01 = value => Math.max(0, Math.min(1, value));
  const smoothstep = (from, to, value) => {
    const t = clamp01((value - from) / (to - from));
    return t * t * (3 - 2 * t);
  };

  // ── Sprites (identical to the heart's) ──────────────────────────────────

  let colorProbe = null;
  function toRgb(color) {
    colorProbe = colorProbe || document.createElement('canvas').getContext('2d');
    colorProbe.fillStyle = '#000';
    colorProbe.fillStyle = color;
    const value = colorProbe.fillStyle;
    if (value[0] === '#') return [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16));
    return (value.match(/[\d.]+/g) || [255, 255, 255]).slice(0, 3).map(Number);
  }

  function createSprite(color) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = SPRITE_PX;
    const ctx = sprite.getContext('2d');
    const [r, g, b] = toRgb(color);
    const half = SPRITE_PX / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.7)');
    gradient.addColorStop(0.18, `rgba(${r}, ${g}, ${b}, 0.95)`);
    gradient.addColorStop(0.45, `rgba(${r}, ${g}, ${b}, 0.28)`);
    gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
    return sprite;
  }

  function createBloomSprite(color, strength = 0.3) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = SPRITE_PX * 4;
    const ctx = sprite.getContext('2d');
    const [r, g, b] = toRgb(color);
    const half = sprite.width / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${strength})`);
    gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${strength / 3})`);
    gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, sprite.width, sprite.height);
    return sprite;
  }

  // ── The tree ────────────────────────────────────────────────────────────

  // Radius at height h ∈ [0, 1]: a cone in tiers, each tier flaring at its bottom
  function envelope(h) {
    const x = h * TREE.tiers;
    const i = Math.min(TREE.tiers - 1, Math.floor(x));
    const f = x - i;
    return TREE.radius * (1 - h) * (0.7 + 0.4 * Math.pow(1 - f, 1.6));
  }

  function droop(h, s) {
    const x = h * TREE.tiers;
    return -0.05 * Math.pow(1 - (x - Math.floor(x)), 3) * s;
  }

  function onTree(h, theta, s) {
    const r = envelope(h) * s;
    return {
      x: r * Math.cos(theta),
      y: TREE.base + (TREE.top - TREE.base) * h + droop(h, s),
      z: r * Math.sin(theta),
      h
    };
  }

  const lowBiased = () => 1 - Math.sqrt(Math.random());

  function buildTree(density, sp) {
    const n = count => Math.round(count * density);
    const points = [];
    const add = (h, theta, s, size, alpha, sprite, rate, depth) => {
      points.push(Object.assign(onTree(h, theta, s), { size, alpha, sprite, phase: Math.random() * TAU, rate, depth }));
    };
    for (let i = 0; i < n(2600); i++) {
      const s = rand(0.84, 1.03);
      const palette = s > 0.97 ? sp.light : Math.random() < 0.55 ? sp.mid : sp.deep;
      add(lowBiased() * 0.985, Math.random() * TAU, s, rand(1, 2), rand(0.28, 0.6), pick(palette), rand(1, 2.6), 0.35);
    }
    for (let i = 0; i < n(600); i++) {
      add(lowBiased() * 0.95, Math.random() * TAU, Math.sqrt(Math.random()) * 0.84, rand(1, 1.8), rand(0.18, 0.4), pick(sp.deep), rand(1, 2), 0.3);
    }
    for (let i = 0; i < n(520); i++) {
      const tier = Math.floor(Math.random() * TREE.tiers);
      add(Math.min(0.98, (tier + rand(0, 0.07)) / TREE.tiers), Math.random() * TAU, rand(0.97, 1.05), rand(1.3, 2.3), rand(0.45, 0.8), pick(sp.light), rand(1.5, 3), 0.4);
    }
    for (let i = 0; i < n(170); i++) {
      add(lowBiased() * 0.97, Math.random() * TAU, 1.02, rand(2, 3.2), rand(0.6, 1), pick(sp.lights), rand(2.5, 5.5), 0.85);
    }
    for (let i = 0; i < Math.round(38 * Math.max(0.7, density)); i++) {
      const tier = Math.floor(Math.random() * TREE.tiers);
      add(Math.min(0.95, (tier + rand(0.04, 0.35)) / TREE.tiers), Math.random() * TAU, 1.03, rand(3.4, 4.8), rand(0.75, 0.95), pick(sp.ornaments), rand(0.8, 1.6), 0.25);
    }
    return points;
  }

  function garlandPoint(u, offset) {
    return onTree(u * 0.95, u * TREE.turns * TAU + offset, 1.05);
  }

  function buildGarlands(density, sp) {
    const beads = [];
    const runners = [];
    [{ offset: 0, palette: sp.garland }, { offset: Math.PI, palette: sp.garland2 }].forEach(({ offset, palette }) => {
      const count = Math.round(260 * Math.max(0.6, density));
      for (let i = 0; i < count; i++) {
        beads.push(Object.assign(garlandPoint(i / count, offset), { size: 1.2, alpha: 0.4, sprite: pick(palette) }));
      }
      for (let i = 0; i < Math.round(22 * density); i++) {
        runners.push({ t: Math.random(), speed: rand(0.05, 0.085), offset, size: rand(2.2, 3.4), alpha: rand(0.7, 1), sprite: pick(palette) });
      }
    });
    return { beads, runners };
  }

  function heartCurve(t) {
    return {
      x: Math.sin(t) ** 3,
      y: (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16 + 0.17
    };
  }

  // A pillow-shaped particle heart of the given scale, centred on the origin, facing +z
  function heartPoints(count, scale, depth, sprites) {
    return Array.from({ length: count }, (_, i) => {
      const rim = i < count * 0.35;
      const s = rim ? rand(0.94, 1.02) : Math.sqrt(Math.random()) * 0.95;
      const c = heartCurve(Math.random() * TAU);
      const thickness = depth * Math.sqrt(Math.max(0, 1 - s * s));
      return {
        x: c.x * s * scale,
        y: c.y * s * scale,
        z: (Math.random() < 0.5 ? -1 : 1) * thickness * scale,
        size: rim ? rand(1.2, 2) : rand(1, 1.8),
        alpha: rim ? rand(0.7, 1) : rand(0.35, 0.7),
        sprite: pick(rim ? sprites.light : s > 0.5 ? sprites.mid : sprites.deep),
        phase: Math.random() * TAU,
        rate: rand(1.5, 3.5)
      };
    });
  }

  // ── The base: snow mound, trunk, gifts of light ─────────────────────────

  function moundY(r) {
    return MOUND.height * Math.max(0, 1 - (r / MOUND.radius) ** 2);
  }

  // Soft snow, thick round the trunk and thinning out to the rim (a ** 0.8 radius gathers the points
  // toward the middle), with only a few glints: an even scatter of bright dots read as image noise
  function buildMound(density, sp) {
    return Array.from({ length: Math.round(2000 * density) }, () => {
      const r = MOUND.radius * Math.pow(Math.random(), 0.8);
      const a = Math.random() * TAU;
      const edge = r / MOUND.radius;
      const glint = Math.random() < 0.05;
      return {
        x: r * Math.cos(a), y: moundY(r) + rand(-0.006, 0.01), z: r * Math.sin(a),
        size: glint ? rand(1.5, 2.3) : rand(1.1, 1.9),
        alpha: (glint ? rand(0.7, 0.95) : rand(0.16, 0.34)) * (1 - 0.75 * edge * edge),
        sprite: pick(sp.snow), phase: Math.random() * TAU, rate: glint ? rand(1.5, 3.5) : 0, glint
      };
    });
  }

  function buildTrunk(density, sp) {
    return Array.from({ length: Math.round(220 * density) }, () => {
      const a = Math.random() * TAU;
      const r = TRUNK.radius * rand(0.75, 1);
      return { x: r * Math.cos(a), y: rand(TRUNK.from, TRUNK.to), z: r * Math.sin(a), size: rand(1, 1.8), alpha: rand(0.3, 0.6), sprite: pick(sp.trunk) };
    });
  }

  // Light from the upper left, in front: faces turned toward it glow, the others sink into shadow
  const LIGHT = (() => {
    const v = [-0.5, 0.65, 0.6];
    const l = Math.hypot(...v);
    return v.map(c => c / l);
  })();

  // Each gift is a solid made of glowing points, like the tree: its faces are filled, shaded every
  // frame by the light above, with a ribbon band, a bow (or a small heart) and a soft glow
  // spilling on the snow. A gift may carry a smaller one on top.
  function buildGift(spec, palette, density, sp, index) {
    const perArea = 4200 * density;
    const points = [];
    let heart = null;
    let heartCenter = null;

    const gcx = spec.x;
    const gcz = spec.z;
    const ground = moundY(Math.hypot(gcx, gcz)) - 0.012;
    const cyaw = Math.cos(spec.yaw);
    const syaw = Math.sin(spec.yaw);
    const colors = palette[spec.color % palette.length];

    function pushBox(box, withBow, withHeart) {
      const { w, d, h } = box;
      const own = palette[(box.color === undefined ? spec.color : box.color) % palette.length];
      const body = createSprite(own.body);
      const edgeSprite = createSprite(own.edge);
      const ribbon = createSprite(own.ribbon);
      const yaw = spec.yaw + (box.yaw || 0);
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const ox = box.ox || 0;
      const oz = box.oz || 0;
      const bx = gcx + ox * cyaw + oz * syaw;
      const bz = gcz - ox * syaw + oz * cyaw;
      const by = ground + (box.y0 || 0);
      const rw = Math.min(w, d) * 0.22;   // ribbon width

      const emit = (lx, ly, lz, nx, ny, nz, size, alpha, sprite, list = points) => {
        list.push({
          x: bx + lx * c + lz * s, y: by + ly, z: bz - lx * s + lz * c,
          nx: nx * c + nz * s, ny, nz: -nx * s + nz * c,
          size, alpha, sprite, phase: Math.random() * TAU, rate: rand(1.2, 3)
        });
      };

      const faces = [
        { n: [0, 0, 1], fw: w, fh: h, at: (u, v) => [(u - 0.5) * w, v * h, d / 2] },
        { n: [0, 0, -1], fw: w, fh: h, at: (u, v) => [(u - 0.5) * w, v * h, -d / 2] },
        { n: [1, 0, 0], fw: d, fh: h, at: (u, v) => [w / 2, v * h, (u - 0.5) * d] },
        { n: [-1, 0, 0], fw: d, fh: h, at: (u, v) => [-w / 2, v * h, (u - 0.5) * d] },
        { n: [0, 1, 0], fw: w, fh: d, top: true, at: (u, v) => [(u - 0.5) * w, h, (v - 0.5) * d] }
      ];
      for (const f of faces) {
        const [nx, ny, nz] = f.n;
        const inBand = (u, v) => f.top
          ? Math.abs(u - 0.5) * f.fw < rw / 2 || Math.abs(v - 0.5) * f.fh < rw / 2
          : Math.abs(u - 0.5) * f.fw < rw / 2;
        // The painted body
        for (let i = 0, n = Math.round(f.fw * f.fh * perArea); i < n; i++) {
          const u = Math.random();
          const v = Math.random();
          if (inBand(u, v)) continue;
          const p = f.at(u, v);
          emit(p[0], p[1], p[2], nx, ny, nz, rand(1.05, 1.6), rand(0.5, 0.85), body);
        }
        // The ribbon, denser and brighter, straight over the body
        const bandArea = f.top ? rw * (f.fw + f.fh) - rw * rw : rw * f.fh;
        for (let i = 0, n = Math.round(bandArea * perArea * 1.5); i < n; i++) {
          let u;
          let v;
          if (f.top) {
            if (Math.random() < 0.5) { u = 0.5 + rand(-0.5, 0.5) * rw / f.fw; v = Math.random(); }
            else { u = Math.random(); v = 0.5 + rand(-0.5, 0.5) * rw / f.fh; }
          } else {
            u = 0.5 + rand(-0.5, 0.5) * rw / f.fw;
            v = Math.random();
          }
          const p = f.at(u, v);
          emit(p[0], p[1], p[2], nx, ny, nz, rand(1.2, 1.9), rand(0.8, 1), ribbon);
        }
      }

      // Soft light along the top edges and the four corners, so the shape is crisp but not a wire
      const hw = w / 2;
      const hd = d / 2;
      const edge = (a, b, n) => {
        const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const count = Math.max(2, Math.round(length * 38 * density));
        for (let i = 0; i <= count; i++) {
          const t = i / count;
          emit(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t,
            n[0], n[1], n[2], 1.25, 0.62, edgeSprite);
        }
      };
      edge([-hw, h, hd], [hw, h, hd], [0, 0.7, 0.7]);
      edge([-hw, h, -hd], [hw, h, -hd], [0, 0.7, -0.7]);
      edge([-hw, h, -hd], [-hw, h, hd], [-0.7, 0.7, 0]);
      edge([hw, h, -hd], [hw, h, hd], [0.7, 0.7, 0]);
      edge([-hw, 0, hd], [-hw, h, hd], [-0.7, 0, 0.7]);
      edge([hw, 0, hd], [hw, h, hd], [0.7, 0, 0.7]);
      edge([-hw, 0, -hd], [-hw, h, -hd], [-0.7, 0, -0.7]);
      edge([hw, 0, -hd], [hw, h, -hd], [0.7, 0, -0.7]);

      if (withBow) {
        // Two loops standing on the lid and a knot between them
        const a = Math.min(w, d) * 0.2;
        const b = Math.min(w, d) * 0.26;
        for (const side of [-1, 1]) {
          for (let ring = 0; ring < 2; ring++) {
            const k = ring ? 0.62 : 1;
            for (let i = 0; i < 30; i++) {
              const t = (i / 30) * TAU;
              emit(side * (a * 1.05 + a * k * Math.cos(t)), h + b * 0.15 + b * (1 + k * Math.sin(t)) * 0.8,
                rand(-0.012, 0.012), 0, 0.8, 0.45, ring ? 1.4 : 1.9, ring ? 0.55 : 0.95, ribbon);
            }
          }
        }
        for (let i = 0; i < 8; i++) emit(rand(-0.015, 0.015), h + b * 0.22 + rand(-0.01, 0.015), rand(-0.012, 0.012), 0, 1, 0.3, 2.6, 1, ribbon);
      }

      if (withHeart) {
        const hy = h + 0.09;
        const source = heartPoints(Math.round(110 * Math.max(0.7, density)), 0.08, 0.5, sp.heart);
        heart = [];
        for (const p of source) {
          emit(p.x, p.y + hy, p.z, 0, 0, 1, p.size * 0.85, p.alpha, p.sprite, heart);
        }
        heart.forEach((q, i) => Object.assign(q, { phase: source[i].phase, rate: source[i].rate }));
        heartCenter = { x: bx, y: by + hy, z: bz };
      }
    }

    pushBox(Object.assign({}, spec, { yaw: 0, ox: 0, oz: 0, y0: 0 }), !spec.stack && !spec.heart, spec.heart);   // its turn is already spec.yaw
    if (spec.stack) pushBox(Object.assign({ y0: spec.h }, spec.stack), true, false);

    const total = spec.h + (spec.stack ? spec.stack.h : 0);
    return {
      points, heart, heartCenter,
      glow: { x: gcx, y: ground + total * 0.4, z: gcz, size: 0.5 + total },
      bloom: createBloomSprite(colors.body, 0.34),
      appearAt: LIGHT_UP.giftsAt + index * LIGHT_UP.giftStagger
    };
  }

  function buildHalo(density, sp) {
    const total = Math.round(HALO.count * density);
    return Array.from({ length: total }, (_, i) => ({
      angle: (i / total) * TAU, size: rand(1, 2), alpha: rand(0.25, 0.6), sprite: pick(sp.halo)
    }));
  }

  function buildDust(density, sp) {
    return Array.from({ length: Math.round(90 * density) }, () => ({
      h: rand(0, 0.8), theta: Math.random() * TAU, phase: Math.random(), rate: rand(0.12, 0.3),
      size: rand(1, 2.2), sprite: pick(sp.lights)
    }));
  }

  function heartbeat(time) {
    const phase = (time % TOPPER.beatEvery) / TOPPER.beatEvery;
    const pulse = (center, width) => Math.exp(-(((phase - center) / width) ** 2));
    return pulse(0.08, 0.05) + 0.6 * pulse(0.26, 0.06);
  }

  // ── Scene ───────────────────────────────────────────────────────────────

  /**
   * @param {HTMLElement} panel the .se-galaxy element (also the drag target)
   * @param {{ canvas: HTMLCanvasElement, reducedMotion: boolean, theme?: string }} options
   * @returns {{ start: Function, destroy: Function }}
   */
  function create(panel, { canvas, reducedMotion = false, theme = 'noel' }) {
    const ctx = panel && canvas ? canvas.getContext('2d') : null;
    if (!ctx) return { start() {}, destroy() {} };

    const isSmallScreen = window.matchMedia(SMALL_SCREEN_QUERY).matches;
    const density = isSmallScreen ? SMALL_SCREEN_DENSITY : 1;
    const pal = PALETTES[THEME_PALETTES[theme]] || PALETTES.emerald;
    const make = colors => colors.map(createSprite);
    const sp = {
      deep: make(pal.deep),
      mid: make(pal.mid),
      light: make(pal.light),
      lights: make(pal.lights),
      garland: make(pal.garland),
      garland2: make(pal.garland2),
      ornaments: make(pal.ornaments),
      snow: make(pal.snow),
      halo: make(pal.halo),
      trunk: make(TRUNK_COLORS),
      heart: {
        light: make([HEART_COLORS.pink, '#ffc2d6', HEART_COLORS.core]),
        mid: make([HEART_COLORS.pink, HEART_COLORS.rose]),
        deep: make([HEART_COLORS.rose, '#d4144b'])
      },
      treeBloom: createBloomSprite(pal.bloom, 0.22),
      heartBloom: createBloomSprite(HEART_COLORS.rose, 0.45),
      snowBloom: createBloomSprite(pal.snow[2], 0.25)
    };

    const tree = buildTree(density, sp);
    const { beads, runners } = buildGarlands(density, sp);
    const topper = heartPoints(Math.round(420 * Math.max(0.7, density)), TOPPER.scale, TOPPER.depth, sp.heart);
    const mound = buildMound(density, sp);
    const trunk = buildTrunk(density, sp);
    const gifts = layoutGifts().map((spec, i) => buildGift(spec, pal.gifts, density, sp, i));
    const halo = buildHalo(density, sp);
    const dust = buildDust(density, sp);

    const cosT = Math.cos(CAMERA.tilt);
    const sinT = Math.sin(CAMERA.tilt);
    let cosA = 1;
    let sinA = 0;

    let width = 0;
    let height = 0;
    let pixelRatio = 1;
    let unit = 1;
    let sizeScale = 1;

    let angle = 0;
    let velocity = reducedMotion ? 0 : SPIN.auto;
    let time = reducedMotion ? 99 : 0;   // reduced motion: everything already lit
    let lastFrame = 0;
    let rafId = null;
    let started = false;

    let dragging = false;
    let lastX = 0;
    let lastMove = 0;
    let downX = 0;
    let downAt = 0;
    let waveAt = -99;

    const out = { x: 0, y: 0, z: 0, d: 0, k: 1 };
    // Turn around Y by the turntable angle, then projectView
    function project(x, y, z) {
      return projectView(x * cosA + z * sinA, y, -x * sinA + z * cosA);
    }

    // Tilt toward the camera and perspective, from view space (xr across, zr toward the viewer)
    function projectView(xr, y, zr) {
      const y2 = y * cosT - zr * sinT;
      const z2 = y * sinT + zr * cosT;
      const k = CAMERA.distance / (CAMERA.distance - z2);
      out.x = width / 2 + xr * k * unit;
      out.y = height * FLOOR_SHARE - y2 * k * unit;
      out.z = z2;
      out.d = zr;
      out.k = k;
      return out;
    }

    function plot(x, y, z, size, alpha, sprite) {
      if (alpha <= 0.004) return;
      project(x, y, z);
      stamp(size, alpha, sprite);
    }

    // Draws one glow sprite where the last projection landed
    function stamp(size, alpha, sprite) {
      const d = size * sizeScale * out.k * SPRITE_SPREAD * pixelRatio;
      const edge = Math.min(out.x, out.y, width - out.x, height - out.y) / EDGE_FADE_PX;
      ctx.globalAlpha = Math.min(1, alpha * BRIGHTNESS * Math.min(1, 0.55 + 0.45 * out.k) * clamp01(edge));
      ctx.drawImage(sprite, out.x * pixelRatio - d / 2, out.y * pixelRatio - d / 2, d, d);
    }

    function layout() {
      width = panel.clientWidth;
      height = panel.clientHeight;
      if (!width || !height) return;
      const maxRatio = isSmallScreen ? MAX_PIXEL_RATIO.small : MAX_PIXEL_RATIO.large;
      pixelRatio = Math.min(window.devicePixelRatio || 1, maxRatio);
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      unit = width * UNIT_SHARE;
      sizeScale = unit / REFERENCE_UNIT_PX;
    }

    // How lit a height on the tree is while the lights switch on (0 → 1)
    function litAt(h) {
      return smoothstep(0, LIGHT_UP.soft, (time - LIGHT_UP.treeAt) * LIGHT_UP.speed - h);
    }

    // The wave a tap sends up the tree: a bright band at height `front`
    function waveFront() {
      return (time - waveAt) * WAVE.speed - 0.1;
    }
    function waveBoost(h) {
      const f = waveFront();
      if (f < -0.2 || f > 1.3) return 0;
      return Math.exp(-(((h - f) / WAVE.width) ** 2));
    }

    // ── Frame ─────────────────────────────────────────────────────────────

    function drawBase() {
      for (const p of mound) {
        const twinkle = p.glint && !reducedMotion ? 0.35 + 0.65 * Math.abs(Math.sin(time * p.rate + p.phase)) : 1;
        plot(p.x, p.y, p.z, p.size, p.alpha * twinkle * smoothstep(0, 0.6, time), p.sprite);
      }
      const halfTurn = reducedMotion ? 0 : time * HALO.speed;
      for (const p of halo) {
        const a = p.angle + halfTurn;
        plot(HALO.radius * Math.cos(a), 0.015, HALO.radius * Math.sin(a), p.size, p.alpha * smoothstep(0.2, 0.9, time), p.sprite);
      }
      const trunkOn = smoothstep(0.3, 0.8, time);
      for (const p of trunk) plot(p.x, p.y, p.z, p.size, p.alpha * trunkOn, p.sprite);

      for (const gift of gifts) {
        // Points add light, so nothing hides what is behind it: a gift behind the trunk is dimmed
        // by hand, or it would shine through the middle of the tree
        const gxr = gift.glow.x * cosA + gift.glow.z * sinA;
        const gzr = -gift.glow.x * sinA + gift.glow.z * cosA;
        const hidden = smoothstep(0, -0.45, gzr) * (1 - smoothstep(0.4, 0.78, Math.abs(gxr)));
        const on = smoothstep(gift.appearAt, gift.appearAt + 0.5, time) * (1 - 0.85 * hidden);
        if (on <= 0) continue;
        const wave = waveBoost(0) * 0.8;

        // A soft glow of the gift's colour spilling on the snow
        project(gift.glow.x, gift.glow.y, gift.glow.z);
        const g = gift.glow.size * unit * out.k * pixelRatio;
        ctx.globalAlpha = Math.min(1, 0.55 * on * (1 + wave));
        ctx.drawImage(gift.bloom, out.x * pixelRatio - g / 2, out.y * pixelRatio - g / 2, g, g);

        for (const p of gift.points) {
          const nzv = -p.nx * sinA + p.nz * cosA;
          if (nzv < -0.25) continue;                       // turned away: hidden behind the gift
          const nxv = p.nx * cosA + p.nz * sinA;
          const lit = Math.max(0, nxv * LIGHT[0] + p.ny * LIGHT[1] + nzv * LIGHT[2]);
          const shade = (0.2 + 1.15 * lit) * (nzv < 0 ? 1 + nzv * 4 : 1);
          plot(p.x, p.y, p.z, p.size * (1 + 0.3 * wave), p.alpha * on * shade * (1 + wave), p.sprite);
        }
        if (gift.heart) {
          const beat = 1 + 0.12 * (reducedMotion ? 0 : heartbeat(time + 0.4));
          const hc = gift.heartCenter;
          for (const p of gift.heart) {
            const twinkle = reducedMotion ? 0.8 : 0.6 + 0.4 * Math.sin(time * p.rate + p.phase);
            plot(hc.x + (p.x - hc.x) * beat, hc.y + (p.y - hc.y) * beat, hc.z + (p.z - hc.z) * beat, p.size, p.alpha * twinkle * on, p.sprite);
          }
        }
      }
    }

    function drawTree() {
      for (const p of tree) {
        const lit = litAt(p.h);
        if (lit <= 0) continue;
        const twinkle = reducedMotion ? 0.8 : 1 - p.depth + p.depth * (0.5 + 0.5 * Math.sin(time * p.rate + p.phase));
        const wave = waveBoost(p.h);
        plot(p.x, p.y, p.z, p.size * (1 + 0.45 * wave), p.alpha * twinkle * lit * (1 + WAVE.boost * wave), p.sprite);
      }
      for (const b of beads) {
        const lit = litAt(b.h);
        if (lit > 0) plot(b.x, b.y, b.z, b.size, b.alpha * lit * (1 + WAVE.boost * waveBoost(b.h)), b.sprite);
      }
      if (reducedMotion) return;
      for (const r of runners) {
        for (let k = 0; k < TRAIL; k++) {
          const u = (((r.t + r.speed * time - k * 0.006) % 1) + 1) % 1;
          const q = garlandPoint(u, r.offset);
          const lit = litAt(q.h);
          if (lit > 0) plot(q.x, q.y, q.z, r.size * (1 - k / TRAIL * 0.6), r.alpha * lit * (1 - k / TRAIL) ** 1.6, r.sprite);
        }
      }
      for (const p of dust) {
        const u = (time * p.rate + p.phase) % 1;
        const h = Math.min(1, p.h + u * 0.4);
        const theta = p.theta + u * 1.6;
        const r = envelope(h) * 1.15 + u * 0.18;
        plot(r * Math.cos(theta), TREE.base + (TREE.top - TREE.base) * h, r * Math.sin(theta), p.size * (1 - 0.4 * u), 0.75 * Math.sin(Math.PI * u) * litAt(h), p.sprite);
      }
    }

    function drawTopper() {
      const on = smoothstep(TOPPER_ON, TOPPER_ON + 0.5, time);
      if (on <= 0) return;
      // A hard beat when it ignites, and when a tap's wave reaches the top
      const ignite = 1.4 * Math.exp(-(((time - TOPPER_ON - 0.25) / 0.14) ** 2));
      const tapped = 1.2 * Math.exp(-(((waveFront() - 1.05) / 0.12) ** 2));
      const pulse = (reducedMotion ? 0 : heartbeat(time)) + ignite + tapped;
      const beat = 1 + TOPPER.beat * pulse;
      project(0, TOPPER.y, 0);
      const bloom = TOPPER.scale * 7 * unit * out.k * pixelRatio * (1 + 0.15 * pulse);
      ctx.globalAlpha = Math.min(1, (0.55 + 0.35 * pulse) * on);
      ctx.drawImage(sp.heartBloom, out.x * pixelRatio - bloom / 2, out.y * pixelRatio - bloom / 2, bloom, bloom);
      // The heart turns with the tree, like a real topper (thin when seen edge-on)
      for (const p of topper) {
        const twinkle = reducedMotion ? 0.8 : 0.6 + 0.4 * Math.sin(time * p.rate + p.phase);
        plot(p.x * beat, TOPPER.y + p.y * beat, p.z * beat, p.size, p.alpha * twinkle * on, p.sprite);
      }
    }

    function draw() {
      if (!width) return;
      cosA = Math.cos(angle);
      sinA = Math.sin(angle);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'lighter';

      project(0, 0.8, 0);
      const bloom = TREE.radius * 3.1 * unit * out.k * pixelRatio;
      ctx.globalAlpha = 0.8 * litAt(0.3);
      ctx.drawImage(sp.treeBloom, out.x * pixelRatio - bloom / 2, out.y * pixelRatio - bloom / 2, bloom, bloom);

      drawBase();
      drawTree();
      drawTopper();
    }

    function advance(dt) {
      time += dt;
      if (dragging) return;
      velocity += (SPIN.auto - velocity) * (1 - Math.exp(-dt / SPIN.settle));
      angle += velocity * dt;
    }

    function frame(now) {
      advance(Math.min((now - lastFrame) / 1000, MAX_FRAME_SECONDS));
      lastFrame = now;
      draw();
      rafId = requestAnimationFrame(frame);
    }

    function requestDraw() {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => { rafId = null; draw(); });
    }

    function onResize() {
      layout();
      if (reducedMotion) requestDraw();
    }

    function onDown(e) {
      if (e.button) return;
      dragging = true;
      velocity = 0;
      lastX = downX = e.clientX;
      lastMove = downAt = performance.now();
      try { panel.setPointerCapture(e.pointerId); } catch (err) { /* nice-to-have */ }
      panel.classList.add('is-grabbing');
    }

    function onMove(e) {
      if (!dragging) return;
      const now = performance.now();
      const delta = ((e.clientX - lastX) / Math.max(1, width)) * TAU * SPIN.turnsPerWidth;
      angle += delta;
      velocity = Math.max(-SPIN.max, Math.min(SPIN.max, delta / (Math.max(8, now - lastMove) / 1000)));
      lastX = e.clientX;
      lastMove = now;
      if (reducedMotion) requestDraw();
    }

    function onUp(e) {
      if (!dragging) return;
      dragging = false;
      panel.classList.remove('is-grabbing');
      try { panel.releasePointerCapture(e.pointerId); } catch (err) { /* released */ }
      const now = performance.now();
      const isTap = Math.abs(e.clientX - downX) < TAP.px && now - downAt < TAP.ms;
      if (isTap) {
        velocity = SPIN.auto;
        if (!reducedMotion && time > TOPPER_ON) waveAt = time;
        return;
      }
      if (reducedMotion || now - lastMove > SPIN.staleMs) velocity = reducedMotion ? 0 : SPIN.auto;
    }

    const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(onResize) : null;

    function start() {
      if (started) return;
      started = true;
      layout();
      panel.addEventListener('pointerdown', onDown);
      panel.addEventListener('pointermove', onMove);
      panel.addEventListener('pointerup', onUp);
      panel.addEventListener('pointercancel', onUp);
      if (resizeObserver) resizeObserver.observe(panel);
      else window.addEventListener('resize', onResize);
      if (reducedMotion) {
        draw();
      } else {
        lastFrame = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    }

    function destroy() {
      cancelAnimationFrame(rafId);
      rafId = null;
      panel.removeEventListener('pointerdown', onDown);
      panel.removeEventListener('pointermove', onMove);
      panel.removeEventListener('pointerup', onUp);
      panel.removeEventListener('pointercancel', onUp);
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener('resize', onResize);
      canvas.width = canvas.height = 0;
    }

    return { start, destroy };
  }

  return { create };
})();
