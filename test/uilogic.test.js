import { test } from 'node:test'
import assert from 'node:assert/strict'
import { slotLabels, standings, estimateRows, esc, fmt, pickLine, joinUrl, codeFromUrl, shouldPing, wantsWakeLock, staleAfter } from '../js/uilogic.js'
import { FINAL_HEARTBEAT_MS } from '../js/host.js'

test('slotLabels beskriver varje lucka i tidslinjen', () => {
  assert.deepEqual(slotLabels([{ year: 1960 }]), ['Före 1960', 'Efter 1960'])
  assert.deepEqual(slotLabels([{ year: 1960 }, { year: 1984 }, { year: 1984 }]), ['Före 1960', 'Mellan 1960 och 1984', 'Samma år som 1984', 'Efter 1984'])
  assert.deepEqual(slotLabels([]), ['Här'])
})

test('standings sorterar på poäng och behåller ordningen vid lika', () => {
  const ps = [
    { id: 'a', score: 10, rank: 3 },
    { id: 'b', score: 30, rank: 1 },
    { id: 'c', score: 30, rank: 1 }
  ]
  assert.deepEqual(standings(ps).map((p) => p.id), ['b', 'c', 'a'])
  assert.deepEqual(ps.map((p) => p.id), ['a', 'b', 'c'], 'ändrar inte originalet')
})

test('estimateRows listar gissningar närmast först, obesvarade sist', () => {
  const view = {
    players: [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
      { id: 'c', name: 'C' }
    ],
    reveal: { correct: 100, results: { a: { value: 150, pts: 600, answered: true }, b: { value: 95, pts: 800, answered: true }, c: { value: null, pts: 0, answered: false } } }
  }
  const rows = estimateRows(view)
  assert.deepEqual(rows.map((r) => r.id), ['b', 'a', 'c'])
  assert.equal(rows[0].diff, 5)
  assert.equal(rows[2].diff, null)
})

test('esc gör spelarnamn ofarliga i HTML', () => {
  assert.equal(esc('<img src=x onerror="a()">&\''), '&lt;img src=x onerror=&quot;a()&quot;&gt;&amp;&#39;')
  assert.equal(esc(null), '')
  assert.equal(esc(5), '5')
})

test('fmt skriver poäng med mellanrum som tusentalsavgränsare', () => {
  assert.equal(fmt(0), '0')
  assert.equal(fmt(950), '950')
  assert.equal(fmt(12345), '12\u00a0345')
})

test('pickLine ger samma rad för samma nyckel och håller sig inom listan', () => {
  const lines = ['a', 'b', 'c']
  assert.equal(pickLine(lines, 'p1:3'), pickLine(lines, 'p1:3'))
  for (let i = 0; i < 50; i++) assert.ok(lines.includes(pickLine(lines, 'k' + i)))
  assert.ok(new Set(Array.from({ length: 50 }, (_, i) => pickLine(lines, 'k' + i))).size > 1)
})

test('joinUrl och codeFromUrl hör ihop', () => {
  const url = joinUrl('https://exempel.se/julspel/?r=GAMM#x', 'ABCD')
  assert.equal(url, 'https://exempel.se/julspel/?r=ABCD')
  assert.equal(codeFromUrl(url), 'ABCD')
  assert.equal(codeFromUrl('https://exempel.se/julspel/'), '')
  assert.equal(codeFromUrl('https://exempel.se/julspel/?r=ab-cd'), 'ABCD')
  assert.equal(joinUrl('https://exempel.se/julspel/index.html', 'ABCD'), 'https://exempel.se/julspel/index.html?r=ABCD')
})

test('shouldPing: bara den som spelar pingar, och inte på slutskärmen', () => {
  assert.equal(shouldPing({ playing: true, phase: 'answer' }), true)
  assert.equal(shouldPing({ playing: true, phase: 'lobby' }), true)
  assert.equal(shouldPing({ playing: true, phase: undefined }), true)
  assert.equal(shouldPing({ playing: true, phase: 'final' }), false)
  assert.equal(shouldPing({ playing: false, phase: 'answer' }), false)
})

test('wantsWakeLock: skärmen hålls tänd under spel men inte på slutskärmen eller utanför spel', () => {
  const on = { role: 'client', playing: true, visible: true, phase: 'answer' }
  assert.equal(wantsWakeLock(on), true)
  assert.equal(wantsWakeLock({ ...on, phase: undefined }), true)
  assert.equal(wantsWakeLock({ ...on, phase: 'lobby' }), true)
  assert.equal(wantsWakeLock({ ...on, phase: 'final' }), false)
  assert.equal(wantsWakeLock({ ...on, visible: false }), false)
  assert.equal(wantsWakeLock({ ...on, role: null }), false)
  assert.equal(wantsWakeLock({ ...on, role: 'host', phase: 'final' }), false)
  // Tv-läget: värdens skärm är allas resultattavla och ska inte slockna.
  assert.equal(wantsWakeLock({ role: 'host', playing: false, visible: true, phase: 'final' }), true)
  assert.equal(wantsWakeLock({ role: 'client', playing: false, visible: true, phase: 'final' }), false)
})

test('staleAfter: slutskärmen tål längre tystnad eftersom värden sänder glesare där', () => {
  assert.equal(staleAfter('answer'), 6000)
  assert.equal(staleAfter(undefined), 6000)
  assert.ok(staleAfter('final') >= 2 * FINAL_HEARTBEAT_MS)
})
