// Every sound is generated here; there are no audio files.
let ac, master, eng, squeal, on = true;
function init() {
  if (ac) return;
  ac = new (window.AudioContext || window.webkitAudioContext)();
  master = ac.createGain(); master.gain.value = on ? .5 : 0; master.connect(ac.destination);
}
function tone(freq, t, len, type = 'square', vol = .12) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq; o.connect(g); g.connect(master);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.setValueAtTime(vol, t + len - .02); g.gain.linearRampToValueAtTime(0, t + len);
  o.start(t); o.stop(t + len + .02);
}
function noise(t, len, freq, vol) {
  const b = ac.createBuffer(1, ac.sampleRate * len, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
/* ---------- the engine ----------
   Built the way a real one makes its noise: one thump of exhaust for every cylinder that fires, none of them quite alike, sent down a pipe.
   The unevenness is what makes it burble. Speed is how many cylinders fire each second: 40 is a slow idle, 120 is a good rev. */
const BEAT = 60, IDLE = 40;
let thumps; // eight cylinders, six turns, in a loop
function record(ac) {
  const R = ac.sampleRate, gap = R / BEAT, n = Math.round(gap * 48), b = ac.createBuffer(1, n, R), d = b.getChannelData(0), rnd = () => Math.random() * 2 - 1;
  const LOUD = [1, .52, .82, .6, .94, .48, .86, .66], LATE = [0, .10, -.05, .07, .02, .12, -.04, .05];
  for (let c = 0; c < 48; c++) {
    const a = LOUD[c % 8] * (1 + .10 * rnd()), at = Math.round((c + LATE[c % 8] + .015 * rnd()) * gap);
    for (let i = 0, hiss = 0; i < gap * 4; i++) { const t = i / R; hiss += (rnd() - hiss) * .35; d[(at + i + n) % n] += a * (Math.exp(-t / .0021) * (1 - Math.exp(-t / .0003)) - .32 * Math.exp(-t / .0062) + .30 * Math.exp(-t / .012) * Math.sin(6.2832 * 92 * t) + .34 * Math.exp(-t / .005) * Math.sin(6.2832 * 265 * t) + .55 * Math.exp(-t / .006) * hiss); }
  }
  let mean = 0, top = 0; for (const x of d) mean += x / n; for (let i = 0; i < n; i++) { d[i] -= mean; top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= top; return b;
}
export function createEngine(ac, out) {
  const src = ac.createBufferSource(), push = ac.createGain(), bite = ac.createWaveShaper(), low = ac.createBiquadFilter(), vol = ac.createGain(), squash = ac.createDynamicsCompressor(), curve = new Float32Array(1025);
  for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 2.6 + .3) - Math.tanh(.3); } bite.curve = curve; bite.oversample = '2x';
  src.buffer = thumps?.sampleRate === ac.sampleRate ? thumps : (thumps = record(ac)); src.loop = true; src.playbackRate.value = IDLE / BEAT; push.gain.value = .5; vol.gain.value = 0; low.type = 'lowpass'; low.Q.value = .6; low.frequency.value = 800;
  // the pipe: a deep boom, and a warm note above it that small speakers can still play
  const pipe = [['highpass', 36, .7, 0], ['peaking', 85, 1, 3], ['peaking', 175, 1, 4], ['peaking', 380, .9, 4]].map(([type, hz, q, db]) => { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.Q.value = q; f.gain.value = db; return f; });
  squash.threshold.value = -14; squash.ratio.value = 4; squash.attack.value = .006; squash.release.value = .14;
  const level = ac.createGain(); level.gain.value = .85; [src, push, bite, ...pipe, low, vol, squash, level, out].reduce((a, b) => (a.connect(b), b)); src.start();
  const meter = ac.createAnalyser(), data = new Float32Array(1024); meter.fftSize = 1024; squash.connect(meter);
  const e = {
    warm: false, // has it been started?
    // hz: how fast it turns. gas: how hard it is working, 0 to 1. loud: 0 to 1. slow: how long it takes to get there
    set(hz, gas, loud, t = ac.currentTime, slow = .12) { src.playbackRate.setTargetAtTime(hz / BEAT, t, slow); push.gain.setTargetAtTime(.5 + gas * .9, t, slow); low.frequency.setTargetAtTime(760 + gas * 1500 + hz * 2, t, slow); vol.gain.setTargetAtTime(loud, t, slow * .8); },
    clear(t = ac.currentTime) { for (const p of [src.playbackRate, push.gain, low.frequency, vol.gain]) p.cancelScheduledValues(t); },
    // The starter motor turns it over and it catches. Returns the moment it does.
    crank(t, turns = 6) {
      const gap = .125, end = t + turns * gap, bus = ac.createGain(), dull = ac.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 1700; bus.gain.value = 1.8; bus.connect(dull); dull.connect(squash);
      const gear = ac.createOscillator(), gg = ac.createGain(); gear.type = 'sawtooth'; gear.connect(gg); gg.connect(bus); gg.gain.setValueAtTime(0, t); gear.start(t); gear.stop(end + .25);
      const body = ac.createBufferSource(), bg = ac.createGain(); body.buffer = src.buffer; body.loop = true; body.playbackRate.value = .55; body.connect(bg); bg.connect(bus); bg.gain.setValueAtTime(0, t); body.start(t); body.stop(end + .25);
      for (let i = 0; i < turns; i++) { const at = t + i * gap; gear.frequency.setValueAtTime(118 + i * 4, at); gear.frequency.linearRampToValueAtTime(168 + i * 5, at + gap * .9); gg.gain.setTargetAtTime(.34, at, .006); gg.gain.setTargetAtTime(.13, at + .045, .02); bg.gain.setTargetAtTime(1.5, at, .006); bg.gain.setTargetAtTime(.15, at + .05, .02); } // it slows as it pushes past each cylinder
      for (const g of [gg, bg]) g.gain.setTargetAtTime(0, end, .03);
      src.playbackRate.setValueAtTime(26 / BEAT, end - .03); e.warm = true; return end - .03;
    },
    level() { meter.getFloatTimeDomainData(data); let s = 0; for (const x of data) s += x * x; return Math.sqrt(s / 1024); }, // how loud it is right now
    stop(t = ac.currentTime) { e.clear(t); vol.gain.setTargetAtTime(0, t, .15); src.stop(t + 1); },
  };
  return e;
}
// Unlocking: start it if it isn't running, one deep rev, then it settles and fades away.
export function ignition(e, t) {
  e.clear(t); const cold = !e.warm, go = cold ? e.crank(t) : t;
  e.set(112, 1, 1, go, .10); e.set(78, .45, .8, go + .55, .16); e.set(IDLE, .1, .62, go + .95, .26); e.set(IDLE - 3, 0, 0, go + 2.2, .55); return go - t;
}
const engine = () => { init(); return (eng ??= createEngine(ac, master)); };
export const sound = {
  // Browsers only allow sound after a click or a key. This says whether it is allowed yet, and waits for the speakers to wake up.
  get awake() { return ac?.state === 'running'; },
  async wake() { init(); if (ac.state !== 'running') await Promise.race([ac.resume(), new Promise((r) => setTimeout(r, 1500))]); return ac.state === 'running'; },
  ignite() { return ignition(engine(), ac.currentTime + .04); }, // returns how long the starter motor takes
  // The wave under the pointer: near is 0 to 1, gas is how briskly it is being moved.
  hover(near, gas) { const e = engine(), t = ac.currentTime; if (!e.warm) { if (near < .5) return; const go = e.crank(t + .04, 5); e.set(84, .7, .8, go, .09); e.set(IDLE, .1, .8, go + .4, .22); e.free = go + .9; return; } if (t < (e.free || 0)) return; e.set(IDLE + 4 * near + gas * 62, .1 + gas * .8, near * (.8 + gas * .2), t, near < .1 ? .35 : .16); },
  level() { return eng ? eng.level() : 0; },
  get on() { return on; },
  toggle() { on = !on; if (ac) master.gain.setTargetAtTime(on ? .5 : 0, ac.currentTime, .05); return on; },
  latch() { init(); const t = ac.currentTime + .02; for (const d of [0, .28]) { noise(t + d, .16, 210, 1.3); noise(t + d, .03, 2200, .16); } }, // the door locks
  thunk() { init(); noise(ac.currentTime, .22, 260, 1.1); },
  whirr() { init(); noise(ac.currentTime, .5, 900, .14); },
  click() { init(); noise(ac.currentTime, .05, 3000, .3); },
  shutter() { init(); const t = ac.currentTime; noise(t, .05, 6000, .6); noise(t + .08, .06, 4000, .4); },
  knock() { init(); const t = ac.currentTime; noise(t, .09, 1400, .6); tone(190, t, .05, 'triangle', .2); },
  ding(n) { init(); const t = ac.currentTime, f = 523 * 2 ** ([0, 2, 4, 5, 7, 9, 11, 12][Math.min(7, n - 1)] / 12); tone(f, t, .12, 'triangle', .3); tone(f * 1.5, t + .09, .2, 'triangle', .26); if (n > 7) { tone(f * 2, t + .2, .4, 'triangle', .26); } },
  horn() { init(); const t = ac.currentTime; tone(392, t, .42, 'sawtooth', .13); tone(494, t, .42, 'sawtooth', .13); },
  slide(k) { // tyre squeal: looped noise through a narrow filter
    if (!ac || (!k && !squeal)) return;
    if (!squeal) { const b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 1100; f.Q.value = 7; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(); squeal = { f, g }; }
    squeal.g.gain.setTargetAtTime(k * .75, ac.currentTime, .05); squeal.f.frequency.setTargetAtTime(900 + k * 500, ac.currentTime, .08);
  },
  start() { if (eng) return; const e = engine(), go = e.crank(ac.currentTime + .04); e.set(96, .9, .85, go, .09); e.set(IDLE, .1, .5, go + .45, .25); e.free = go + 1.1; },
  rev(rpm, load, tunnel) { // rpm 0..1
    if (!eng || ac.currentTime < eng.free) return;
    eng.set(IDLE + rpm * 118, .1 + rpm * .35 + load * .5, (.27 + rpm * .14 + load * .17) * (tunnel ? 1.35 : 1), ac.currentTime, .07);
  },
  stop() { this.slide(0); eng?.stop(); eng = null; },
};
