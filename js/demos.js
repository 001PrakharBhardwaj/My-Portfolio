// The small AI Proctoring demo. It is an illustration; the real one watches a live webcam.
export const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)

const SCENE = `<div class="demo cam"><svg viewBox="0 0 480 270" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Drawing of a student at a webcam">
      <rect width="480" height="270" fill="#b9d3d6"/><rect x="300" width="120" height="150" fill="#e6f1ee"/><path d="M360 0v150M300 75h120" stroke="#9dbcc0" stroke-width="6"/><rect y="205" width="480" height="65" fill="#8a5a44"/>
      <g data-on="person" hidden><path d="M30 205q0-70 48-70t48 70z" fill="#4b4a6b"/><circle cx="78" cy="105" r="29" fill="#a9714f"/><path d="M49 103q2-36 31-34 27 0 27 32-28-2-36-14-6 12-22 16z" fill="#1d1616"/><rect x="22" y="58" width="112" height="148" fill="none" stroke="#e02d1b" stroke-width="4"/></g>
      <path d="M150 215q2-80 85-80t85 80z" fill="#224e8c"/><rect x="221" y="118" width="28" height="30" fill="#95603f"/>
      <g class="head"><ellipse cx="235" cy="88" rx="37" ry="43" fill="#b87a55"/><path d="M197 86q-3-50 40-48 39 0 36 48-10-10-14-24-30 12-50 4-4 12-12 20z" fill="#1d1616"/><g class="eyes" fill="#1d1616"><circle cx="222" cy="90" r="4"/><circle cx="250" cy="90" r="4"/><path d="M226 110q10 6 20 0" fill="none" stroke="#1d1616" stroke-width="3"/></g></g>
      <rect class="box" x="146" y="32" width="178" height="182" fill="none" stroke="#fff" stroke-width="4"/>
      <g data-on="phone" hidden><rect x="350" y="160" width="36" height="66" rx="6" fill="#17171c"/><rect x="354" y="167" width="28" height="50" fill="#7cc7ff"/><rect x="340" y="150" width="56" height="86" fill="none" stroke="#e02d1b" stroke-width="4"/></g></svg>
      <div class="row"><button data-set="phone" aria-pressed="true">Pick up a phone</button><button data-set="away" aria-pressed="false">Look away</button><button data-set="person" aria-pressed="false">Bring a friend</button></div>
      <output></output><small>Illustration. The real one watches a live webcam.</small></div>`

export function proctoring(el) {
  el.innerHTML = SCENE
  const says = { phone: 'phone in view', away: 'student looking away', person: 'extra person' }
  const show = () => {
    const on = [...el.querySelectorAll('[aria-pressed=true]')].map(b => b.dataset.set)
    el.querySelectorAll('[data-on]').forEach(g => g.toggleAttribute('hidden', !on.includes(g.dataset.on)))
    el.querySelector('.eyes').setAttribute('transform', on.includes('away') ? 'translate(17 -3)' : '')
    el.querySelector('output').textContent = on.length ? 'Alert: ' + on.map(o => says[o]).join(', ') : 'All clear'
  }
  el.querySelectorAll('button').forEach(b => b.onclick = () => { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); show() })
  show()
}
