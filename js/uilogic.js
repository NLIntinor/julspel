// Små rena hjälpfunktioner till gränssnittet, skilda från DOM-koden för att
// kunna testas.

import { normalizeCode } from './net.js'
import { FINAL_HEARTBEAT_MS } from './host.js'

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

export function esc (v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c])
}

export function fmt (n) {
  return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
}

/** En etikett per lucka: före första kortet, mellan varje par och efter sista. */
export function slotLabels (timeline) {
  if (!timeline.length) return ['Här']
  const out = ['Före ' + timeline[0].year]
  for (let i = 1; i < timeline.length; i++) {
    const a = timeline[i - 1].year
    const b = timeline[i].year
    out.push(a === b ? 'Samma år som ' + a : `Mellan ${a} och ${b}`)
  }
  out.push('Efter ' + timeline.at(-1).year)
  return out
}

export function standings (players) {
  return players.slice().sort((a, b) => b.score - a.score)
}

export function estimateRows (view) {
  const { correct, results } = view.reveal
  return view.players
    .map((p) => {
      const r = results[p.id] ?? { answered: false, pts: 0, value: null }
      return { id: p.id, name: p.name, avatar: p.avatar, value: r.value, pts: r.pts, diff: r.answered ? Math.abs(r.value - correct) : null }
    })
    .sort((a, b) => (a.diff ?? Infinity) - (b.diff ?? Infinity))
}

/** Väljer en rad som är stabil för samma nyckel, så texten inte byts vid omritning. */
export function pickLine (lines, key) {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  return lines[(h >>> 0) % lines.length]
}

export function joinUrl (href, code) {
  const u = new URL(href)
  u.search = '?r=' + code
  u.hash = ''
  return u.toString()
}

export function codeFromUrl (href) {
  return normalizeCode(new URL(href).searchParams.get('r'))
}

/** Närvaro-ping behövs bara medan det finns något att svara på. */
export function shouldPing ({ playing, phase }) {
  return !!playing && phase !== 'final'
}

/**
 * Ska skärmen hållas tänd? Inte på slutskärmen, utom i tv-läget där värdens
 * skärm är allas resultattavla.
 */
export function wantsWakeLock ({ role, playing, visible, phase }) {
  if (!role || !visible) return false
  return phase !== 'final' || (role === 'host' && !playing)
}

/** Hur länge värden får vara tyst innan spelaren varnas. */
export function staleAfter (phase) {
  return phase === 'final' ? 2 * FINAL_HEARTBEAT_MS + 2000 : 6000
}
