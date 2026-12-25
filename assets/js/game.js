/* ==========================================================================
   Break time: a block stacker, drawn with the same blocks as everything else.

   Each layer is a grid of single blocks. When a layer lands off-centre, the
   blocks past the edge really do come loose and fall. main.js handles the
   buttons and score, stage.js draws whatever animate() says.
   ========================================================================== */

const Game = (() => {
  const SIZE = 4.8, { cos, floor, max, min, round, abs } = Math;
  let g = 0, L = 0, u = 1, slots = [], cur = null, top = null, clock = 0, since = 0, streak = 0, running = false, falling = false, level = 0;
  let audio, onEnd = () => {}, onScore = () => {};

  const plan = (n) => n > 5000 ? [12, 47] : n > 3000 ? [10, 42] : [7, 34];
  /* pink to teal and back, so it never blends into the orange background */
  const tint = (lv) => { const k = (lv * 15) % 320, c = new THREE.Color().setHSL((335 - (k > 160 ? 320 - k : k)) / 360, .86, .6, THREE.SRGBColorSpace); return [c.r, c.g, c.b]; };
  const slab = (lv, ox, oz, w, d) => ({ lv, ox, oz, w, d, x0: ox, x1: ox + w, z0: oz, z1: oz + d, off: 0, axis: 0, cut: -9, rgb: tint(lv) });
  const put = (s) => { slots[s.lv % L] = s; return s; };

  function tone(freq, dur = .16, type = 'triangle', vol = .16) {
    if (!audio) return; const t = audio.currentTime, o = audio.createOscillator(), a = audio.createGain();
    o.type = type; o.frequency.value = freq; a.gain.setValueAtTime(vol, t); a.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(a); a.connect(audio.destination); o.start(t); o.stop(t + dur);
  }

  /* before the first game: a small crooked tower, so you can see what this is */
  function idle() {
    slots = []; cur = null; level = 0; let x = 0, z = 0, w = g, d = g;
    for (let i = 0; i < 9; i++) { top = put(slab(i, x, z, w, d)); if (i % 3 === 1 && w > 4) { x++; w--; } if (i % 3 === 2 && d > 4) { d--; } }
  }
  function sync(n) { const [a, b] = plan(n); if (a === g && b === L) return; g = a; L = b; u = SIZE / g; const was = running, score = level - 1; running = false; idle(); if (was) onEnd(score); }

  function next() {
    level++; const s = slab(level, top.x0, top.z0, top.x1 - top.x0, top.z1 - top.z0);
    s.axis = level % 2 ? 'x' : 'z'; s.off = SIZE * 1.25; since = 0; cur = put(s);
  }
  function start() {
    if (falling) return;
    try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* no sound, still playable */ }
    slots = []; level = 0; streak = 0; top = put(slab(0, 0, 0, g, g)); running = true; onScore(0); next(); tone(330);
  }

  function drop() {
    if (!running || !cur) return;
    const x = cur.axis === 'x', k = round(cur.off / u), side = Math.sign(cur.off) || 1, [o, a, b] = x ? ['ox', 'x0', 'x1'] : ['oz', 'z0', 'z1'];
    cur[o] += k; const lo = max(top[a], cur[o]), hi = min(top[b], cur[o] + (x ? cur.w : cur.d));
    cur.off = 0; cur.cut = clock; const mine = cur.lv % L;
    if (hi <= lo) {                                       // missed completely
      cur[a] = 0; cur[b] = 0; running = false; const score = level - 1; cur = null; shed(mine, x, side); tone(110, .5, 'sawtooth', .08);
      falling = true; setTimeout(() => { falling = false; Stage.boom(.5); onEnd(score); }, 380);
      return;
    }
    cur[a] = lo; cur[b] = hi;
    if (k === 0) { streak++; tone(440 * 2 ** (min(streak, 12) / 12), .3); } else { streak = 0; tone(196, .12); shed(mine, x, side); }
    top = cur; onScore(level, k === 0 ? streak : 0); next();
  }
  /* loosen the blocks of a layer that no longer sit on anything */
  function shed(slot, x, side) {
    const s = slots[slot];
    Stage.knock((idx) => {
      if (floor(idx / (g * g)) !== slot || inside(s, idx)) return null;
      const c = idx % (g * g); if (c % g >= s.w || floor(c / g) >= s.d) return null;
      const push = side * (3 + Math.random() * 3); return [x ? push : 0, 1.5 + Math.random() * 2, x ? 0 : push, 1.1];
    });
  }
  const inside = (s, idx) => { const c = idx % (g * g), X = s.ox + c % g, Z = s.oz + floor(c / g); return X >= s.x0 && X < s.x1 && Z >= s.z0 && Z < s.z1; };

  return {
    plan, start, drop,
    get running() { return running; },
    get falling() { return falling; },                      // just missed, score not saved yet
    on(score, end) { onScore = score; onEnd = end; },
    /* called every step while the game is on screen, so it pauses when you scroll away */
    prepare(env, dt, n) {
      sync(n); clock += dt; since += dt;
      if (cur) cur.off = SIZE * 1.25 * cos(since * min(3.3, 1.7 + level * .045));
      env.lift = max(0, level - 8) * u;
    },
    animate(o, t, f, i) {
      if (!f.s[i]) { o.s[i] = 0; return; }
      const idx = f.a[i], c = idx % (g * g), s = slots[floor(idx / (g * g))], cx = c % g, cz = floor(c / g);
      if (!s || cx >= s.w || cz >= s.d) { o.s[i] = 0; o.x[i] = o.z[i] = 0; o.y[i] = .3; return; }
      const kept = inside(s, idx), moving = s === cur;
      o.x[i] = (s.ox + cx - g / 2 + .5) * u + (moving && s.axis === 'x' ? s.off : 0);
      o.z[i] = (s.oz + cz - g / 2 + .5) * u + (moving && s.axis === 'z' ? s.off : 0);
      o.y[i] = kept ? (s.lv + .5) * u : .2; o.s[i] = kept || clock - s.cut < 1 ? u * .96 : 0;
      const k = clock - s.cut < .25 && kept ? 1 + (1 - (clock - s.cut) / .25) * .5 : .93 + ((cx + cz) % 2) * .09;
      o.r[i] = s.rgb[0] * k; o.g[i] = s.rgb[1] * k; o.b[i] = s.rgb[2] * k;
      if (moving) o.hard = true;                            // follow exactly, no spring lag
    },
  };
})();
