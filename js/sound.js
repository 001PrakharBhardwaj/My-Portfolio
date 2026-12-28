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
export const sound = {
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
