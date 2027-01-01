// Every sound is generated here; there are no audio files.
let ac, master, eng, squeal, meter, on = true;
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
// An engine starting: the starter motor turns it over, it catches, revs once, settles and fades away. Returns the last part of the chain.
export function ignition(ac, out, t) {
  const CATCH = .62, END = 4.3, bus = ac.createGain(), squash = ac.createDynamicsCompressor(); bus.connect(squash); squash.connect(out);
  squash.threshold.value = -16; squash.ratio.value = 5; squash.attack.value = .004; squash.release.value = .16;
  const hiss = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const air = (type, freq, q) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(bus); s.start(t); s.stop(t + END); return { f, g }; };
  // the starter: a whine, and a thump for each cylinder it pushes past
  const whine = ac.createOscillator(), wg = ac.createGain(); whine.type = 'triangle'; whine.connect(wg); wg.connect(bus); wg.gain.value = 0; whine.start(t); whine.stop(t + CATCH + .2);
  const thump = air('lowpass', 420, 1);
  for (let i = 0; i < 5; i++) { const at = t + .03 + i * .118; whine.frequency.setValueAtTime(250, at); whine.frequency.linearRampToValueAtTime(330 + i * 8, at + .1); wg.gain.setValueAtTime(.17, at); wg.gain.linearRampToValueAtTime(.08, at + .1); thump.g.gain.setValueAtTime(0, at); thump.g.gain.linearRampToValueAtTime(2.4, at + .012); thump.g.gain.exponentialRampToValueAtTime(.05, at + .1); }
  wg.gain.setTargetAtTime(0, t + CATCH, .03); thump.g.gain.setTargetAtTime(0, t + CATCH, .03);
  // the engine: pitch is how fast the cylinders fire
  const pitch = (p, k) => { p.setValueAtTime(48 * k, t + CATCH); p.exponentialRampToValueAtTime(228 * k, t + CATCH + .34); p.setTargetAtTime(66 * k, t + CATCH + .46, .30); };
  const drive = ac.createWaveShaper(), low = ac.createBiquadFilter(), body = ac.createBiquadFilter(), eg = ac.createGain(); const curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 2.6); drive.curve = curve; drive.oversample = '2x';
  low.type = 'lowpass'; low.Q.value = 1.2; body.type = 'peaking'; body.frequency.value = 145; body.gain.value = 7; body.Q.value = .9; eg.gain.value = 0; drive.connect(low); low.connect(body); body.connect(eg); eg.connect(bus);
  low.frequency.setValueAtTime(500, t + CATCH); low.frequency.exponentialRampToValueAtTime(3000, t + CATCH + .32); low.frequency.setTargetAtTime(430, t + CATCH + .46, .28);
  for (const [k, type, v] of [[1, 'sawtooth', .42], [.5, 'sawtooth', .34], [.25, 'square', .12], [1.508, 'sawtooth', .16], [2.006, 'triangle', .12]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; g.gain.value = v; pitch(o.frequency, k); o.connect(g); g.connect(drive); o.start(t + CATCH); o.stop(t + END); }
  // no engine idles perfectly evenly
  const uneven = ac.createOscillator(), ug = ac.createGain(); uneven.frequency.value = 11; ug.gain.value = .05; uneven.connect(ug); ug.connect(eg.gain); uneven.start(t + CATCH + .9); uneven.stop(t + 3.2);
  eg.gain.setValueAtTime(0, t + CATCH); eg.gain.linearRampToValueAtTime(.62, t + CATCH + .05); eg.gain.setTargetAtTime(.34, t + CATCH + .5, .3); eg.gain.setTargetAtTime(0, t + 2.5, .42);
  const breath = air('bandpass', 900, .7); breath.g.gain.setValueAtTime(0, t + CATCH); breath.g.gain.linearRampToValueAtTime(.30, t + CATCH + .2); breath.g.gain.setTargetAtTime(.03, t + CATCH + .4, .2); breath.g.gain.setTargetAtTime(0, t + 2.4, .3);
  return squash;
}
export const sound = {
  ignite(wait = 0) { init(); meter = ac.createAnalyser(); meter.fftSize = 1024; meter.data = new Float32Array(1024); ignition(ac, master, ac.currentTime + wait).connect(meter); },
  level() { if (!meter) return 0; meter.getFloatTimeDomainData(meter.data); let s = 0; for (const x of meter.data) s += x * x; return Math.sqrt(s / 1024); }, // how loud that engine is right now
  get on() { return on; },
  toggle() { on = !on; if (ac) master.gain.setTargetAtTime(on ? .5 : 0, ac.currentTime, .05); return on; },
  chirp() { init(); const t = ac.currentTime; tone(2100, t, .07); tone(2500, t + .13, .09); },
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
  start() {
    init();
    if (eng) return;
    const t = ac.currentTime;
    for (let i = 0; i < 5; i++) noise(t + i * .11, .09, 500, .5);
    const f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.Q.value = 3; g.gain.value = 0; f.connect(g); g.connect(master);
    const os = [[1, 'sawtooth', .5], [1.503, 'sawtooth', .28], [.5, 'square', .4], [2.01, 'triangle', .2]].map(([k, type, v]) => {
      const o = ac.createOscillator(), a = ac.createGain(); o.type = type; a.gain.value = v; o.frequency.value = 40 * k; o.connect(a); a.connect(f); o.start(); return [o, k];
    });
    eng = { f, g, os };
    g.gain.setTargetAtTime(.3, t + .5, .06); f.frequency.setValueAtTime(1500, t + .5); f.frequency.setTargetAtTime(350, t + .8, .25);
    os.forEach(([o, k]) => { o.frequency.setValueAtTime(150 * k, t + .55); o.frequency.setTargetAtTime(44 * k, t + .85, .3); });
    eng.free = t + 1.9;
  },
  rev(rpm, load, tunnel) { // rpm 0..1
    if (!eng || ac.currentTime < eng.free) return;
    const t = ac.currentTime, hz = 42 + rpm * 165;
    eng.os.forEach(([o, k]) => o.frequency.setTargetAtTime(hz * k, t, .06));
    eng.f.frequency.setTargetAtTime(260 + rpm * 1100 + load * 700, t, .08);
    eng.g.gain.setTargetAtTime((.1 + rpm * .08 + load * .09) * (tunnel ? 1.8 : 1), t, .1);
  },
  stop() { this.slide(0); if (!eng) return; const e = eng, t = ac.currentTime; eng = null; e.g.gain.cancelScheduledValues(t); e.g.gain.setTargetAtTime(0, t, .15); e.os.forEach(([o]) => o.stop(t + 1)); },
};
