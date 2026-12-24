import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RIGHT, WRONG, MISSED, JOKES, QUIPS, BOCK_TAUNTS, rankTitle } from '../js/humor.js'

const unique = (list) => new Set(list).size === list.length
const tidy = (s) => typeof s === 'string' && s.trim() === s && s.length > 0

test('kommentarerna är många nog för att inte upprepas hela tiden', () => {
  assert.ok(RIGHT.length >= 12)
  assert.ok(WRONG.length >= 12)
  assert.ok(MISSED.length >= 6)
  assert.ok(BOCK_TAUNTS.length >= 5)
  for (const list of [RIGHT, WRONG, MISSED, BOCK_TAUNTS]) {
    assert.ok(unique(list))
    for (const s of list) assert.ok(tidy(s) && s.length <= 70, s)
  }
})

test('julskämten har fråga och svar', () => {
  assert.ok(JOKES.length >= 12)
  assert.ok(unique(JOKES.map((j) => j.q)))
  for (const j of JOKES) {
    assert.ok(tidy(j.q) && j.q.endsWith('?') && j.q.length <= 90, j.q)
    assert.ok(tidy(j.a) && j.a.length <= 90, j.a)
  }
})

test('varje frågesort har egna inledningsrepliker', () => {
  for (const type of ['quiz', 'music', 'timeline', 'melody', 'emoji', 'estimate']) {
    assert.ok(QUIPS[type].length >= 4, type)
    assert.ok(unique(QUIPS[type]), type)
    for (const s of QUIPS[type]) assert.ok(tidy(s) && s.length <= 90, s)
  }
})

test('rankTitle: vinnaren och jumbon får egna titlar, övriga något däremellan', () => {
  assert.equal(rankTitle(1, 5), 'Klappkung')
  assert.equal(rankTitle(5, 5), 'Grötfatsvaktare')
  const mid = [2, 3, 4].map((r) => rankTitle(r, 5))
  for (const t of mid) assert.ok(tidy(t) && t !== 'Klappkung' && t !== 'Grötfatsvaktare')
  assert.ok(unique(mid), 'olika titlar på olika platser')
})

test('rankTitle: ensam spelare är kung, två spelare får kung och jumbo', () => {
  assert.equal(rankTitle(1, 1), 'Klappkung')
  assert.equal(rankTitle(2, 2), 'Grötfatsvaktare')
})

test('rankTitle: räcker till trettio spelare och tål delad plats', () => {
  for (let r = 1; r <= 30; r++) assert.ok(tidy(rankTitle(r, 30)), String(r))
  assert.equal(rankTitle(1, 30), rankTitle(1, 30))
  assert.equal(rankTitle(0, 5), '')
  assert.equal(rankTitle(6, 5), 'Grötfatsvaktare')
})
