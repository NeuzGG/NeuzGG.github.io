/* ==========================================================================
   Page behaviour: scroll story, buttons, live numbers.
   Settings and the project list are in config.js.
   ========================================================================== */

{
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const store = {
    get(k, s) { try { return (s || localStorage).getItem(k); } catch { return null; } },
    set(k, v, s) { try { (s || localStorage).setItem(k, v); } catch { /* private mode */ } },
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const query = new URLSearchParams(location.search);

  let toastTimer;
  const toast = (msg) => { const t = $('[data-toast]'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3400); };

  /* ---------- Archive list ---------- */
  const list = $('[data-archive]');
  ARCHIVE.forEach((p, i) => {
    const li = document.createElement('li'), a = document.createElement('a');
    a.href = p.url || `https://github.com/${p.repo}`; a.target = '_blank'; a.rel = 'noopener';
    const dot = document.createElement('i'); dot.className = `dot dot--${p.cat}`;
    const part = (cls, text) => { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; };
    a.append(dot, part('name', p.name), part('meta', ''), part('desc', p.desc)); li.append(a); list.append(li);
    p.li = li; p.meta = $('.meta', a);
    const on = () => { Stage.env.hover = i; }, off = () => { if (Stage.env.hover === i) Stage.env.hover = -1; };
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') on(); }); a.addEventListener('pointerleave', off);
    a.addEventListener('focus', on); a.addEventListener('blur', off);
  });
  const showMeta = () => ARCHIVE.forEach((p) => { p.meta.textContent = p.stars ? `${p.lang}, ${p.stars} star${p.stars > 1 ? 's' : ''}` : p.lang; });
  showMeta();

  const pressed = (box, btn) => $$('button', box).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  $('[data-filters]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    pressed(b.parentNode, b); Stage.env.filter = b.dataset.filter; Stage.env.hover = -1;
    ARCHIVE.forEach((p) => { p.li.hidden = b.dataset.filter !== 'all' && p.cat !== b.dataset.filter; });
    Stage.measure();
  });

  /* ---------- Start the stage ---------- */
  const weak = matchMedia('(max-width: 900px)').matches || (navigator.hardwareConcurrency || 8) <= 2 || (navigator.deviceMemory || 8) <= 2;
  const forced = query.get('q');
  const saved = store.get('neuz-potato') === '1';
  const potatoBtn = $('[data-potato]');
  let normalTier = weak ? 'mid' : 'high';
  const setPotatoUI = (on) => potatoBtn.setAttribute('aria-pressed', String(on));
  const countUI = () => { const c = $('[data-blockcount]'); if (html.classList.contains('gl')) c.textContent = `${Stage.count.toLocaleString('en')} blocks on your screen right now`; };
  const html = document.documentElement;

  const ok = Stage.init(forced || (saved ? 'potato' : normalTier), {
    locked: !!forced,
    onSlow(to) { if (to === 'potato') { setPotatoUI(true); toast('Your PC is struggling, so I turned on potato mode.'); } countUI(); },
  });
  if (!ok) potatoBtn.hidden = true;
  setPotatoUI(ok && Stage.tier === 'potato'); countUI();
  potatoBtn.addEventListener('click', () => {
    const on = Stage.tier !== 'potato';
    Stage.setTier(on ? 'potato' : normalTier); setPotatoUI(on); store.set('neuz-potato', on ? '1' : '0'); countUI();
    toast(on ? `Potato mode. ${Stage.count.toLocaleString('en')} blocks, no shadows.` : `Back to ${Stage.count.toLocaleString('en')} blocks.`);
  });

  /* ---------- Scroll story: the step nearest the middle picks the sculpture ---------- */
  const steps = $$('[data-form]'), chapters = $$('.ch'), nav = $('[data-nav]'), links = $$('.nav__links a');
  let current, lastY = 0;
  const theme = $('meta[name=theme-color]');
  function onScroll() {
    const mid = innerHeight * (innerWidth <= 900 ? .34 : .52); let pick = steps[0];
    for (const s of steps) if (s.getBoundingClientRect().top < mid) pick = s;
    if (pick !== current) {
      current = pick; Stage.setSide(pick.closest('.ch--flip') ? -1 : 1); Stage.setForm(pick.dataset.form);
    }
    if (Math.abs(scrollY - lastY) > 6) { nav.classList.toggle('away', scrollY > lastY && scrollY > 160); lastY = scrollY; }
    nav.classList.toggle('solid', scrollY > 160);
    let under = chapters[0], live = chapters[0];
    for (const c of chapters) { const t = c.getBoundingClientRect().top; if (t < -90) under = c; if (t < innerHeight * .5) live = c; }
    if (nav.dataset.on !== under.id) {
      nav.dataset.on = under.id; const cs = getComputedStyle(under);
      nav.style.setProperty('--ink', cs.getPropertyValue('--ink')); nav.style.setProperty('--ground', cs.getPropertyValue('--ground')); theme.content = cs.getPropertyValue('--ground').trim();
    }
    const id = ['work', 'neuzblox', 'raya'].includes(live.id) ? 'work' : live.id;
    links.forEach((a) => a.classList.toggle('on', a.hash === `#${id}`));
  }
  addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll); onScroll(); Stage.snap();

  if (typeof LenisLib !== 'undefined' && fine && !calm && Stage.tier !== 'potato') {
    const lenis = new LenisLib.default({ lerp: .11 });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => { const to = $(a.hash); if (!to) return; e.preventDefault(); lenis.scrollTo(to, { duration: 1.6, offset: to.id === 'top' ? 0 : innerHeight * .12 }); history.replaceState(null, '', a.hash); }));
  }

  /* ---------- Pointer: push and smash ---------- */
  if (ok) {
    addEventListener('pointermove', (e) => Stage.pointer(e.clientX, e.clientY), { passive: true });
    document.addEventListener('pointerleave', Stage.release); addEventListener('blur', Stage.release);
    addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') setTimeout(Stage.release, 120); }); addEventListener('pointercancel', Stage.release);
    addEventListener('click', (e) => { if (e.target.closest('a, button, .menu')) return; if (Stage.form === 'stack') return; if (!e.target.closest('.step__in, .hero__title, .hero__side p')) Stage.smash(e.clientX, e.clientY); });
  }

  $$('[data-discord-text]').forEach((el) => { el.textContent = CONFIG.discordUsername; });

  /* ---------- Names stretch in, then squeeze away from the cursor ---------- */
  $$('.kin').forEach((el) => {
    const word = el.textContent; el.setAttribute('aria-label', word); el.textContent = '';
    [...word].forEach((ch, i) => { const s = document.createElement('span'); s.textContent = ch; s.setAttribute('aria-hidden', 'true'); s.style.setProperty('--i', i); el.append(s); });
    const letters = [...el.children].map((node) => ({ node, w: 150 }));
    let raf = 0, mx = 0, my = 0, near = false;
    const run = () => {
      raf = 0; let busy = false; const box = el.getBoundingClientRect(), reach = box.height * 1.5;
      const spots = letters.map((l) => { const r = l.node.getBoundingClientRect(); return r.left + r.width / 2; });
      letters.forEach((l, i) => {
        const d = Math.hypot(spots[i] - mx, (box.top + box.height / 2 - my) * .8), to = near ? 150 - 100 * Math.max(0, 1 - d / reach) : 150;
        l.w += (to - l.w) * .16; if (Math.abs(to - l.w) > .4) busy = true; l.node.style.setProperty('--w', l.w.toFixed(1));
      });
      if (busy) raf = requestAnimationFrame(run); else if (!near) { el.classList.remove('live'); letters.forEach((l) => l.node.style.removeProperty('--w')); }
    };
    if (fine && !calm) {
      el.addEventListener('pointermove', (e) => { if (!el.classList.contains('done')) return; mx = e.clientX; my = e.clientY; near = true; el.classList.add('live'); raf ||= requestAnimationFrame(run); });
      el.addEventListener('pointerleave', () => { near = false; if (el.classList.contains('live')) raf ||= requestAnimationFrame(run); });
    }
  });
  const seen = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return; e.target.classList.add('in'); seen.unobserve(e.target);
    if (e.target.classList.contains('kin')) setTimeout(() => e.target.classList.add('done'), 1700);
  }), { rootMargin: '0px 0px -8% 0px' });
  $$('.step__in').forEach((box) => [...box.children].forEach((el, i) => {
    if (el.classList.contains('kin')) { seen.observe(el); return; }
    if (el.classList.contains('shot') || el.classList.contains('archive')) return;
    el.classList.add('rise'); el.style.setProperty('--i', i); seen.observe(el);
  }));

  /* ---------- NeuzStrap: pages on the monitor ---------- */
  $('[data-screens]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; pressed(b.parentNode, b);
    const src = `assets/img/app-${b.dataset.screen}.png`, shot = $('[data-shot]');
    Stage.setScreen(src); shot.src = src; shot.alt = `NeuzStrap, ${b.textContent} page`; $('[data-screen-say]').textContent = b.dataset.say;
  });

  /* ---------- The city: point at a line, its building lifts ---------- */
  $$('[data-story] li').forEach((li) => {
    const tag = SHAPES.city.monthTag(li.dataset.month), on = () => { Stage.env.month = tag; }, off = () => { if (Stage.env.month === tag) Stage.env.month = 0; };
    li.addEventListener('pointerenter', on); li.addEventListener('pointerleave', off);
  });

  /* ---------- Break time ---------- */
  const gameBtn = $('[data-game]'), scoreEl = $('[data-score]'), bestEl = $('[data-best]'), gameSay = $('[data-game-say]');
  let best = +store.get('neuz-best') || 0; bestEl.textContent = best;
  if (!ok) $('#game').hidden = true, $$('a[href="#game"]').forEach((a) => { a.hidden = true; });
  Game.on((n, streak) => { scoreEl.textContent = n; gameSay.textContent = streak > 1 ? `${streak} perfect in a row` : ''; }, (n) => {
    gameBtn.textContent = 'Again'; const record = n > best;
    if (record) { best = n; store.set('neuz-best', n); bestEl.textContent = n; }
    gameSay.textContent = record ? `${n}, new best!` : n < 5 ? `${n}. Hala, try again.` : `${n}. Your best is ${best}.`;
  });
  /* drop on press, not on release, so it feels instant. The click that follows a drop is ignored. */
  let dropped = false;
  addEventListener('pointerdown', (e) => {
    dropped = false; if (!Game.running || Stage.form !== 'stack' || !e.isPrimary || e.button) return;
    const hit = e.target.closest('a, button, .menu'); if (hit && hit !== gameBtn) return;
    dropped = true; Game.drop();
  });
  gameBtn.addEventListener('click', () => {
    if (dropped) { dropped = false; return; }
    if (Game.falling) return;
    if (Game.running) Game.drop(); else { gameBtn.textContent = 'Drop'; gameSay.textContent = ''; Game.start(); }
  });
  addEventListener('keydown', (e) => {
    if (e.code !== 'Space' || Stage.form !== 'stack' || !(Game.running || Game.falling)) return;
    e.preventDefault(); if (e.repeat || Game.falling) return; if (document.activeElement !== document.body) document.activeElement.blur(); Game.drop();
  });

  /* ---------- Don't press ---------- */
  const dont = $('[data-dont]'), lines = ['Wag mong pindutin', 'Sabi ko wag eh', 'Isa pa', 'Kulit mo', 'Sige na nga'];
  let presses = 0;
  dont.addEventListener('click', () => { Stage.boom(1 + Math.min(presses, 6) * .15); dont.textContent = lines[++presses % lines.length]; });

  /* ---------- NeuzBlox: tile buttons ---------- */
  $('[data-tiles]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; pressed(b.parentNode, b);
    $('[data-tiles-step]').dataset.form = b.dataset.tile; Stage.setForm(b.dataset.tile);
  });

  /* ---------- Raya: beat, and the node you can kill ---------- */
  const playBtn = $('[data-play]');
  playBtn.addEventListener('click', async () => { const on = await Beat.toggle(); playBtn.setAttribute('aria-pressed', String(on)); playBtn.textContent = on ? 'Stop the beat' : 'Play a beat'; });

  const killBtn = $('[data-kill]'), log = $('[data-kill-log]'), { env } = Stage;
  killBtn.addEventListener('click', () => {
    const dying = env.node; if (dying < 0) return;
    env.dead[dying] = true; Stage.burst([-4, 0, 4][dying], 2.2, 2.2);
    const next = [1, 2, 3].map((k) => (dying + k) % 3).find((k) => !env.dead[k]);
    env.node = -1; killBtn.disabled = true;
    log.textContent = `Node ${dying + 1} is dead. Moving the song…`;
    setTimeout(() => {
      env.node = next; killBtn.disabled = false; killBtn.textContent = `Kill node ${next + 1}`;
      log.textContent = `Now playing on node ${next + 1}.${Beat.playing ? ' Still hear it?' : ''}`;
    }, 650);
    setTimeout(() => { env.dead[dying] = false; log.textContent = `Node ${dying + 1} is back up. Node ${env.node + 1} keeps playing.`; }, 4600);
  });

  /* ---------- Copy buttons ---------- */
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast(`Copied “${b.dataset.copy}”`); } catch { toast(`Copy this: ${b.dataset.copy}`); }
  }));
  $$('[data-discord-link]').forEach((a) => { a.href = CONFIG.discordLink; });
  const nameBtn = $('[data-copy-discord]');
  nameBtn.dataset.copy = CONFIG.discordUsername;

  /* ---------- Menu ---------- */
  const menu = $('[data-menu]'), menuBtn = $('[data-menu-toggle]');
  const setMenu = (open) => { menu.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); document.body.style.overflow = open ? 'hidden' : ''; (open ? $('a', menu) : menuBtn).focus(); };
  menuBtn.addEventListener('click', () => setMenu(true)); $('[data-menu-close]').addEventListener('click', () => setMenu(false));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

  /* ---------- Davao time and a Bisaya greeting ---------- */
  const part = (o) => new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', ...o });
  const clock = () => {
    const now = new Date(), h = +part({ hour: 'numeric', hourCycle: 'h23' }).format(now);
    $('[data-clock]').textContent = part({ hour: 'numeric', minute: '2-digit' }).format(now).toLowerCase(); $('[data-clock-wrap]').hidden = false;
    $('[data-greet]').textContent = `Maayong ${h < 5 || h >= 18 ? 'gabii' : h < 11 ? 'buntag' : h < 13 ? 'udto' : 'hapon'}`;
    $('[data-year]').textContent = now.getFullYear();
  };
  clock(); setInterval(clock, 15000);

  /* ---------- Live GitHub numbers, cached for the visit. The HTML values stay if this fails. ---------- */
  const load = async (url) => {
    const hit = store.get(url, sessionStorage); if (hit) return JSON.parse(hit);
    const r = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) throw r.status;
    let d = await r.json(); d = d.map((x) => x.full_name ? { full_name: x.full_name, stars: x.stargazers_count } : { tag: x.tag_name, dl: x.assets.filter((a) => a.name.endsWith('.exe')).reduce((s, a) => s + a.download_count, 0) });
    store.set(url, JSON.stringify(d), sessionStorage); return d;
  };
  Promise.all(CONFIG.githubUsers.map((u) => load(`https://api.github.com/users/${u}/repos?per_page=100`))).then((all) => {
    const repos = all.flat(), by = new Map(repos.map((r) => [r.full_name.toLowerCase(), r.stars]));
    $('[data-live=repos]').textContent = repos.length; $('[data-live=stars]').textContent = repos.reduce((s, r) => s + r.stars, 0);
    ARCHIVE.forEach((p) => { p.stars = by.get(p.repo.toLowerCase()) ?? p.stars; }); showMeta();
  }).catch(() => {});
  load('https://api.github.com/repos/NeuzGG/NeuzStrap/releases?per_page=100').then((d) => { $('[data-release]').textContent = d[0].tag; $('[data-downloads]').textContent = d.reduce((s, r) => s + r.dl, 0).toLocaleString('en'); }).catch(() => {});

  document.fonts?.ready.then(() => Stage.measure());
}
