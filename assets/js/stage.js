/* ==========================================================================
   Stage: one set of blocks, simulated on the CPU and drawn in one call.

   Every block is a small spring chasing its spot in the current sculpture.
   Changing sculpture just moves the spots, so blocks fly there with real
   momentum. The pointer pushes them, a click knocks them loose.
   ========================================================================== */

const Stage = (() => {
  const TIERS = {
    high:   { n: 6900, dpr: 1.75, shadow: 2048, env: true },
    mid:    { n: 4200, dpr: 1.35, shadow: 1024, env: true },
    potato: { n: 1700, dpr: 1, shadow: 0, env: false },
  };
  const MAX = TIERS.high.n;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const { sin, cos, min, max, sqrt, abs, PI } = Math;

  let renderer, scene, camera, group, mesh, back, floorMesh, sun, hemi, screen, geo, envMap;
  let tier = 'high', n = MAX, W = 1, H = 1, time = 0, running = false, last = 0, narrow = false;
  let form = null, formName = '', cache = {}, view = null;
  let grounds = [];

  /* per-block state */
  const F = (k) => new Float32Array(MAX * k);
  const px = F(1), py = F(1), pz = F(1), ps = F(1), vx = F(1), vy = F(1), vz = F(1);
  const hx = F(1), hy = F(1), hz = F(1), hs = F(1);                   // spots in the previous sculpture
  const cr = F(1), cg = F(1), cb = F(1), when = F(1), stiff = F(1), loose = F(1), tint = F(1);
  const A = F(4), B = F(4), AX = F(3);                                  // sent to the GPU
  const o = { x: F(1), y: F(1), z: F(1), s: F(1), r: F(1), g: F(1), b: F(1) };  // this frame's targets

  const env = { levels: new Float32Array(SHAPES.BARS), playing: false, node: 0, dead: [false, false, false], filter: 'all', hover: -1, month: 0, lift: 0 };
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, on: false, force: 0 };
  const cam = { yaw: 0, pitch: .1, dist: 30, x: 0, y: 0, ty: 3, kick: 0 };

  /* ---------- block geometry: a cube with chamfered edges, 44 triangles ---------- */
  function blockGeometry(b = .085) {
    const pos = [], nor = [], h = .5, q = h - b;
    const V = THREE.Vector3;
    const tri = (a, c, d) => {
      const N = new V().subVectors(c, a).cross(new V().subVectors(d, a)).normalize();
      if (N.dot(a) < 0) { [c, d] = [d, c]; N.negate(); }
      [a, c, d].forEach((p) => { pos.push(p.x, p.y, p.z); nor.push(N.x, N.y, N.z); });
    };
    const quad = (a, c, d, e) => { tri(a, c, d); tri(a, d, e); };
    const at = (axis, s, u, v) => { const p = [0, 0, 0]; p[axis] = s; p[(axis + 1) % 3] = u; p[(axis + 2) % 3] = v; return new V(...p); };
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      quad(at(ax, s * h, -q, -q), at(ax, s * h, q, -q), at(ax, s * h, q, q), at(ax, s * h, -q, q));
      for (const t of [-1, 1]) quad(at(ax, s * h, t * q, -q), at(ax, s * h, t * q, q), at(ax, s * q, t * h, q), at(ax, s * q, t * h, -q));
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(new V(x * h, y * q, z * q), new V(x * q, y * h, z * q), new V(x * q, y * q, z * h));
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
    return g;
  }

  const HEAD = `attribute vec4 aPos; attribute vec4 aCol; attribute vec3 aAxis; varying vec3 vTint;
    vec3 spin(vec3 v, vec3 k, float a){ float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1. - c); }\n`;
  const instanced = (mat, lit) => {
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = HEAD + sh.vertexShader
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = spin(normal, aAxis, aCol.a);')
        .replace('#include <begin_vertex>', 'vec3 transformed = spin(position * aPos.w, aAxis, aCol.a) + aPos.xyz; vTint = aCol.rgb;');
      if (lit) sh.fragmentShader = 'varying vec3 vTint;\n' + sh.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= vTint;');
    };
    return mat;
  };

  /* ---------- the ground colour, with a blocky dissolve where two chapters meet ---------- */
  const backMaterial = () => new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    uniforms: { a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, edge: { value: 0 }, tile: { value: 60 }, t: { value: 0 } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform vec3 a, b; uniform float edge, tile;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec2 c = floor(gl_FragCoord.xy / tile), l = abs(fract(gl_FragCoord.xy / tile) - .5);
        float y = (c.y + .5) * tile, f = clamp((edge - y - h(c) * tile * 2.4) / (tile * 1.3), 0., 1.);
        gl_FragColor = vec4(mix(a, b, step(.001, f) * step(max(l.x, l.y), f * .5 + step(.999, f))), 1.);
      }`,
  });

  /* ---------- sculptures ---------- */
  const lin = new THREE.Color();
  function prepared(name) {
    const key = name + '/' + tier;
    if (cache[key]) return cache[key];
    const def = SHAPES[name], blocks = def.build(n).slice(0, n), m = blocks.length;
    // Families (the four windows, the robot stages) share one order so parts move as units.
    let order = blocks.map((_, i) => i);
    if (!def.family) {
      const rank = blocks.map((b) => b.x + b.y * .45 + SHAPES_RND(b) * 1.6);
      order.sort((i, j) => rank[i] - rank[j]);
    }
    const f = { def, count: m, a: new Int16Array(n) };
    'x y z s r g b'.split(' ').forEach((k) => { f[k] = new Float32Array(n); });
    for (let i = 0; i < n; i++) {
      // spare blocks hide inside the sculpture at size 0, ready to pop out later
      const src = Math.floor(i * m / n), spare = i > 0 && Math.floor((i - 1) * m / n) === src;
      const b = blocks[order[src]], c = Array.isArray(b.c) ? b.c[0] : b.c, dim = Array.isArray(b.c) ? b.c[1] : 1;
      lin.setHex(c); const j = dim * (.94 + SHAPES_RND(b) * .12);
      f.x[i] = b.x; f.y[i] = b.y; f.z[i] = b.z; f.s[i] = spare ? 0 : b.s * .97; f.a[i] = b.a;
      f.r[i] = lin.r * j; f.g[i] = lin.g * j; f.b[i] = lin.b * j;
    }
    return (cache[key] = f);
  }
  /* Work out the coming sculptures while the page is idle, so scrolling never waits for one. */
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 60));
  function prebuild() {
    const next = Object.keys(SHAPES).find((k) => SHAPES[k].build && !/^neuz/.test(k) && !cache[k + '/' + tier]);
    if (next) idle(() => { prepared(next); prebuild(); }, { timeout: 900 });
  }
  const SHAPES_RND = (b) => { const s = sin(b.x * 91.7 + b.y * 47.3 + b.z * 153.1) * 43758.5453; return s - Math.floor(s); };

  function setForm(name) {
    if (name === 'neuz' && narrow) name = 'neuz-tall';
    if (name === formName || !renderer) return;
    const first = !form;
    for (let i = 0; i < n; i++) { hx[i] = o.x[i]; hy[i] = o.y[i]; hz[i] = o.z[i]; hs[i] = o.s[i]; }
    const sameFamily = form && form.def.family && form.def.family === SHAPES[name].family;
    form = prepared(name); formName = name; view = form.def.view;
    for (let i = 0; i < n; i++) {
      if (first) {
        // opening: everything rains in, lowest rows first
        const r = Math.random();
        px[i] = hx[i] = form.x[i] + (Math.random() - .5) * 3; pz[i] = hz[i] = form.z[i] + (Math.random() - .5) * 5;
        py[i] = hy[i] = 13 + r * 16; hs[i] = ps[i] = form.s[i];
        when[i] = time + .15 + form.y[i] * .13 + r * .35 + abs(form.x[i]) * .03;
        cr[i] = form.r[i]; cg[i] = form.g[i]; cb[i] = form.b[i];
      } else when[i] = time + (sameFamily ? Math.random() * .12 : (i / n) * .5 + Math.random() * .22);
      if (calm) { when[i] = 0; }
    }
    if (calm) for (let i = 0; i < n; i++) { px[i] = form.x[i]; py[i] = form.y[i]; pz[i] = form.z[i]; ps[i] = form.s[i]; }
    screen.userData.at = time + 1.05;
  }

  /* ---------- pointer ---------- */
  const ray = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 1 };
  const rc = () => (rc.r ||= new THREE.Raycaster()), v2 = new THREE.Vector2(), inv = new THREE.Matrix4();
  function castRay(x, y) {
    v2.set(x / W * 2 - 1, 1 - y / H * 2); rc().setFromCamera(v2, camera);
    inv.copy(group.matrixWorld).invert(); const r = rc.r.ray.clone().applyMatrix4(inv);
    ray.ox = r.origin.x; ray.oy = r.origin.y; ray.oz = r.origin.z; ray.dx = r.direction.x; ray.dy = r.direction.y; ray.dz = r.direction.z;
  }
  function smash(x, y, power = 1) {
    if (!renderer || calm) return false;
    castRay(x, y);
    // nearest block under the pointer decides where the hit lands
    let best = 1e9, hit = -1;
    for (let i = 0; i < n; i++) {
      if (ps[i] < .05) continue;
      const ax = px[i] - ray.ox, ay = py[i] - ray.oy, az = pz[i] - ray.oz, k = ax * ray.dx + ay * ray.dy + az * ray.dz;
      const d = (ax - k * ray.dx) ** 2 + (ay - k * ray.dy) ** 2 + (az - k * ray.dz) ** 2;
      if (d < .3 && k < best) { best = k; hit = i; }
    }
    if (hit < 0) return false;
    const X = px[hit], Y = py[hit], Z = pz[hit] + .6, R = 3.4 * sqrt(power);
    for (let i = 0; i < n; i++) {
      const ax = px[i] - X, ay = py[i] - Y, az = pz[i] - Z, d = sqrt(ax * ax + ay * ay + az * az) + .001;
      if (d > R) continue;
      const k = (1 - d / R) * 17 * power * (.5 + Math.random());
      vx[i] += ax / d * k + (Math.random() - .5) * 5; vy[i] += ay / d * k + 5 * Math.random() * power; vz[i] += az / d * k * .7 + Math.random() * 5;
      loose[i] = .75 + (1 - d / R) * 1.1 + Math.random() * .5;
    }
    cam.kick = .5 * power;
    return true;
  }
  function burst(cx, r, power) {           // used when a node dies
    for (let i = 0; i < n; i++) if (abs(px[i] - cx) < r && ps[i] > .05 && form.a[i] >= 100 && form.a[i] < 1000) {
      vx[i] += (px[i] - cx) * power * 2 + (Math.random() - .5) * 7; vy[i] += Math.random() * power * 4; vz[i] += Math.random() * power * 3; loose[i] = .25 + Math.random() * .4;
    }
    cam.kick = .35;
  }

  /* used by the game: ask about every block by its tag, push the ones that get an answer */
  function knock(ask) {
    if (!form || calm) return;
    for (let i = 0; i < n; i++) { if (!form.s[i]) continue; const v = ask(form.a[i]); if (v) { vx[i] = v[0]; vy[i] = v[1]; vz[i] = v[2]; loose[i] = v[3]; } }
  }
  /* everything goes */
  function boom(power = 1) {
    if (!form || calm) return;
    const cy = view.h * .3 + env.lift;
    for (let i = 0; i < n; i++) {
      if (ps[i] < .05) continue; const a = Math.random() * PI * 2, r = (6 + Math.random() * 16) * power;
      vx[i] += px[i] * 2.4 * power + cos(a) * r * .6; vy[i] += (py[i] - cy) * 1.6 * power + (5 + Math.random() * 13) * power; vz[i] += pz[i] * 2 * power + sin(a) * r * .6; loose[i] = .9 + Math.random() * 1.1 * power;
    }
    cam.kick = .9 * power;
  }

  /* ---------- simulation ---------- */
  function simulate(dt) {
    const f = form, def = f.def, moves = !!def.animate;
    env.lift = 0; if (def.prepare) def.prepare(env, dt, n);
    env.playing = Beat.playing; Beat.levels(env.levels, time);
    const push = pointer.on && !calm && !def.still; if (push) castRay(pointer.x, pointer.y);
    const R = 1.7, force = 60 + pointer.force * 130, mix = 1 - Math.exp(-dt * 7), grow = 1 - Math.exp(-dt * 9);
    const wide = view.wide ? 1.15 : 1;
    for (let i = 0; i < n; i++) {
      o.x[i] = f.x[i]; o.y[i] = f.y[i]; o.z[i] = f.z[i]; o.s[i] = f.s[i]; o.r[i] = f.r[i]; o.g[i] = f.g[i]; o.b[i] = f.b[i];
      if (moves) def.animate(o, calm ? 1 : time, f, i, env);
      let tx = o.x[i], ty = o.y[i], tz = o.z[i], ts = o.s[i];
      const waiting = time < when[i];
      if (waiting) { tx = hx[i]; ty = hy[i]; tz = hz[i]; ts = hs[i]; }
      if (o.hard) { o.hard = false; if (!waiting) { px[i] = tx; py[i] = ty; pz[i] = tz; vx[i] = vy[i] = vz[i] = 0; loose[i] = 0; } }
      const dx = tx - px[i], dy = ty - py[i], dz = tz - pz[i], dist = sqrt(dx * dx + dy * dy + dz * dz);
      if (calm) { px[i] = tx; py[i] = ty; pz[i] = tz; ps[i] = ts; }
      else if (loose[i] > 0) {
        loose[i] -= dt; vy[i] -= 26 * dt; const drag = 1 - 1.1 * dt; vx[i] *= drag; vz[i] *= drag;
      } else {
        const own = min(1, dist * .7), k = 62 * (1 + (stiff[i] - 1) * own), c = 2 * sqrt(k) * (.86 - .22 * own), far = own < .5 ? 0 : min(dist, 7);
        // blocks curl around the centre while they travel, so a change reads as a swirl
        vx[i] += (dx * k + dz * far * 3.2 - vx[i] * c) * dt;
        vy[i] += (dy * k + far * far * .9 - vy[i] * c) * dt;
        vz[i] += (dz * k - dx * far * 3.2 - vz[i] * c) * dt;
      }
      if (push && ps[i] > .03) {
        const ax = px[i] - ray.ox, ay = py[i] - ray.oy, az = pz[i] - ray.oz, k = ax * ray.dx + ay * ray.dy + az * ray.dz;
        const ex = ax - k * ray.dx, ey = ay - k * ray.dy, ez = az - k * ray.dz, d = sqrt(ex * ex + ey * ey + ez * ez), r = R * wide;
        if (d < r && d > .001) {
          const q = (1 - d / r) ** 2 * force * dt / d;
          vx[i] += ex * q; vy[i] += ey * q; vz[i] += ez * q + (1 - d / r) * force * .35 * dt * (tint[i] - .3);
        }
      }
      if (!calm) {
        px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
        const rest = ps[i] * .5; if (py[i] < rest && !(ty < rest)) { py[i] = rest; if (vy[i] < 0) { vy[i] *= -.42; vx[i] *= .8; vz[i] *= .8; } }
        ps[i] += (ts - ps[i]) * grow;
      }
      if (!waiting) { cr[i] += (o.r[i] - cr[i]) * mix; cg[i] += (o.g[i] - cg[i]) * mix; cb[i] += (o.b[i] - cb[i]) * mix; }
      const j = i * 4, turn = calm ? 0 : min(max(0, dist - .3) * 1.2, 3.6);
      A[j] = px[i]; A[j + 1] = py[i]; A[j + 2] = pz[i]; A[j + 3] = ps[i];
      B[j] = cr[i]; B[j + 1] = cg[i]; B[j + 2] = cb[i]; B[j + 3] = turn;
    }
    pointer.force *= Math.exp(-dt * 6);
    geo.attributes.aPos.needsUpdate = geo.attributes.aCol.needsUpdate = true;
  }

  /* ---------- framing: fit the sculpture beside the text, or above it on phones ---------- */
  let side = 1;
  function frame(dt, snap) {
    const asp = W / H, tanV = Math.tan(camera.fov * PI / 360);
    let fw, fh, sx, sy;
    if (narrow) { fw = view.wide ? .84 : .9; fh = view.wide ? .43 : .46; sx = 0; sy = view.wide ? .36 : .42; }
    else if (view.wide) { fw = .9; fh = .62; sx = 0; sy = .2; }
    else { fw = .47; fh = .78; sx = side * .49; sy = -.02; }
    if (formName === 'crates' && !narrow) { fw = .36; sx = .6; }
    const dist = max(view.h / 2 / (tanV * fh), view.w / 2 / (tanV * asp * fw)) * 1.04 + 2;
    const k = snap ? 1 : 1 - Math.exp(-dt * 3.2), flip = !narrow && side < 0 && view.yaw < 0 ? -1 : 1, still = view.fixed ? .15 : 1;
    pointer.sx += ((pointer.on ? pointer.x / W * 2 - 1 : 0) - pointer.sx) * (1 - Math.exp(-dt * 4));
    pointer.sy += ((pointer.on ? pointer.y / H * 2 - 1 : 0) - pointer.sy) * (1 - Math.exp(-dt * 4));
    cam.yaw += (view.yaw * flip - cam.yaw) * k; cam.pitch += (view.pitch - cam.pitch) * k; cam.dist += (dist - cam.dist) * k;
    cam.x += (sx - cam.x) * k; cam.y += (sy - cam.y) * k; cam.ty += (view.h / 2 + (view.lift || 0) + env.lift - cam.ty) * k;
    cam.kick *= Math.exp(-dt * 7);
    const lx = !narrow && side < 0 && !view.wide ? 9 : -9; sun.position.x += (lx - sun.position.x) * k;
    const sway = calm ? 0 : sin(time * .45) * .07, shake = cam.kick * sin(time * 60) * .12;
    group.rotation.y = -(cam.yaw + sway * still) + pointer.sx * .2 * still;
    const p = cam.pitch + pointer.sy * .06;
    camera.position.set(shake, cam.ty + sin(p) * cam.dist + shake, cos(p) * cam.dist);
    camera.lookAt(0, cam.ty, 0); camera.updateMatrixWorld();
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -cam.x; camera.projectionMatrix.elements[9] = -cam.y;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    group.updateMatrixWorld();
  }

  /* ---------- chapter colours under the scroll position ---------- */
  function paintGround() {
    if (!grounds.length) return;
    const y = window.scrollY, tile = max(30, min(W, H) * .062); let i = 0;
    while (i < grounds.length - 1 && grounds[i + 1].top + tile * 3.8 <= y) i++;
    const next = grounds[i + 1], u = back.material.uniforms, dpr = renderer.getPixelRatio();
    const nextIn = next && next.top < y + H * 1.4;
    u.a.value.copy(grounds[i].rgb); u.b.value.copy((nextIn ? next : grounds[i]).rgb);
    u.edge.value = (nextIn ? H - (next.top - y) : -H) * dpr; u.tile.value = Math.round(tile * dpr);
    const mid = next && next.top < y + H * .55 ? next : grounds[i];
    floorMesh.material.color.lerp(mid.shade, .12);
  }

  /* swap the picture on the 3D monitor: screen off, new picture, screen on */
  const pictures = {};
  function setScreen(src) {
    if (!renderer) return;
    screen.userData.src = src;
    const show = (tx) => { if (screen.userData.src !== src) return; screen.userData.k = 0; screen.material.map = tx; screen.material.color.set(0xffffff); screen.material.needsUpdate = true; };
    if (pictures[src]) return show(pictures[src]);
    new THREE.TextureLoader().load(src, (tx) => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; pictures[src] = tx; show(tx); }, undefined,
      () => document.documentElement.classList.add('notex'));        // opened as a file: show the normal picture instead
  }
  function showScreen(dt) {
    const s = SHAPES.monitor.screen, on = formName === 'monitor' && time > screen.userData.at;
    const a = screen.userData.k = max(0, min(1, (screen.userData.k || 0) + (on ? dt * 2.6 : -dt * 7)));
    screen.visible = a > .001;
    if (screen.visible) { const e = 1 - (1 - a) ** 3; screen.scale.set(s.w * min(1, e * 2), s.h * max(.012, (e - .4) / .6), 1); }
  }

  /* ---------- loop ---------- */
  let slow = 0, frames = 0, booted = 0, locked = false, onSlow = null;
  function tick(now) {
    if (!running) return;
    requestAnimationFrame(tick);
    const raw = (now - last) / 1000; last = now;
    step(min(raw, .05));
    // weak PC? step the quality down instead of stuttering
    if (locked || (booted += raw) < 3.5 || raw > .4) return;
    frames++; slow += raw;
    if (frames >= 80) { const avg = slow / frames; frames = slow = 0; if (avg > 1 / 31 && tier !== 'potato') { booted = 0; const to = tier === 'high' ? 'mid' : 'potato'; setTier(to); if (onSlow) onSlow(to); } }
  }
  function step(dt) {
    if (!form) return;
    let left = dt; while (left > .0001) { const h = min(left, 1 / 50); time += h; simulate(h); left -= h; }
    frame(dt); showScreen(dt); paintGround();
    renderer.render(scene, camera);
  }

  function setTier(name) {
    if (!renderer || name === tier && form) return;
    const T = TIERS[name], old = formName;
    for (let i = 0; i < MAX; i++) if (i >= n) { px[i] = px[i % n]; py[i] = py[i % n]; pz[i] = pz[i % n]; ps[i] = 0; }
    tier = name; n = T.n; geo.instanceCount = n;
    renderer.shadowMap.enabled = !!T.shadow; sun.castShadow = !!T.shadow;
    if (T.shadow) { sun.shadow.mapSize.set(T.shadow, T.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    scene.environment = T.env ? (envMap ||= new THREE.PMREMGenerator(renderer).fromScene(new THREE.RoomEnvironment(), .04).texture) : null;
    hemi.intensity = T.env ? .75 : 2.1; floorMesh.visible = !!T.shadow; mesh.material.needsUpdate = true;
    if (old) { formName = ''; setForm(old === 'neuz-tall' ? 'neuz' : old); }
    resize(); clearTimeout(setTier.wait); setTier.wait = setTimeout(prebuild, 700);
  }

  function resize() {
    W = innerWidth; H = innerHeight;
    const wasNarrow = narrow; narrow = W <= 900;
    renderer.setPixelRatio(min(devicePixelRatio || 1, TIERS[tier].dpr)); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix(); measure();
    if (wasNarrow !== narrow && /^neuz/.test(formName)) { formName = ''; setForm('neuz'); }
  }
  function measure() {
    const toVec = (hex) => { const v = parseInt(hex.slice(1), 16); return new THREE.Vector3((v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255); };
    grounds = [...document.querySelectorAll('.ch')].map((el) => {
      const cs = getComputedStyle(el);
      return { top: el.getBoundingClientRect().top + scrollY, rgb: toVec(cs.getPropertyValue('--ground').trim()), shade: new THREE.Color(cs.getPropertyValue('--shade').trim()) };
    });
  }

  function init(startTier, opts = {}) {
    const canvas = document.getElementById('stage');
    try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    locked = !!opts.locked; onSlow = opts.onSlow;
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(27, 1, 1, 160); group = new THREE.Group(); scene.add(group);

    back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), backMaterial()); back.frustumCulled = false; back.renderOrder = -10; scene.add(back);

    geo = blockGeometry();
    for (let i = 0; i < MAX; i++) {
      const a = Math.random() * PI * 2, z = Math.random() * 2 - 1, r = sqrt(1 - z * z);
      AX[i * 3] = r * cos(a); AX[i * 3 + 1] = r * sin(a); AX[i * 3 + 2] = z; stiff[i] = .6 + Math.random() * .8; tint[i] = Math.random();
    }
    const dyn = (arr) => { const b = new THREE.InstancedBufferAttribute(arr, 4); b.setUsage(THREE.DynamicDrawUsage); return b; };
    geo.setAttribute('aPos', dyn(A)); geo.setAttribute('aCol', dyn(B)); geo.setAttribute('aAxis', new THREE.InstancedBufferAttribute(AX, 3));
    mesh = new THREE.Mesh(geo, instanced(new THREE.MeshStandardMaterial({ roughness: .42, metalness: 0, envMapIntensity: .55 }), true));
    mesh.customDepthMaterial = instanced(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);

    floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.ShadowMaterial({ opacity: .62, color: 0xc4860a }));
    floorMesh.rotation.x = -PI / 2; floorMesh.receiveShadow = true; scene.add(floorMesh);

    sun = new THREE.DirectionalLight(0xfff4e2, 2.5); sun.position.set(-9, 17, 13); sun.target.position.set(0, 3, 0);
    const sc = sun.shadow.camera; sc.left = -14; sc.right = 14; sc.top = 14; sc.bottom = -12; sc.near = 1; sc.far = 50; sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.radius = 5;
    scene.add(sun, sun.target); hemi = new THREE.HemisphereLight(0xffffff, 0xd9c2ff, .75); scene.add(hemi);

    const s = SHAPES.monitor.screen;
    screen = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x15151c, toneMapped: false }));
    screen.position.set(s.x, s.y, s.z); screen.visible = false; group.add(screen);
    setScreen('assets/img/app-home.png');

    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; document.documentElement.classList.remove('gl'); });
    document.documentElement.classList.add('gl');
    W = innerWidth; H = innerHeight; narrow = W <= 900; tier = ''; n = MAX; setTier(startTier);
    addEventListener('resize', resize);
    new ResizeObserver(measure).observe(document.body);
    const sync = () => { const on = !document.hidden; if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); } else if (!on) running = false; };
    document.addEventListener('visibilitychange', sync); sync();
    return true;
  }

  return {
    init, setForm, setTier, setScreen, smash, burst, knock, boom, env, step, measure,
    setSide(v) { side = v; },
    pointer(x, y) { const d = Math.hypot(x - pointer.x, y - pointer.y); if (pointer.on) pointer.force = min(1.6, pointer.force + d / 90); pointer.x = x; pointer.y = y; pointer.on = true; },
    release() { pointer.on = false; },
    snap() { if (view) frame(.016, true); },
    get tier() { return tier; }, get count() { return n; }, get form() { return formName; }, get calm() { return calm; },
  };
})();
