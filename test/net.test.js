import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Room, makeCode, CODE_ALPHABET, normalizeCode, pendingActions, acceptView } from '../js/net.js'

/** Låtsasmäklare: alla klienter på samma "url" ser varandras meddelanden. */
function fakeBrokers () {
  const hubs = {}
  const clients = []
  const makeClient = ({ url, onMessage, onStatus }) => {
    const hub = (hubs[url] ??= { subs: [], down: false })
    const me = {
      url,
      up: false,
      topics: new Set(),
      onMessage,
      onStatus,
      closed: false,
      subscribe: (t) => me.topics.add(t),
      publish (topic, payload) {
        if (!me.up) return false
        for (const c of hub.subs) if (c.up && c.topics.has(topic)) c.onMessage(topic, payload)
        return true
      },
      close () {
        me.closed = true
        me.up = false
      },
      setUp (v) {
        me.up = v
        onStatus(v)
      }
    }
    hub.subs.push(me)
    clients.push(me)
    return me
  }
  return { makeClient, clients }
}

function pair (urls = ['wss://a', 'wss://b']) {
  const net = fakeBrokers()
  const hostGot = []
  const cliGot = []
  const host = new Room({ code: 'ABCD', role: 'host', brokers: urls, makeClient: net.makeClient, onMessage: (m) => hostGot.push(m) })
  const cli = new Room({ code: 'ABCD', role: 'client', brokers: urls, makeClient: net.makeClient, onMessage: (m) => cliGot.push(m) })
  return { net, host, cli, hostGot, cliGot }
}

test('makeCode ger fyra tecken ur ett alfabet utan förväxlingsbara tecken', () => {
  for (let i = 0; i < 200; i++) {
    const c = makeCode()
    assert.equal(c.length, 4)
    for (const ch of c) assert.ok(CODE_ALPHABET.includes(ch), ch)
  }
  for (const bad of 'IO01') assert.ok(!CODE_ALPHABET.includes(bad))
})

test('normalizeCode tål gemener, mellanslag och skräp', () => {
  assert.equal(normalizeCode(' ab cd '), 'ABCD')
  assert.equal(normalizeCode('a-b.c!d'), 'ABCD')
  assert.equal(normalizeCode('abcdef'), 'ABCD')
  assert.equal(normalizeCode(null), '')
})

test('värd och klient når varandra åt båda håll', () => {
  const { net, host, cli, hostGot, cliGot } = pair(['wss://a'])
  net.clients.forEach((c) => c.setUp(true))
  cli.send({ t: 'join', pid: 'p1' })
  host.send({ v: 1, phase: 'lobby' })
  assert.deepEqual(hostGot, [{ t: 'join', pid: 'p1' }])
  assert.deepEqual(cliGot, [{ v: 1, phase: 'lobby' }])
})

test('värden hör inte sina egna utskick och klienter hör inte varandra', () => {
  const { net, host, cli, hostGot, cliGot } = pair(['wss://a'])
  net.clients.forEach((c) => c.setUp(true))
  host.send({ v: 1 })
  cli.send({ t: 'ping' })
  assert.equal(hostGot.length, 1)
  assert.equal(cliGot.length, 1)
})

test('olika rum hör inte varandra', () => {
  const net = fakeBrokers()
  const got = []
  const host = new Room({ code: 'AAAA', role: 'host', brokers: ['wss://a'], makeClient: net.makeClient, onMessage: (m) => got.push(m) })
  const cli = new Room({ code: 'BBBB', role: 'client', brokers: ['wss://a'], makeClient: net.makeClient, onMessage () {} })
  net.clients.forEach((c) => c.setUp(true))
  cli.send({ t: 'join' })
  assert.deepEqual(got, [])
  assert.ok(host)
})

test('meddelanden går fram så länge en av mäklarna fungerar', () => {
  const { net, host, cli, cliGot } = pair()
  net.clients.filter((c) => c.url === 'wss://b').forEach((c) => c.setUp(true))
  host.send({ v: 1 })
  assert.equal(cliGot.length, 1)
  assert.equal(cli.connected, true)
})

test('connected och onStatus följer om någon mäklare är uppe', () => {
  const net = fakeBrokers()
  const status = []
  const room = new Room({ code: 'ABCD', role: 'client', brokers: ['wss://a', 'wss://b'], makeClient: net.makeClient, onMessage () {}, onStatus: (s) => status.push(s) })
  assert.equal(room.connected, false)
  net.clients[0].setUp(true)
  net.clients[1].setUp(true)
  net.clients[0].setUp(false)
  assert.equal(room.connected, true)
  net.clients[1].setUp(false)
  assert.equal(room.connected, false)
  assert.deepEqual(status, [true, false])
})

test('trasig JSON och fel sorts nyttolast ignoreras', () => {
  const { net, hostGot } = pair(['wss://a'])
  net.clients.forEach((c) => c.setUp(true))
  const hostClient = net.clients[0]
  const topic = [...hostClient.topics][0]
  hostClient.onMessage(topic, '{inte json')
  hostClient.onMessage(topic, '"sträng"')
  hostClient.onMessage(topic, 'null')
  hostClient.onMessage(topic, '[1,2]')
  assert.deepEqual(hostGot, [])
})

test('close stänger alla underliggande klienter', () => {
  const { net, host } = pair()
  host.close()
  assert.ok(net.clients.filter((c) => c.closed).length === 2)
})

// ---- Klientens "vad behöver jag skicka nu?" ----

const me = { pid: 'p1', name: 'Nisse', avatar: '🎅' }
const player = (over = {}) => ({ id: 'p1', answered: false, armed: false, doubleLeft: 1, ...over })

test('okänd spelare skickar join', () => {
  const acts = pendingActions({ phase: 'lobby', players: [], qi: -1 }, me, {})
  assert.deepEqual(acts, [{ t: 'join', pid: 'p1', name: 'Nisse', avatar: '🎅' }])
})

test('utan vy alls skickas join (första kontakten)', () => {
  assert.deepEqual(pendingActions(null, me, {}), [{ t: 'join', pid: 'p1', name: 'Nisse', avatar: '🎅' }])
})

test('utslängd spelare skickar ingenting', () => {
  assert.deepEqual(pendingActions({ phase: 'lobby', players: [], qi: -1, kicked: ['p1'] }, me, {}), [])
})

test('obekräftat svar skickas om tills värden bekräftat', () => {
  const local = { answer: { qi: 3, value: 2 } }
  const v = { phase: 'answer', qi: 3, players: [player()] }
  assert.deepEqual(pendingActions(v, me, local), [{ t: 'answer', pid: 'p1', qi: 3, value: 2 }])
  v.players = [player({ answered: true })]
  assert.deepEqual(pendingActions(v, me, local), [])
})

test('svar på en gammal fråga skickas inte', () => {
  const local = { answer: { qi: 2, value: 2 } }
  assert.deepEqual(pendingActions({ phase: 'answer', qi: 3, players: [player()] }, me, local), [])
  assert.deepEqual(pendingActions({ phase: 'reveal', qi: 2, players: [player()] }, me, local), [])
})

test('dubbelklapp skickas när önskat läge skiljer sig från värdens', () => {
  const v = { phase: 'answer', qi: 1, players: [player()] }
  assert.deepEqual(pendingActions(v, me, { armed: { qi: 1, on: true } }), [{ t: 'arm', pid: 'p1', on: true }])
  v.players = [player({ armed: true })]
  assert.deepEqual(pendingActions(v, me, { armed: { qi: 1, on: true } }), [])
  assert.deepEqual(pendingActions(v, me, { armed: { qi: 1, on: false } }), [{ t: 'arm', pid: 'p1', on: false }])
})

test('dubbelklapp skickas före svaret så att båda hinner räknas', () => {
  const v = { phase: 'answer', qi: 1, players: [player()] }
  const acts = pendingActions(v, me, { armed: { qi: 1, on: true }, answer: { qi: 1, value: 0 } })
  assert.deepEqual(acts.map((a) => a.t), ['arm', 'answer'])
})

test('dubbelklapp från en tidigare fråga eller efter svar skickas inte', () => {
  const v = { phase: 'answer', qi: 2, players: [player()] }
  assert.deepEqual(pendingActions(v, me, { armed: { qi: 1, on: true } }), [])
  v.players = [player({ answered: true })]
  assert.deepEqual(pendingActions(v, me, { armed: { qi: 2, on: true } }), [])
})

test('julbockens val skickas bara av den utvalda under bockfasen', () => {
  const v = { phase: 'bock', qi: 1, players: [player()], bock: { picker: 'p1' } }
  assert.deepEqual(pendingActions(v, me, { bock: 'p2' }), [{ t: 'bock', pid: 'p1', target: 'p2' }])
  v.bock.picker = 'p2'
  assert.deepEqual(pendingActions(v, me, { bock: 'p2' }), [])
  assert.deepEqual(pendingActions({ ...v, phase: 'bockdone', bock: { picker: 'p1' } }, me, { bock: 'p2' }), [])
})

test('acceptView tar bara nyare vyer för rätt rum', () => {
  assert.equal(acceptView(null, { v: 1, code: 'ABCD' }, 'ABCD'), true)
  assert.equal(acceptView({ v: 5, code: 'ABCD' }, { v: 6, code: 'ABCD' }, 'ABCD'), true)
  assert.equal(acceptView({ v: 5, code: 'ABCD' }, { v: 5, code: 'ABCD' }, 'ABCD'), false)
  assert.equal(acceptView({ v: 5, code: 'ABCD' }, { v: 4, code: 'ABCD' }, 'ABCD'), false)
  assert.equal(acceptView(null, { v: 1, code: 'XXXX' }, 'ABCD'), false)
  assert.equal(acceptView(null, { code: 'ABCD' }, 'ABCD'), false)
  assert.equal(acceptView(null, null, 'ABCD'), false)
})

test('acceptView släpper igenom en värd som startat om från noll', () => {
  // Om värden tappat sitt sparade läge börjar v om; en mycket lägre v är en ny session.
  assert.equal(acceptView({ v: 500, code: 'ABCD' }, { v: 2, code: 'ABCD' }, 'ABCD'), true)
  assert.equal(acceptView({ v: 500, code: 'ABCD' }, { v: 498, code: 'ABCD' }, 'ABCD'), false)
})

test('probe skickas vidare till alla underliggande klienter', () => {
  const net = fakeBrokers()
  let n = 0
  const make = (o) => Object.assign(net.makeClient(o), { probe: () => n++ })
  const room = new Room({ code: 'ABCD', role: 'client', brokers: ['wss://a', 'wss://b'], makeClient: make, onMessage () {} })
  room.probe()
  assert.equal(n, 2)
})

test('minst en mäklare går på standardporten 443, för nät som spärrar andra portar', async () => {
  const { BROKERS } = await import('../js/net.js')
  const urls = BROKERS.map((b) => new URL(typeof b === 'string' ? b : b.url))
  assert.ok(urls.every((u) => u.protocol === 'wss:'))
  assert.ok(urls.some((u) => u.port === ''), 'ingen mäklare på port 443')
  assert.ok(urls.some((u) => u.port !== ''), 'behåll även de andra')
})

test('mäklare med inloggning får sina uppgifter vidare till klienten', () => {
  const seen = []
  const make = (o) => {
    seen.push(o)
    return { subscribe () {}, publish: () => false, close () {}, probe () {} }
  }
  const room = new Room({ code: 'ABCD', role: 'client', brokers: ['wss://a', { url: 'wss://b', username: 'u', password: 'p' }], makeClient: make, onMessage () {} })
  assert.ok(room)
  assert.deepEqual(seen.map((o) => [o.url, o.username, o.password]), [['wss://a', undefined, undefined], ['wss://b', 'u', 'p']])
})

test('diagnos: rummet listar läget för varje mäklare med värdnamn och port', () => {
  const make = (o) => ({ subscribe () {}, publish: () => false, close () {}, probe () {}, diag: () => ({ up: o.url === 'wss://a.example:8084/mqtt', tries: 2, stage: 'x', lastError: '' }) })
  const room = new Room({ code: 'ABCD', role: 'client', brokers: ['wss://a.example:8084/mqtt', { url: 'wss://b.example/', username: 'u', password: 'p' }], makeClient: make, onMessage () {} })
  assert.deepEqual(room.diag(), [
    { server: 'a.example:8084', up: true, tries: 2, stage: 'x', lastError: '' },
    { server: 'b.example:443', up: false, tries: 2, stage: 'x', lastError: '' }
  ])
})

test('pause stänger alla anslutningar och resume öppnar nya som fungerar', () => {
  const { net, host, cli, hostGot, cliGot } = pair()
  const status = []
  cli.onStatus = (s) => status.push(s)
  for (const c of net.clients) c.setUp(true)
  const before = net.clients.length
  const old = cli.clients.slice()

  cli.pause()
  assert.ok(old.every((c) => c.closed))
  assert.equal(cli.connected, false)
  assert.deepEqual(status, [true, false])
  assert.equal(cli.send({ t: 'ping', pid: 'p1' }), false)
  assert.equal(hostGot.length, 0)
  cli.pause()
  assert.deepEqual(status, [true, false], 'andra pausen gör ingenting')

  cli.resume()
  assert.equal(net.clients.length, before + 2)
  cli.resume()
  assert.equal(net.clients.length, before + 2, 'andra resume öppnar inget nytt')
  for (const c of cli.clients) c.setUp(true)
  assert.deepEqual(status, [true, false, true])
  assert.equal(cli.send({ t: 'ping', pid: 'p1' }), true)
  assert.ok(hostGot.length >= 1)
  host.send({ v: 1, code: 'ABCD' })
  assert.ok(cliGot.length >= 1)
})

test('besked från en anslutning som stängts av pause räknas inte', () => {
  const { net, cli } = pair(['wss://a'])
  const old = cli.clients[0]
  net.clients.forEach((c) => c.setUp(true))
  cli.pause()
  old.onStatus(true)
  assert.equal(cli.connected, false)
  old.onMessage('klappjakten/v1/ABCD/s', '{"v":9}')
  cli.resume()
  assert.equal(cli.connected, false)
})

test('resume utan pause och pause efter close gör ingenting', () => {
  const { net, cli } = pair(['wss://a'])
  const n = net.clients.length
  cli.resume()
  assert.equal(net.clients.length, n)
  cli.close()
  cli.resume()
  assert.equal(net.clients.length, n, 'ett stängt rum öppnas inte igen')
})
