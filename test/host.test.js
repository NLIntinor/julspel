import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Host, HEARTBEAT_MS, FINAL_HEARTBEAT_MS } from '../js/host.js'
import * as E from '../js/engine.js'
import { CONTENT } from '../js/data.js'
import { pendingActions, acceptView } from '../js/net.js'

function setup (opts = {}) {
  const sent = []
  const saved = []
  const views = []
  const clock = { t: 1000 }
  const host = new Host({
    state: E.newGame({ code: 'ABCD', seed: 5, length: 8, auto: false, ...opts }),
    content: CONTENT,
    room: { send: (m) => sent.push(JSON.parse(JSON.stringify(m))) },
    now: () => clock.t,
    save: (s) => saved.push(JSON.stringify(s)),
    onView: (v) => views.push(v)
  })
  return { host, sent, saved, views, clock }
}

test('join från en spelare sänds ut till alla, sparas och visas lokalt', () => {
  const { host, sent, saved, views } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'Nisse', avatar: '🎅' })
  assert.equal(sent.length, 1)
  assert.equal(sent[0].players[0].name, 'Nisse')
  assert.equal(saved.length, 1)
  assert.equal(JSON.parse(saved[0]).players.p1.name, 'Nisse')
  assert.equal(views.length, 1)
})

test('skräpmeddelanden ignoreras utan att krascha eller sändas vidare', () => {
  const { host, sent } = setup()
  for (const bad of [null, 5, 'x', [], {}, { t: 'join' }, { t: 'join', pid: 7 }, { t: 'okänd', pid: 'p1' }, { t: 'answer', pid: 'p1' }, { t: 'bock', pid: 'p1', target: {} }, { t: 'arm', pid: 'p1', on: 'ja' }]) {
    assert.doesNotThrow(() => host.receive(bad))
  }
  assert.equal(sent.length, 0)
})

test('upprepad join (omsändning) sänder inte ut en ny vy varje gång', () => {
  const { host, sent } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'Nisse', avatar: '🎅' })
  host.receive({ t: 'join', pid: 'p1', name: 'Nisse', avatar: '🎅' })
  assert.equal(sent.length, 1)
})

test('hjärtslag: vyn sänds om regelbundet även utan ändringar', () => {
  const { host, sent, clock } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'Nisse', avatar: '🎅' })
  clock.t += HEARTBEAT_MS - 1
  host.tickOnce()
  assert.equal(sent.length, 1)
  clock.t += 1
  host.tickOnce()
  assert.equal(sent.length, 2)
  assert.ok(sent[1].v > sent[0].v)
})

test('ping håller spelaren närvarande utan att sända ut något', () => {
  const { host, sent, clock } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'Nisse', avatar: '🎅' })
  clock.t += 500
  host.receive({ t: 'ping', pid: 'p1' })
  assert.equal(sent.length, 1)
  assert.equal(host.state.players.p1.seen, 1500)
})

test('värdens knappar: start, nästa, släng ut, auto och omstart sänder ut nya vyer', () => {
  const { host, sent, clock } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'A', avatar: '🎅' })
  host.receive({ t: 'join', pid: 'p2', name: 'B', avatar: '🎅' })
  host.kick('p2')
  assert.deepEqual(sent.at(-1).kicked, ['p2'])
  host.start()
  assert.equal(sent.at(-1).phase, 'intro')
  host.setAuto(true)
  assert.equal(sent.at(-1).auto, true)
  host.setAuto(false)
  clock.t += E.INTRO_MS
  host.tickOnce()
  assert.equal(sent.at(-1).phase, 'answer')
  clock.t += 60000
  host.tickOnce()
  assert.equal(sent.at(-1).phase, 'reveal')
  host.next()
  assert.equal(sent.at(-1).phase, 'intro')
  assert.equal(sent.at(-1).qi, 1)
  host.restart()
  assert.equal(sent.at(-1).phase, 'lobby')
  const n = sent.length
  host.next()
  assert.equal(sent.length, n, 'nästa i lobbyn gör inget')
})

test('helt spel: tre klienter som bara följer pendingActions tar sig till final', () => {
  const { host, sent, clock } = setup({ auto: true, length: 8 })
  const clients = ['a', 'b', 'c'].map((pid) => ({ me: { pid, name: pid, avatar: '🎅' }, view: null, local: {} }))
  const deliver = () => {
    const latest = sent.at(-1)
    for (const c of clients) {
      if (latest && acceptView(c.view, latest, 'ABCD')) c.view = latest
      const v = c.view
      const p = v?.players.find((x) => x.id === c.me.pid)
      if (v?.phase === 'answer' && p && !p.answered && c.local.answer?.qi !== v.qi) {
        const value = v.q.type === 'estimate' ? v.q.min : 0
        c.local.answer = { qi: v.qi, value }
        if (c.me.pid === 'a' && v.qi === 1) c.local.armed = { qi: v.qi, on: true }
      }
      if (v?.phase === 'bock' && v.bock.picker === c.me.pid) c.local.bock = v.players.find((x) => x.id !== c.me.pid).id
      for (const act of pendingActions(v, c.me, c.local)) host.receive(act)
    }
  }
  deliver()
  assert.equal(host.state.order.length, 3)
  host.start()
  let guard = 0
  let sawBock = false
  while (host.state.phase !== 'final' && guard++ < 3000) {
    clock.t += 250
    host.tickOnce()
    if (host.state.phase === 'bockdone') sawBock = true
    deliver()
  }
  assert.equal(host.state.phase, 'final')
  assert.ok(sawBock)
  assert.equal(host.state.players.a.doubleLeft, 0, 'dubbelklappen gick fram')
  assert.equal(sent.at(-1).phase, 'final')
})

test('värden kan återskapas från sparat läge och fortsätta', () => {
  const a = setup()
  a.host.receive({ t: 'join', pid: 'p1', name: 'A', avatar: '🎅' })
  a.host.start()
  const restored = JSON.parse(a.saved.at(-1))
  const sent = []
  const host = new Host({ state: restored, content: CONTENT, room: { send: (m) => sent.push(m) }, now: () => 999999, save () {}, onView () {} })
  host.tickOnce()
  assert.ok(sent.length >= 1)
  assert.ok(sent.at(-1).v > a.sent.at(-1).v)
  assert.equal(sent.at(-1).players[0].name, 'A')
})

test('setLength ändrar bara spelets längd i lobbyn', () => {
  const { host, sent } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'A', avatar: '🎅' })
  assert.equal(host.setLength(16), true)
  assert.equal(sent.at(-1).total, 16)
  host.start()
  assert.equal(host.state.deck.length, 16)
  assert.equal(host.setLength(8), false)
  assert.equal(host.state.length, 16)
})

test('slå på auto under facit räknar tiden från nu, inte bakåt', () => {
  const { host, clock } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'A', avatar: '🎅' })
  host.start()
  clock.t += E.INTRO_MS
  host.tickOnce()
  clock.t += 60000
  host.tickOnce()
  assert.equal(host.state.phase, 'reveal')
  clock.t += 5 * E.REVEAL_MS
  host.setAuto(true)
  host.tickOnce()
  assert.equal(host.state.phase, 'reveal', 'ska inte hoppa vidare direkt')
  clock.t += E.REVEAL_MS
  host.tickOnce()
  assert.equal(host.state.phase, 'intro')
})

test('när värden får kontakt med servern sänds vyn om direkt, utan att vänta på hjärtslaget', () => {
  const { host, sent } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'A', avatar: '🎅' })
  const n = sent.length
  host.connectionChanged(false)
  assert.equal(sent.length, n)
  host.connectionChanged(true)
  assert.equal(sent.length, n + 1)
})

test('hjärtslaget är glesare på slutskärmen men omstart sänds direkt', () => {
  const { host, sent, clock } = setup()
  host.receive({ t: 'join', pid: 'p1', name: 'Nisse', avatar: '🎅' })
  host.state.phase = 'final'
  host.broadcast()
  const n = sent.length
  clock.t += HEARTBEAT_MS
  host.tickOnce()
  assert.equal(sent.length, n)
  clock.t += FINAL_HEARTBEAT_MS - HEARTBEAT_MS - 1
  host.tickOnce()
  assert.equal(sent.length, n)
  clock.t += 1
  host.tickOnce()
  assert.equal(sent.length, n + 1)
  host.restart()
  assert.equal(sent.length, n + 2)
  assert.equal(sent.at(-1).phase, 'lobby')
  clock.t += HEARTBEAT_MS
  host.tickOnce()
  assert.equal(sent.length, n + 3)
})
