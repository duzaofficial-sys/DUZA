// DUZA sound effects. They are made inside the browser, so no sound files are needed.
// To change how loud a sound is, change its "gain" numbers (bigger = louder).
let ctx = null
let master = null
let echoIn = null
let pending = null
let unlockInstalled = false

export function soundEnabled() {
  try {
    return localStorage.getItem('duzaSound') !== 'off'
  } catch (e) {
    return true
  }
}

export function setSoundEnabled(on) {
  try {
    localStorage.setItem('duzaSound', on ? 'on' : 'off')
  } catch (e) {}
}

function getCtx() {
  if (typeof window === 'undefined') return null
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    master = ctx.createGain()
    master.gain.value = 1
    // a limiter, so loud sounds stay clean
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.knee.value = 12
    comp.ratio.value = 6
    comp.attack.value = 0.002
    comp.release.value = 0.15
    master.connect(comp)
    comp.connect(ctx.destination)
    // a little echo that makes the chime sparkle
    echoIn = ctx.createGain()
    const delay = ctx.createDelay(0.6)
    delay.delayTime.value = 0.17
    const feedback = ctx.createGain()
    feedback.gain.value = 0.3
    const wet = ctx.createGain()
    wet.gain.value = 0.35
    echoIn.connect(delay)
    delay.connect(feedback)
    feedback.connect(delay)
    delay.connect(wet)
    wet.connect(master)
  }
  return ctx
}

function tone(freq, start, dur, opts = {}) {
  const { type = 'sine', gain = 0.2, attack = 0.006, to = null, echo = false } = opts
  const o = ctx.createOscillator()
  const g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, start)
  if (to) o.frequency.exponentialRampToValueAtTime(to, start + dur)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(gain, start + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  o.connect(g)
  g.connect(master)
  if (echo) g.connect(echoIn)
  o.start(start)
  o.stop(start + dur + 0.05)
}

function noiseSource(seconds) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  const src = ctx.createBufferSource()
  src.buffer = buffer
  return src
}

// A crisp, light click (used after accepting the terms)
function click(t) {
  tone(1800, t, 0.05, { type: 'triangle', gain: 0.13, to: 1200 })
  const n = noiseSource(0.03)
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 3500
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.07, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025)
  n.connect(hp)
  hp.connect(g)
  g.connect(master)
  n.start(t)
  n.stop(t + 0.03)
}

// A louder, punchy click (used when something is added to the cart)
function cartClick(t) {
  tone(200, t, 0.07, { gain: 0.34, to: 90, attack: 0.002 })
  tone(2400, t, 0.06, { type: 'triangle', gain: 0.3, to: 1100, attack: 0.001 })
  const n = noiseSource(0.04)
  const hp = ctx.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 2200
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.34, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03)
  n.connect(hp)
  hp.connect(g)
  g.connect(master)
  n.start(t)
  n.stop(t + 0.04)
}

// A bright, confident login sound: a quick upward sweep, then three rising notes
function login(t) {
  tone(130, t, 0.28, { gain: 0.26, to: 85, attack: 0.004 })
  const sweep = noiseSource(0.25)
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.value = 1.1
  bp.frequency.setValueAtTime(600, t)
  bp.frequency.exponentialRampToValueAtTime(5200, t + 0.16)
  const sg = ctx.createGain()
  sg.gain.setValueAtTime(0.0001, t)
  sg.gain.exponentialRampToValueAtTime(0.2, t + 0.05)
  sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
  sweep.connect(bp)
  bp.connect(sg)
  sg.connect(master)
  sweep.start(t)
  sweep.stop(t + 0.25)

  const notes = [659.25, 880, 1318.5]
  notes.forEach((f, i) => {
    const s = t + 0.07 + i * 0.085
    const dur = i === notes.length - 1 ? 0.95 : 0.4
    tone(f, s, dur, { type: 'triangle', gain: 0.3, attack: 0.006, echo: true })
    tone(f * 2, s, dur * 0.6, { gain: 0.1, attack: 0.006, echo: true })
  })
  tone(2637, t + 0.34, 0.55, { gain: 0.08, attack: 0.01, echo: true })
}

// A whoosh that rushes in from the left and settles in the middle, peaking early
function whoosh(t) {
  const dur = 0.8
  const src = noiseSource(dur + 0.1)
  const bp = ctx.createBiquadFilter()
  bp.type = 'bandpass'
  bp.Q.value = 0.8
  bp.frequency.setValueAtTime(300, t)
  bp.frequency.exponentialRampToValueAtTime(3800, t + 0.28)
  bp.frequency.exponentialRampToValueAtTime(700, t + dur)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(0.6, t + 0.17)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  src.connect(bp)
  bp.connect(g)
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner()
    p.pan.setValueAtTime(-0.95, t)
    p.pan.linearRampToValueAtTime(0, t + 0.5)
    g.connect(p)
    p.connect(master)
  } else {
    g.connect(master)
  }
  src.start(t)
  src.stop(t + dur + 0.1)
}

// A pleasant rising chime (order confirmed)
function chime(t) {
  const notes = [1046.5, 1318.5, 1568.0, 2093.0]
  notes.forEach((f, i) => {
    const s = t + i * 0.11
    const dur = i === notes.length - 1 ? 1.8 : 1.0
    tone(f, s, dur, { gain: 0.17, attack: 0.008, echo: true })
    tone(f * 2, s, dur * 0.6, { gain: 0.05, attack: 0.008, echo: true })
    tone(f * 3, s, dur * 0.35, { gain: 0.02, attack: 0.008 })
  })
}

function run(name) {
  const t = ctx.currentTime + 0.005
  if (name === 'click') click(t)
  else if (name === 'pop') cartClick(t)
  else if (name === 'login') login(t)
  else if (name === 'whoosh') whoosh(t)
  else if (name === 'chime') chime(t)
}

function installUnlock() {
  if (unlockInstalled || typeof window === 'undefined') return
  unlockInstalled = true
  const handler = () => {
    const c = getCtx()
    if (!c) return
    c.resume()
      .then(() => {
        if (pending && Date.now() - pending.at < 20000 && c.state === 'running') {
          const name = pending.name
          pending = null
          run(name)
        }
      })
      .catch(() => {})
  }
  ;['pointerdown', 'touchstart', 'touchend', 'mousedown', 'keydown', 'click'].forEach((ev) =>
    window.addEventListener(ev, handler, { passive: true })
  )
}

// Gets the sound system ready early, so the first sound plays without any delay
export function warmUp() {
  try {
    if (typeof window === 'undefined' || !soundEnabled()) return
    const c = getCtx()
    if (!c) return
    installUnlock()
    c.resume().catch(() => {})
  } catch (e) {}
}

export function playSound(name) {
  try {
    if (typeof window === 'undefined' || !soundEnabled()) return
    const c = getCtx()
    if (!c) return
    installUnlock()
    if (c.state === 'running') {
      run(name)
      return
    }
    c.resume()
      .then(() => {
        if (c.state === 'running') run(name)
        else if (name === 'chime') pending = { name, at: Date.now() }
      })
      .catch(() => {
        if (name === 'chime') pending = { name, at: Date.now() }
      })
  } catch (e) {}
}