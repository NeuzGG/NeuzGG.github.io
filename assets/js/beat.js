/* ==========================================================================
   A small lo-fi loop, synthesised live with Web Audio (no audio file).
   Beat.levels() feeds the turntable bars: the real spectrum while it plays,
   a gentle idle wave while it doesn't.
   ========================================================================== */

const Beat = (() => {
  let ctx, out, analyser, bins, noise, timer = 0, next = 0, step = 0, playing = false;
  const BPM = 84, TICK = 60 / BPM / 4;
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  const CHORDS = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [48, 55, 59, 64, 67], [55, 59, 62, 65, 69]];
  const LEAD = [76, 0, 0, 74, 0, 72, 0, 0, 71, 0, 72, 0, 67, 0, 0, 0];

  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createGain(); out.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    analyser = ctx.createAnalyser(); analyser.fftSize = 1024; analyser.smoothingTimeConstant = .72;
    bins = new Uint8Array(analyser.frequencyBinCount);
    out.connect(comp); comp.connect(analyser); analyser.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  function env(t, peak, decay, attack = .004) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay); return g;
  }
  function tone(t, midi, type, peak, decay, cut, attack) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = env(t, peak, decay, attack);
    o.type = type; o.frequency.value = hz(midi); f.type = 'lowpass'; f.frequency.value = cut;
    o.connect(f); f.connect(g); g.connect(out); o.start(t); o.stop(t + decay + .1);
  }
  function hiss(t, type, freq, peak, decay) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = env(t, peak, decay, .001);
    s.buffer = noise; f.type = type; f.frequency.value = freq; s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * .5, decay + .05);
  }
  function kick(t) {
    const o = ctx.createOscillator(), g = env(t, .95, .26, .002);
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + .11);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + .35);
  }
  function play16(n, t) {
    const s = n % 16, bar = Math.floor(n / 16) % 4, chord = CHORDS[bar], swing = s % 2 ? TICK * .16 : 0; t += swing;
    if (s === 0 || s === 7 || s === 10) kick(t);
    if (s === 4 || s === 12) { hiss(t, 'bandpass', 1900, .5, .15); hiss(t, 'highpass', 5000, .12, .09); }
    if (s % 2 === 0) hiss(t, 'highpass', 8500, s % 4 ? .13 : .07, .045);
    if (s === 0 || s === 6 || s === 11) chord.forEach((m, i) => tone(t + i * .012, m, 'triangle', .13, s ? .5 : 1.3, 1700, .012));
    if (s === 0 || s === 3 || s === 8 || s === 11) tone(t, chord[0] - (chord[0] > 52 ? 24 : 12), 'sine', .5, .32, 400, .01);
    const m = LEAD[s]; if (m && Math.floor(n / 64) % 2) tone(t, m + (bar === 3 ? -2 : 0), 'sine', .16, .4, 3000, .008);
  }
  function schedule() { while (next < ctx.currentTime + .16) { play16(step++, next); next += TICK; } }

  return {
    get playing() { return playing; },
    async toggle() {
      if (!ctx) init();
      playing = !playing;
      if (playing) {
        await ctx.resume(); next = ctx.currentTime + .06; step = 64;
        out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(.5, ctx.currentTime, .03);
        timer = setInterval(schedule, 40);
      } else { out.gain.setTargetAtTime(0, ctx.currentTime, .06); clearInterval(timer); }
      return playing;
    },
    levels(arr, t) {
      const n = arr.length;
      if (playing) {
        analyser.getByteFrequencyData(bins);
        for (let i = 0; i < n; i++) {
          const a = Math.floor(1.5 * 1.155 ** i), b = Math.max(a + 1, Math.floor(1.5 * 1.155 ** (i + 1))); let m = 0;
          for (let k = a; k < b && k < bins.length; k++) m = Math.max(m, bins[k]);
          const v = Math.max(0, (m / 255) * (.92 + i * .016) - .16) * 1.22;
          arr[i] += (Math.min(1, v) - arr[i]) * (v > arr[i] ? .55 : .14);
        }
      } else for (let i = 0; i < n; i++) {
        const v = .2 + .13 * Math.sin(t * 1.7 + i * .42) + .09 * Math.sin(t * 2.9 - i * .77);
        arr[i] += (v - arr[i]) * .08;
      }
    },
  };
})();
