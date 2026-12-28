// A day shared by several watches. Every picture comes from Blender (alat/jam.py); this puts them together for any time and from any side.
import { turning, melt, lite } from './putar.js'

const $ = (q) => document.querySelector(q), rad = Math.PI / 180, HOUR = 3600e3
const day = $('#day'), canvas = $('#watch'), ctx = canvas.getContext('2d', { alpha: false }), readout = $('#clock time'), button = $('#loupe'), nav = [...document.querySelectorAll('nav button')]
const calm = matchMedia('(prefers-reduced-motion: reduce)')

// from: the hour at which the watch has taken over; the minute hand brings it in during the hour before. opening: how far one can look in at the dial,
// mm from its middle, and how high that edge stands above it; behind: the same for the window in the back. high: mm above the dial.
// hang: how far the rotor is turned from its first picture when its heavy half hangs down. last: it has no hours, it comes after the day and lies in the box first.
const WATCHES = [
  { id: 'nautilus', label: 'Patek Philippe Nautilus 5711/1A-010', from: 5, beats: 8, ring: '#06131f', opening: [14.6, 2.2], behind: [13.2, 1.2], hang: 160, turns: [[8.4, 9], [10, 10.6]], high: { hour: 0.8, minute: 1.05, second: 1.3, date: -0.7 } },
  { id: 'datejust', label: 'Rolex Lady-Datejust 28', from: 13, beats: 8, ring: '#f3e3df', opening: [15.2, 3.4], turns: [], magnifier: true, high: { hour: 0.8, minute: 1.05, second: 1.3, date: -0.5 } },
  { id: 'serpenti', label: 'Bvlgari Serpenti Tubogas', from: 17, beats: 1, ring: '#f1c7ab', opening: [5.6, 1.2], turns: [], high: { hour: 0, minute: 0.27 } },
  { id: 'samurai', label: 'Seiko King Samurai SRPE35', from: 21, beats: 6, ring: '#f0dcae', opening: [15.6, 2.6], turns: [], magnifier: true, high: { hour: 0.8, minute: 1.05, second: 1.3, date: -0.5 } },
  { id: 'rm', label: 'Richard Mille RM 11-03 McLaren', last: true, beats: 8, ring: '#ffb98a', opening: [11.8, 1.8], behind: [12.2, 1.2], hang: 0, turns: [], high: { second: -0.4, hour: 0, minute: 0.3, chrono: 0.6, date: -1.5, month: -1.7 } },
]
await Promise.all(WATCHES.map(async (w) => {
  Object.assign(w, { aside: 0 }, await (await fetch(`aset/${w.id}/jam.json`)).json(), { angle: 0, own: 0, speed: 0, still: 1, glide: null, seen: 0, swing: 0, push: 0 })
  w.side = turning(w.id, w, () => wake())
}))
const chest = await (await fetch('aset/kotak/kotak.json')).json(), shelf = $('#box'), slots = [...shelf.querySelectorAll('button')], cards = [...document.querySelectorAll('article')]

// ---- pictures: fetched when they are first needed, unpacked beside the page
const store = new Map(), SMALL = /^\w+\/(angka|tegak|lebar|belakang|jarum|bayang|utuh|rotor\/\w+)$/, CELL = lite ? 0.5 : 1      // CELL: how large the hands and shadows are in a phone's sheets
function picture(name) {
  let p = store.get(name)
  if (!p) {
    store.set(name, p = { bitmap: null })
    fetch(`aset/${lite && SMALL.test(name) ? 'hp/' : ''}${name}.webp`).then((r) => { if (!r.ok) throw r.status; return r.blob() }).then((b) => createImageBitmap(b))
      .then((b) => { p.bitmap = b; draw(true) }, () => setTimeout(() => store.delete(name), 3000))
  }
  p.used = performance.now()
  return p.bitmap
}
const ready = (w) => [view, 'jarum', 'angka'].map((n) => picture(`${w.id}/${n}`)).every(Boolean)      // asks for all of them at once
setInterval(() => {                                // the loupe's pictures are large: keep them only while it is used
  const old = performance.now() - 20e3
  for (const [name, p] of store) if (name.includes('/fine/') && p.bitmap && p.used < old) { p.bitmap.close(); store.delete(name) }
}, 10e3)

// ---- place of the watch on the screen
let W = 0, H = 0, dpr = 1, scale = 1, cx = 0, cy = 0, view = 'lebar'
let pan = 0, slide = 0, room = 0, base = {}        // the box fills the screen; a narrow screen shows a part and is moved along it, in mm
function place() {
  dpr = Math.min(devicePixelRatio || 1, 2)
  const w = canvas.clientWidth, h = canvas.clientHeight, tall = w < h, box = WATCHES[0][view = tall ? 'tegak' : 'lebar']
  W = canvas.width = Math.round(w * dpr); H = canvas.height = Math.round(h * dpr)
  cx = W * (tall ? 0.5 : 0.665); cy = tall ? Math.max(H * 0.63, Math.min(H * 0.68, 178 * dpr + W * 40.5 / 55)) : H * 0.5      // upright the bracelet begins under the words
  scale = Math.max(tall ? W / 55 : H / 60, cx / -box[0], (W - cx) / box[2], cy / box[3], (H - cy) / -box[1])
  const [l, b, r, t] = chest.whole, z = Math.max(W / (r - l), H / (t - b))
  room = Math.max(0, (r - l - W / z) / 2); base = { z, y: ((t + b) / 2 + H / z / 2) * z }
  pan = slide = Math.min(room, Math.max(-room, slide))
  day.style.setProperty('--foot', `${(base.y - 74 * z) / dpr}px`); day.style.setProperty('--side', `${(W / 2 - 184 * z) / dpr}px`)
  spread()
}
function spread() {                                // the buttons lie over the cushions
  const z = base.z / dpr
  for (const b of slots) Object.assign(b.style, { left: `${W / 2 / dpr + (chest.watches[b.value].mid - pan - chest.pitch / 2) * z}px`, width: `${chest.pitch * z}px`, top: `${base.y / dpr - 62 * z}px`, height: `${124 * z}px` })
}

// ---- the day: which watch has which hours, and how much of the page an hour takes
const opened = Date.now(), at0 = new Date(opened), here = at0.getHours() + at0.getMinutes() / 60 + at0.getSeconds() / 3600
const until = (hour) => (hour - here + 48) % 24     // hours from the opening of the page
const EARLY = 0.6                                  // opened within such an hour, or shortly before it: the new watch is there already
const ROUND = WATCHES.filter((w) => !w.last), LAST = WATCHES.find((w) => w.last)
const changes = ROUND.map((w) => ({ w, a: until(w.from - 1 - EARLY) + EARLY })).filter((c) => c.a < 23).sort((a, b) => a.a - b.a)
const first = [...ROUND].sort((a, b) => until(a.from - 1 - EARLY) - until(b.from - 1 - EARLY)).at(-1)
function present(hours) {
  let w = first, next = null, part = 0
  for (const c of changes) if (hours >= c.a + 1) w = c.w; else if (hours > c.a) { next = c.w; part = hours - c.a }
  return { w, next, part }
}
// The Nautilus turns over at an hour of its own; a visitor who opens the page around then sees it later or earlier, and the front first.
const move = here >= 7.1 && here < 8.4 ? 1.3 : here >= 8.4 && here < 10.6 ? -2.2 : 0, over = WATCHES[0].turns = WATCHES[0].turns.map((t) => t.map((h) => h + move))
const PACE = [...ROUND.map((w) => [w.from - 1, w.from, 105]), [...over[0], 110], [over[0][1], over[1][0], 78], [...over[1], 110], [13, 17, 56], [17, 20, 60], [21, 24.4, 42]]      // from, to, hundredths of a screen for an hour; otherwise 30
const STEPS = 24 * 60, road = new Float64Array(STEPS + 1)
for (let i = 0; i < STEPS; i++) {
  let v = 0
  for (let k = -9; k <= 9; k += 3) { const h = (here + (i + k) / 60 + 24) % 24; v += (PACE.find(([a, b]) => h >= a && h < b || h + 24 >= a && h + 24 < b)?.[2] ?? 30) / 7 }
  road[i + 1] = road[i] + v / 60
}
const LONG = road[STEPS], LATE = LONG + 45, CAME = LATE + 90, OVER = CAME + 78, BACK = OVER + 141, SHUT = BACK + 85, FULL = SHUT + 90, OUT = FULL + 110, END = OUT + 45      // after the day the minute hand goes round once more and brings the last watch, which turns over and back; then once more, and it lies in the box, still close by; then the box moves away until all of it is seen
const way = (hours) => { const x = Math.min(STEPS, Math.max(0, hours * 60)), i = Math.min(STEPS - 1, Math.floor(x)); return road[i] + (road[i + 1] - road[i]) * (x - i) }
function hours(at) { let lo = 0, hi = STEPS; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (road[m] <= at) lo = m; else hi = m } return Math.min(24, (lo + (at - road[lo]) / (road[hi] - road[lo])) / 60) }

// A dial stands at cx, where the hand turns that wipes one watch over another. A watch whose dial is not its middle (the snake: w.aside mm) moves over
// as soon as no other one is wiped in, until its middle stands there; in the box and on the way out of it, it stands so all the time.
const wipes = [...changes.map((c) => [way(c.a), way(c.a + 1)]), [LATE, END]], clear = () => smooth(Math.min(...wipes.map(([a, b]) => Math.max(a - along, along - b))) / 30)
let put = 1                                        // 0: moved back, for the menu's hand that opens another watch
function middle(w) {
  if (!w.aside) return cx
  const k = pick.w === w ? 1 + (pick.k - 1) * smooth(pick.u - 1) : jump?.same === w ? 1 + (clear() - 1) * jump.s : clear()
  return cx + w.aside * scale * k * smooth(put)
}

let along = 0, target = 0, shown = 0, before = '', travel = 1   // place on the road, where the visitor scrolled to, the hours that makes, and how far the page scrolls
function scrolled() {
  const was = target
  target = Math.min(1, Math.max(0, scrollY / travel)) * END
  if (pick.to && Math.abs(target - pick.from) > 8) putBack()
  if (wish && Math.abs(target - wish.from) > 8) wish = null
  if (Math.abs(target - was) > 0.05) for (const w of WATCHES) if (!held || held.w !== w) home(w)
  wake()
}

// ---- texts: each at its own hour, in the order in which the hours come from now on
for (const el of document.querySelectorAll('section')) if (el.dataset.turn) el.dataset.hour = +el.dataset.turn + move; else if (el.dataset.instead && move < 0) el.dataset.hour = el.dataset.instead
const APART = 38, parts = [...document.querySelectorAll('section')].map((el) => ({ el, at: { end: LONG, last: CAME + 40, behind: OVER + 103, box: END }[el.dataset.at] ?? (el.dataset.hour ? way(until(+el.dataset.hour)) : 0), fixed: !el.dataset.hour })).sort((a, b) => a.at - b.at || b.fixed - a.fixed)
for (const p of parts) if (!p.fixed && (p.at < 2 * APART || p.at > LONG - 2 * APART)) { p.el.remove(); p.gone = true }      // too close to now: the first and the last text stand there
day.append(...parts.filter((p) => !p.gone).map((p) => p.el))

// ---- drawing
const lay = (c, im, b, at, zoom, alpha = 1) => { if (im) { c.globalAlpha = alpha; c.drawImage(im, at[0] + b[0] * zoom, at[1] - b[3] * zoom, (b[2] - b[0]) * zoom, (b[3] - b[1]) * zoom); c.globalAlpha = 1 } }
const angled = (c, degrees, paint, aside = 0, [x, y] = [0, 0]) => { c.save(); c.translate(aside + x, -y); c.rotate(degrees * rad); paint(); c.restore() }      // the picture stands with the hand: up is where the hand points
const between = (w, degrees) => { const n = degrees * w.angles / 360, i = Math.floor(n), wrap = (k) => ((k % w.angles) + w.angles) % w.angles; return [[wrap(i), 1], [wrap(i + 1), n - i]] }
function hands(c, w, t, close, tan = 0, names = Object.keys(w.strips)) {           // tan: of the angle by which the watch is turned; what stands above the dial moves aside, and its shadow, which is right from the front only, fades
  const s = picture(`${w.id}/bayang`), h = picture(`${w.id}/jarum`), clear = c.globalAlpha, dark = clear * Math.max(0, 1 - Math.abs(tan) / 0.2)
  if (s && dark) for (const name of names) angled(c, t[name], () => {      // all shadows first: they lie on the dial
    const a = w.atlas.shade[name], b = w.strips[name][1], [[i, ], [j, z]] = between(w, t[name])
    c.globalCompositeOperation = 'multiply'
    for (const [n, part] of [[i, 1 - z], [j, z]]) { c.globalAlpha = part * dark; c.drawImage(s, n * a.w * CELL, a.y * CELL, a.w * CELL, a.h * CELL, b[0], -b[3], b[2] - b[0], b[3] - b[1]) }
  }, 0, w.off?.[name])
  for (const name of names) angled(c, t[name], () => {
    const a = w.atlas.hand[name], b = w.strips[name][0]
    for (const [n, part] of between(w, t[name])) {
      const one = close && picture(`${w.id}/fine/${name}-${n}`)
      c.globalAlpha = part * clear
      if (one) c.drawImage(one, b[0], -b[3], b[2] - b[0], b[3] - b[1])
      else if (h) c.drawImage(h, n * a.w * CELL, a.y * CELL, a.w * CELL, a.h * CELL, b[0], -b[3], b[2] - b[0], b[3] - b[1])
    }
  }, w.high[name] * tan, w.off?.[name])
}
const printed = (w, t) => [['tanggal', t.date, w.window, w.high.date], ['bulan', t.month, w.month, w.high.month]].filter(([, , b]) => b)      // day, and month where there is one: folder, picture, place, height
function rotor(c, w) {
  const [box, shade] = w.rotor, turned = w.swing + w.hang, cells = between(w, turned), s = picture(`${w.id}/rotor/bayang`)
  angled(c, turned, () => {
    const veil = c.globalAlpha
    if (s) { c.globalCompositeOperation = 'multiply'; for (const [k, [n, part]] of cells.entries()) { c.globalAlpha = veil * (k ? part : 1 - cells[1][1]); c.drawImage(s, n * s.height, 0, s.height, s.height, shade[0], -shade[3], shade[2] - shade[0], shade[3] - shade[1]) } }
    c.globalCompositeOperation = 'source-over'
    for (const [n, part] of cells) { const im = picture(`${w.id}/rotor/${n}`); c.globalAlpha = veil * part; if (im) c.drawImage(im, box[0], -box[3], box[2] - box[0], box[3] - box[1]) }
  })
}
// A flat piece of the turned watch, `deep` mm in front of its axis and w.aside mm beside it: paint() gets it lying straight, mm from its middle.
function tilted(c, w, at, zoom, degrees, deep, [r, high], alpha, paint) {
  const front = w.deep.hands, cos = Math.cos(degrees * rad), sin = Math.sin(degrees * rad), size = (d) => w.far / (w.far + front - d * cos + w.aside * sin), over = (d) => at[0] + (d * sin + w.aside * (cos - 1)) * size(d) * zoom, flat = degrees > 90 ? size(deep) / (w.far / (w.far + front + deep)) : size(deep)
  c.save(); c.globalAlpha = alpha
  if (Math.abs(sin) > 1e-4) {                       // the edge of the opening stands higher and covers a part
    const up = deep + (cos < 0 ? -high : high), k = size(up)
    for (const [d, q] of [[up, k], [deep, size(deep)]]) { c.beginPath(); c.ellipse(over(d), at[1], r * Math.abs(cos) * q * zoom, r * q * zoom, 0, 0, 7); c.clip() }
  }
  c.translate(over(deep), at[1]); c.scale(Math.abs(cos) * flat * zoom, flat * zoom)
  paint(); c.restore()
}
function watch(c, w, t, at, zoom, close, dt) {
  const half = ((w.angle % 360) + 360) % 360, front = half < 1e-3 || half > 360 - 1e-3, back = Math.abs(half - 180) < 1e-3
  lay(c, picture(`${w.id}/${view}`), w[view], at, zoom)
  let seen = 0
  if (close && !back) lay(c, picture(`${w.id}/fine/dekat`), w.near, at, zoom)
  else if (!front || w.still < 1) {
    if (!close) seen = w.side.paint(c, at, zoom, half, w.speed, dt, front ? 1 - w.still : 1)
    if (back) {
      seen = 180
      lay(c, picture(`${w.id}/belakang`), w.frame, at, zoom, w.still)
      if (close) lay(c, picture(`${w.id}/fine/belakang`), w.back, at, zoom)
    }
  }
  if (!close) w.seen = seen ?? 0
  const s = close ? (back ? 180 : 0) : w.seen, off = Math.abs(((s % 360) + 540) % 360 - 180)
  if (off < 1e-3) {
    for (const [of, n, b] of printed(w, t)) lay(c, picture(`${w.id}/${of}/${n}`), b, at, zoom)
    c.save(); c.translate(...at); c.scale(zoom, zoom); hands(c, w, t, close); c.restore()
  } else if (off < 84) tilted(c, w, at, zoom, s > 180 ? s - 360 : s, w.deep.hands, w.opening, 1, () => {
    const tan = Math.tan(s * rad), k = Math.floor(s / w.step) * w.step, z = (s - k) / w.step
    const veil = (w.veil[k] ?? 0) * (1 - z) + (w.veil[(k + w.step) % 360] ?? 0) * z      // the sky in the crystal lies over them as well
    const past = w.magnifier && off > 20, small = past ? 0.67 : 1, there = w.month ? 1 : !w.magnifier ? (tan > 0 ? 1 : Math.min(1, Math.max(0, (26 - off) / 12))) : past ? Math.min(1, Math.max(0, (off - 44) / 8)) * (tan > 0) : Math.max(0, 1 - off / 9)      // a magnifier shows the date from the front only; far from the left one sees past it, from the right the rim hides it
    for (const [of, n, b, high] of printed(w, t)) { const ink = there && picture(`${w.id}/${of}/tinta-${n}`), x = (b[0] + b[2]) / 2 + high * tan; if (!ink) continue; c.globalAlpha = (1 - veil) * there; c.globalCompositeOperation = 'multiply'; c.drawImage(ink, x - (b[2] - b[0]) / 2 * small, -b[3] * small, (b[2] - b[0]) * small, (b[3] - b[1]) * small); c.globalCompositeOperation = 'source-over' }
    c.globalAlpha = 1 - veil * 0.4
    hands(c, w, t, close, tan)
  })
  else if (w.rotor && off > 100) tilted(c, w, at, zoom, s, w.deep.rotor, w.behind, melt(s), () => rotor(c, w))
}

// ---- the box: every watch on its cushion, at the time of now. One that is taken out comes close, and then its minute hand goes round once and opens its own world.
const pick = { w: null, u: 0, to: 0, from: 0, k: 1, gap: null }     // u: 0 in the box, 1 close by, 2 out of it; k: how far it was moved over (middle) and gap: how far its hands were from the time now, when it went in out of the day
let closing = 0, lead = 0                          // how far the box has come in after the day; how near the last watch still is in it: 1 as in its own world, 0 on its cushion
const sector = (c, x, y, from, part) => { c.beginPath(); c.moveTo(x, y); c.arc(x, y, W + H, (from - 90) * rad, (from - 90 + 360 * part) * rad); c.closePath(); c.clip() }
function inBox(c, time, who, u, turned) {          // who: the watch that is near, by u
  const q = chest.watches[who.id], near = scale / q.unit, z = base.z * (near / base.z) ** smooth(u), k = (z - base.z) / (near - base.z)
  const from = W / 2 - pan * base.z, x = from + (middle(who) - q.at * near - from) * k, y = base.y + (cy - base.y) * k
  lay(c, picture('kotak/utuh'), chest.whole, [x, y], z)
  if (u > 0) lay(c, picture(`kotak/${who.id}-${view}`), q[view], [x + q.at * z, y], z, Math.min(1, u * 4))
  for (const w of WATCHES) {
    const { at, unit } = chest.watches[w.id], t = time(w)
    if (Math.abs(x + at * z - W / 2) > W / 2 + 30 * z) continue
    if (w === who) { t.minute += turned; t.hour += lag() }
    c.save(); c.translate(x + at * z, y); c.scale(z * unit, z * unit)
    for (const [of, n, b] of printed(w, t)) { const ink = picture(`${w.id}/${of}/tinta-${n}`); if (ink) { c.globalCompositeOperation = 'multiply'; c.drawImage(ink, b[0], -b[3], b[2] - b[0], b[3] - b[1]); c.globalCompositeOperation = 'source-over' } }
    hands(c, w, t, false); c.restore()
  }
}
const lag = () => (pick.gap?.hour ?? 0) * smooth(pick.u - 1)
function take(w) {
  if (pick.w || closing < 1 || lead) return
  wish = null; Object.assign(pick, { w, u: 0, to: 2, from: target, k: 1, gap: null }); w.own = w.angle = 0; w.glide = null
  w.side.want(1); wake()
}
function putBack() {
  wish = null
  if (!pick.to) return
  if (stuck) button.click()
  pick.to = 0; pick.focus = document.activeElement === canvas || cards.some((a) => a.contains(document.activeElement))
  home(pick.w); wake()
}
function moves(dt) {                               // true while a watch is on its way out of the box or back
  if (Math.abs(slide - pan) > 0.05) { pan += (slide - pan) * (calm.matches ? 1 : 1 - Math.exp(-dt * 10)); spread() } else pan = slide
  if (!pick.w || pick.u === pick.to || jump) return pan !== slide
  if (!pick.to && pick.u === 2 && (pick.w.glide || !picture('kotak/utuh') || !picture(`kotak/${pick.w.id}-${view}`))) return true      // it faces the front first, or two of it are seen at once
  const there = ready(pick.w), out = pick.to > pick.u, by = calm.matches ? 2 : dt / (pick.u < 1 || !out && pick.u === 1 ? 1.05 : 0.85)
  pick.u = out ? Math.min(there ? pick.to : 1, pick.u + by) : Math.max(pick.to, pick.u - by)      // not before its own world is there
  if (pick.u === 2) { pick.w.side.want(lite ? 1 : 2); canvas.focus({ preventScroll: true }) }
  if (pick.u === 0) { if (pick.focus && closing === 1) slots.find((b) => b.value === pick.w.id).focus({ preventScroll: true }); pick.w = null }
  return true
}

// ---- the film of each watch: a small one without sound beside its text, which the minute hand wipes away with the watch; a click makes it fill the screen
const films = new Map([...document.querySelectorAll('#films button')].map((b) => [b.value, b])), cinema = $('#cinema'), big = cinema.querySelector('video')
const quiet = () => calm.matches || navigator.connection?.saveData
const small = () => W < H || H / dpr < 500           // the same as in gaya.css: everything in one row at the foot, and the film a button in it
function sill() {                                  // on a wide screen it fills the room between the longest text and the hours
  if (small()) { day.classList.remove('tight'); for (const k of ['--tile', '--sill']) day.style.removeProperty(k); return }
  const foot = Math.max(...[...day.querySelectorAll('section:not([data-at="box"]), article')].map((el) => el.offsetTop + el.offsetHeight)), hours = $('#clock').offsetTop, gap = Math.max(18, H / dpr * 0.03)
  const tile = Math.min(hours - foot - 2 * gap, H / dpr * 0.46)
  day.classList.toggle('tight', tile < 90); day.style.setProperty('--tile', `${tile}px`); day.style.setProperty('--sill', `${H / dpr - hours + gap}px`)
}
function reveal(shows, hub) {                      // shows: id -> [from, part] of the clock face round the hands, in which it is seen; hub: where those stand
  for (const [id, b] of films) {
    const [from, part] = shows[id] ?? [0, 0], v = b.firstElementChild, on = part > 1e-4
    b.style.visibility = on ? 'visible' : ''
    if (on && part < 1) {
      const n = Math.ceil(part * 8), far = (W + H) / dpr, x = hub / dpr - b.offsetLeft, y = cy / dpr - b.offsetTop, ray = (k) => { const a = (from + 360 * part * k / n - 90) * rad; return `${x + far * Math.cos(a)}px ${y + far * Math.sin(a)}px` }
      b.style.clipPath = `polygon(${x}px ${y}px, ${Array.from({ length: n + 1 }, (_, k) => ray(k)).join(', ')})`
    } else b.style.clipPath = ''
    if (on && !cinema.open && !quiet() && !small()) { if (!v.src) v.src = `aset/film/${id}-kecil.mp4`; if (v.paused) v.play().catch(() => {}) } else if (!v.paused) v.pause()
  }
}
const CLOCK = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }), lens = { on: false, x: 0, y: 0, size: 0 }

// ---- the menu: no way is travelled. The minute hand of the picture that is there goes round once, fast, opens the place that was asked for and stops at its time.
let jump = null                                    // old: that picture; from: where its minute hand stood; w: the watch in it, if its face is seen; name, film: what the page showed; t, s: 0..1
let wish = null                                    // to: what the menu asked for; w: the watch to go to in the box before it opens there; from: where the page was
function granted() {                               // on the way there. Out of the box: along it to that watch, close to it, and then its hand opens the day
  if (!wish || jump) return
  const { w, to } = wish, here = pick.u > 1 ? pick.w : scene().w
  if (!w) { if (!put || !here.aside || to === END) { wish = null; leap(to) } return }
  if (lead && !pick.w) {                           // the last watch is still close by: it goes back like one that was taken near
    Object.assign(pick, { w: here, u: lead, to: 0, focus: false, k: 1, gap: null })
    wish.from = END; scrollTo({ top: travel, behavior: 'instant' }); scrolled(); along = target
  } else if (!pick.w) {
    slide = Math.min(room, Math.max(-room, chest.watches[w.id].mid))
    if (Math.abs(slide - pan) < 4) Object.assign(pick, { w, u: 0, to: 1, from: target, focus: false, k: 1, gap: null })
  } else if (pick.w !== w) pick.to = 0
  else if (pick.u === 1) { wish = null; leap(to, w) } else pick.to = 1
}
function leap(to, same = null) {                    // same: the watch that is seen before and after
  if (Math.abs(to - along) < 1 && !pick.w) return
  const there = () => scrollTo({ top: to / END * travel, behavior: 'instant' })
  if (to === END && closing === 1 && !pick.w) return there()      // it is there already, close by
  const at = scene(), into = to === END && !closing && !at.next && !pick.w && !jump ? at.w : null, near = to === END ? into ?? (at.part > 0.5 ? at.next : at.w) : null      // near: the watch from which the box is seen first; while two of them share the screen the hand opens it
  if (!into && !calm.matches && canvas.classList.contains('ready')) {
    const old = document.createElement('canvas'), top = pick.u > 1 ? pick.w : closing ? null : scene().w, d = new Date(Date.now() + (pick.w || closing ? 0 : shown) * HOUR)
    old.width = W; old.height = H; old.getContext('2d').drawImage(canvas, 0, 0)
    if (!same) put = 0
    jump = { old, same, from: (d.getMinutes() * 6 + d.getSeconds() / 10) % 360, w: top && flat(top) && Math.round(top.angle / 180) % 2 === 0 ? top : null, name: document.body.dataset.watch, film: [...films].find(([, b]) => b.style.visibility)?.[0], t: 0, s: 0 }
  }
  for (const w of WATCHES) { w.own = w === into ? w.angle : 0; w.glide = null }
  Object.assign(pick, { w: near, u: into ? 2 : near ? 1 : 0, to: 0, focus: false, k: into ? clear() : 1, gap: into && { minute: ((shown % 1) + 1) % 1 * 360, hour: ((shown * 30 + 540) % 360 + 360) % 360 - 180 } })
  if (near) { pan = slide = Math.min(room, Math.max(-room, chest.watches[near.id].mid)); spread(); home(near) }      // to the box: the watch that is there goes in, seen from close by, and then all of them are
  there(); scrolled(); along = target; pick.from = target; wake()
}
function leaping(dt) {                             // true while the hand is on its way; it waits until what it opens is there
  if (!jump) return false
  const { w } = scene()
  if (closing === 1 ? picture('kotak/utuh') && (!pick.w || picture(`kotak/${pick.w.id}-${view}`)) : ready(w)) jump.t += dt / 1.15
  if (jump.t >= 1) jump = null; else jump.s = smooth(jump.t)
  return true
}
// ---- the time at the foot: figures made like the watch in whose world they stand (alat/angka.py), so the hand wipes them away with it. The text of the page is still there, unseen, for screen readers.
const plate = $('#clock'), SHEET = '0123456789:'
function figures(w, text) {                        // u: a tenth of the type size; a cell of the sheet is 7.2 of them wide and 9 high
  const sheet = picture(`${w.id}/angka`), cell = sheet?.width / SHEET.length, u = plate.offsetHeight / 8 * dpr, y = (plate.offsetTop + plate.offsetHeight) * dpr - 8.45 * u
  if (!sheet) return
  let x = plate.offsetLeft * dpr - 0.3 * u          // the figures begin where the words above them do
  for (const ch of text) { const wide = ch === ':' ? 2.9 : 5.7; ctx.drawImage(sheet, SHEET.indexOf(ch) * cell, 0, cell, sheet.height, x - (7.2 - wide) / 2 * u, y, 7.2 * u, 9 * u); x += wide * u }
}
function scene() {                                 // which watch, which one is coming, and how far
  const p = present(shown + (Date.now() - opened) / HOUR)
  return !LAST || along <= LATE ? p : along >= CAME ? { w: LAST, next: null, part: 0 } : { w: p.w, next: LAST, part: smooth((along - LATE) / (CAME - LATE)), late: true }
}
function draw(force, dt = 0.016) {
  if (!W) return
  const now = Date.now(), d = new Date(now + shown * HOUR), { w, next, part, late } = scene(), beat = (v) => Math.floor(now / 1000 * v.beats) / v.beats % 60
  const clock = (d) => { const m = d.getHours() * 60 + d.getMinutes() + (d.getSeconds() + d.getMilliseconds() / 1000) / 60; return (v) => ({ hour: m / 2 % 360, minute: m * 6 % 360, second: beat(v) * 6, chrono: 0, date: d.getDate(), month: d.getMonth() + 1 }) }
  const time = clock(d), real = clock(new Date(now)), coming = !closing && next && ready(next) ? next : null, out = pick.u > 1 ? pick.w : null, top = out ?? w
  const mark = [time(w).minute.toFixed(1), shown.toFixed(4), ...(closing ? WATCHES : coming ? [w, coming] : [w]).map(beat), part.toFixed(4), jump?.s, put.toFixed(3), lens.x | 0, lens.y | 0, lens.size.toFixed(3), top.angle.toFixed(2), top.still.toFixed(2), top.swing.toFixed(2), closing.toFixed(4), lead.toFixed(4), pick.u.toFixed(3), pan.toFixed(2)].join(' ')
  if (!force && mark === before) return
  if (!closing && !jump && canvas.classList.contains('ready') && !ready(w)) return      // on a slow line: the watch before it stays, with its own words, until this one is there
  before = mark
  const shows = {}, hour = CLOCK.format(d), today = CLOCK.format(new Date(now)), beside = W > H && out      // upright the button to put it back stands in the place of the time
  const long = jump && 360 + ((closing === 1 ? real : time)(w).minute - jump.from + 720) % 360, edge = jump && Math.min(360, long * jump.s)
  const sweep = 360 * smooth(closing), start = late ? time(w).minute : 0, passed = coming ? late ? 360 * part : time(w).minute : 0, more = jump ? long * (jump.s - 1) : late && coming ? passed : 0      // where the hand that wipes began, how far it is, and how much of that is not the time
  if (closing < 1) { const t = time(w); shows[w.id] = coming ? [start + passed, 1 - passed / 360] : [t.minute + sweep, 1 - sweep / 360]; t.minute += sweep + more; watch(ctx, w, t, [middle(w), cy], scale, false, dt); figures(w, hour) }
  if (coming) {                                     // the minute hand wipes the next watch in
    const t = time(coming); t.minute += more
    ctx.save(); sector(ctx, cx, cy, start, passed / 360); shows[coming.id] = [start, passed / 360]
    watch(ctx, coming, t, [cx, cy], scale, false, dt); figures(coming, hour)
    ctx.restore()
  }
  const spin = (360 + (pick.gap?.minute ?? 0)) * smooth(pick.u - 1), its = pick.w && spin > (630 - real(pick.w).minute) % 360      // its: the words stand in the world of the watch that is out
  if (closing) {                                    // and once more, after the day, the box
    ctx.save(); if (closing < 1) sector(ctx, cx, cy, real(w).minute, sweep / 360)
    if (pick.u < 2) inBox(ctx, real, pick.w ?? w, pick.w ? pick.u : lead, pick.w ? spin : sweep)
    if (out) {
      const t = real(out)
      if (pick.u < 2) sector(ctx, middle(out), cy, t.minute, Math.min(1, spin / 360))
      shows[out.id] = [t.minute, Math.min(1, spin / 360)]; t.minute += spin; t.hour += lag()
      watch(ctx, out, t, [middle(out), cy], scale, false, dt); if (beside) figures(out, pick.gap ? readout.textContent : today)
    }
    ctx.restore()
  }
  if (jump) {
    const who = closing === 1 ? jump.w : w, fade = closing === 1 ? 1 - smooth(jump.s * 5 - 4) : 1
    ctx.save(); if (edge) sector(ctx, middle(w), cy, jump.from + edge, 1 - edge / 360); ctx.drawImage(jump.old, 0, 0); ctx.restore()
    if (who && jump.s) { ctx.save(); ctx.translate(middle(w), cy); ctx.scale(scale, scale); ctx.globalAlpha = fade; hands(ctx, who, { minute: jump.from + long * jump.s }, false, 0, ['minute']); ctx.restore() }
    for (const id in shows) shows[id] = [jump.from, edge / 360]
    if (jump.film) shows[jump.film] = shows[jump.film] ? [0, 1] : [jump.from + edge, 1 - edge / 360]
  }
  reveal(shows, middle(jump ? w : top))
  if (picture(`${w.id}/${view}`)) canvas.classList.add('ready')
  if (lens.size > 0.01) {
    const r = Math.min(W * 0.36, H * 0.23) * lens.size, zoom = 3.2, { x, y } = lens
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip()
    watch(ctx, top, (out ? real : time)(top), [x + (middle(top) - x) * zoom, y + (cy - y) * zoom], scale * zoom, true, dt)
    ctx.restore()
    ctx.beginPath(); ctx.arc(x, y, r + 5 * dpr, 0, 7); ctx.lineWidth = 11 * dpr; ctx.strokeStyle = top.ring; ctx.stroke()
  }
  const early = jump && edge < (630 - jump.from) % 360,      // the hand has not yet passed the words, which stand on the left
     text = early || pick.gap && its ? readout.textContent : out || closing === 1 ? today : hour
  if (readout.textContent !== text) { readout.textContent = text; readout.dateTime = text }
  const own = its ? pick.w : sweep > (648 - real(w).minute) % 360 ? null : coming && part > 0.8 ? coming : w, name = early ? jump.name : own?.id ?? 'box'
  if (document.body.dataset.watch !== name) {
    document.body.dataset.watch = name; canvas.tabIndex = own ? 0 : -1
    if (own) canvas.setAttribute('aria-label', `${own.label}, showing the time. Arrow keys turn it.`)
    for (const b of nav) { b.setAttribute('aria-current', b.value === name); if (b.value === name) b.parentElement.scrollTo({ left: b.offsetLeft - (innerWidth - b.offsetWidth) / 2, behavior: calm.matches ? 'instant' : 'smooth' }) }
  }
  const face = Math.abs(((top.angle % 360) + 540) % 360 - 180), say = face < 50 ? 'Front' : face < 130 ? 'Side' : 'Back'
  if (canvas.ariaValueNow !== `${Math.round(face / 5) * 5}`) { canvas.setAttribute('aria-valuetext', say); canvas.ariaValueNow = `${Math.round(face / 5) * 5}` }
  for (const p of parts) p.el.classList.toggle('on', !early && !coming && !pick.w && Math.abs(along - p.at) < APART)
  for (const a of cards) a.classList.toggle('on', pick.to === 2 && pick.u > 1.7 && a.dataset.pick === pick.w.id)
  shelf.classList.toggle('on', !jump && closing === 1 && !lead && !pick.w)
}

// ---- turning: by hand, and where the day turns the watch over by itself
const smooth = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * k * (k * (6 * k - 15) + 10) }
const byDay = (w, hour) => w.turns.reduce((sum, [a, b]) => sum + 180 * smooth((hour - a) / (b - a)), 0)
let held = null
function release(w, speed, to) {                   // where it stops is decided now, and then one curve leads there; near the front it stops exactly there, and anywhere behind on the back: in between the bracelet is half gone
  const rest = w.angle - w.own, stop = lite ? 4 : w.step      // only at an angle that has a picture of its own
  if (to === undefined) { to = w.angle + speed / 3.2; const side = Math.round(to / 180) * 180; to = Math.abs(to - side) < (side / 180 % 2 ? 46 : 24) ? side : Math.round(to / stop) * stop }
  to -= rest
  const enough = Math.abs(4 * (to - w.own) / speed), long = Math.abs(speed) > 2 && speed * (to - w.own) > 0 ? Math.max(0.35, Math.min(enough, 1.6)) : 0.7
  w.glide = { from: w.own, to, speed: Math.abs(speed) > 2 && speed * (to - w.own) > 0 ? Math.min(Math.abs(speed), Math.abs(4 * (to - w.own) / long)) * Math.sign(speed) : 0, long, t: 0 }
  wake()
}
const home = (w) => { const to = Math.round(w.own / 360) * 360; if (Math.abs(w.own - to) > 1e-3 && w.glide?.to !== to) w.glide = { from: w.own, to, speed: 0, long: 0.9, t: 0 } }
function step(w, dt, current) {
  const g = w.glide, was = w.angle
  if (g) {
    const u = calm.matches ? 1 : Math.min((g.t += dt) / g.long, 1), far = g.to - g.from, k = g.speed * g.long - 3 * far
    w.own = g.to + (1 - u) ** 3 * (k * u - far)
    if (u === 1) { w.glide = null; w.own = g.to % 360 }
  }
  const hour = ((here + shown) % 24 + 24) % 24
  w.angle = w.own + (current && !pick.w ? w.last ? 180 * (smooth((along - OVER) / 65) + smooth((along - BACK) / 65)) : byDay(w, hour) : 0)
  if (Math.abs(w.angle - was) > 180) w.speed = 0; else w.speed = (w.angle - was) / dt
  const exact = Math.abs(w.angle / 180 - Math.round(w.angle / 180)) < 1e-5
  if (exact && Math.abs(w.speed) < 1e-3 && held?.w !== w) w.still = Math.min(1, w.still + dt / 0.16); else w.still = 0
  if (w.rotor && current) {                         // a half disc of gold on a ball bearing: it hangs down, and every move swings it
    w.push += (-38 * Math.sin(w.swing * rad) / rad - 0.55 * w.push + (w.speed - (w.old ?? 0)) * 6) * dt
    w.old = w.speed; w.swing += w.push * dt
    if (Math.abs(w.push) < 0.4 && Math.abs(w.swing) < 0.2) w.push = w.swing = 0
  }
  return g || w.still < 1 && exact || Math.abs(w.speed) > 1e-3 || w.rotor && current && (w.push || w.swing) && Math.abs(((w.angle % 360) + 360) % 360 - 180) < 80
}

// ---- the page moves only while something moves; the seconds hand wakes it
let frame = 0, last = 0
function wake() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick) } }
function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; frame = 0
  const goal = pick.w ? Math.max(target, OUT) : target, rest = goal - along      // a watch that is out goes back first
  along = calm.matches || Math.abs(rest) < 0.02 ? goal : along + rest * (1 - Math.exp(-dt * 7))
  shown = hours(along); closing = Math.min(1, Math.max(0, (along - SHUT) / (FULL - SHUT)))
  lead = closing && Math.min(1, Math.max(0, (OUT - along) / (OUT - FULL))); if (calm.matches) lead = Math.round(lead)
  if (lead) slide = Math.min(room, Math.max(-room, chest.watches[scene().w.id].mid))      // a narrow screen comes to rest at this watch
  granted()
  let busy = moves(dt) || !!wish
  if (leaping(dt)) busy = true
  const back = jump ? !jump.same : wish && !wish.w
  if (put !== (back ? 0 : 1)) { put = Math.min(1, Math.max(0, put + (calm.matches ? 1 : dt / (back ? 0.4 : 0.9)) * (back ? -1 : 1))); busy = true }
  const { w, next } = pick.w ? { w: pick.w } : scene()
  for (const v of WATCHES) if (step(v, dt, v === w)) busy = true
  const to = lens.on ? 1 : 0
  lens.size += (to - lens.size) * (calm.matches ? 1 : 1 - Math.exp(-dt * 14))
  if (Math.abs(lens.size - to) < 0.004) lens.size = to
  ahead(w, next)
  draw(false, dt)
  if (along !== goal || lens.size !== to || held || busy) wake()
}
setInterval(() => { if (!document.hidden) draw() }, 1000 / 24)
function ahead(w, next) {                          // fetch what is needed soon
  const hour = (here + shown) % 24, soon = w.last || w.turns.length && hour > w.turns[0][0] - 2.5 && hour < w.turns.at(-1)[1]
  if (soon || w.own) w.side.want(2)
  if (w.rotor && (soon || w.own || pick.w)) { picture(`${w.id}/belakang`); picture(`${w.id}/rotor/bayang`); for (let i = 0; i < w.angles; i++) picture(`${w.id}/rotor/${i}`) }
  if (along > 20 && canvas.classList.contains('ready')) for (const v of WATCHES) ready(v)      // whoever scrolls will meet them all
  if (next) picture(`${next.id}/bayang`)
  if (along > LONG - 300) { picture('kotak/utuh'); picture(`kotak/${(LAST ?? w).id}-${view}`); if (closing === 1) for (const v of WATCHES) picture(`kotak/${v.id}-${view}`) }
}

// ---- by hand: move sideways to turn it, hold still for the loupe; or use the button and the arrow keys
const current = () => { const c = scene(); return !closing ? c : { w: pick.w ?? c.w, next: pick.u === 2 && pick.to ? null : c.w } }      // nothing can be turned while it is on its way
const spot = (e) => { const r = canvas.getBoundingClientRect(); lens.x = (e.clientX - r.left) * dpr; lens.y = (e.clientY - r.top) * dpr - (e.pointerType === 'touch' ? H * 0.13 : 0); wake() }
const hold = (on) => { lens.on = on; canvas.classList.toggle('held', on); button.setAttribute('aria-pressed', on); label(); wake() }
const label = () => { button.textContent = small() ? lens.on ? 'Put down' : 'Loupe' : lens.on ? 'Put the loupe down' : 'Use the loupe' }
let press = 0, stuck = false
const flat = (w) => Math.abs(w.angle / 180 - Math.round(w.angle / 180)) < 1e-4 && !w.glide
canvas.addEventListener('pointerdown', (e) => {
  const { w, next } = current()
  if (e.button || held) return
  if (stuck) { spot(e); held = { id: e.pointerId, lens: true }; return }
  canvas.setPointerCapture(e.pointerId)
  held = { id: e.pointerId, w: next ? null : w, x: e.clientX, y: e.clientY, last: e.clientX, turn: false, trail: [] }
  if (flat(w) && !next) press = setTimeout(() => { if (held && !held.turn) { spot(e); held.lens = true; hold(true) } }, 260)
  w.side.want(2)
})
canvas.addEventListener('pointermove', (e) => {
  if (!held || e.pointerId !== held.id) return
  if (held.lens) return spot(e)
  const { w } = held
  if (!w) return
  if (!held.turn && Math.abs(e.clientX - held.x) > 5) { held.turn = true; held.last = e.clientX; clearTimeout(press); w.glide = null; canvas.classList.add('turning') }
  if (!held.turn) return
  const by = (e.clientX - held.last) * (W < H ? 290 / canvas.clientWidth : 0.36)
  held.last = e.clientX; w.own += by
  held.trail.push([e.timeStamp, by]); while (held.trail[0][0] < e.timeStamp - 90) held.trail.shift()
  wake()
})
for (const k of ['pointerup', 'pointercancel']) canvas.addEventListener(k, (e) => {
  if (!held || e.pointerId !== held.id) return
  clearTimeout(press)
  const h = held; held = null
  canvas.classList.remove('turning')
  if (h.lens && !stuck) hold(false)
  if (h.turn) { const t = h.trail.filter(([a]) => a > e.timeStamp - 90), long = t.length > 1 ? (e.timeStamp - t[0][0]) / 1000 : 0; release(h.w, long > 0.01 ? t.slice(1).reduce((s, [, b]) => s + b, 0) / long : 0) }
})
canvas.addEventListener('touchmove', (e) => { if (held?.lens || held?.turn) e.preventDefault(); else if (held && Math.abs(e.touches[0].clientY - held.y) > 8) clearTimeout(press) }, { passive: false })
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
canvas.addEventListener('pointerenter', () => current().w.side.want(1))
const LOOK = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
canvas.addEventListener('keydown', (e) => {
  const { w, next } = current(), go = LOOK[e.key]?.[0]
  if (!go || next || stuck) return
  e.preventDefault(); w.side.want(2)
  release(w, 0, (w.glide ? w.glide.to + w.angle - w.own : w.angle) + go * 30)
})
button.addEventListener('click', () => {
  const { w } = current()
  stuck = !stuck
  if (stuck) { lens.x = middle(current().w); lens.y = cy - 9.5 * scale; if (!flat(w)) release(w, 0, Math.round(w.angle / 180) * 180) }
  hold(stuck)
})
button.addEventListener('keydown', (e) => {
  const go = LOOK[e.key]
  if (go && stuck) { e.preventDefault(); lens.x += go[0] * 1.5 * scale; lens.y += go[1] * 1.5 * scale; wake() }
  if (e.key === 'Escape' && stuck) button.click()
})
for (const b of slots) {
  b.addEventListener('click', () => { if (!drag?.moved) take(WATCHES.find((w) => w.id === b.value)) })
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { slide = Math.min(room, Math.max(-room, chest.watches[b.value].mid)); wake() } })
}
let drag = null                                    // a narrow screen: along the box with the finger, and it stops at a cushion
shelf.addEventListener('pointerdown', (e) => { wish = null; drag = { id: e.pointerId, x: e.clientX, from: pan, moved: false, trail: [] } })
shelf.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id || drag.up || room < 20) return
  const by = e.clientX - drag.x
  if (!drag.moved && Math.abs(by) > 6) { drag.moved = true; shelf.setPointerCapture(e.pointerId) }
  if (!drag.moved) return
  drag.trail.push([e.timeStamp, by]); while (drag.trail[0][0] < e.timeStamp - 90) drag.trail.shift()
  pan = slide = Math.min(room, Math.max(-room, drag.from - by * dpr / base.z)); spread(); wake()
})
for (const k of ['pointerup', 'pointercancel']) shelf.addEventListener(k, (e) => {
  if (!drag?.moved || drag.up) return
  const [[a, x0], [b, x1]] = [drag.trail[0], drag.trail.at(-1)], speed = b > a ? (x1 - x0) / (b - a) * dpr / base.z : 0      // mm a millisecond
  drag.up = true; slide = Math.min(room, Math.max(-room, Math.round((pan - speed * 220) / chest.pitch) * chest.pitch)); wake()
})
for (const a of cards) a.querySelector('button').addEventListener('click', putBack)
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !stuck && !cinema.open) putBack() })
for (const b of nav) b.addEventListener('pointerenter', () => { for (const p of b.value === 'box' ? ['kotak/utuh', `kotak/${scene().w.id}-${view}`] : [`${b.value}/${view}`, `${b.value}/jarum`, `${b.value}/angka`, ...(closing ? [`kotak/${b.value}-${view}`] : [])]) picture(p) })      // ready before the click
for (const b of nav) b.addEventListener('click', () => {      // to the opening, to the first text about that watch, or to the box
  wish = null
  if (b.value === 'box' && pick.w) return putBack()
  if (stuck) button.click()
  const c = changes.find((c) => c.w.id === b.value), own = (p) => { const h = hours(p.at), at = present(h); return !p.gone && h > c.a + 1 && p.at < LONG && at.w === c.w && !at.next }
  const to = b.value === 'box' ? END : b.value === LAST?.id ? CAME + 40 : first.id === b.value ? 0 : c ? parts.find(own)?.at ?? way(c.a + 1.02) : LONG
  if (Math.abs(to - target) < 1 && !pick.w && !jump) return
  wish = { to, w: to !== END && closing === 1 && !jump && pick.to !== 2 ? WATCHES.find((w) => w.id === b.value) : null, from: target }; wake()
})

const change = (f) => document.startViewTransition && !calm.matches ? document.startViewTransition(f) : f()
for (const [id, b] of films) b.addEventListener('click', () => {      // the small picture itself grows until it fills the screen
  const small = b.firstElementChild
  small.style.viewTransitionName = 'film'
  change(() => { small.style.viewTransitionName = ''; big.src = `aset/film/${id}.mp4`; big.poster = small.poster; cinema.showModal(); draw(true); big.play().catch(() => {}) })
  cinema.film = small
})
cinema.addEventListener('cancel', (e) => { e.preventDefault(); shut() })
cinema.lastElementChild.addEventListener('click', shut)
function shut() {
  if (!cinema.open) return
  big.pause()
  change(() => { cinema.close(); big.removeAttribute('src'); big.load(); cinema.film.style.viewTransitionName = 'film'; draw(true) })?.finished.finally(() => { cinema.film.style.viewTransitionName = '' })
}

let was = ''
const size = () => {                                // the bar of a phone's browser comes and goes while one scrolls: that is no new size, the stage is as high as without it
  const now = [canvas.clientWidth, canvas.clientHeight, devicePixelRatio].join()
  if (now === was) return
  was = now; jump = null; day.style.height = `calc(${END}vh + 100vh)`; travel = day.offsetHeight - canvas.clientHeight
  place(); sill(); label(); scrolled(); draw(true)
}
document.fonts.ready.then(sill)
size()
addEventListener('resize', size)
addEventListener('scroll', scrolled, { passive: true })
// first what is on the screen, then the watches that come after it
for (const w of new Set([first, ...changes.map((c) => c.w), ...WATCHES])) {
  const names = [view, 'jarum', 'angka', 'bayang', ...printed(w, { date: new Date().getDate(), month: new Date().getMonth() + 1 }).map(([of, n]) => `${of}/${n}`)]
  names.forEach((n) => picture(`${w.id}/${n}`))
  for (let i = 0; i < 400 && !names.every((n) => picture(`${w.id}/${n}`)); i++) await new Promise((ok) => setTimeout(ok, 50))
}
picture('kotak/utuh')
const blank = document.createElement('canvas').getContext('2d')
const warm = (w, times = 40) => { if (w.side.paint(blank, [0, 0], scale, 3, 0, 0.016, 1) === null && times) setTimeout(warm, 250, w, times - 1) }      // the graphics card prepares itself at the first picture: before the visitor's hand does it
setTimeout(() => { const { w } = current(); w.side.want(lite ? 0 : 1); warm(w) }, 600)
