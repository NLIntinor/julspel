// Klappjakten – gränssnittet. All spellogik ligger i engine.js; här ritas
// bara värdens vy upp och spelarens tryck skickas vidare.

import qrcode from 'qrcode-generator'
import * as E from './engine.js'
import { CONTENT } from './data.js'
import { Host } from './host.js'
import { Room, makeCode, normalizeCode, pendingActions, acceptView } from './net.js'
import * as A from './audio.js'
import { esc, fmt, slotLabels, standings, estimateRows, pickLine, joinUrl, codeFromUrl, shouldPing, wantsWakeLock, staleAfter } from './uilogic.js'
import { RIGHT, WRONG, MISSED, JOKES, QUIPS, BOCK_TAUNTS, rankTitle } from './humor.js'

const AVATARS = ['🎅', '🤶', '🦌', '⛄', '🎄', '🎁', '🧦', '🍪', '🕯️', '⭐', '🔔', '🧣', '🐐', '🦊', '🐧', '🧝']
const SYMBOLS = ['★', '●', '▲', '◆']
const CATS = {
  quiz: { icon: '⚡', name: 'Snabbquiz', hint: 'Rätt svar ger klappar – ju snabbare, desto fler.' },
  music: { icon: '🎤', name: 'Musikquiz', hint: 'Julmusik på svenska och sånt vi sjunger med i. Snabbast rätt får flest klappar.' },
  timeline: { icon: '⏳', name: 'Tidslinjen', hint: 'Lägg händelsen på rätt plats bland dina kort. Rätt placerat kort får du behålla.' },
  melody: { icon: '🎶', name: 'Gissa julmelodin', hint: 'Lyssna noga – vilken melodi är det?' },
  emoji: { icon: '🧩', name: 'Emoji-rebus', hint: 'Vilken jullåt, film eller tradition gömmer sig bakom figurerna?' },
  estimate: { icon: '🎯', name: 'Närmast vinner', hint: 'Gissa talet. Den som kommer närmast får flest klappar.' }
}
const RESUME_MS = 3 * 60 * 60 * 1000
const SLOW_MS = 8000

const store = {
  get (k) {
    try {
      return JSON.parse(localStorage.getItem(k))
    } catch {
      return null
    }
  },
  set (k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v))
    } catch {
      // Privat läge eller fullt lagringsutrymme: spelet fungerar ändå.
    }
  },
  del (k) {
    try {
      localStorage.removeItem(k)
    } catch {
      // Se ovan.
    }
  }
}

const $app = document.getElementById('app')
const $top = document.getElementById('top')
const $banner = document.getElementById('banner')
const $diag = document.getElementById('diag')
const $snow = document.getElementById('snow')

const me = Object.assign({ pid: '', name: '', avatar: '' }, store.get('kj.me'))
if (!me.pid) me.pid = 'p' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36)
if (!AVATARS.includes(me.avatar)) me.avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)]
store.set('kj.me', me)
A.setMuted(store.get('kj.muted') === true)

function fresh () {
  return { role: null, code: '', playing: true, room: null, host: null, view: null, deadline: null, lastViewAt: 0, startedAt: 0, local: {}, key: '', timers: [], sessionSaved: 0, est: null }
}
let S = fresh()
let homeError = ''
let shareNote = ''
let showDiag = false

// ---------- Anslutning ----------

function cleanup () {
  for (const t of S.timers) clearInterval(t)
  S.room?.close()
  A.stopMelody()
}

function enter (role, code, { playing = true, state = null } = {}) {
  cleanup()
  S = fresh()
  Object.assign(S, { role, code, playing, startedAt: performance.now() })
  store.set('kj.session', { role, code, playing, ts: Date.now() })
  if (role === 'host') {
    const st = state ?? E.newGame({ code, seed: Math.floor(Math.random() * 2 ** 31), length: 16, auto: true })
    S.room = new Room({ code, role: 'host', onMessage: (m) => S.host?.receive(m), onStatus: (up) => { S.host?.connectionChanged(up); render() } })
    S.host = new Host({ state: st, content: CONTENT, room: S.room, save: (s) => store.set('kj.host', { state: s, ts: Date.now() }), onView: setView })
    S.host.broadcast()
    S.timers.push(setInterval(() => S.host.tickOnce(), 200))
  } else {
    S.room = new Room({
      code,
      role: 'client',
      onMessage: (v) => {
        if (acceptView(S.view, v, code) && Array.isArray(v.players)) setView(v)
      },
      onStatus: (up) => {
        pump()
        if (up) ping()
        render()
      }
    })
  }
  S.timers.push(setInterval(pump, 800))
  S.timers.push(setInterval(ping, 4000))
  history.replaceState(null, '', joinUrl(location.href, code))
  render()
  syncWakeLock()
}

function leave () {
  cleanup()
  store.del('kj.session')
  if (S.role === 'host') store.del('kj.host')
  S = fresh()
  const u = new URL(location.href)
  u.search = ''
  history.replaceState(null, '', u)
  setSnow(false)
  render()
  syncWakeLock()
}

function send (action) {
  if (S.role === 'host') S.host.receive(action)
  else S.room?.send(action)
}

/** Talar om för värden att spelaren är kvar. Behövs inte på slutskärmen. */
function ping () {
  if (S.role && shouldPing({ playing: S.playing, phase: S.view?.phase })) send({ t: 'ping', pid: me.pid })
}

/** Skickar om allt som värden ännu inte bekräftat. */
function pump () {
  if (!S.role || !S.playing) return
  for (const a of pendingActions(S.view, me, S.local)) send(a)
}

function setView (v) {
  const prev = S.view
  S.view = v
  S.lastViewAt = performance.now()
  S.deadline = typeof v.remaining === 'number' ? S.lastViewAt + v.remaining : null
  if (v.phase === 'lobby') S.local = {}
  if (Date.now() - S.sessionSaved > 30000) {
    S.sessionSaved = Date.now()
    store.set('kj.session', { role: S.role, code: S.code, playing: S.playing, ts: S.sessionSaved })
  }
  if (!prev || prev.phase !== v.phase || prev.qi !== v.qi) transition(v)
  queueMicrotask(pump)
  render()
}

function transition (v) {
  A.stopMelody()
  S.est = null
  setSnow(v.phase === 'final')
  // Efter slutskärmen har ingen pingat på ett tag: anmäl närvaro direkt.
  ping()
  syncWakeLock()
  if (v.phase === 'intro' && v.qi === 0) A.sfx('start')
  else if (v.phase === 'answer' && v.q?.type === 'melody' && S.role === 'host') A.playMelody(v.q, { loops: 3, onEnd: update })
  else if (v.phase === 'reveal') {
    const r = v.reveal.results[me.pid]
    if (!S.playing) A.sfx('correct')
    else if (r) A.sfx(r.ok ? 'correct' : 'wrong')
  } else if (v.phase === 'bock') A.sfx('bock')
  else if (v.phase === 'final') A.sfx('fanfare')
}

function mePlayer () {
  return S.playing && S.view ? S.view.players.find((p) => p.id === me.pid) : null
}

let lock = null
let lockBusy = false
/** Håller skärmen tänd under spel och släpper den när det inte behövs. */
async function syncWakeLock () {
  if (lockBusy) return
  lockBusy = true
  try {
    for (;;) {
      const want = wantsWakeLock({ role: S.role, playing: S.playing, visible: document.visibilityState === 'visible', phase: S.view?.phase })
      if (want === !!lock) break
      if (want) {
        const got = await navigator.wakeLock?.request('screen')
        if (!got) break
        got.addEventListener('release', () => {
          if (lock === got) lock = null
        })
        lock = got
      } else {
        const old = lock
        lock = null
        await old.release()
      }
    }
  } catch {
    // Stöds inte överallt; skärmen får då släckas som vanligt.
  } finally {
    lockBusy = false
  }
}

// ---------- Ritning ----------

function setHtml (el, html) {
  if (el._html !== html) {
    el._html = html
    el.innerHTML = html
  }
}

function render () {
  renderTop()
  const scr = screen()
  if (scr.key !== S.key) {
    S.key = scr.key
    $app._html = null
    $app.innerHTML = scr.html
    $app.classList.toggle('tv', !!scr.tv)
    document.documentElement.classList.toggle('tv', !!scr.tv)
    window.scrollTo(0, 0)
  }
  update()
}

function renderTop () {
  $top.hidden = !S.role
  if (!S.role) {
    $banner.hidden = true
    $diag.hidden = true
    return
  }
  const p = mePlayer()
  setHtml(
    $top,
    `<span class="brand">🎁</span><span class="code" title="Rumskod">${esc(S.code)}</span>
     <button class="dotbtn" data-act="diag" aria-label="Visa anslutningen (${S.room?.connected ? 'ansluten' : 'ingen kontakt'})"><span class="dot ${S.room?.connected ? '' : 'off'}"></span></button>
     <span class="spacer"></span>
     ${p ? `<span class="score">${fmt(p.score)} 🎁</span>` : ''}
     <button data-act="mute" aria-label="${A.isMuted() ? 'Slå på ljud' : 'Stäng av ljud'}">${A.isMuted() ? '🔇' : '🔊'}</button>
     <button data-act="leave" aria-label="Lämna spelet">✕</button>`
  )
  let msg = ''
  if (!S.room?.connected && performance.now() - S.startedAt > 3000) {
    msg = S.role === 'host' ? 'Ingen kontakt med servern – spelarna ser inga ändringar just nu.' : 'Ingen kontakt med servern – försöker igen …'
  } else if (S.role === 'client' && S.view && performance.now() - S.lastViewAt > staleAfter(S.view.phase)) {
    msg = 'Tappat kontakten med värden – väntar på att den kommer tillbaka …'
  }
  $banner.hidden = !msg
  setHtml($banner, msg ? `<button data-act="diag">${esc(msg)} <u>Visa detaljer</u></button>` : '')
  $diag.hidden = !showDiag
  if (showDiag) setHtml($diag, diagHtml())
}

/** Felsökningsruta: vilka meddelandeservrar den här enheten når. */
function diagHtml () {
  const rows = (S.room?.diag() ?? [])
    .map((d) => `<div class="li"><span>${d.up ? '✅' : '❌'}</span><span class="nm">${esc(d.server)}</span><span class="small">${esc(d.stage)} · försök ${d.tries}</span></div>
      ${d.lastError ? `<p class="small muted">${esc(d.lastError)}</p>` : ''}`)
    .join('')
  const ago = S.lastViewAt ? Math.round((performance.now() - S.lastViewAt) / 1000) + ' s sedan' : 'aldrig'
  return `<div class="card"><h3>Anslutning</h3>
    <p class="small">Spelet behöver nå minst en av servrarna nedan.</p>
    <div class="list">${rows}</div>
    <p class="small muted">${S.role === 'host' ? 'Du är värd.' : 'Senaste besked från värden: ' + ago + '.'}
      Webbläsaren uppger att enheten är ${navigator.onLine ? 'uppkopplad' : 'utan nät'}.
      ${esc(document.getElementById('foot').textContent)}</p>
    <p class="small muted">${esc(navigator.userAgent)}</p>
    <button class="btn ghost sm" data-act="diag">Stäng</button></div>`
}

function screen () {
  if (!S.role) return { key: 'home', html: homeHtml() }
  const v = S.view
  const slow = performance.now() - S.startedAt > SLOW_MS
  if (!v) return { key: 'wait|' + slow, html: connectingHtml(slow, false) }
  if (S.playing && v.kicked?.includes(me.pid)) return { key: 'kicked', html: kickedHtml() }
  const p = mePlayer()
  if (S.playing && !p) return { key: 'joining|' + slow, html: connectingHtml(slow, true) }
  const tv = !S.playing
  const locked = !!p && (p.answered || S.local.answer?.qi === v.qi)
  const ids = v.players.map((x) => x.id + (x.away ? '~' : '')).join(',')
  switch (v.phase) {
    case 'lobby':
      return { tv, key: ['lobby', ids, v.total, v.auto, shareNote].join('|'), html: lobbyHtml(v) }
    case 'intro':
      return { tv, key: 'intro|' + v.qi, html: introHtml(v, p) }
    case 'answer':
      return { tv, key: ['answer', v.qi, locked, S.local.answer?.qi === v.qi ? S.local.answer.value : ''].join('|'), html: answerHtml(v, p, locked) }
    case 'reveal':
      return { tv, key: ['reveal', v.qi, v.auto].join('|'), html: revealHtml(v, p) }
    case 'bock':
      return { tv, key: ['bock', v.bock.picker, ids, S.local.bock ?? ''].join('|'), html: bockHtml(v) }
    case 'bockdone':
      return { tv, key: 'bockdone|' + v.auto, html: bockDoneHtml(v) }
    case 'final':
      return { tv, key: 'final', html: finalHtml(v) }
    default:
      return { key: 'unknown', html: '' }
  }
}

/** Uppdaterar det som ändras ofta utan att rita om skärmen (och tappa inmatning). */
function update () {
  const v = S.view
  if (!v) return
  const timer = document.getElementById('timer')
  const rem = S.deadline === null ? null : Math.max(0, S.deadline - performance.now())
  if (timer && rem !== null && v.duration) {
    timer.firstElementChild.style.transform = `scaleX(${Math.min(1, rem / v.duration)})`
    timer.classList.toggle('low', v.phase === 'answer' && rem < 5000)
  }
  const next = document.getElementById('nextbtn')
  if (next) next.textContent = v.auto && rem !== null ? `Nästa ▶ (${Math.ceil(rem / 1000)})` : 'Nästa ▶'
  const ans = document.getElementById('ans')
  if (ans) {
    const done = v.players.filter((p) => p.answered).length
    setHtml(ans, `<span class="chip">${done} av ${v.players.length} har svarat</span>` + v.players.filter((p) => p.answered).map((p) => `<span class="chip done">${esc(p.avatar)}</span>`).join(''))
  }
  const dbl = document.getElementById('dbl')
  if (dbl) {
    const on = armedNow()
    dbl.classList.toggle('gold', on)
    dbl.classList.toggle('ghost', !on)
    dbl.textContent = on ? '🎁🎁 Dubbelklapp laddad – tryck för att ångra' : '🎁🎁 Använd din dubbelklapp på den här frågan'
  }
  const eq = document.getElementById('eq')
  if (eq) {
    eq.classList.toggle('on', A.melodyPlaying())
    const btn = document.getElementById('melbtn')
    if (btn) btn.textContent = A.melodyPlaying() ? '⏹ Stoppa' : '🔊 Spela melodin'
  }
}

function armedNow () {
  const p = mePlayer()
  if (S.local.armed?.qi === S.view.qi) return S.local.armed.on
  return !!p?.armed
}

// ---------- Skärmar ----------

const RULES = `<details class="card"><summary>Så funkar Klappjakten</summary><ul>
  <li>En person skapar spelet och blir värd. Alla andra går med med koden eller QR-koden – var och en på sin egen mobil.</li>
  <li><b>⚡ Snabbquiz, 🎤 musikquiz, 🧩 emoji-rebus och 🎶 gissa julmelodin:</b> rätt svar ger 500–1 000 klappar beroende på hur snabb du är.</li>
  <li><b>⏳ Tidslinjen:</b> lägg händelsen på rätt plats bland dina egna kort. Rätt placerat kort får du behålla – så det blir svårare för varje kort du vinner, men ger också mer.</li>
  <li><b>🎯 Närmast vinner:</b> gissa ett tal, närmast får flest klappar.</li>
  <li><b>🔥 Svit:</b> från tredje rätta svaret i rad får du bonus.</li>
  <li><b>🎁🎁 Dubbelklapp:</b> en gång per spel kan du dubbla dina klappar på en fråga. Välj med omsorg!</li>
  <li><b>🐐 Julbocken:</b> i halvtid får den som ligger sist stånga till sig klappar från valfri spelare.</li>
</ul></details>`

function homeHtml () {
  const code = codeFromUrl(location.href)
  return `<h1>🎁<br>Klappjakten</h1>
  <p class="sub">Julspelet där alla spelar på sin egen mobil</p>
  <div class="card">
    <div><label for="name">Ditt namn</label>
      <input id="name" type="text" maxlength="${E.MAX_NAME}" autocomplete="nickname" placeholder="T.ex. Tomtemor" value="${esc(me.name)}"></div>
    <div><label id="avlabel">Välj figur</label>
      <div class="avatars" role="group" aria-labelledby="avlabel">${AVATARS.map((a) => `<button data-act="avatar" data-v="${a}" aria-pressed="${a === me.avatar}">${a}</button>`).join('')}</div></div>
  </div>
  <p id="err" class="badc center" role="alert">${esc(homeError)}</p>
  <div class="card">
    <label for="code">Gå med i ett spel</label>
    <input id="code" class="code" type="text" maxlength="4" placeholder="KOD" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" value="${esc(code)}">
    <button class="btn green" data-act="join">Gå med</button>
  </div>
  <div class="card">
    <h3>Starta ett nytt spel</h3>
    <button class="btn" data-act="create-play">Skapa spel och spela med</button>
    <button class="btn ghost" data-act="create-tv">Skapa spel på storbild (tv eller dator)</button>
    <p class="small muted">Den som skapar spelet är värd och behöver ha sidan öppen tills spelet är slut.</p>
  </div>
  ${RULES}
  <p class="small muted center">Namn och svar skickas via en öppen meddelandeserver på nätet. Använd gärna smeknamn.</p>`
}

function connectingHtml (slow, joining) {
  const text = joining ? 'Går med i rummet …' : 'Letar efter spelet …'
  const help = joining
    ? 'Det tar längre tid än vanligt. Rummet kan vara fullt, eller så har värden tappat uppkopplingen.'
    : `Hittar inget spel med koden ${esc(S.code)}. Kolla att koden stämmer och att värden har spelet öppet.`
  return `<div class="card center"><div class="huge"><span class="wobble">🦌</span></div><h2>${text}</h2>
    ${slow ? `<p class="muted">${help}</p><button class="btn ghost" data-act="leave-now">Tillbaka</button>` : ''}</div>`
}

function kickedHtml () {
  return `<div class="card center"><div class="huge">🚪</div><h2>Värden har plockat bort dig ur rummet</h2>
    <button class="btn ghost" data-act="leave-now">Till startsidan</button></div>`
}

function qrSvg (url) {
  const qr = qrcode(0, 'M')
  qr.addData(url)
  qr.make()
  return qr.createSvgTag({ scalable: true, margin: 2 })
}

function chip (p, extra = '') {
  return `<span class="chip ${p.id === me.pid && S.playing ? 'me' : ''} ${p.away ? 'away' : ''}">${esc(p.avatar)} ${esc(p.name)}${p.away ? ' 💤' : ''}${extra}</span>`
}

function lobbyHtml (v) {
  const url = joinUrl(location.href, v.code)
  const shown = location.host + location.pathname.replace(/index\.html$/, '')
  const isHost = S.role === 'host'
  const players = v.players.length
    ? v.players
      .map((p) =>
        isHost && p.id !== me.pid
          ? `<button class="chip ${p.away ? 'away' : ''}" data-act="kick" data-v="${esc(p.id)}" aria-label="Ta bort ${esc(p.name)}">${esc(p.avatar)} ${esc(p.name)}${p.away ? ' 💤' : ''}<span class="x">✕</span></button>`
          : chip(p)
      )
      .join('')
    : '<span class="muted">Ingen har gått med än …</span>'
  const seg = (act, cur, opts) => `<div class="seg">${opts.map(([val, label]) => `<button data-act="${act}" data-v="${val}" aria-pressed="${String(cur) === String(val)}">${label}</button>`).join('')}</div>`
  return `<div class="card center">
      <p class="muted">Gå in på <b>${esc(shown)}</b> och skriv koden</p>
      <div class="roomcode">${esc(v.code)}</div>
      <div class="qr">${qrSvg(url)}</div>
      <div><button class="btn ghost sm" data-act="share">Dela länk</button></div>
      ${shareNote ? `<p class="small okc" role="status">${esc(shareNote)}</p>` : ''}
    </div>
    <div class="card"><h3>Spelare (${v.players.length})</h3><div class="chips">${players}</div></div>
    ${
      isHost
        ? `<div class="card"><h3>Inställningar</h3>
            <div><label>Spelets längd</label>${seg('len', v.total, [[8, 'Kort (8)'], [16, 'Lagom (16)'], [24, 'Långt (24)']])}</div>
            <div><label>Gå vidare efter facit</label>${seg('auto', v.auto, [[true, 'Automatiskt'], [false, 'Värden trycker']])}</div>
            <button class="btn green" data-act="start" ${v.players.length ? '' : 'disabled'}>Starta spelet</button>
            ${v.players.length ? '' : '<p class="small muted center">Minst en spelare behöver gå med först.</p>'}
          </div>`
        : '<p class="center muted"><span class="wobble">🎅</span> Väntar på att värden startar spelet …</p>'
    }
    ${jokeHtml(v.code + '|' + v.players.length)}
    ${RULES}`
}

function jokeHtml (key) {
  const j = pickLine(JOKES, key)
  return `<details class="card joke"><summary>🤡 Julskämt i väntan: ${esc(j.q)}</summary><p><b>${esc(j.a)}</b></p></details>`
}

function qHead (v, withTimer = true) {
  const c = CATS[v.q.type]
  return `<div class="qhead"><span class="cat">${c.icon} ${c.name}</span><span>Fråga ${v.qi + 1} av ${v.total}</span></div>
    ${withTimer ? '<div class="timer" id="timer"><div></div></div>' : ''}`
}

function dblButton (p) {
  if (!p || p.answered || p.doubleLeft < 1) return ''
  return '<button class="btn ghost sm" id="dbl" data-act="dbl" style="width:100%"></button>'
}

function introHtml (v, p) {
  const c = CATS[v.q.type]
  return `${qHead(v)}
    <div class="card center pop"><div class="huge">${c.icon}</div><h2>${c.name}</h2><p class="muted">${c.hint}</p><p class="quip">${esc(pickLine(QUIPS[v.q.type], v.code + ':' + v.qi))}</p></div>
    ${dblButton(p)}`
}

function optionList (v, { interactive, picked, correct = null, counts = null }) {
  return `<div class="opts">${v.q.options
    .map((o, i) => {
      const cls = ['opt', 'o' + i]
      if (picked === i) cls.push('picked')
      if (correct !== null) cls.push(i === correct ? 'right' : 'dim')
      else if (picked !== null && picked !== i) cls.push('dim')
      const sym = correct === i ? '✔' : correct !== null && picked === i ? '✘' : SYMBOLS[i]
      const inner = `<span class="sym">${sym}</span><span>${esc(o)}</span>${counts ? `<span class="cnt">${counts[i]}</span>` : ''}`
      return interactive ? `<button class="${cls.join(' ')}" data-act="ans" data-v="${i}">${inner}</button>` : `<div class="${cls.join(' ')}">${inner}</div>`
    })
    .join('')}</div>`
}

function prompt (v) {
  const q = v.q
  if (q.type === 'emoji') return `<div class="emoji">${esc(q.emoji)}</div><p class="center muted">Vilken jullåt, film eller tradition?</p>`
  if (q.type === 'melody') {
    return `<div class="card center"><div class="eq" id="eq"><i></i><i></i><i></i><i></i><i></i></div>
      <div><button class="btn gold sm" id="melbtn" data-act="melody">🔊 Spela melodin</button></div>
      ${S.role === 'host' ? '' : '<p class="small muted">Melodin spelas hos värden. Tryck för att höra den här också.</p>'}</div>
      <p class="qtext center">Vilken melodi är det?</p>`
  }
  return `<p class="qtext">${esc(q.text)}</p>`
}

function timelineHtml (tl, { slots = false, picked = null, newText = null }) {
  const labels = slotLabels(tl)
  const slot = (i) => {
    if (!slots) return ''
    const cls = ['slot']
    if (picked === i) cls.push('picked')
    else if (picked !== null) cls.push('dim')
    return `<button class="${cls.join(' ')}" data-act="ans" data-v="${i}" ${picked !== null ? 'disabled' : ''}>${picked === i ? '✔ ' : '⬇ '}${esc(labels[i])}</button>`
  }
  return `<div class="tl">${slot(0)}${tl.map((c, i) => `<div class="tlcard ${c.text === newText ? 'new' : ''}"><b class="num">${c.year}</b><span>${esc(c.text)}</span></div>${slot(i + 1)}`).join('')}</div>`
}

function answerHtml (v, p, locked) {
  const q = v.q
  const picked = S.local.answer?.qi === v.qi ? S.local.answer.value : null
  const waiting = locked ? '<p class="center muted">Svaret är låst – väntar på de andra …</p>' : ''
  const foot = `<div class="chips" id="ans"></div>${dblButton(locked ? null : p)}`
  if (q.type === 'timeline') {
    return `${qHead(v)}
      <div class="newcard pop"><small>När hände det här?</small>${esc(q.text)}</div>
      ${p ? `<h3>${locked ? 'Din tidslinje' : 'Din tidslinje – tryck där kortet hör hemma'}</h3>${timelineHtml(p.timeline, { slots: true, picked: locked ? (picked ?? -1) : null })}` : '<p class="center muted">Alla placerar kortet i sin egen tidslinje på mobilen.</p>'}
      ${waiting}${foot}`
  }
  if (q.type === 'estimate') {
    const mid = Math.round((q.min + q.max) / 2)
    const input = !p
      ? ''
      : locked
        ? `<div class="card center"><div class="big num">${picked === null ? '✔' : fmt(picked)} <span class="small muted">${esc(q.unit)}</span></div></div>`
        : `<div class="card">
            <div class="big center num gold" id="estval">?</div>
            <input type="range" id="estrange" min="${q.min}" max="${q.max}" value="${mid}" aria-label="Dra för att välja tal">
            <div class="row nowrap"><input class="grow" type="number" id="estnum" inputmode="numeric" min="${q.min}" max="${q.max}" placeholder="… eller skriv ett tal" aria-label="Skriv ett tal"><span class="muted">${esc(q.unit)}</span></div>
            <p class="small muted center" id="esthint">Mellan ${fmt(q.min)} och ${fmt(q.max)}</p>
            <button class="btn green" data-act="lock">Lås svaret</button>
          </div>`
    return `${qHead(v)}${prompt(v)}${input}${waiting}${foot}`
  }
  return `${qHead(v)}${prompt(v)}
    ${optionList(v, { interactive: !!p && !locked, picked: locked ? (picked ?? -1) : null })}
    ${waiting}${foot}`
}

function standingsHtml (v, { limit = 5, deltas = null, titles = false } = {}) {
  const sorted = standings(v.players)
  const lastRank = Math.max(...sorted.map((p) => p.rank))
  let rows = sorted.slice(0, limit)
  const mine = sorted.find((p) => p.id === me.pid)
  if (S.playing && mine && !rows.includes(mine)) rows = [...rows.slice(0, limit - 1), mine]
  return `<div class="list">${rows
    .map((p) => {
      const d = deltas?.[p.id]?.pts
      return `<div class="li ${p.id === me.pid && S.playing ? 'me' : ''}"><span class="pos">${p.rank}</span><span>${esc(p.avatar)}</span><span class="nm">${esc(p.name)}${p.streak >= 3 ? ' 🔥' : ''}${titles ? `<small class="ttl">${esc(rankTitle(p.rank, lastRank))}</small>` : ''}</span>
        ${deltas ? `<span class="delta ${d ? '' : 'zero'}">${d ? '+' + fmt(d) : '–'}</span>` : ''}<span class="sc">${fmt(p.score)}</span></div>`
    })
    .join('')}</div>`
}

function hostControls (v) {
  if (S.role !== 'host') return `<p class="center muted small">${v.auto ? 'Spelet går vidare strax …' : 'Värden går vidare när alla är redo …'}</p>`
  return `<button class="btn green" id="nextbtn" data-act="next">Nästa ▶</button>
    <div class="center"><button class="btn ghost sm" data-act="auto" data-v="${!v.auto}">${v.auto ? '⏸ Stanna här (stäng av automatiskt)' : '▶ Gå vidare automatiskt'}</button></div>`
}

function revealHtml (v, p) {
  const q = v.q
  const { correct, results } = v.reveal
  const r = p ? results[p.id] : null
  const nRight = Object.values(results).filter((x) => x.ok).length
  let fact
  if (q.type === 'timeline') {
    fact = `<div class="newcard pop"><small>Det hände år</small><span class="big num">${correct}</span><br>${esc(q.text)}</div>
      <p class="center muted">${nRight} av ${v.players.length} placerade rätt</p>`
  } else if (q.type === 'estimate') {
    fact = `<p class="qtext">${esc(q.text)}</p>
      <div class="card center hl pop"><div class="big num gold">${fmt(correct)} <span class="small">${esc(q.unit)}</span></div></div>
      <div class="list">${estimateRows(v)
        .map((x) => `<div class="li ${x.id === me.pid && S.playing ? 'me' : ''}"><span>${esc(x.avatar)}</span><span class="nm">${esc(x.name)}</span><span class="num">${x.value === null ? '–' : fmt(x.value)}</span><span class="delta ${x.pts ? '' : 'zero'}">${x.pts ? '+' + fmt(x.pts) : '–'}</span></div>`)
        .join('')}</div>`
  } else {
    const counts = q.options.map((_, i) => Object.values(results).filter((x) => x.value === i).length)
    const head = q.type === 'emoji' ? `<div class="emoji">${esc(q.emoji)}</div>` : q.type === 'melody' ? '<p class="qtext center">🎶 Det var …</p>' : `<p class="qtext">${esc(q.text)}</p>`
    fact = `${head}${optionList(v, { interactive: false, picked: r?.answered ? r.value : null, correct, counts })}`
  }
  let mine = ''
  if (r) {
    const key = me.pid + ':' + v.qi
    const extras = [r.doubled ? '🎁🎁 Dubbelklapp ×2' : '', r.streakBonus ? `🔥 Svit: +${r.streakBonus}` : ''].filter(Boolean).join(' · ')
    if (r.pts > 0) {
      const line = r.ok ? pickLine(RIGHT, key) : 'Inte närmast, men klappar blev det ändå.'
      const kept = q.type === 'timeline' ? `<p>Kortet är ditt – du har nu ${p.timeline.length} kort i tidslinjen.</p>` : ''
      mine = `<div class="result ok pop"><div class="pts num">+${fmt(r.pts)} 🎁</div><p>${line}</p>${kept}${extras ? `<p class="small">${extras}</p>` : ''}</div>`
    } else {
      const line = r.answered ? pickLine(WRONG, key) : pickLine(MISSED, key)
      mine = `<div class="result no pop"><div class="pts">${r.answered ? 'Fel!' : 'Inget svar'}</div><p>${line}</p>${r.doubled ? '<p class="small">Dubbelklappen gick upp i rök.</p>' : ''}</div>`
    }
    if (q.type === 'timeline') mine += `<h3>Din tidslinje</h3>${timelineHtml(p.timeline, { newText: r.ok ? q.text : null })}`
  }
  return `${qHead(v, v.auto)}${fact}${mine}
    <div class="card"><h3>Ställning</h3>${standingsHtml(v, { deltas: results })}</div>
    ${hostControls(v)}`
}

function bockHtml (v) {
  const picker = v.players.find((p) => p.id === v.bock.picker)
  const iPick = S.playing && v.bock.picker === me.pid
  const head = `<div class="timer" id="timer"><div></div></div>
    <div class="card center pop"><div class="huge"><span class="wobble">🐐</span></div><h2>Julbocken är lös!</h2>`
  if (!iPick) {
    return `${head}<p><b>${esc(picker?.avatar)} ${esc(picker?.name)}</b> ligger sist och får stånga till sig en femtedel av klapparna från valfri spelare.</p>
      <p class="muted">${esc(pickLine(BOCK_TAUNTS, v.code + ':' + v.qi))}</p></div>
      <div class="card"><h3>Ställning</h3>${standingsHtml(v, { limit: 8 })}</div>`
  }
  const chosen = S.local.bock
  return `${head}<p>Du ligger sist – men nu får du stånga till dig en femtedel av klapparna från vem du vill. Vem ska det bli?</p></div>
    <div class="list">${standings(v.players)
      .filter((p) => p.id !== me.pid)
      .map((p) => `<button class="btn ${chosen === p.id ? 'gold' : 'ghost'}" data-act="bock" data-v="${esc(p.id)}" ${chosen ? 'disabled' : ''}>${esc(p.avatar)} ${esc(p.name)} · ${fmt(p.score)} 🎁</button>`)
      .join('')}</div>`
}

function bockDoneHtml (v) {
  const picker = v.players.find((p) => p.id === v.bock.picker)
  const target = v.players.find((p) => p.id === v.bock.target)
  return `${v.auto ? '<div class="timer" id="timer"><div></div></div>' : ''}
    <div class="card center pop"><div class="huge">🐐💥</div>
      <h2>${esc(picker?.name)} stångade ${esc(target?.name)}!</h2>
      <p class="big num gold">${fmt(v.bock.amount)} 🎁</p>
      <p class="muted">${v.bock.auto ? 'Bocken tröttnade på att vänta och valde själv.' : 'bytte ägare. God jul på dig.'}</p></div>
    <div class="card"><h3>Ställning</h3>${standingsHtml(v, { limit: 8 })}</div>
    ${hostControls(v)}`
}

function finalHtml (v) {
  const s = standings(v.players)
  const [a, b, c] = s
  const pod = (p, cls, medal) => (p ? `<div class="${cls}"><div class="av">${esc(p.avatar)}</div><div class="nm">${esc(p.name)}</div><div class="num gold">${fmt(p.score)}</div><div>${medal}</div></div>` : '<div style="visibility:hidden"></div>')
  const longest = s.slice().sort((x, y) => y.timeline.length - x.timeline.length)[0]
  const mine = S.playing ? s.find((p) => p.id === me.pid) : null
  const myLine = !mine ? '' : mine.rank === 1 ? 'Du vann! Tomten bugar. 👑' : mine === s.at(-1) && s.length > 2 ? 'Sist – men du får första tjing på julgodiset. 🍬' : `Du kom på plats ${mine.rank}.`
  return `<div class="center"><div class="huge">🏆</div><h2>${esc(a?.name)} vinner Klappjakten!</h2>${myLine ? `<p class="muted">${myLine}</p>` : ''}</div>
    <div class="podium">${pod(b, 'p2', '🥈')}${pod(a, 'p1', '🥇')}${pod(c, 'p3', '🥉')}</div>
    <div class="card"><h3>Slutställning</h3>${standingsHtml(v, { limit: 99, titles: true })}</div>
    ${longest && longest.timeline.length > 1 ? `<div class="card center"><h3>⏳ Tidsresenären</h3><p><b>${esc(longest.avatar)} ${esc(longest.name)}</b> samlade längst tidslinje: ${longest.timeline.length} kort.</p></div>` : ''}
    ${S.role === 'host' ? '<button class="btn green" data-act="restart">Spela igen med samma gäng</button>' : '<p class="center muted">Värden kan starta en ny omgång.</p>'}
    ${jokeHtml(v.code + '|final')}
    <p class="center huge">🎄</p><p class="center">God jul!</p>`
}

// ---------- Händelser ----------

function fail (msg) {
  homeError = msg
  const el = document.getElementById('err')
  if (el) el.textContent = msg
}

function needName () {
  const el = document.getElementById('name')
  me.name = (el?.value ?? me.name).replace(/\s+/g, ' ').trim().slice(0, E.MAX_NAME)
  store.set('kj.me', me)
  if (me.name) return true
  fail('Skriv ditt namn först.')
  el?.focus()
  return false
}

function lockEstimate () {
  const q = S.view.q
  const num = document.getElementById('estnum')
  const raw = num?.value.trim() !== '' ? Number(num.value) : S.est
  const hint = document.getElementById('esthint')
  if (raw === null || !Number.isInteger(raw) || raw < q.min || raw > q.max) {
    if (hint) {
      hint.textContent = `Välj ett heltal mellan ${fmt(q.min)} och ${fmt(q.max)}.`
      hint.className = 'small badc center'
    }
    return
  }
  answer(raw)
}

function answer (value) {
  const v = S.view
  if (v?.phase !== 'answer' || S.local.answer?.qi === v.qi) return
  S.local.answer = { qi: v.qi, value }
  A.sfx('lock')
  pump()
  render()
}

const actions = {
  avatar (val) {
    me.avatar = val
    store.set('kj.me', me)
    for (const b of document.querySelectorAll('.avatars button')) b.setAttribute('aria-pressed', String(b.dataset.v === val))
  },
  join () {
    const code = normalizeCode(document.getElementById('code')?.value)
    if (!needName()) return
    if (code.length !== 4) {
      fail('Koden ska vara fyra tecken.')
      document.getElementById('code')?.focus()
      return
    }
    homeError = ''
    enter('client', code)
  },
  'create-play' () {
    if (!needName()) return
    homeError = ''
    enter('host', makeCode(), { playing: true })
  },
  'create-tv' () {
    homeError = ''
    enter('host', makeCode(), { playing: false })
  },
  ans: (val) => answer(Number(val)),
  lock: lockEstimate,
  dbl () {
    S.local.armed = { qi: S.view.qi, on: !armedNow() }
    pump()
    update()
  },
  melody () {
    if (A.melodyPlaying()) A.stopMelody()
    else if (S.view?.q?.notes) A.playMelody(S.view.q, { loops: 2, onEnd: update })
    update()
  },
  bock (val) {
    S.local.bock = val
    pump()
    render()
  },
  start: () => S.host?.start(),
  next: () => S.host?.next(),
  restart: () => S.host?.restart(),
  auto: (val) => S.host?.setAuto(val === 'true'),
  len: (val) => S.host?.setLength(Number(val)),
  kick (val) {
    const p = S.view?.players.find((x) => x.id === val)
    if (p && confirm(`Ta bort ${p.name} ur rummet?`)) S.host?.kick(val)
  },
  mute () {
    A.setMuted(!A.isMuted())
    store.set('kj.muted', A.isMuted())
    render()
  },
  leave () {
    const warn = S.role === 'host' ? 'Du är värd – om du lämnar tar spelet slut för alla. Lämna ändå?' : 'Lämna spelet?'
    if (confirm(warn)) leave()
  },
  'leave-now': leave,
  diag () {
    showDiag = !showDiag
    render()
  },
  async share () {
    const url = joinUrl(location.href, S.code)
    try {
      if (navigator.share) await navigator.share({ title: 'Klappjakten', text: `Häng med i Klappjakten! Kod: ${S.code}`, url })
      else {
        await navigator.clipboard.writeText(url)
        shareNote = 'Länken är kopierad.'
      }
    } catch {
      shareNote = navigator.share ? '' : url
    }
    render()
  }
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest?.('[data-act]')
  if (!el || el.disabled) return
  A.unlock()
  actions[el.dataset.act]?.(el.dataset.v)
})

document.addEventListener('input', (ev) => {
  const el = ev.target
  if (el.id === 'name') {
    me.name = el.value
    store.set('kj.me', me)
  } else if (el.id === 'code') {
    el.value = normalizeCode(el.value)
  } else if (el.id === 'estrange' || el.id === 'estnum') {
    const other = document.getElementById(el.id === 'estrange' ? 'estnum' : 'estrange')
    const val = el.value === '' ? null : Number(el.value)
    S.est = val
    if (other && val !== null) other.value = String(val)
    const out = document.getElementById('estval')
    if (out) out.textContent = val === null || !Number.isFinite(val) ? '?' : fmt(val)
  }
})

document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Enter') return
  if (ev.target.id === 'code' || ev.target.id === 'name') actions.join()
  else if (ev.target.id === 'estnum') lockEstimate()
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') {
    // Värden är spelets server och måste vara kvar; spelare kopplar ner för
    // att inte dra ström i bakgrunden.
    if (S.role === 'client') S.room?.pause()
    return
  }
  if (S.room?.paused) {
    S.startedAt = performance.now()
    S.room.resume()
  }
  syncWakeLock()
  S.room?.probe()
  pump()
  ping()
  render()
})

// ---------- Snö ----------

function setSnow (party) {
  if ($snow.dataset.party === String(party)) return
  $snow.dataset.party = String(party)
  const glyphs = party ? ['🎁', '⭐', '🎉', '❄'] : ['❄', '❅', '•']
  let html = ''
  for (let i = 0; i < 22; i++) {
    const size = 0.6 + ((i * 7) % 10) / 8
    html += `<i style="left:${(i * 37) % 100}%;font-size:${size}rem;animation-duration:${9 + ((i * 5) % 9)}s;animation-delay:-${(i * 3) % 14}s;--drift:${((i % 5) - 2) * 4}vw">${glyphs[i % glyphs.length]}</i>`
  }
  $snow.innerHTML = html
}

// ---------- Start ----------

setSnow(false)
setInterval(() => {
  if (!S.role) return
  // Tidsstyrda lägen (långsam anslutning, tappad kontakt) kräver omritning.
  if (!S.view || !mePlayer() || S.role === 'client') render()
  else {
    renderTop()
    update()
  }
}, 250);

(function resume () {
  const ses = store.get('kj.session')
  const urlCode = codeFromUrl(location.href)
  if (ses && Date.now() - ses.ts < RESUME_MS && (!urlCode || urlCode === ses.code)) {
    if (ses.role === 'host') {
      const saved = store.get('kj.host')
      if (saved?.state?.code === ses.code) return enter('host', ses.code, { playing: ses.playing, state: saved.state })
    } else if (ses.role === 'client' && me.name) {
      return enter('client', ses.code)
    }
  }
  render()
})()
