// Ljud med Web Audio: julmelodierna spelas som syntade klockor, så inga
// ljudfiler behövs. Måste låsas upp av en knapptryckning (webbläsarkrav).

import { parseNotes } from './melody.js'

let ctx = null
let muted = false
let current = null

export function unlock () {
  try {
    const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    if (ctx.state === 'suspended') ctx.resume()
  } catch {
    // Inget ljud på den här enheten; spelet fungerar ändå.
  }
}

export function setMuted (m) {
  muted = m
  if (m) stopMelody()
}

export function isMuted () {
  return muted
}

function bell (dest, freq, at, dur, vol) {
  for (const [mult, level, type] of [[1, 1, 'triangle'], [2, 0.35, 'sine'], [3, 0.12, 'sine']]) {
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.type = type
    osc.frequency.value = freq * mult
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(vol * level, at + 0.015)
    g.gain.exponentialRampToValueAtTime(vol * level * 0.35, at + dur * 0.9)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur + 0.25)
    osc.connect(g).connect(dest)
    osc.start(at)
    osc.stop(at + dur + 0.3)
  }
}

/** Spelar melodin `loops` gånger. Returnerar total längd i sekunder (0 om tyst). */
export function playMelody (melody, { loops = 2, onEnd } = {}) {
  stopMelody()
  if (!ctx || muted) return 0
  const notes = parseNotes(melody.notes)
  const beat = 60 / melody.bpm
  const master = ctx.createGain()
  master.gain.value = 0.9
  master.connect(ctx.destination)
  let at = ctx.currentTime + 0.15
  const startAt = at
  for (let i = 0; i < loops; i++) {
    for (const nte of notes) {
      const dur = nte.beats * beat
      if (nte.freq) bell(master, nte.freq, at, dur, 0.22)
      at += dur
    }
    at += 1.2
  }
  const total = at - startAt
  const timer = setTimeout(() => {
    if (current?.master === master) {
      current = null
      onEnd?.()
    }
  }, total * 1000)
  current = { master, timer, onEnd }
  return total
}

export function stopMelody () {
  if (!current) return
  const { master, timer, onEnd } = current
  current = null
  clearTimeout(timer)
  try {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.03)
    setTimeout(() => master.disconnect(), 300)
  } catch {
    // Ljudkontexten kan redan vara stängd.
  }
  onEnd?.()
}

export function melodyPlaying () {
  return !!current
}

const SFX = {
  lock: [['E5', 0, 0.08]],
  correct: [['C5', 0, 0.12], ['E5', 0.1, 0.12], ['G5', 0.2, 0.12], ['C6', 0.3, 0.35]],
  wrong: [['E4', 0, 0.18], ['Eb4', 0.16, 0.18], ['D4', 0.32, 0.4]],
  start: [['G4', 0, 0.1], ['C5', 0.12, 0.1], ['E5', 0.24, 0.1], ['G5', 0.36, 0.3]],
  bock: [['A3', 0, 0.2], ['A3', 0.25, 0.2], ['F3', 0.5, 0.5]],
  fanfare: [['C5', 0, 0.15], ['C5', 0.18, 0.15], ['C5', 0.36, 0.15], ['E5', 0.54, 0.3], ['G5', 0.9, 0.2], ['E5', 1.12, 0.15], ['G5', 1.3, 0.7]]
}

export function sfx (name) {
  if (!ctx || muted || !SFX[name]) return
  const master = ctx.createGain()
  master.gain.value = 0.8
  master.connect(ctx.destination)
  const t0 = ctx.currentTime + 0.02
  for (const [note, at, dur] of SFX[name]) bell(master, parseNotes(note)[0].freq, t0 + at, dur, 0.2)
  setTimeout(() => master.disconnect(), 3000)
}
