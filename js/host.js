// Värden: kopplar ihop motorn med rummet. Tar emot spelarnas handlingar,
// driver klockan och sänder ut vyn – både vid ändringar och som hjärtslag,
// så att den som tappat ett meddelande snabbt är ikapp igen.

import * as E from './engine.js'

export const HEARTBEAT_MS = 1500
/** På slutskärmen händer inget, så där räcker ett glesare hjärtslag. */
export const FINAL_HEARTBEAT_MS = 5000

export class Host {
  constructor ({ state, content, room, now = () => Date.now(), save = () => {}, onView = () => {} }) {
    Object.assign(this, { state, content, room, now, save, onView })
    this.lastSent = -Infinity
  }

  receive (msg) {
    if (!msg || typeof msg !== 'object' || typeof msg.pid !== 'string') return
    const s = this.state
    const now = this.now()
    let changed = false
    if (msg.t === 'join') {
      const before = s.order.length
      E.join(s, msg.pid, msg.name, msg.avatar, now)
      changed = s.order.length !== before
    } else if (msg.t === 'answer') {
      changed = E.answer(s, msg.pid, msg.qi, msg.value, now)
    } else if (msg.t === 'arm') {
      const before = s.players[msg.pid]?.armed
      if (typeof msg.on === 'boolean') E.arm(s, msg.pid, msg.on)
      changed = s.players[msg.pid]?.armed !== before
    } else if (msg.t === 'bock') {
      changed = typeof msg.target === 'string' && E.bockPick(s, msg.pid, msg.target, now)
    }
    E.seen(s, msg.pid, now)
    if (changed) this.broadcast()
  }

  tickOnce () {
    const now = this.now()
    const beat = this.state.phase === 'final' ? FINAL_HEARTBEAT_MS : HEARTBEAT_MS
    if (E.tick(this.state, now) || now - this.lastSent >= beat) this.broadcast()
  }

  broadcast () {
    const now = this.now()
    this.lastSent = now
    const v = E.view(this.state, now)
    this.room.send(v)
    this.save(this.state)
    this.onView(v)
  }

  _do (changed) {
    if (changed) this.broadcast()
    return changed
  }

  start () {
    return this._do(E.start(this.state, this.content, this.now()))
  }

  next () {
    return this._do(E.next(this.state, this.now()))
  }

  kick (pid) {
    return this._do(E.kick(this.state, pid, this.now()))
  }

  restart () {
    return this._do(E.restart(this.state))
  }

  setAuto (on) {
    this.state.auto = !!on
    // Räkna auto-tiden från nu, annars kan spelet hoppa vidare direkt.
    if (on && (this.state.phase === 'reveal' || this.state.phase === 'bockdone')) this.state.phaseStart = this.now()
    return this._do(true)
  }

  /** Anropas när kontakten med servern kommer eller går. */
  connectionChanged (up) {
    if (up) this.broadcast()
  }

  setLength (n) {
    if (this.state.phase !== 'lobby') return false
    this.state.length = n
    return this._do(true)
  }
}
