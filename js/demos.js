// The small AI Proctoring demo. It is an illustration; the real one watches a live webcam.
export const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

const SCENE = `<div class="demo cam"><svg viewBox="0 0 480 270" preserveAspectRatio="xMidYMid meet" role="img" aria-label="A webcam view of a student at a desk, with each thing the program notices outlined">
      <defs><linearGradient id="wall" x1="0" x2="1"><stop stop-color="#15181d"/><stop offset=".72" stop-color="#2b3139"/><stop offset="1" stop-color="#1b1f25"/></linearGradient><linearGradient id="body" x1="0" x2="1"><stop stop-color="#0b0d10"/><stop offset="1" stop-color="#4a535e"/></linearGradient><linearGradient id="skin" x1="0" x2="1"><stop stop-color="#1a1e23"/><stop offset="1" stop-color="#7d8894"/></linearGradient></defs>
      <rect x="-400" width="1280" height="270" fill="url(#wall)"/><path d="M-400 214h1280v56H-400z" fill="#0d0f12"/><path d="M-400 214h1280" stroke="#4a535e" stroke-width="1"/>
      <g data-on="person" hidden><path d="M34 214c0-46 14-62 46-68 32 6 46 22 46 68z" fill="url(#body)"/><ellipse cx="80" cy="112" rx="23" ry="29" fill="url(#skin)"/><path d="M57 108c-2-24 10-34 24-34s25 11 22 34c-8-14-30-18-46 0z" fill="#090a0c"/><rect x="28" y="66" width="106" height="150" fill="none" stroke="#e5705c" stroke-width="2"/><text x="28" y="59">Extra person</text></g>
      <path d="M140 270c0-74 26-98 76-108h48c50 10 76 34 76 108z" fill="url(#body)"/><path d="M222 136h36v34c-10 12-26 12-36 0z" fill="#363e47"/>
      <g class="head"><ellipse cx="240" cy="100" rx="35" ry="45" fill="url(#skin)"/><path d="M204 100c-6-40 12-58 38-58s42 20 35 58c-4-20-14-30-32-31-20 0-34 8-41 31z" fill="#090a0c"/></g>
      <rect class="box" x="132" y="30" width="216" height="186" fill="none" stroke="#e9e6df" stroke-width="2"/><text x="132" y="23" class="who-label">Student</text>
      <g data-on="phone" hidden><path d="M378 168l30-5 9 56-30 5z" fill="#050607" stroke="#77828e" stroke-width="1.500"/><path d="M382 173l22-4 7 44-22 4z" fill="#b9cbe0"/><rect x="368" y="154" width="60" height="78" fill="none" stroke="#e5705c" stroke-width="2"/><text x="368" y="147">Phone</text></g></svg>
      <div class="row"><button data-set="phone" aria-pressed="true">Pick up a phone</button><button data-set="away" aria-pressed="false">Look away</button><button data-set="person" aria-pressed="false">Bring a friend</button></div>
      <output></output><small>Illustration. The real one watches a live webcam.</small></div>`

export function proctoring(el) {
  el.innerHTML = SCENE
  const says = { phone: 'phone in view', away: 'student looking away', person: 'extra person' }
  const show = () => {
    const on = [...el.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.set)
    el.querySelectorAll('[data-on]').forEach(g => g.toggleAttribute('hidden', !on.includes(g.dataset.on)))
    const away = on.includes('away')
    el.querySelector('.head').setAttribute('transform', away ? 'translate(16 3) rotate(9 240 140)' : '')
    el.querySelector('.box').setAttribute('stroke', away ? '#e5705c' : '#e9e6df')
    el.querySelector('.who-label').textContent = away ? 'Looking away' : 'Student'
    el.querySelector('output').textContent = on.length ? 'Alert: ' + on.map(o => says[o]).join(', ') : 'All clear'
  }
  el.querySelectorAll('button').forEach(b => b.onclick = () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); show() })
  show()
}
