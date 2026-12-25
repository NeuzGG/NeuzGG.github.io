/* ==========================================================================
   Sculptures

   Each entry in SHAPES describes one thing the blocks can become:
     build(n)   returns a list of blocks {x, y, z, s, c, a}, at most n of them
                (s = size, c = colour, a = a tag that animate() can read)
     view       how the camera frames it: w/h in world units, yaw, pitch
     animate    optional, moves blocks every frame (o = output arrays)
   World units: the floor is y = 0, +z faces the viewer.
   ========================================================================== */

const SHAPES = (() => {
  const { sin, cos, abs, sqrt, max, min, PI, hypot, floor, round, atan2, exp } = Math;
  const TAU = PI * 2;
  const clamp = (v, a = 0, b = 1) => min(b, max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const hash = (x, y = 0, z = 0) => { const s = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - floor(s); };
  const box = (x, y, z, x0, x1, y0, y1, z0, z1) => x > x0 && x < x1 && y > y0 && y < y1 && z > z0 && z < z1;
  const ball = (x, y, z, cx, cy, cz, rx, ry = rx, rz = rx) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 < 1;

  /* Sample fn(x, y, z) on a grid of u-sized cells and keep only the visible skin.
     fn returns a colour, [colour, tag], or nothing for empty space. */
  function vox([x0, x1, y0, y1, z0, z1], u, fn) {
    const nx = max(1, round((x1 - x0) / u)), ny = max(1, round((y1 - y0) / u)), nz = max(1, round((z1 - z0) / u));
    const ox = (x0 + x1) / 2 - (nx - 1) * u / 2, oy = y0 + u / 2, oz = (z0 + z1) / 2 - (nz - 1) * u / 2;
    const grid = new Array(nx * ny * nz);
    const at = (i, j, k) => (j < 0 && y0 === 0) || (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && grid[i + nx * (j + ny * k)] !== undefined);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = fn(ox + i * u, oy + j * u, oz + k * u);
      if (c !== undefined && c !== false && c !== null) grid[i + nx * (j + ny * k)] = c;
    }
    const out = [];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = grid[i + nx * (j + ny * k)];
      if (c === undefined) continue;
      if (at(i - 1, j, k) && at(i + 1, j, k) && at(i, j - 1, k) && at(i, j + 1, k) && at(i, j, k - 1) && at(i, j, k + 1)) continue;
      const tagged = Array.isArray(c);
      out.push({ x: ox + i * u, y: oy + j * u, z: oz + k * u, s: u, c: tagged ? c[0] : c, a: tagged ? c[1] : 0 });
    }
    return out;
  }

  /* Grow the cell size until the sculpture fits the block budget. */
  function fit(n, u, make) {
    let out = make(u);
    for (let i = 0; i < 14 && out.length > n; i++) { u *= max(1.02, sqrt(out.length / n)); out = make(u); }
    return out;
  }

  const C = {
    ink: 0x2a1233, white: 0xfff8ec, yellow: 0xffc42b, pink: 0xff5fa2, sky: 0x58b4ff, coral: 0xff6a42,
    mint: 0x4fdcab, blurple: 0x5865f2, green: 0x2fae66, cream: 0xf4e3c4, brown: 0x7a4a2b,
  };
  const shapes = {};

  /* ---------------------------------------------------------------- NEUZ */
  const letters = {
    N: (x, y, w, h, s) => { const d = (1 - y / h) * (w - s); return x < s || x > w - s || (x > d - s * .12 && x < d + s * 1.12); },
    E: (x, y, w, h, s) => x < s || y < s * .92 || y > h - s * .92 || (abs(y - h / 2) < s * .44 && x < w * .84),
    U: (x, y, w, h, s) => (x < s || x > w - s || y < s * .95) && !(y < .45 && (x < .45 || x > w - .45)),
    Z: (x, y, w, h, s) => { const d = (y - s) / (h - 2 * s) * (w - s * 1.35); return y < s * .92 || y > h - s * .92 || (x > d && x < d + s * 1.35); },
  };
  const NEUZ = [C.pink, C.white, C.blurple, C.coral];
  function word(n, stacked) {
    const w = 3.9, h = 5.2, s = 1.28, d = 1.5, gap = .85;
    return fit(n, .19, (u) => 'NEUZ'.split('').flatMap((ch, i) => {
      const col = stacked ? i % 2 : i, row = stacked ? 1 - (i >> 1) : 0, cols = stacked ? 2 : 4;
      const x0 = (col - cols / 2) * (w + gap) + gap / 2, y0 = row * (h + .001);
      return vox([x0, x0 + w, y0, y0 + h, -d / 2, d / 2], u, (x, y) => letters[ch](x - x0, y - y0, w, h, s) ? [NEUZ[i], i] : undefined);
    }));
  }
  shapes.neuz = { build: (n) => word(n, false), view: { w: 18.2, h: 5.6, yaw: -.16, pitch: .13, wide: true } };
  shapes['neuz-tall'] = { build: (n) => word(n, true), view: { w: 8.6, h: 10.6, yaw: -.24, pitch: .1, wide: true } };

  /* ---------------------------------------------------------------- Gamer potato */
  shapes.potato = {
    view: { w: 7.6, h: 6.9, yaw: -.3, pitch: .1 },
    build: (n) => fit(n, .16, (u) => {
      const spots = [[-1.5, 1.5, 1.2], [1.4, 1.2, 1.3], [.4, 5, 1.1], [-1, 4.7, 1.1], [1.9, 2.1, -.6], [-1.9, 3.9, .5], [.2, .9, 1.5]];
      return [
        ...vox([-2.8, 2.8, 0, 6.2, -2.3, 2.3], u, (x, y, z) => {
          const lump = 1 + .055 * sin(x * 2.1 + 1) + .06 * sin(y * 1.7 + 2.2) * cos(z * 1.6) + .03 * sin(z * 3 + x * 2);
          const cx = .18 * sin(y * .7);
          if (((x - cx) / 2.35) ** 2 + ((y - 2.95) / 2.92) ** 2 + (z / 1.85) ** 2 > lump) return;
          if (z > .5) {
            if (ball(x, y, 0, -.78, 3.35, 0, .27, .42, 9) || ball(x, y, 0, .82, 3.35, 0, .27, .42, 9)) return [C.ink, 2];
            const r = hypot(x, (y - 2.75) * 1.15);
            if (r > .5 && r < .74 && y < 2.6) return C.ink;
            if (ball(x, y, 0, -1.45, 2.65, 0, .33, .22, 9) || ball(x, y, 0, 1.45, 2.65, 0, .33, .22, 9)) return 0xf08a6a;
          }
          for (const [a, b, c] of spots) if (hypot(x - a, y - b, z - c) < .3) return 0x9b6330;
          return sin(x * 1.9 + y) + sin(y * 2.3 - z * 1.7) > 1.05 ? 0xd39a4d : 0xe5b266;
        }),
        ...vox([-3.7, 3.7, 1.9, 6.9, -1, 1.9], u, (x, y, z) => {
          const r = hypot(x, y - 3.45);
          if (y > 3.5 && r > 2.78 && r < 3.2 && abs(z) < .42) return C.ink;
          if (abs(x) > 2.35 && abs(x) < 3.35 && hypot(y - 3.4, z) < 1) return abs(x) > 3 && hypot(y - 3.4, z) < .62 ? C.blurple : C.ink;
          if (x < -2.4 && x > -3.1 && z > .7 && z < 1.7 && abs(y - (2.7 - (z - .7) * .35)) < .13) return C.ink;
        }),
      ];
    }),
    animate(o, t, f, i) {
      const b = 1 + .018 * sin(t * 2.4);
      o.y[i] = f.y[i] * b; o.x[i] = f.x[i] * (2 - b);
      if (f.a[i] === 2 && (t % 3.6) < .13) o.s[i] = 0;
    },
  };

  /* ---------------------------------------------------------------- PC monitor */
  shapes.monitor = {
    view: { w: 9.6, h: 7.7, yaw: -.32, pitch: .12 },
    screen: { x: 0, y: 4.5, z: .56, w: 7.8, h: 5.175 },
    build: (n) => fit(n, .19, (u) => [
      ...vox([-4.3, 4.3, 1.45, 7.55, -.5, .7], u, (x, y, z) => {
        const inner = abs(x) < 3.92 && abs(y - 4.5) < 2.61;
        if (inner) return z < .4 ? C.ink : undefined;
        return x > 3.3 && x < 3.65 && y < 1.75 && z > .5 ? C.mint : C.cream;
      }),
      ...vox([-2, 2, 0, 1.45, -1, .9], u, (x, y, z) => (abs(x) < .7 && abs(z) < .4) || (y < .32 && hypot(x / 1.9, z / .9) < 1) ? 0xd8c39d : undefined),
      ...vox([-2.9, 2.3, 0, .42, 1.7, 3.5], u, (x, y, z) => {
        if (y < u) return 0xd8c39d;
        return (floor((x + 2.9) / u) % 2 && floor((z - 1.7) / u) % 2) ? (hash(floor(x * 3), floor(z * 3)) > .85 ? C.pink : C.white) : undefined;
      }),
      ...vox([2.9, 3.8, 0, .5, 2, 3.4], u, (x, y, z) => ball(x, y, z, 3.35, .1, 2.7, .45, .42, .7) ? C.pink : undefined),
    ]),
  };

  /* ---------------------------------------------------------------- NeuzBlox windows */
  const WIN = [
    { bar: 0x6c8cff, shirt: C.coral, legs: C.ink }, { bar: C.pink, shirt: C.blurple, legs: 0x3c2560 },
    { bar: 0xffb648, shirt: C.green, legs: C.ink }, { bar: 0x35d07f, shirt: C.pink, legs: 0x3c2560 },
  ];
  /* one window, hw x hh half-size, with a blocky player standing in it, origin at its centre */
  const windowModel = (u, w, hw, hh) => vox([-hw, hw, -hh, hh, -.45, 1.15], u, (x, y, z) => {
    const W = WIN[w], edge = abs(x) > hw - .26 || abs(y) > hh - .26, bar = y > hh - .88, X = x + hw;
    if (z < .42 && z > -.45) {
      if (bar) return z > .1 && y > hh - .7 && y < hh - .3 && X > .4 && X < 1.65 && ((X - .4) % .44) < .24 ? C.white : W.bar;
      if (edge) return C.white;
      if (z < -.1) return hash(floor(x * 1.1), floor(y * 1.6), w) > .8 ? 0xf6fbff : 0xd4ecff;
    }
    if (y < .75 - hh && y > .26 - hh && abs(x) < hw - .26 && z < 1.0) return C.green;
    const px = x - u / 2, py = y + hh - .75;
    if (z > .1 && z < .75) {
      if (abs(px) < .62 && py > 0 && py < .85) return abs(px) < .07 ? undefined : [W.legs, 1];
      if (abs(px) < .62 && py > .85 && py < 1.75) return [W.shirt, 1];
      if (abs(px) > .66 && abs(px) < 1.02 && py > .85 && py < 1.75) return [0xffd76a, px > 0 ? 2 : 1];
      if (abs(px) < u * 2.4 && py > 1.8 && py < 2.62) return [z > .75 - u * 1.05 && abs(abs(px) - u) < u * .3 && py > 2.14 && py < 2.14 + u * 1.05 ? C.ink : 0xffd76a, 1];
    }
  });
  /* each window: x, y, z, scale, refused?, half width, half height */
  const LAYOUTS = {
    'win-solo': [[-.9, 3.45, 1.4, 1.4], [.7, 5.2, -1.4, 1.2, 1], [2.1, 6.5, -3.4, 1.05, 1], [3.3, 7.6, -5, .9, 1]],   // one open, three refused
    'win-grid': [[-3.1, 7.35, 0, 1], [3.1, 7.35, 0, 1], [-3.1, 2.45, 0, 1], [3.1, 2.45, 0, 1]],
    'win-cols': [-5.1, -1.7, 1.7, 5.1].map((x) => [x, 3.7, 0, 1, 0, 1.6, 3.6]),
    'win-rows': [8.85, 6.3, 3.75, 1.2].map((y) => [0, y, 0, .58, 0, 8, 2.05]),
    'win-cascade': [[-2.7, 7.3, -2.4, 1], [-.9, 5.7, -.8, 1], [.9, 4.1, .8, 1], [2.7, 2.5, 2.4, 1]],
  };
  const WINVIEW = {
    'win-solo': { w: 11.4, h: 9.4, yaw: .3, pitch: .1 }, 'win-grid': { w: 12.8, h: 9.9, yaw: .34, pitch: .12 },
    'win-cols': { w: 14, h: 8.2, yaw: .3, pitch: .14 }, 'win-rows': { w: 11.4, h: 10.4, yaw: .34, pitch: .12 },
    'win-cascade': { w: 12.6, h: 10, yaw: .42, pitch: .16 },
  };
  Object.keys(LAYOUTS).forEach((name) => {
    shapes[name] = {
      family: 'win', view: WINVIEW[name],
      build: (n) => fit(n, .2, (u) => [0, 1, 2, 3].flatMap((w) => {
        const [x, y, z, k, refused, hw = 3, hh = 2.3] = LAYOUTS[name][w];
        return windowModel(u, w, hw, hh).map((b) => ({
          x: x + b.x * k, y: y + b.y * k, z: z + b.z * k, s: b.s * k,
          c: refused ? (b.y > 1.42 ? 0x8fcbf5 : 0xb4deff) : b.c, a: !refused && b.a ? w * 10 + b.a : 0,
        }));
      })),
      animate(o, t, f, i) {
        const a = f.a[i]; if (!a) return;
        const w = floor(a / 10), hop = max(0, sin(t * (4.2 + w * .5) + w * 1.7)) * f.s[i] * 2.2;
        o.y[i] = f.y[i] + hop + (a % 10 === 2 ? f.s[i] * 2 * max(0, sin(t * 7 + w)) : 0);
      },
    };
  });

  /* ---------------------------------------------------------------- Raya: turntable with a ring of bars */
  const BARS = 30, LEVELS = 11;
  shapes.turntable = {
    view: { w: 12.4, h: 8.4, yaw: -.38, pitch: .46 },
    build(n) {
      const bars = [];
      const step = n < 2500 ? 2 : 1;
      for (let b = 0; b < BARS; b++) {
        const th = PI * (1.06 - 1.12 * b / (BARS - 1)), x = cos(th) * 6, z = -sin(th) * 4.6 + .9;
        for (let l = 0; l < LEVELS; l += step) {
          const k = l / (LEVELS - 1);
          bars.push({ x, y: .28 + l * .52, z, s: .46 * step ** .5, c: k > .72 ? C.white : k > .4 ? C.yellow : C.ink, a: 100 + b * 20 + l });
        }
      }
      return bars.concat(fit(n - bars.length, .19, (u) => [
        ...vox([-4.1, 4.1, 0, 1.15, -2.7, 3.3], u, (x, y, z) => {
          if (abs(x) > 3.9 && (z > 3.1 || z < -2.5)) return;
          if (y < .35 && !(abs(x) > 2.9 && (z > 2.2 || z < -1.6))) return;
          if (y > .9 && hypot(x - 3.3, z - 2.5) < .42) return C.coral;
          return y > .72 && y < .92 ? 0xe6cfa6 : C.cream;
        }),
        ...vox([-3.7, 2.5, 1.15, 1.6, -2.7, 3.3], u, (x, y, z) => {
          const r = hypot(x + .6, z - .3);
          if (r > 2.75) return;
          if (r < .17) return [C.white, 1];
          if (r < .98) return [C.pink, 1];
          return [floor(r / u) % 3 === 0 ? 0x4a2a59 : C.ink, 1];
        }),
        ...vox([1, 3.8, 1.15, 2.5, -2.4, 2.2], u, (x, y, z) => {
          if (hypot(x - 3.1, z + 1.7) < .5 && y < 2.3) return C.white;
          const k = (z + 1.7) / 3.1;
          if (k > 0 && k < 1 && abs(x - (3.1 - k * k * 1.5)) < .17 && y > 1.85 && y < 2.2) return C.white;
          if (k > .92 && k < 1.15 && abs(x - 1.5) < .32 && y > 1.6 && y < 2.2) return C.coral;
        }),
      ]));
    },
    animate(o, t, f, i, env) {
      const a = f.a[i];
      if (a >= 100) {
        const b = floor((a - 100) / 20), l = (a - 100) % 20, h = env.levels[b] * LEVELS;
        const on = clamp(h - l + .6);
        o.s[i] = f.s[i] * on; o.y[i] = min(f.y[i], .28 + h * .52);
      } else if (a === 1) {
        const x = f.x[i] + .6, z = f.z[i] - .3, r = hypot(x, z), th = atan2(z, x);
        const shine = max(0, cos(2 * (th - t * (env.playing ? 2.6 : .5)))) ** 14;
        o.y[i] = f.y[i] + (r > 1 ? sin(r * 4.4 - t * 8) * .1 * env.levels[2] : env.levels[1] * .16);
        const k = r > 1 ? shine * .5 : shine * .25;
        o.r[i] += (1 - o.r[i]) * k; o.g[i] += (.8 - o.g[i]) * k; o.b[i] += (.85 - o.b[i]) * k;
      }
    },
  };

  /* ---------------------------------------------------------------- Raya: three nodes, one speaker */
  const NODE_X = [-4, 0, 4];
  shapes.nodes = {
    view: { w: 13, h: 8.4, yaw: -.34, pitch: .24 },
    build(n) {
      const packets = [];
      for (let i = 0; i < 46; i++) packets.push({ x: 0, y: 3, z: 0, s: .26, c: C.yellow, a: 1000 + i });
      return packets.concat(fit(n - packets.length, .19, (u) => [
        ...NODE_X.flatMap((cx, k) => vox([cx - 1.35, cx + 1.35, 0, 5.4, -3.2, -1], u, (x, y, z) => {
          const slot = (y - .5) % 1.05;
          if (y > .5 && y < 4.9 && z > -1 - u * 1.2 && abs(x - cx) < 1.1) {
            if (slot < .22) return [C.ink, 100 + k * 100];
            if (abs(slot - .6) < .16) {
              if (x - cx < -.45) return [C.mint, 101 + k * 100 + floor(y / 1.05)];
              if (x - cx > .1) return floor((x - cx) / u) % 2 ? [0x6b4a7c, 100 + k * 100] : [C.ink, 100 + k * 100];
            }
          }
          return [y > 5.05 || y < .3 ? C.ink : C.white, 100 + k * 100];
        })),
        ...vox([-1.5, 1.5, 0, 3, 2.3, 4], u, (x, y, z) => {
          if (z > 3.8 - u * .4) {
            const r = hypot(x, y - 1.15), q = hypot(x, y - 2.45);
            if (r < .3) return [C.yellow, 2]; if (r < .86) return [C.ink, 2]; if (q < .3) return [C.ink, 2];
          }
          return C.blurple;
        }),
      ]));
    },
    animate(o, t, f, i, env) {
      const a = f.a[i];
      if (a >= 1000) {
        const k = env.node; if (k < 0) { o.s[i] = 0; return; }
        const p = ((a - 1000) / 46 + t * .32) % 1, x0 = NODE_X[k];
        o.x[i] = x0 * (1 - p); o.y[i] = 5.7 + sin(p * PI) * 1.9 - p * 2.5; o.z[i] = -2 + p * 5.1;
        o.s[i] = f.s[i] * smooth(0, .08, p) * smooth(1, .9, p) * (1 + env.levels[2] * .8);
      } else if (a >= 100) {
        const k = floor(a / 100) - 1;
        if (env.dead[k]) {
          const h1 = hash(i, 1), h2 = hash(i, 2), r = sqrt(h1) * 2;
          o.x[i] = NODE_X[k] + cos(h2 * TAU) * r; o.z[i] = -1.9 + sin(h2 * TAU) * r * .8;
          o.y[i] = f.s[i] * .5 + (1 - r / 2) * hash(i, 3) * 1.15;
          o.r[i] *= .45; o.g[i] *= .4; o.b[i] *= .45;
        } else if (a % 100) {
          const on = k === env.node ? .5 + .5 * sin(t * 11 + a * 2.4) : .16;
          o.r[i] *= on; o.g[i] = o.g[i] * on + .02; o.b[i] *= on;
          if (k === env.node) o.z[i] += .1;
        }
      } else if (a === 2) o.z[i] += env.levels[1] * .35;
    },
  };

  /* ---------------------------------------------------------------- Archive: one cube per project */
  const CATS = { bot: 0x7c88ff, lib: C.yellow, tool: 0xff80b5, web: 0x5fe0ae };
  const pile = (m) => {
    const layers = m > 14 ? [[4, 3], [3, 2], [2, 2], [1, 1]] : m > 7 ? [[3, 3], [2, 2], [1, 1]] : m > 5 ? [[3, 2], [1, 1]] : m > 1 ? [[2, 2], [1, 1]] : [[1, 1]];
    const slots = [];
    layers.forEach(([a, b], y) => { for (let k = 0; k < b; k++) for (let i = 0; i < a; i++) slots.push([(i - (a - 1) / 2) * 2, y * 1.78 + .85, (k - (b - 1) / 2) * 2]); });
    return slots;
  };
  shapes.crates = {
    view: { w: 9.6, h: 8.6, yaw: -.5, pitch: .24 },
    build(n) {
      const count = ARCHIVE.length; let k = 9;
      while (k > 2 && (k ** 3 - (k - 2) ** 3) * count > n) k--;
      const e = 1.62, u = e / k, slots = pile(count), out = [];
      ARCHIVE.forEach((p, j) => {
        for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) for (let c = 0; c < k; c++) {
          const rim = [a, b, c].filter((v) => v === 0 || v === k - 1).length;
          if (!rim) continue;
          const s = slots[j];
          out.push({ x: s[0] + (a - (k - 1) / 2) * u, y: s[1] + (b - (k - 1) / 2) * u, z: s[2] + (c - (k - 1) / 2) * u, s: u, c: rim > 1 ? CATS[p.cat] : [CATS[p.cat], .82], a: j });
        }
      });
      this.slots = slots;
      return out;
    },
    prepare(env) {
      // where every cube should be right now, given the filter and the hovered row
      const order = ARCHIVE.map((p, j) => j).filter((j) => env.filter === 'all' || ARCHIVE[j].cat === env.filter);
      const slots = pile(order.length);
      this.now = ARCHIVE.map((p, j) => { const k = order.indexOf(j); return k < 0 ? null : slots[k]; });
    },
    animate(o, t, f, i, env) {
      const j = f.a[i], home = this.slots[j], to = this.now[j];
      if (!to) { o.y[i] = -.6; o.s[i] = 0; return; }
      const dx = f.x[i] - home[0], dy = f.y[i] - home[1], dz = f.z[i] - home[2];
      if (env.hover === j) {
        const a = t * 1.4, k = 1.75;
        o.x[i] = (dx * cos(a) - dz * sin(a)) * k; o.z[i] = 4.6 + (dx * sin(a) + dz * cos(a)) * k; o.y[i] = 4.4 + dy * k + sin(t * 3) * .12;
        o.s[i] = f.s[i] * 1.5;
      } else { o.x[i] = to[0] + dx; o.y[i] = to[1] + dy; o.z[i] = to[2] + dz; }
    },
  };

  /* ---------------------------------------------------------------- Commissions: the robot, in stages */
  const robot = (u) => [
    ...vox([-1.95, 1.95, 4.1, 7.1, -1.4, 1.5], u, (x, y, z) => {
      const X = abs(x), cut = X + abs(y - 5.6) > 2.95;
      if (X > 1.75 || cut) return X > 1.65 && abs(y - 5.5) < .55 && abs(z) < .55 ? [C.yellow, 1] : undefined;
      if (z > 1.28) {
        const dx = X - .72, dy = y - 5.72;
        if (hypot(dx, dy * .8) < .3) return [C.mint, 3];
        if ((y > 4.66 && y < 4.92 && X < .5) || (y > 4.82 && y < 5.1 && X > .42 && X < .72)) return [C.mint, 1];
        return X < 1.42 && abs(y - 5.55) < 1.05 ? [C.ink, 1] : undefined;
      }
      return [C.blurple, 1];
    }),
    ...vox([-.5, .5, 7.1, 8.3, -.5, .5], u, (x, y, z) => hypot(x, z) < .16 ? [C.ink, 1] : hypot(x, y - 7.95, z) < .4 ? [C.pink, 1] : undefined),
    ...vox([-1.45, 1.45, 1.5, 4.1, -.95, 1.1], u, (x, y, z) => {
      if (y > 3.85) return abs(x) < .6 && abs(z) < .5 ? C.ink : undefined;
      if (z > .9) return hypot(x, y - 2.8) < .5 ? [C.pink, 4] : undefined;
      return y < 1.85 ? C.ink : 0x6f7bff;
    }),
    ...vox([-2.35, -1.5, 1.4, 3.7, -.45, .45], u, (x, y) => y < 1.95 ? C.yellow : C.blurple),
    ...vox([1.5, 2.35, 1.4, 3.7, -.45, .45], u, (x, y) => [y < 1.95 ? C.yellow : C.blurple, 2]),
    ...vox([-1.2, 1.2, 0, 1.5, -.7, 1.1], u, (x, y, z) => abs(x) < .25 ? undefined : y < .5 ? C.yellow : z < .6 ? C.ink : undefined),
  ];
  const wave = (o, t, f, i, amt) => {
    const dy = f.y[i] - 3.5, dx = f.x[i] - 1.9, a = amt * (2.5 + .35 * sin(t * 7));
    o.x[i] = 1.9 + dx * cos(a) - dy * sin(a); o.y[i] = 3.5 + dx * sin(a) + dy * cos(a);
  };
  const alive = (o, t, f, i) => {
    const a = f.a[i];
    if (a === 1 || a === 3) o.y[i] += sin(t * 2.2) * .07;
    if (a === 3 && (t % 4) < .14) o.s[i] = 0;
    if (a === 4) { const k = .7 + .3 * sin(t * 4); o.r[i] *= k; o.g[i] *= k; o.b[i] *= k; }
  };
  shapes.bot = { family: 'bot', view: { w: 6.6, h: 8.6, yaw: .42, pitch: .1 }, build: (n) => fit(n, .165, robot), animate: alive };
  shapes['bot-half'] = {
    family: 'bot', view: { w: 7.4, h: 9, yaw: .5, pitch: .12 }, build: (n) => fit(n, .165, robot),
    animate(o, t, f, i) {
      const level = 4.2 + sin(t * .9) * 1.6, over = f.y[i] - level;
      if (over < 0) return;
      const h = hash(i, 5), up = over + h * 1.2;
      o.y[i] = f.y[i] + up * .55 + sin(t * 1.5 + h * 9) * .12; o.x[i] = f.x[i] * (1 + min(over, 2) * .28); o.z[i] = f.z[i] * (1 + min(over, 2) * .28);
      o.s[i] = f.s[i] * (.42 + .2 * h);
    },
  };
  shapes['bot-wave'] = {
    family: 'bot', view: { w: 7.6, h: 9, yaw: .3, pitch: .08 }, build: (n) => fit(n, .165, robot),
    animate(o, t, f, i) { const hop = abs(sin(t * 3)) * .3; if (f.a[i] === 2) wave(o, t, f, i, 1); alive(o, t, f, i); o.y[i] += hop; },
  };

  shapes.bubble = {
    view: { w: 8, h: 6.6, yaw: .36, pitch: .06 },
    build: (n) => fit(n, .19, (u) => [
      ...vox([-3.7, 3.7, 1.7, 6.3, -.65, .65], u, (x, y) => {
        const dx = max(0, abs(x) - 2.8), dy = max(0, abs(y - 4) - 1.4);
        return hypot(dx, dy) < .9 ? C.blurple : undefined;
      }),
      ...vox([1.1, 3, .4, 1.75, -.5, .5], u, (x, y) => x > 1.2 && x < 1.3 + (y - .3) * 1.15 ? C.blurple : undefined),
      ...[-1.7, 0, 1.7].flatMap((cx, k) => vox([cx - .55, cx + .55, 3.45, 4.55, .5, 1.25], u, (x, y, z) => hypot(x - cx, y - 4) < .54 ? [C.white, k + 1] : undefined)),
    ]),
    animate(o, t, f, i) { if (f.a[i]) o.y[i] += max(0, sin(t * 5 - f.a[i] * .9)) * .55; o.y[i] += sin(t * 1.6) * .1; },
  };

  shapes.tag = {
    view: { w: 8.8, h: 7, yaw: .34, pitch: .06 },
    build: (n) => fit(n, .17, (u) => vox([-4, 4, .9, 6.1, -.55, .75], u, (x, y, z) => {
      const Y = y - 3.5, nose = -4 + abs(Y) * .85;
      if (abs(Y) > 2.5 || x < nose || hypot(x + 2.55, Y) < .48) return;
      if (hypot(x + 2.55, Y) < .85) return z < .55 ? C.white : undefined;
      const X = x - .6;                                             // the peso sign
      const stem = X > -.95 && X < -.35 && abs(Y) < 1.75;
      const bowl = Y > -.25 && Y < 1.75 && X > -.95 && hypot(max(0, X - .2), Y - .75) < 1 && !(X > -.35 && hypot(max(0, X - .2), Y - .75) < .48);
      const bars = X > -1.6 && X < 1.75 && (abs(Y - 1.02) < .13 || abs(Y - .42) < .13);
      if (stem || bowl || bars) return z > .3 ? C.ink : C.yellow;
      return z < .5 ? C.yellow : undefined;
    })),
    animate(o, t, f, i) { const a = sin(t * 1.7) * .09, dx = f.x[i] + 2.55, dy = f.y[i] - 3.5; o.x[i] = -2.55 + dx * cos(a) - dy * sin(a); o.y[i] = 3.5 + dx * sin(a) + dy * cos(a); },
  };

  /* ---------------------------------------------------------------- Mt. Apo */
  const ridge = (x, z) => {
    let h = 5.3 * exp(-(((x + .2) / 3) ** 2 + (z / 2.7) ** 2)) + 2.3 * exp(-(((x - 2.7) / 1.8) ** 2 + ((z + .4) / 2) ** 2)) + 2 * exp(-(((x + 3.4) / 1.9) ** 2 + ((z - .3) / 1.9) ** 2));
    h += (abs(sin(x * 2.1 + z * 1.2)) * .55 + abs(sin(x * 1.3 - z * 2.6)) * .4 - .4) * smooth(.3, 2, h);
    return h + .35;
  };
  shapes.apo = {
    view: { w: 14, h: 8.6, yaw: -.3, pitch: .2 },
    build: (n) => fit(n, .21, (u) => [
      ...vox([-6.6, 6.6, 0, 6.6, -3.6, 3.6], u, (x, y, z) => {
        if ((abs(x) / 6.6) ** 4 + (abs(z) / 3.6) ** 4 > 1) return;
        const h = ridge(x, z), n1 = hash(round(x / u), round(z / u)), tree = h < 3 && n1 > .86 ? u * 1.6 : 0;
        if (y > h + tree) return;
        if (tree && y > h) return 0x1d7d4a;
        if (h > 4.7 + n1 * .5) return n1 > .5 ? 0xf5ead2 : 0xe0cfae;
        if (h > 3.4 + n1 * .6) return n1 > .5 ? 0xa98c68 : 0x8f7352;
        return y < u && h < .7 ? 0xffd76a : n1 > .6 ? 0x5cc46f : n1 > .25 ? 0x46b061 : 0x379c56;
      }),
      ...vox([2.3, 5.5, 5.3, 8.5, -4.6, -3.8], u, (x, y) => hypot(x - 3.9, y - 6.9) < 1.5 ? [C.yellow, 1] : undefined),
      ...[[-3.6, 5.5, 1.4, 1.2], [3.4, 4.5, 2, .95], [.6, 3.1, 3.5, .8]].flatMap(([cx, cy, cz, k], j) => vox([cx - 2 * k, cx + 2 * k, cy - .7 * k, cy + .8 * k, cz - .7 * k, cz + .7 * k], u, (x, y, z) => {
        const X = (x - cx) / k, Y = (y - cy) / k, Z = (z - cz) / k;
        return Y > -.35 && (ball(X, Y, Z, 0, 0, 0, .95, .75, .7) || ball(X, Y, Z, -.95, -.15, 0, .8, .45, .55) || ball(X, Y, Z, 1, -.12, 0, .85, .5, .55)) ? [C.white, 2 + j] : undefined;
      })),
    ]),
    animate(o, t, f, i) { const a = f.a[i]; if (a === 1) o.y[i] += sin(t * .6) * .14; else if (a) o.x[i] += sin(t * .35 + a * 2) * .8; },
  };

  /* ---------------------------------------------------------------- Philippine eagle */
  shapes.eagle = {
    view: { w: 13.6, h: 8.4, yaw: -.5, pitch: .16, lift: .3 },
    build: (n) => fit(n, .16, (u) => [
      ...vox([-1.1, 1.1, 2.9, 5.2, -2.6, 2.4], u, (x, y, z) => {
        const k = 1 - ((z + .1) / 2.5) ** 2; if (k < 0) return;
        const r = sqrt(k); if (hypot(x / .98, (y - 4 - z * .12) / 1) > r) return;
        return y < 4 + z * .1 ? 0xfff0d6 : hash(round(x / u), round(z / u)) > .75 ? 0x8a5a36 : 0x6d4327;
      }),
      ...vox([-1.36, 1.36, 3.6, 7.2, .6, 4.9], u, (x, y, z) => {
        const X = abs(x), out = z - 3.2;
        // deep hooked beak
        if (out > .2 && out < 1.25 && X < .42 - out * .16 && y < 5 - out * out * .2 && y > (out > .85 ? 4.02 : 4.5)) return out > .8 ? 0x39435a : 0x6d7c99;
        if (ball(x, y, z, 0, 4.95, 2.5, 1.14, 1.1, 1.12)) {
          const eye = hypot(X - .72, y - 5.2);
          if (z > 2.8 && X > .22 && X < 1.1 && abs(y - 5.3 - X * .28) < .13) return 0x5a3520;      // brow
          if (z > 2.9 && eye < .19) return [C.ink, 9];
          if (z > 2.9 && eye < .4) return 0xbfe6ff;
          return 0xfbe9c8;
        }
        // shaggy crest: separate feathers fanned back over the head
        const back = 2.75 - z, blade = round((x + 1.36) / (u * 2)), tall = 6.55 + hash(blade, 4) * .7 - abs(back - .7) * .45 - X * .3;
        if (back > 0 && back < 1.75 && X < 1.05 && y > 5.3 && y < tall && hash(blade, floor(back / (u * 2.2)), 2) > .28) return y > tall - .5 ? 0x7a4a2b : 0xe2bd86;
      }),
      ...[-1, 1].flatMap((sd) => vox(sd < 0 ? [-7, -.6, 3.9, 4.75, -2.3, 1.7] : [.6, 7, 3.9, 4.75, -2.3, 1.7], u, (x, y, z) => {
        const X = abs(x), k = (X - .6) / 6.4;
        const lead = 1.55 - k * k * 1.2, trail = -2.15 + k * 1.1 + (k > .5 ? (floor((z + 5) / (u * 2)) % 2 ? 0 : (k - .5) * .6) : 0);
        if (z > lead || z < trail) return;
        if (k > .72 && floor((z + 5) / (u * 1.5)) % 3 === 0) return;      // finger feathers
        const mid = 4.4; if (abs(y - mid) > (k < .3 ? .22 : .12)) return;
        return [y < mid ? (z < trail + .55 ? 0xc9a273 : 0xfff0d6) : z < trail + .6 ? 0x4e2f1b : hash(round(x / u), round(z / u)) > .72 ? 0x8a5a36 : 0x6d4327, 1];
      })),
      ...vox([-1.7, 1.7, 3.5, 4, -5, -2], u, (x, y, z) => {
        const k = (-2 - z) / 3; if (abs(x) > .5 + k * 1.1 || abs(y - 3.72) > .13) return;
        return floor(k * 5) % 2 ? 0x4e2f1b : 0xa37748;
      }),
      ...[-.45, .45].flatMap((cx) => vox([cx - .2, cx + .2, 2.3, 3.2, -.3, .5], u, (x, y, z) => y < 2.6 || z < .2 ? C.yellow : undefined)),
    ]),
    animate(o, t, f, i) {
      const beat = sin(t * 2.6), lift = sin(t * 2.6 - 1.2) * .28;
      if (f.a[i] === 1) {
        const X = abs(f.x[i]), k = max(0, X - .7), lag = sin(t * 2.6 - k * .22);
        o.y[i] = f.y[i] + lag * k * .42 + k * .1; o.x[i] = f.x[i] * (1 - abs(lag) * k * .016); o.z[i] = f.z[i] - k * .05 * beat;
      }
      if (f.a[i] === 9 && (t % 3) < .12) o.s[i] = 0;
      o.y[i] -= lift;
    },
  };

  /* ---------------------------------------------------------------- GitHub activity as a city, one building per month */
  const OWNER = { Enyzelle: 0x8d97ff, 'ryxu-xo': 0xff80b5, NeuzGG: C.yellow };
  const monthTag = (key) => { const [y, m] = key.split('-').map(Number); return (y - 2024) * 12 + m; };      // 1 to 36
  shapes.city = {
    view: { w: 14.6, h: 8.2, yaw: -.5, pitch: .34 }, monthTag,
    build: (n) => fit(n, .2, (u) => {
      const out = [], rows = 3;
      for (let y = 0; y < rows; y++) for (let m = 0; m < 12; m++) {
        const cx = (m - 5.5) * 1.16, cz = (y - 1) * 2.7, tag = y * 12 + m + 1, who = CITY[`${2024 + y}-${String(m + 1).padStart(2, '0')}`] || {};
        out.push(...vox([cx - .55, cx + .55, 0, .2, cz - .75, cz + .75], u, () => 0x1b6b50));
        let base = .2;
        for (const [name, count] of Object.entries(who)) {
          const h = max(u, count * .062), b0 = base; base += h;
          out.push(...vox([cx - .46, cx + .46, b0, b0 + h, cz - .62, cz + .62], u, (x, yy, z) => {
            const lit = h > 1 && z > cz + .62 - u * 1.2 && floor((yy - b0) / u) % 2 === 1 && yy < b0 + h - u && floor((x - cx + .46) / u) % 2 === 1;
            return [lit ? (hash(x, yy, tag) > .35 ? 0xfff3c2 : 0x2a1233) : OWNER[name], tag];
          }));
        }
      }
      return out;
    }),
    animate(o, t, f, i, env) { if (f.a[i] && f.a[i] === env.month) { o.y[i] = f.y[i] * 1.12 + .45 + sin(t * 5) * .12; o.r[i] = min(1, f.r[i] * 1.35 + .1); o.g[i] = min(1, f.g[i] * 1.35 + .1); o.b[i] = min(1, f.b[i] * 1.35 + .1); } },
  };

  /* ---------------------------------------------------------------- The stacking game, see game.js */
  shapes.stack = {
    family: 'stack', still: true, view: { w: 11.6, h: 5.4, yaw: .785, pitch: .5, fixed: true },
    build(n) {
      const [g, L] = Game.plan(n), u = 4.8 / g, out = [];
      for (let i = 0; i < g * g * L; i++) out.push({ x: 0, y: .3, z: 0, s: u, c: C.pink, a: i });
      return out;
    },
    prepare: (env, dt, n) => Game.prepare(env, dt, n),
    animate: (o, t, f, i) => Game.animate(o, t, f, i),
  };

  /* ---------------------------------------------------------------- Discord */
  shapes.discord = {
    view: { w: 9.4, h: 8, yaw: -.34, pitch: .08 },
    build(n) {
      const path = new Path2D(document.querySelector('#i-discord path').getAttribute('d'));
      const g = document.createElement('canvas').getContext('2d'), k = .36;
      return fit(n, .17, (u) => vox([-4.4, 4.4, .5, 7.6, -.8, .8], u, (x, y) => g.isPointInPath(path, x / k + 12.02, 12 - (y - 4.1) / k) ? C.white : undefined));
    },
    animate(o, t, f, i) {
      const w = sin(t * 1.8 + f.x[i] * .55) * .16; o.z[i] = f.z[i] + w; o.y[i] = f.y[i] + sin(t * 1.3) * .12;
    },
  };

  return Object.assign(shapes, { BARS });
})();
