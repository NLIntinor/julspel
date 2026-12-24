// Melodier skrivs som text: "E4 E4 E4:2 | R:.5 F#4:1.5". Tal efter kolon är
// längden i slag (standard 1), R är paus och taktstreck är bara för läsbarhet.

const SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

export function noteFreq (name) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name)
  if (!m) return null
  const semis = SEMITONE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12 - 9
  return Math.round(440 * 2 ** (semis / 12) * 100) / 100
}

export function parseNotes (text) {
  return text
    .split(/\s+/)
    .filter((tok) => tok && tok !== '|')
    .map((tok) => {
      const [name, len] = tok.split(':')
      const beats = len === undefined ? 1 : Number(len)
      const freq = name === 'R' ? 0 : noteFreq(name)
      if (freq === null || !(beats > 0)) throw new Error('Ogiltig not: ' + tok)
      return { freq, beats }
    })
}

export function melodySeconds (m) {
  return (parseNotes(m.notes).reduce((n, x) => n + x.beats, 0) * 60) / m.bpm
}
