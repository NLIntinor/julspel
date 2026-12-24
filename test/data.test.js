import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CONTENT } from '../js/data.js'
import { parseNotes, noteFreq, melodySeconds } from '../js/melody.js'
import * as E from '../js/engine.js'

const unique = (list) => new Set(list).size === list.length

test('noteFreq: A4 är 440 Hz, oktaver dubblar, förtecken fungerar', () => {
  assert.equal(noteFreq('A4'), 440)
  assert.equal(noteFreq('A5'), 880)
  assert.ok(Math.abs(noteFreq('C4') - 261.63) < 0.01)
  assert.ok(Math.abs(noteFreq('F#4') - 369.99) < 0.01)
  assert.ok(Math.abs(noteFreq('Bb4') - 466.16) < 0.01)
  assert.equal(noteFreq('H4'), null)
  assert.equal(noteFreq('C'), null)
})

test('parseNotes: längd i slag, standard 1, paus med R, taktstreck ignoreras', () => {
  assert.deepEqual(parseNotes('A4 | A5:2 R:.5 A4:1.5'), [
    { freq: 440, beats: 1 },
    { freq: 880, beats: 2 },
    { freq: 0, beats: 0.5 },
    { freq: 440, beats: 1.5 }
  ])
})

test('parseNotes kastar på skräp så att stavfel i melodier upptäcks', () => {
  assert.throws(() => parseNotes('A4 X9'))
  assert.throws(() => parseNotes('A4:0'))
  assert.throws(() => parseNotes('A4:abc'))
})

test('melodySeconds räknar längden från tempo', () => {
  assert.equal(melodySeconds({ bpm: 120, notes: 'A4 A4:2 R' }), 2)
})

for (const kind of ['quiz', 'music', 'emoji']) {
  test(`${kind}: fyra unika alternativ och giltigt facit`, () => {
    const list = CONTENT[kind]
    assert.ok(unique(list.map((q) => q.id)), 'unika id')
    for (const q of list) {
      assert.equal(q.options.length, 4, q.id)
      assert.ok(unique(q.options), q.id)
      assert.ok(q.options.every((o) => typeof o === 'string' && o.trim() === o && o.length > 0 && o.length <= 40), q.id)
      assert.ok(Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 4, q.id)
      const prompt = kind === 'emoji' ? q.emoji : q.text
      assert.ok(typeof prompt === 'string' && prompt.length > 0, q.id)
    }
  })
}

test('quiz: facit ligger inte alltid på samma plats i källan spelar ingen roll, men frågor är unika', () => {
  assert.ok(unique([...CONTENT.quiz, ...CONTENT.music].map((q) => q.text)))
  assert.ok(unique([...CONTENT.quiz, ...CONTENT.music].map((q) => q.id)))
  assert.ok(unique(CONTENT.emoji.map((q) => q.emoji)))
})

test('tidslinje: rimliga årtal och unika kort', () => {
  const list = CONTENT.timeline
  assert.ok(unique(list.map((c) => c.id)))
  assert.ok(unique(list.map((c) => c.text)))
  for (const c of list) {
    assert.ok(Number.isInteger(c.year) && c.year >= 1500 && c.year <= 2026, c.id)
    assert.ok(c.text.length > 0 && c.text.length <= 80, c.id + ' för lång text')
    assert.ok(!/\b(1[5-9]|20)\d\d\b/.test(c.text), c.id + ' avslöjar ett årtal')
  }
  assert.ok(new Set(list.map((c) => c.year)).size >= 25, 'spridda årtal')
})

test('närmast vinner: heltal inom intervallet', () => {
  const list = CONTENT.estimate
  assert.ok(unique(list.map((q) => q.id)))
  for (const q of list) {
    for (const k of ['answer', 'min', 'max']) assert.ok(Number.isInteger(q[k]), q.id + ' ' + k)
    assert.ok(q.min <= q.answer && q.answer <= q.max, q.id)
    assert.ok(q.max - q.min >= 10, q.id + ' för snävt intervall')
    assert.ok(q.text.endsWith('?'), q.id)
  }
})

test('melodier: giltiga noter, lagom långa och unika namn', () => {
  const list = CONTENT.melodies
  assert.ok(unique(list.map((m) => m.id)))
  assert.ok(unique(list.map((m) => m.name)))
  for (const m of list) {
    const notes = parseNotes(m.notes)
    assert.ok(notes.filter((n) => n.freq > 0).length >= 8, m.id + ' för kort')
    assert.ok(m.bpm >= 60 && m.bpm <= 260, m.id)
    const secs = melodySeconds(m)
    assert.ok(secs >= 4 && secs <= 20, `${m.id} är ${secs.toFixed(1)} s`)
  }
  for (const d of CONTENT.melodyDecoys) assert.ok(!list.some((m) => m.name === d), d)
  assert.ok(unique(CONTENT.melodyDecoys))
})

test('innehållet räcker till det längsta spelet utan att ta slut på någon sort', () => {
  assert.ok(CONTENT.quiz.length >= 40)
  assert.ok(CONTENT.music.length >= 40)
  assert.ok(CONTENT.emoji.length >= 18)
  assert.ok(CONTENT.timeline.length >= 40)
  assert.ok(CONTENT.estimate.length >= 8)
  assert.ok(CONTENT.melodies.length >= 20)
  const s = E.newGame({ code: 'ABCD', seed: 3, length: 24 })
  E.join(s, 'p', 'x', '🎅', 0)
  E.start(s, CONTENT, 0)
  assert.equal(s.deck.length, 24)
  const count = (t) => s.deck.filter((q) => q.type === t).length
  assert.deepEqual([count('quiz'), count('music'), count('timeline'), count('melody'), count('emoji'), count('estimate')], [3, 3, 9, 4, 2, 3])
})

test('ett helt spel med riktigt innehåll går att spela igenom', () => {
  const s = E.newGame({ code: 'ABCD', seed: 11, length: 16, auto: true })
  for (let i = 0; i < 4; i++) E.join(s, 'p' + i, 'S' + i, '🎅', 0)
  E.start(s, CONTENT, 0)
  let now = 0
  let guard = 0
  let sawBock = false
  while (s.phase !== 'final' && guard++ < 5000) {
    now += 500
    if (s.phase === 'answer') {
      const q = s.deck[s.qi]
      s.order.forEach((pid, k) => {
        const v = q.type === 'timeline' ? k % (s.players[pid].timeline.length + 1) : q.type === 'estimate' ? q.min + k : k
        E.answer(s, pid, s.qi, v, now)
      })
    }
    if (s.phase === 'bock') sawBock = true
    E.tick(s, now)
    const v = E.view(s, now)
    assert.ok(JSON.stringify(v).length < 30000, 'vyn ska vara liten nog att skicka ofta')
  }
  assert.equal(s.phase, 'final')
  assert.ok(sawBock)
  assert.ok(s.order.some((pid) => s.players[pid].score > 0))
})
