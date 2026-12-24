// Rum: värd och spelare pratar via publika MQTT-mäklare. Varje meddelande
// skickas via alla mäklare som är uppe, så spelet tål att en av dem ligger nere.
// Dubbletter är ofarliga: motorn är idempotent och vyer har versionsnummer.

import { MqttClient } from './mqtt.js'

// Den sista går på standardporten 443 och når fram även på nät som spärrar
// ovanliga portar. Dess inloggning är publik och ingen hemlighet.
export const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  { url: 'wss://public.cloud.shiftr.io/', username: 'public', password: 'public' }
]

/** Utan I, O, 0 och 1 som är lätta att blanda ihop när man läser högt. */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function makeCode (rand = Math.random) {
  let c = ''
  for (let i = 0; i < 4; i++) c += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)]
  return c
}

export function normalizeCode (raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
}

function randomId () {
  return 'kj' + Math.random().toString(36).slice(2, 12)
}

export class Room {
  constructor ({ code, role, brokers = BROKERS, makeClient, onMessage, onStatus }) {
    const base = `klappjakten/v1/${code}/`
    // 's' = vyer från värden, 'a' = handlingar från spelarna.
    this.outTopic = base + (role === 'host' ? 's' : 'a')
    const inTopic = base + (role === 'host' ? 'a' : 's')
    this.connected = false
    this.onStatus = onStatus ?? (() => {})
    const create = makeClient ?? ((opts) => new MqttClient(opts))
    const up = new Set()
    this.servers = []
    this.clients = brokers.map((broker) => {
      const { url, username, password } = typeof broker === 'string' ? { url: broker } : broker
      const u = new URL(url)
      this.servers.push(u.hostname + ':' + (u.port || '443'))
      const c = create({
        url,
        username,
        password,
        clientId: randomId(),
        onMessage: (topic, payload) => {
          if (topic !== inTopic) return
          let msg
          try {
            msg = JSON.parse(payload)
          } catch {
            return
          }
          if (msg && typeof msg === 'object' && !Array.isArray(msg)) onMessage(msg)
        },
        onStatus: (isUp) => {
          if (isUp) up.add(url)
          else up.delete(url)
          const now = up.size > 0
          if (now !== this.connected) {
            this.connected = now
            this.onStatus(now)
          }
        }
      })
      c.subscribe(inTopic)
      return c
    })
  }

  send (obj) {
    const payload = JSON.stringify(obj)
    let sent = false
    for (const c of this.clients) sent = c.publish(this.outTopic, payload) || sent
    return sent
  }

  /** Läget per mäklare, för felsökningsrutan. */
  diag () {
    return this.clients.map((c, i) => ({ server: this.servers[i], ...c.diag() }))
  }

  probe () {
    for (const c of this.clients) c.probe()
  }

  close () {
    for (const c of this.clients) c.close()
  }
}

/** Ska den här vyn ersätta den vi visar? */
export function acceptView (last, view, code) {
  if (!view || typeof view.v !== 'number' || view.code !== code) return false
  if (!last) return true
  // En mycket lägre version betyder att värden börjat om från noll.
  return view.v > last.v || view.v < last.v - 50
}

/**
 * Vad spelaren behöver skicka just nu. Anropas om och om igen tills värdens
 * vy visar att handlingen gått fram, vilket gör tappade meddelanden ofarliga.
 */
export function pendingActions (view, me, local) {
  const join = { t: 'join', pid: me.pid, name: me.name, avatar: me.avatar }
  if (!view) return [join]
  if (view.kicked?.includes(me.pid)) return []
  const p = view.players.find((x) => x.id === me.pid)
  if (!p) return [join]
  const out = []
  const canAct = (view.phase === 'intro' || view.phase === 'answer') && !p.answered
  if (canAct && local.armed && local.armed.qi === view.qi && local.armed.on !== p.armed) {
    out.push({ t: 'arm', pid: me.pid, on: local.armed.on })
  }
  if (view.phase === 'answer' && !p.answered && local.answer && local.answer.qi === view.qi) {
    out.push({ t: 'answer', pid: me.pid, qi: view.qi, value: local.answer.value })
  }
  if (view.phase === 'bock' && view.bock?.picker === me.pid && local.bock) {
    out.push({ t: 'bock', pid: me.pid, target: local.bock })
  }
  return out
}
