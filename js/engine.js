// Klappjakten – spelmotor. Ren logik utan DOM eller nätverk: värden äger ett
// tillståndsobjekt (som tål JSON-rundtur) och funktionerna här ändrar det.
// Tiden skickas alltid in utifrån så att allt går att testa.

export const MAX_PLAYERS = 30
export const MAX_NAME = 14
export const INTRO_MS = 4000
export const REVEAL_MS = 12000
export const BOCK_MS = 25000
export const AWAY_MS = 20000
/** Svar som kommer strax efter tidens slut (nätfördröjning) släpps igenom. */
const GRACE_MS = 1000

const DURATIONS = { quiz: 20000, music: 20000, emoji: 20000, melody: 30000, timeline: 30000, estimate: 30000 }
// Två varv om åtta: tre tidslinjefrågor och minst två musikfrågor i varje.
const PATTERN = [
  'quiz', 'timeline', 'melody', 'timeline', 'emoji', 'music', 'timeline', 'estimate',
  'melody', 'timeline', 'quiz', 'timeline', 'music', 'melody', 'timeline', 'estimate'
]
const FALLBACK = ['quiz', 'music', 'emoji', 'timeline', 'estimate', 'melody']
const ESTIMATE_PTS = [800, 600, 400, 250]

export function durationFor (type) {
  return DURATIONS[type] ?? 20000
}

function rng (seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffle (list, rand) {
  const a = list.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export function newGame ({ code, seed = 1, length = 16, auto = true } = {}) {
  return {
    code,
    seed: seed | 0,
    length,
    auto: !!auto,
    phase: 'lobby',
    players: {},
    order: [],
    deck: [],
    qi: -1,
    phaseStart: 0,
    answers: {},
    results: null,
    bock: null,
    bockDone: false,
    anchor: null,
    kicked: [],
    v: 0
  }
}

export function join (s, pid, name, avatar, now) {
  if (typeof pid !== 'string' || !pid || pid.length > 40) return false
  const existing = s.players[pid]
  if (existing) {
    existing.seen = now
    return true
  }
  if (s.kicked.includes(pid) || s.order.length >= MAX_PLAYERS) return false
  const clean = String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) || 'Tomte'
  s.players[pid] = {
    name: clean,
    avatar: String(avatar ?? '🎅').slice(0, 8),
    score: 0,
    streak: 0,
    doubleLeft: 1,
    armed: false,
    timeline: s.anchor ? [s.anchor] : [],
    seen: now
  }
  s.order.push(pid)
  return true
}

export function seen (s, pid, now) {
  if (s.players[pid]) s.players[pid].seen = now
}

export function kick (s, pid, now = s.phaseStart) {
  if (!s.players[pid]) return false
  delete s.players[pid]
  delete s.answers[pid]
  s.kicked.push(pid)
  s.order = s.order.filter((p) => p !== pid)
  if (s.phase === 'answer') maybeFinishEarly(s, now)
  return true
}

function shuffledOptions (q, rand) {
  const idx = shuffle(q.options.map((_, i) => i), rand)
  return { options: idx.map((i) => q.options[i]), correct: idx.indexOf(q.correct) }
}

function buildDeck (s, content, rand) {
  const tl = shuffle(content.timeline ?? [], rand)
  s.anchor = tl.length ? { id: tl[0].id, text: tl[0].text, year: tl[0].year } : null
  const pools = {
    quiz: shuffle(content.quiz ?? [], rand),
    music: shuffle(content.music ?? [], rand),
    emoji: shuffle(content.emoji ?? [], rand),
    melody: shuffle(content.melodies ?? [], rand),
    timeline: tl.slice(1),
    estimate: shuffle(content.estimate ?? [], rand)
  }
  const names = [...(content.melodies ?? []).map((m) => m.name), ...(content.melodyDecoys ?? [])]
  const make = {
    quiz: (q) => ({ type: 'quiz', id: q.id, text: q.text, ...shuffledOptions(q, rand) }),
    music: (q) => ({ type: 'music', id: q.id, text: q.text, ...shuffledOptions(q, rand) }),
    emoji: (q) => ({ type: 'emoji', id: q.id, emoji: q.emoji, ...shuffledOptions(q, rand) }),
    melody: (m) => {
      const wrong = shuffle(names.filter((n) => n !== m.name), rand).slice(0, 3)
      const options = shuffle([m.name, ...wrong], rand)
      return { type: 'melody', id: m.id, bpm: m.bpm, notes: m.notes, options, correct: options.indexOf(m.name) }
    },
    timeline: (c) => ({ type: 'timeline', id: c.id, text: c.text, year: c.year }),
    estimate: (q) => ({ type: 'estimate', id: q.id, text: q.text, answer: q.answer, min: q.min, max: q.max, unit: q.unit ?? '' })
  }
  const deck = []
  for (let i = 0; i < s.length; i++) {
    const want = PATTERN[i % PATTERN.length]
    const type = [want, ...FALLBACK].find((t) => pools[t].length > 0)
    if (!type) break
    deck.push(make[type](pools[type].shift()))
  }
  return deck
}

export function start (s, content, now) {
  if (s.phase !== 'lobby' || s.order.length < 1) return false
  s.deck = buildDeck(s, content, rng(s.seed))
  if (!s.deck.length) return false
  for (const pid of s.order) {
    const p = s.players[pid]
    p.timeline = s.anchor ? [s.anchor] : []
    p.seen = now
  }
  s.bockDone = false
  s.bock = null
  beginQuestion(s, 0, now)
  return true
}

export function restart (s) {
  s.phase = 'lobby'
  s.seed = (s.seed + 1) | 0
  s.deck = []
  s.qi = -1
  s.answers = {}
  s.results = null
  s.bock = null
  s.bockDone = false
  s.anchor = null
  for (const pid of s.order) {
    Object.assign(s.players[pid], { score: 0, streak: 0, doubleLeft: 1, armed: false, timeline: [] })
  }
  return true
}

function beginQuestion (s, qi, now) {
  s.qi = qi
  s.phase = 'intro'
  s.phaseStart = now
  s.answers = {}
  s.results = null
}

function validValue (s, q, pid, value) {
  if (typeof value !== 'number' || !Number.isInteger(value)) return false
  if (q.type === 'timeline') return value >= 0 && value <= s.players[pid].timeline.length
  if (q.type === 'estimate') return value >= q.min && value <= q.max
  return value >= 0 && value < q.options.length
}

export function answer (s, pid, qi, value, now) {
  if (s.phase !== 'answer' || qi !== s.qi) return false
  const p = s.players[pid]
  if (!p || s.answers[pid]) return false
  const q = s.deck[s.qi]
  if (now > s.phaseStart + durationFor(q.type) + GRACE_MS) return false
  if (!validValue(s, q, pid, value)) return false
  s.answers[pid] = { value, t: Math.max(0, now - s.phaseStart) }
  p.seen = now
  maybeFinishEarly(s, now)
  return true
}

function isAway (p, now) {
  return now - p.seen > AWAY_MS
}

/** Avslutar svarsfasen när alla som är med just nu har svarat. */
function maybeFinishEarly (s, now) {
  if (!Object.keys(s.answers).length) return
  const waiting = s.order.some((pid) => !s.answers[pid] && !isAway(s.players[pid], now))
  if (!waiting) finish(s, now)
}

export function arm (s, pid, on) {
  const p = s.players[pid]
  if (!p || (s.phase !== 'intro' && s.phase !== 'answer') || s.answers[pid]) return false
  if (on && p.doubleLeft < 1) return false
  p.armed = !!on
  return true
}

function speedPoints (t, duration) {
  const frac = 1 - Math.min(Math.max(t / duration, 0), 1)
  return Math.round(500 + 500 * frac)
}

function fits (timeline, slot, year) {
  const before = slot > 0 ? timeline[slot - 1].year : -Infinity
  const after = slot < timeline.length ? timeline[slot].year : Infinity
  return before <= year && year <= after
}

function finish (s, now) {
  const q = s.deck[s.qi]
  const duration = durationFor(q.type)
  const results = {}

  let estimateRank = null
  if (q.type === 'estimate') {
    const dists = [...new Set(Object.values(s.answers).map((a) => Math.abs(a.value - q.answer)))].sort((a, b) => a - b)
    estimateRank = (d) => dists.indexOf(d)
  }

  for (const pid of s.order) {
    const p = s.players[pid]
    const a = s.answers[pid]
    let ok = false
    let pts = 0
    if (a) {
      if (q.type === 'timeline') {
        ok = fits(p.timeline, a.value, q.year)
        if (ok) {
          pts = speedPoints(a.t, duration) + Math.min(500, 100 * (p.timeline.length - 1))
          p.timeline.splice(a.value, 0, { id: q.id, text: q.text, year: q.year })
        }
      } else if (q.type === 'estimate') {
        const d = Math.abs(a.value - q.answer)
        const rank = estimateRank(d)
        ok = rank === 0
        pts = d === 0 ? 1000 : (ESTIMATE_PTS[rank] ?? 100)
      } else {
        ok = a.value === q.correct
        if (ok) pts = speedPoints(a.t, duration)
      }
    }
    let streakBonus = 0
    if (ok) {
      p.streak += 1
      if (p.streak >= 3) streakBonus = Math.min(300, 100 * (p.streak - 2))
    } else {
      p.streak = 0
    }
    pts += streakBonus
    const doubled = p.armed
    if (doubled) {
      pts *= 2
      p.doubleLeft = 0
      p.armed = false
    }
    p.score += pts
    results[pid] = { ok, pts, answered: !!a, value: a ? a.value : null, streakBonus, doubled }
  }
  s.results = results
  s.phase = 'reveal'
  s.phaseStart = now
}

function byScore (s, dir) {
  // Stabil sortering: vid lika poäng avgör anslutningsordningen.
  return s.order.slice().sort((a, b) => dir * (s.players[a].score - s.players[b].score))
}

function advance (s, now) {
  if (s.qi + 1 >= s.deck.length) {
    s.phase = 'final'
    s.phaseStart = now
    return
  }
  const halftime = s.qi + 1 === Math.floor(s.deck.length / 2)
  if (halftime && !s.bockDone && s.order.length >= 2) {
    s.bockDone = true
    s.phase = 'bock'
    s.phaseStart = now
    s.bock = { picker: byScore(s, 1)[0], target: null, amount: 0, auto: false }
    return
  }
  beginQuestion(s, s.qi + 1, now)
}

function resolveBock (s, target, auto, now) {
  const t = s.players[target]
  const amount = Math.min(t.score, Math.max(100, Math.round((t.score * 0.2) / 10) * 10))
  t.score -= amount
  s.players[s.bock.picker].score += amount
  Object.assign(s.bock, { target, amount, auto })
  s.phase = 'bockdone'
  s.phaseStart = now
}

export function bockPick (s, pid, target, now) {
  if (s.phase !== 'bock' || pid !== s.bock.picker) return false
  if (target === pid || !s.players[target]) return false
  resolveBock(s, target, false, now)
  return true
}

export function next (s, now) {
  if (s.phase !== 'reveal' && s.phase !== 'bockdone') return false
  advance(s, now)
  return true
}

/** Driver tidsstyrda övergångar. Returnerar true om något ändrades. */
export function tick (s, now) {
  const elapsed = now - s.phaseStart
  if (s.phase === 'intro') {
    if (elapsed < INTRO_MS) return false
    s.phase = 'answer'
    s.phaseStart = now
    return true
  }
  if (s.phase === 'answer') {
    if (elapsed < durationFor(s.deck[s.qi].type)) return false
    finish(s, now)
    return true
  }
  if (s.phase === 'reveal' || s.phase === 'bockdone') {
    if (!s.auto || elapsed < REVEAL_MS) return false
    advance(s, now)
    return true
  }
  if (s.phase === 'bock') {
    if (!s.players[s.bock.picker] || s.order.length < 2) {
      s.bock = null
      beginQuestion(s, s.qi + 1, now)
      return true
    }
    if (elapsed < BOCK_MS) return false
    const leader = byScore(s, -1).find((pid) => pid !== s.bock.picker)
    resolveBock(s, leader, true, now)
    return true
  }
  return false
}

function publicQuestion (q, phase) {
  if (phase === 'intro') return { type: q.type }
  const out = { type: q.type }
  if (q.text) out.text = q.text
  if (q.emoji) out.emoji = q.emoji
  if (q.options) out.options = q.options
  if (q.type === 'melody') Object.assign(out, { bpm: q.bpm, notes: q.notes })
  if (q.type === 'estimate') Object.assign(out, { min: q.min, max: q.max, unit: q.unit })
  return out
}

function remainingFor (s, now) {
  const total = {
    intro: INTRO_MS,
    answer: s.deck[s.qi] ? durationFor(s.deck[s.qi].type) : 0,
    reveal: s.auto ? REVEAL_MS : 0,
    bockdone: s.auto ? REVEAL_MS : 0,
    bock: BOCK_MS
  }[s.phase]
  if (!total) return null
  return { duration: total, remaining: Math.min(total, Math.max(0, total - (now - s.phaseStart))) }
}

/** Det som skickas till alla: aldrig facit före reveal. */
export function view (s, now) {
  s.v += 1
  const out = {
    v: s.v,
    code: s.code,
    phase: s.phase,
    qi: s.qi,
    total: s.deck.length || s.length,
    auto: s.auto,
    kicked: s.kicked,
    players: s.order.map((pid) => {
      const p = s.players[pid]
      return {
        id: pid,
        name: p.name,
        avatar: p.avatar,
        score: p.score,
        streak: p.streak,
        rank: 1 + s.order.filter((o) => s.players[o].score > p.score).length,
        answered: !!s.answers[pid],
        away: isAway(p, now),
        armed: p.armed,
        doubleLeft: p.doubleLeft,
        timeline: p.timeline.map((c) => ({ text: c.text, year: c.year }))
      }
    })
  }
  const timing = remainingFor(s, now)
  if (timing) Object.assign(out, timing)
  const q = s.deck[s.qi]
  if (q && (s.phase === 'intro' || s.phase === 'answer' || s.phase === 'reveal')) {
    out.q = publicQuestion(q, s.phase)
    if (s.phase === 'reveal') {
      const correct = q.type === 'timeline' ? q.year : q.type === 'estimate' ? q.answer : q.correct
      out.reveal = { correct, results: s.results }
    }
  }
  if (s.bock && (s.phase === 'bock' || s.phase === 'bockdone')) out.bock = s.bock
  return out
}
