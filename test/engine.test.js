import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../js/engine.js'

// Litet, förutsägbart innehåll så att testerna inte beror på frågebanken.
const content = {
  quiz: [
    { id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 },
    { id: 'q2', text: 'Q2?', options: ['a', 'b', 'c', 'd'], correct: 0 },
    { id: 'q3', text: 'Q3?', options: ['a', 'b', 'c', 'd'], correct: 1 }
  ],
  emoji: [
    { id: 'e1', emoji: '🎄', options: ['a', 'b', 'c', 'd'], correct: 3 },
    { id: 'e2', emoji: '🎅', options: ['a', 'b', 'c', 'd'], correct: 1 }
  ],
  melodies: [
    { id: 'm1', name: 'Låt 1', bpm: 100, notes: 'C4 D4' },
    { id: 'm2', name: 'Låt 2', bpm: 100, notes: 'C4 D4' },
    { id: 'm3', name: 'Låt 3', bpm: 100, notes: 'C4 D4' },
    { id: 'm4', name: 'Låt 4', bpm: 100, notes: 'C4 D4' }
  ],
  melodyDecoys: ['Bluff 1', 'Bluff 2'],
  timeline: [
    { id: 't1', text: 'A', year: 1900 },
    { id: 't2', text: 'B', year: 1950 },
    { id: 't3', text: 'C', year: 1980 },
    { id: 't4', text: 'D', year: 1980 },
    { id: 't5', text: 'E', year: 2010 },
    { id: 't6', text: 'F', year: 1850 }
  ],
  estimate: [
    { id: 'n1', text: 'Hur många?', answer: 100, min: 0, max: 500, unit: 'st' },
    { id: 'n2', text: 'Hur många då?', answer: 12, min: 0, max: 50, unit: 'st' }
  ]
}

function lobby (n = 3, opts = {}) {
  const s = E.newGame({ code: 'ABCD', seed: 42, length: 8, auto: false, ...opts })
  for (let i = 0; i < n; i++) E.join(s, `p${i}`, `Spelare ${i}`, '🎅', 0)
  return s
}

/** Startar och spolar fram till svarsfasen för första frågan. */
function started (n = 3, opts = {}) {
  const s = lobby(n, opts)
  E.start(s, content, 1000)
  E.tick(s, 1000 + E.INTRO_MS)
  assert.equal(s.phase, 'answer')
  return s
}

/** Tvingar aktuell fråga till en känd typ så att testerna kan välja. */
function force (s, q) {
  s.deck[s.qi] = q
  return q
}

test('newGame börjar i lobbyn utan spelare', () => {
  const s = E.newGame({ code: 'ABCD', seed: 1 })
  assert.equal(s.phase, 'lobby')
  assert.deepEqual(s.order, [])
})

test('join lägger till spelare, är idempotent och trimmar namn', () => {
  const s = E.newGame({ code: 'ABCD', seed: 1 })
  assert.equal(E.join(s, 'p1', '  Nisse  ', '🎅', 0), true)
  E.join(s, 'p1', 'Nisse', '🎅', 5)
  assert.deepEqual(s.order, ['p1'])
  assert.equal(s.players.p1.name, 'Nisse')
  assert.equal(s.players.p1.score, 0)
})

test('join kortar långa namn och ersätter tomma', () => {
  const s = E.newGame({ code: 'ABCD', seed: 1 })
  E.join(s, 'p1', 'x'.repeat(50), '🎅', 0)
  E.join(s, 'p2', '   ', '🎅', 0)
  assert.equal(s.players.p1.name.length, E.MAX_NAME)
  assert.ok(s.players.p2.name.length > 0)
})

test('join nekas när rummet är fullt', () => {
  const s = E.newGame({ code: 'ABCD', seed: 1 })
  for (let i = 0; i < E.MAX_PLAYERS; i++) assert.equal(E.join(s, `p${i}`, 'x', '🎅', 0), true)
  assert.equal(E.join(s, 'extra', 'x', '🎅', 0), false)
  assert.equal(s.order.length, E.MAX_PLAYERS)
})

test('kick tar bort en spelare', () => {
  const s = lobby(3)
  E.kick(s, 'p1')
  assert.deepEqual(s.order, ['p0', 'p2'])
  assert.equal(s.players.p1, undefined)
})

test('start kräver minst en spelare', () => {
  const s = E.newGame({ code: 'ABCD', seed: 1 })
  assert.equal(E.start(s, content, 0), false)
  assert.equal(s.phase, 'lobby')
})

test('start bygger en lek med rätt längd och ger alla ett startkort', () => {
  const s = lobby(3)
  assert.equal(E.start(s, content, 1000), true)
  assert.equal(s.phase, 'intro')
  assert.equal(s.qi, 0)
  assert.equal(s.deck.length, 8)
  for (const pid of s.order) assert.equal(s.players[pid].timeline.length, 1)
  // Startkortet får inte dyka upp som fråga.
  const anchor = s.players.p0.timeline[0].id
  assert.ok(!s.deck.some((q) => q.type === 'timeline' && q.id === anchor))
})

test('leken innehåller inga dubbletter och blandar frågetyper', () => {
  const s = lobby(2)
  E.start(s, content, 0)
  const keys = s.deck.map((q) => q.type + ':' + q.id)
  assert.equal(new Set(keys).size, keys.length)
  assert.ok(new Set(s.deck.map((q) => q.type)).size >= 3)
})

test('melodifrågor får fyra unika alternativ där rätt svar finns med', () => {
  const s = lobby(2, { length: 8 })
  E.start(s, content, 0)
  const mel = s.deck.filter((q) => q.type === 'melody')
  assert.ok(mel.length > 0)
  for (const q of mel) {
    assert.equal(q.options.length, 4)
    assert.equal(new Set(q.options).size, 4)
    const m = content.melodies.find((x) => x.id === q.id)
    assert.equal(q.options[q.correct], m.name)
  }
})

test('samma frö ger samma lek, olika frön ger olika', () => {
  const a = lobby(2, { seed: 7 })
  const b = lobby(2, { seed: 7 })
  const c = lobby(2, { seed: 8 })
  E.start(a, content, 0)
  E.start(b, content, 0)
  E.start(c, content, 0)
  assert.deepEqual(a.deck, b.deck)
  assert.notDeepEqual(a.deck, c.deck)
})

test('intro går över i svarsfas efter INTRO_MS, inte före', () => {
  const s = lobby(2)
  E.start(s, content, 1000)
  assert.equal(E.tick(s, 1000 + E.INTRO_MS - 1), false)
  assert.equal(s.phase, 'intro')
  assert.equal(E.tick(s, 1000 + E.INTRO_MS), true)
  assert.equal(s.phase, 'answer')
})

test('snabbt rätt svar ger mer än långsamt, fel ger noll', () => {
  const s = started(3)
  const q = force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  const t0 = s.phaseStart
  E.answer(s, 'p0', s.qi, 2, t0 + 1000)
  E.answer(s, 'p1', s.qi, 2, t0 + 15000)
  E.answer(s, 'p2', s.qi, 0, t0 + 2000)
  assert.equal(s.phase, 'reveal')
  const r = s.results
  assert.ok(r.p0.ok && r.p1.ok && !r.p2.ok)
  assert.ok(r.p0.pts > r.p1.pts)
  assert.ok(r.p1.pts >= 500)
  assert.ok(r.p0.pts <= 1000)
  assert.equal(r.p2.pts, 0)
  assert.equal(s.players.p0.score, r.p0.pts)
  assert.equal(q.correct, 2)
})

test('svar räknas bara en gång och bara på aktuell fråga', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  const t0 = s.phaseStart
  assert.equal(E.answer(s, 'p0', s.qi, 0, t0 + 100), true)
  assert.equal(E.answer(s, 'p0', s.qi, 2, t0 + 200), false)
  assert.equal(E.answer(s, 'p1', s.qi + 1, 2, t0 + 200), false)
  assert.equal(E.answer(s, 'okänd', s.qi, 2, t0 + 200), false)
  assert.equal(s.phase, 'answer')
  assert.equal(s.answers.p0.value, 0)
})

test('ogiltiga svarsvärden avvisas', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  const t0 = s.phaseStart
  for (const bad of [4, -1, 1.5, '2', null, undefined, NaN]) {
    assert.equal(E.answer(s, 'p0', s.qi, bad, t0 + 100), false, String(bad))
  }
})

test('tiden tar slut: obesvarade får noll och fasen blir reveal', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  const t0 = s.phaseStart
  E.answer(s, 'p0', s.qi, 2, t0 + 100)
  assert.equal(E.tick(s, t0 + E.durationFor('quiz') - 1), false)
  assert.equal(E.tick(s, t0 + E.durationFor('quiz')), true)
  assert.equal(s.phase, 'reveal')
  assert.equal(s.results.p1.pts, 0)
  assert.equal(s.results.p1.ok, false)
  assert.equal(s.results.p1.answered, false)
})

test('svar efter tidens slut räknas inte', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  const t0 = s.phaseStart
  assert.equal(E.answer(s, 'p0', s.qi, 2, t0 + E.durationFor('quiz') + 5000), false)
})

test('frånkopplade spelare blockerar inte tidigt avslut', () => {
  const s = started(3)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  const t0 = s.phaseStart
  const now = t0 + E.AWAY_MS + 1000 > t0 + E.durationFor('quiz') ? t0 + 500 : t0 + 500
  // p2 har inte hörts av på länge.
  s.players.p0.seen = now
  s.players.p1.seen = now
  s.players.p2.seen = now - E.AWAY_MS - 1
  E.answer(s, 'p0', s.qi, 2, now)
  assert.equal(s.phase, 'answer')
  E.answer(s, 'p1', s.qi, 2, now)
  assert.equal(s.phase, 'reveal')
})

test('svit ger bonus från tredje raka rätta och nollställs vid fel', () => {
  const s = started(1)
  const quiz = { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 }
  const bonus = []
  for (let i = 0; i < 4; i++) {
    force(s, { ...quiz, id: 'q' + i })
    E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100)
    bonus.push(s.results.p0.streakBonus)
    E.next(s, s.phaseStart + 200)
    E.tick(s, s.phaseStart + E.INTRO_MS)
  }
  assert.deepEqual(bonus, [0, 0, 100, 200])
  assert.equal(s.players.p0.streak, 4)
  force(s, { ...quiz, id: 'qx' })
  E.answer(s, 'p0', s.qi, 0, s.phaseStart + 100)
  assert.equal(s.players.p0.streak, 0)
})

test('dubbelklapp dubblar poängen en gång och förbrukas', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  const t0 = s.phaseStart
  assert.equal(E.arm(s, 'p0', true), true)
  E.answer(s, 'p0', s.qi, 2, t0 + 1000)
  E.answer(s, 'p1', s.qi, 2, t0 + 1000)
  assert.equal(s.results.p0.pts, s.results.p1.pts * 2)
  assert.equal(s.results.p0.doubled, true)
  assert.equal(s.players.p0.doubleLeft, 0)
  assert.equal(s.players.p0.armed, false)
  assert.equal(E.arm(s, 'p0', true), false)
})

test('dubbelklapp kan ångras före svar men inte efter', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  E.arm(s, 'p0', true)
  assert.equal(E.arm(s, 'p0', false), true)
  assert.equal(s.players.p0.armed, false)
  E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100)
  assert.equal(E.arm(s, 'p0', true), false)
  E.answer(s, 'p1', s.qi, 2, s.phaseStart + 100)
  assert.equal(s.players.p0.doubleLeft, 1)
})

test('en laddad dubbelklapp förbrukas även om man inte hinner svara', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  E.arm(s, 'p0', true)
  E.tick(s, s.phaseStart + E.durationFor('quiz'))
  assert.equal(s.players.p0.doubleLeft, 0)
})

test('tidslinje: rätt lucka lägger kortet i tidslinjen i årsordning', () => {
  const s = started(2)
  s.players.p0.timeline = [
    { id: 't1', text: 'A', year: 1900 },
    { id: 't5', text: 'E', year: 2010 }
  ]
  s.players.p1.timeline = [{ id: 't1', text: 'A', year: 1900 }]
  force(s, { type: 'timeline', id: 't2', text: 'B', year: 1950 })
  E.answer(s, 'p0', s.qi, 1, s.phaseStart + 100)
  E.answer(s, 'p1', s.qi, 0, s.phaseStart + 100)
  assert.equal(s.results.p0.ok, true)
  assert.deepEqual(s.players.p0.timeline.map((c) => c.year), [1900, 1950, 2010])
  assert.equal(s.results.p1.ok, false)
  assert.equal(s.players.p1.timeline.length, 1)
})

test('tidslinje: samma år som grannen är rätt på båda sidor', () => {
  for (const slot of [0, 1]) {
    const s = started(1)
    s.players.p0.timeline = [{ id: 't3', text: 'C', year: 1980 }]
    force(s, { type: 'timeline', id: 't4', text: 'D', year: 1980 })
    E.answer(s, 'p0', s.qi, slot, s.phaseStart + 100)
    assert.equal(s.results.p0.ok, true, 'lucka ' + slot)
  }
})

test('tidslinje: lucka utanför tidslinjen avvisas', () => {
  const s = started(1)
  s.players.p0.timeline = [{ id: 't3', text: 'C', year: 1980 }]
  force(s, { type: 'timeline', id: 't2', text: 'B', year: 1950 })
  assert.equal(E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100), false)
  assert.equal(E.answer(s, 'p0', s.qi, -1, s.phaseStart + 100), false)
})

test('tidslinje: längre tidslinje ger högre poäng', () => {
  const s = started(2)
  s.players.p0.timeline = [{ id: 't1', text: 'A', year: 1900 }]
  s.players.p1.timeline = [
    { id: 't1', text: 'A', year: 1900 },
    { id: 't6', text: 'F', year: 1850 },
    { id: 't5', text: 'E', year: 2010 }
  ].sort((a, b) => a.year - b.year)
  force(s, { type: 'timeline', id: 't2', text: 'B', year: 1950 })
  E.answer(s, 'p0', s.qi, 1, s.phaseStart + 100)
  E.answer(s, 'p1', s.qi, 2, s.phaseStart + 100)
  assert.ok(s.results.p1.ok && s.results.p0.ok)
  assert.ok(s.results.p1.pts > s.results.p0.pts)
})

test('närmast vinner: exakt svar ger mest, sedan efter avstånd, lika avstånd lika poäng', () => {
  const s = started(4)
  force(s, { type: 'estimate', id: 'n1', text: '?', answer: 100, min: 0, max: 500, unit: 'st' })
  const t = s.phaseStart + 100
  E.answer(s, 'p0', s.qi, 100, t)
  E.answer(s, 'p1', s.qi, 90, t)
  E.answer(s, 'p2', s.qi, 110, t)
  E.answer(s, 'p3', s.qi, 400, t)
  const r = s.results
  assert.equal(r.p0.pts, 1000)
  assert.equal(r.p0.ok, true)
  assert.equal(r.p1.pts, r.p2.pts)
  assert.ok(r.p1.pts < r.p0.pts && r.p1.pts > r.p3.pts)
  assert.ok(r.p3.pts > 0)
  assert.equal(r.p3.ok, false)
})

test('närmast vinner: den som är närmast får alltid rätt-markering och svit', () => {
  const s = started(2)
  force(s, { type: 'estimate', id: 'n1', text: '?', answer: 100, min: 0, max: 500, unit: 'st' })
  E.answer(s, 'p0', s.qi, 140, s.phaseStart + 100)
  E.answer(s, 'p1', s.qi, 300, s.phaseStart + 100)
  assert.equal(s.results.p0.ok, true)
  assert.equal(s.results.p1.ok, false)
  assert.equal(s.players.p0.streak, 1)
})

test('närmast vinner: värden utanför intervallet eller icke-heltal avvisas', () => {
  const s = started(1)
  force(s, { type: 'estimate', id: 'n1', text: '?', answer: 100, min: 0, max: 500, unit: 'st' })
  for (const bad of [-1, 501, 1.5, '100', NaN, Infinity]) {
    assert.equal(E.answer(s, 'p0', s.qi, bad, s.phaseStart + 100), false, String(bad))
  }
})

test('next går från reveal till nästa frågas intro', () => {
  const s = started(1)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  assert.equal(E.next(s, s.phaseStart + 10), false, 'next gör inget under svarsfasen')
  E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100)
  assert.equal(E.next(s, 50000), true)
  assert.equal(s.phase, 'intro')
  assert.equal(s.qi, 1)
  assert.deepEqual(s.answers, {})
  assert.equal(s.results, null)
})

test('efter sista frågan blir det final', () => {
  const s = started(1, { length: 4 })
  for (let i = 0; i < 4; i++) {
    E.tick(s, s.phaseStart + E.INTRO_MS)
    E.tick(s, s.phaseStart + 120000)
    assert.equal(s.phase, 'reveal')
    E.next(s, s.phaseStart + 1)
  }
  assert.equal(s.phase, 'final')
  assert.equal(E.next(s, 1e9), false)
})

test('auto-läge går vidare av sig självt efter REVEAL_MS', () => {
  const s = started(1, { auto: true })
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100)
  const t = s.phaseStart
  assert.equal(E.tick(s, t + E.REVEAL_MS - 1), false)
  assert.equal(E.tick(s, t + E.REVEAL_MS), true)
  assert.equal(s.phase, 'intro')
})

test('utan auto-läge väntar reveal på värden', () => {
  const s = started(1)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100)
  assert.equal(E.tick(s, s.phaseStart + 10 * E.REVEAL_MS), false)
  assert.equal(s.phase, 'reveal')
})

/** Spelar fram till julbocken i halvtid med givna poäng. */
function toBock (scores) {
  const n = scores.length
  const s = started(n, { length: 4 })
  for (let i = 0; i < 2; i++) {
    if (i > 0) E.tick(s, s.phaseStart + E.INTRO_MS)
    E.tick(s, s.phaseStart + 120000)
    if (i === 1) scores.forEach((sc, k) => (s.players['p' + k].score = sc))
    E.next(s, s.phaseStart + 1)
  }
  return s
}

test('julbocken: i halvtid får den som ligger sist välja offer', () => {
  const s = toBock([3000, 500, 2000])
  assert.equal(s.phase, 'bock')
  assert.equal(s.bock.picker, 'p1')
  assert.equal(E.bockPick(s, 'p0', 'p2', s.phaseStart + 1), false, 'bara den utvalda får välja')
  assert.equal(E.bockPick(s, 'p1', 'p1', s.phaseStart + 1), false, 'inte sig själv')
  assert.equal(E.bockPick(s, 'p1', 'finns-inte', s.phaseStart + 1), false)
  assert.equal(E.bockPick(s, 'p1', 'p0', s.phaseStart + 1), true)
  assert.equal(s.phase, 'bockdone')
  assert.equal(s.bock.target, 'p0')
  assert.equal(s.bock.amount, 600)
  assert.equal(s.players.p0.score, 2400)
  assert.equal(s.players.p1.score, 1100)
})

test('julbocken: tar aldrig mer än offret har och minst 100 om det finns', () => {
  let s = toBock([50, 0])
  E.bockPick(s, 'p1', 'p0', s.phaseStart + 1)
  assert.equal(s.bock.amount, 50)
  assert.equal(s.players.p0.score, 0)
  s = toBock([300, 0])
  E.bockPick(s, 'p1', 'p0', s.phaseStart + 1)
  assert.equal(s.bock.amount, 100)
})

test('julbocken: väljer ledaren automatiskt när tiden går ut', () => {
  const s = toBock([3000, 500, 2000])
  assert.equal(E.tick(s, s.phaseStart + E.BOCK_MS), true)
  assert.equal(s.phase, 'bockdone')
  assert.equal(s.bock.target, 'p0')
  assert.equal(s.bock.auto, true)
})

test('julbocken: efter bockdone fortsätter spelet med nästa fråga', () => {
  const s = toBock([3000, 500, 2000])
  E.bockPick(s, 'p1', 'p0', s.phaseStart + 1)
  E.next(s, s.phaseStart + 2)
  assert.equal(s.phase, 'intro')
  assert.equal(s.qi, 2)
})

test('julbocken hoppas över med en ensam spelare', () => {
  const s = toBock([100])
  assert.equal(s.phase, 'intro')
  assert.equal(s.qi, 2)
})

test('julbocken: om den utvalda sparkas väljs ett offer automatiskt', () => {
  const s = toBock([3000, 500, 2000])
  E.kick(s, 'p1')
  assert.equal(E.tick(s, s.phaseStart + 1), true)
  assert.notEqual(s.phase, 'bock')
})

test('sen anslutning mitt i spelet får startkort och noll poäng', () => {
  const s = started(2)
  E.join(s, 'sen', 'Sen', '🦌', s.phaseStart + 10)
  assert.equal(s.players.sen.timeline.length, 1)
  assert.equal(s.players.sen.score, 0)
})

test('vyn avslöjar inte facit under svarsfasen', () => {
  const s = started(2)
  const types = [
    { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 },
    { type: 'emoji', id: 'e1', emoji: '🎄', options: ['a', 'b', 'c', 'd'], correct: 3 },
    { type: 'melody', id: 'm1', options: ['Låt 1', 'b', 'c', 'd'], correct: 0 },
    { type: 'timeline', id: 't2', text: 'B', year: 1950 },
    { type: 'estimate', id: 'n1', text: '?', answer: 100, min: 0, max: 500, unit: 'st' }
  ]
  for (const q of types) {
    force(s, q)
    const v = E.view(s, s.phaseStart + 100)
    assert.equal(v.q.correct, undefined, q.type)
    assert.equal(v.q.year, undefined, q.type)
    assert.equal(v.q.answer, undefined, q.type)
    assert.equal(v.reveal, undefined, q.type)
    assert.ok(!JSON.stringify(v).includes('"correct"'), q.type)
  }
})

test('vyn visar vem som svarat men inte vad', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100)
  const v = E.view(s, s.phaseStart + 200)
  assert.equal(v.players.find((p) => p.id === 'p0').answered, true)
  assert.equal(v.players.find((p) => p.id === 'p1').answered, false)
  assert.ok(!('value' in v.players[0]))
})

test('vyn ger återstående tid och facit i reveal', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  const v1 = E.view(s, s.phaseStart + 5000)
  assert.equal(v1.remaining, E.durationFor('quiz') - 5000)
  assert.equal(v1.duration, E.durationFor('quiz'))
  E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100)
  E.answer(s, 'p1', s.qi, 1, s.phaseStart + 100)
  const v2 = E.view(s, s.phaseStart + 1)
  assert.equal(v2.phase, 'reveal')
  assert.equal(v2.reveal.correct, 2)
  assert.equal(v2.reveal.results.p0.ok, true)
  assert.equal(v2.reveal.results.p1.value, 1)
})

test('vyn i reveal visar år för tidslinje och svar för närmast vinner', () => {
  const s = started(1)
  force(s, { type: 'timeline', id: 't2', text: 'B', year: 1950 })
  E.answer(s, 'p0', s.qi, 0, s.phaseStart + 100)
  assert.equal(E.view(s, s.phaseStart).reveal.correct, 1950)
  E.next(s, s.phaseStart + 1)
  E.tick(s, s.phaseStart + E.INTRO_MS)
  force(s, { type: 'estimate', id: 'n1', text: '?', answer: 100, min: 0, max: 500, unit: 'st' })
  E.answer(s, 'p0', s.qi, 77, s.phaseStart + 100)
  assert.equal(E.view(s, s.phaseStart).reveal.correct, 100)
})

test('vyns versionsnummer ökar för varje vy', () => {
  const s = lobby(1)
  const a = E.view(s, 0).v
  const b = E.view(s, 0).v
  assert.ok(b > a)
})

test('vyn sorterar inte om spelare men anger placering', () => {
  const s = started(3)
  s.players.p0.score = 10
  s.players.p1.score = 30
  s.players.p2.score = 30
  const v = E.view(s, s.phaseStart)
  assert.deepEqual(v.players.map((p) => p.id), ['p0', 'p1', 'p2'])
  assert.deepEqual(v.players.map((p) => p.rank), [3, 1, 1])
})

test('vyn markerar frånvarande spelare', () => {
  const s = started(2)
  s.players.p0.seen = 1000
  s.players.p1.seen = 1000 + E.AWAY_MS + 5
  const v = E.view(s, 1000 + E.AWAY_MS + 10)
  assert.equal(v.players[0].away, true)
  assert.equal(v.players[1].away, false)
})

test('seen uppdaterar när spelaren hörs av', () => {
  const s = lobby(1)
  E.seen(s, 'p0', 12345)
  assert.equal(s.players.p0.seen, 12345)
  E.seen(s, 'okänd', 1)
})

test('tillståndet överlever JSON-rundtur (värden kan laddas om)', () => {
  const s = started(2)
  force(s, { type: 'quiz', id: 'q1', text: 'Q1?', options: ['a', 'b', 'c', 'd'], correct: 2 })
  E.answer(s, 'p0', s.qi, 2, s.phaseStart + 100)
  const copy = JSON.parse(JSON.stringify(s))
  E.answer(copy, 'p1', copy.qi, 2, copy.phaseStart + 100)
  assert.equal(copy.phase, 'reveal')
  assert.equal(E.next(copy, copy.phaseStart + 1), true)
  assert.equal(copy.phase, 'intro')
})

test('restart går tillbaka till lobbyn med samma spelare och nollade poäng', () => {
  const s = started(2)
  s.players.p0.score = 500
  E.restart(s)
  assert.equal(s.phase, 'lobby')
  assert.deepEqual(s.order, ['p0', 'p1'])
  assert.equal(s.players.p0.score, 0)
  assert.equal(s.players.p0.doubleLeft, 1)
  const first = s.seed
  E.start(s, content, 0)
  assert.equal(s.phase, 'intro')
  assert.ok(Number.isInteger(first))
})

test('två spel i rad får olika lekar', () => {
  const s = lobby(2)
  E.start(s, content, 0)
  const d1 = JSON.stringify(s.deck)
  E.restart(s)
  E.start(s, content, 0)
  assert.notEqual(JSON.stringify(s.deck), d1)
})

test('utslängda spelare kan inte gå med igen och syns i vyn', () => {
  const s = lobby(2)
  E.kick(s, 'p1')
  assert.equal(E.join(s, 'p1', 'Tillbaka', '🎅', 0), false)
  assert.deepEqual(E.view(s, 0).kicked, ['p1'])
  E.restart(s)
  assert.equal(E.join(s, 'p1', 'Tillbaka', '🎅', 0), false)
})

test('auto-läge går vidare av sig självt även efter julbocken', () => {
  const s = toBock([3000, 500, 2000])
  s.auto = true
  E.bockPick(s, 'p1', 'p0', s.phaseStart + 1)
  const t = s.phaseStart
  assert.equal(E.view(s, t + 1000).remaining, E.REVEAL_MS - 1000)
  assert.equal(E.tick(s, t + E.REVEAL_MS - 1), false)
  assert.equal(E.tick(s, t + E.REVEAL_MS), true)
  assert.equal(s.phase, 'intro')
  assert.equal(s.qi, 2)
})

test('musikquiz: egen frågesort som hämtas ur content.music och rättas som quiz', () => {
  const withMusic = {
    ...content,
    music: [
      { id: 'mu1', text: 'M1?', options: ['a', 'b', 'c', 'd'], correct: 1 },
      { id: 'mu2', text: 'M2?', options: ['a', 'b', 'c', 'd'], correct: 2 }
    ]
  }
  const s = E.newGame({ code: 'ABCD', seed: 5, length: 8 })
  E.join(s, 'p', 'x', '🎅', 0)
  E.start(s, withMusic, 0)
  const mu = s.deck.filter((q) => q.type === 'music')
  assert.equal(mu.length, 1)
  assert.equal(mu[0].options.length, 4)
  const src = withMusic.music.find((q) => q.id === mu[0].id)
  assert.equal(mu[0].options[mu[0].correct], src.options[src.correct])
  assert.equal(E.durationFor('music'), E.durationFor('quiz'))
})

test('musikquiz: utan musikfrågor fylls platsen med annat', () => {
  const s = E.newGame({ code: 'ABCD', seed: 5, length: 8 })
  E.join(s, 'p', 'x', '🎅', 0)
  E.start(s, content, 0)
  assert.ok(s.deck.length > 0)
  assert.ok(s.deck.every((q) => q.type !== 'music'))
})

test('ordningen: tre tidslinjefrågor per åtta och musik i varje varv', () => {
  const big = (n, f) => Array.from({ length: n }, (_, i) => f(i))
  const opt = { options: ['a', 'b', 'c', 'd'], correct: 0 }
  const full = {
    quiz: big(30, (i) => ({ id: 'q' + i, text: 'Q' + i, ...opt })),
    music: big(30, (i) => ({ id: 'u' + i, text: 'U' + i, ...opt })),
    emoji: big(30, (i) => ({ id: 'e' + i, emoji: '🎄' + i, ...opt })),
    melodies: big(30, (i) => ({ id: 'm' + i, name: 'Låt ' + i, bpm: 100, notes: 'C4 D4' })),
    melodyDecoys: [],
    timeline: big(40, (i) => ({ id: 't' + i, year: 1900 + i, text: 'T' + i })),
    estimate: big(30, (i) => ({ id: 'n' + i, text: 'N' + i + '?', answer: 5, min: 0, max: 10, unit: '' }))
  }
  const counts = (length) => {
    const s = E.newGame({ code: 'ABCD', seed: 9, length })
    E.join(s, 'p', 'x', '🎅', 0)
    E.start(s, full, 0)
    const c = (t) => s.deck.filter((q) => q.type === t).length
    return { quiz: c('quiz'), music: c('music'), melody: c('melody'), timeline: c('timeline'), emoji: c('emoji'), estimate: c('estimate') }
  }
  assert.deepEqual(counts(8), { quiz: 1, music: 1, melody: 1, timeline: 3, emoji: 1, estimate: 1 })
  assert.deepEqual(counts(16), { quiz: 2, music: 2, melody: 3, timeline: 6, emoji: 1, estimate: 2 })
  assert.deepEqual(counts(24), { quiz: 3, music: 3, melody: 4, timeline: 9, emoji: 2, estimate: 3 })
})
