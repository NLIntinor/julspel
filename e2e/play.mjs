// Spelar ett helt spel i riktig Chrome: en värd som spelar med och två
// gäster, via de riktiga meddelandeservrarna. Sparar skärmbilder.
//   node e2e/play.mjs [utkatalog] [tv]   (tv = värden visar bara storbild)
import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'

const out = process.argv[2] ?? 'e2e/shots'
const tv = process.argv[3] === 'tv'
mkdirSync(out, { recursive: true })
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(readFileSync('docs/index.html'))
}).listen(0)
// Med BASE_URL testas en publicerad sida i stället för den lokala.
const base = process.env.BASE_URL ?? `http://localhost:${server.address().port}/`

// BLOCK=1 efterliknar ett nät som spärrar mäklarna på ovanliga portar.
const args = ['--autoplay-policy=no-user-gesture-required']
if (process.env.BLOCK) args.push('--host-resolver-rules=MAP broker.emqx.io 127.0.0.1, MAP broker.hivemq.com 127.0.0.1')
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args })
const errors = []
async function open (name, url, viewport = { width: 390, height: 780 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: tv && viewport.width > 500 ? 1 : 2, locale: 'sv-SE' })
  const page = await ctx.newPage()
  page.on('console', (m) => {
    const expected = process.env.BLOCK && /broker\.(emqx\.io|hivemq\.com)/.test(m.text())
    if (m.type() === 'error' && !expected) errors.push(`${name}: ${m.text()}`)
  })
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
  page.on('dialog', (d) => d.accept())
  await page.goto(url)
  return page
}
const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png`, fullPage: true })

const host = await open('värd', base, tv ? { width: 1280, height: 720 } : undefined)
await shot(host, '01-start')
if (!tv) await host.fill('#name', 'Tomtemor')
await host.click(tv ? '[data-act=create-tv]' : '[data-act=create-play]')
await host.waitForSelector('.roomcode')
const code = (await host.textContent('.roomcode')).trim()
console.log('rum', code)

const guests = []
for (const [i, name] of ['Nisse', '<b>Rut</b> & Co'].entries()) {
  const g = await open('gäst' + i, `${base}?r=${code}`)
  await g.fill('#name', name)
  await g.click('.avatars button >> nth=' + (i + 2))
  await g.click('[data-act=join]')
  guests.push(g)
}
await host.waitForFunction((n) => document.querySelectorAll('.chips .chip').length === n, tv ? 2 : 3, { timeout: 20000 })
await guests[0].waitForSelector('.roomcode', { timeout: 20000 })
await shot(host, '02-lobby-värd')
await shot(guests[0], '03-lobby-gäst')
if ((await host.content()).includes('<b>Rut</b>')) errors.push('Namn skrivs ut som HTML (XSS)')

await host.click('[data-act=len][data-v="8"]')
await host.click('[data-act=start]')

const pages = [host, ...guests]
const seen = new Set()
const once = async (page, name) => {
  if (seen.has(name)) return
  seen.add(name)
  await page.waitForTimeout(250)
  await shot(page, `${String(seen.size + 3).padStart(2, '0')}-${name}`)
}
const t0 = Date.now()
let final = false
while (!final && Date.now() - t0 < 240000) {
  for (const [i, page] of pages.entries()) {
    const st = await page.evaluate(() => ({
      cat: document.querySelector('.cat')?.textContent.trim().split(' ').slice(1).join(' ') ?? '',
      intro: !!document.querySelector('.card.pop .huge') && !!document.querySelector('.qhead') && !document.querySelector('.opts,.tl,#estnum,.result'),
      opts: document.querySelectorAll('button.opt').length,
      slots: document.querySelectorAll('button.slot:not([disabled])').length,
      est: !!document.querySelector('#estnum'),
      bock: document.querySelectorAll('[data-act=bock]:not([disabled])').length,
      result: !!document.querySelector('.result'),
      bockdone: document.body.textContent.includes('stångade'),
      bockwait: document.body.textContent.includes('Julbocken är lös'),
      final: !!document.querySelector('.podium'),
      next: !!document.querySelector('#nextbtn'),
      dbl: !!document.querySelector('#dbl.ghost')
    }))
    if (st.final) {
      final = true
      continue
    }
    if (st.intro && i === 1) await once(page, 'intro')
    if (st.dbl && i === 2 && !seen.has('dubbelklapp') && st.opts) {
      await page.click('#dbl')
      await once(page, 'dubbelklapp')
    }
    if (tv && i === 0) {
      const kind = st.final ? '' : st.next ? 'facit' : st.bockwait ? 'bock' : st.intro ? 'intro' : st.cat ? 'fråga' : ''
      if (kind) await once(page, `tv-${kind}-${st.cat}`)
      if (st.next) await page.click('#nextbtn').catch(() => {})
      continue
    }
    if (st.opts) {
      await once(page, 'svara-' + st.cat)
      await page.click(`button.opt >> nth=${(i + seen.size) % 4}`).catch(() => {})
      if (i === 1) await once(page, 'låst-' + st.cat)
    } else if (st.slots) {
      await once(page, 'svara-' + st.cat)
      await page.click(`button.slot:not([disabled]) >> nth=${i % st.slots}`).catch(() => {})
      if (i === 0) await once(page, 'låst-' + st.cat)
    } else if (st.est) {
      await once(page, 'svara-' + st.cat)
      const max = Number(await page.getAttribute('#estnum', 'max'))
      await page.fill('#estnum', String(Math.round((max * (i + 1)) / 5)))
      await page.click('[data-act=lock]')
    } else if (st.bock) {
      await once(page, 'bocken-väljer')
      await page.click('[data-act=bock] >> nth=0')
    } else if (st.bockwait && !st.bockdone) {
      await once(page, 'bocken-väntar')
    } else if (st.bockdone) {
      await once(page, 'bocken-klar')
      if (st.next) await page.click('#nextbtn').catch(() => {})
    } else if (st.result) {
      await once(page, 'facit-' + st.cat + (i === 0 ? '-värd' : ''))
      const bothShot = seen.has('facit-' + st.cat) && seen.has('facit-' + st.cat + '-värd')
      if (st.next && bothShot) await page.click('#nextbtn').catch(() => {})
    }
  }
  await host.waitForTimeout(300)
}
if (!final) errors.push('Spelet nådde inte finalen inom 4 minuter')
await host.waitForTimeout(800)
await shot(host, '90-final-värd')
await guests[1].waitForSelector('.podium', { timeout: 10000 }).catch(() => errors.push('Gästen såg aldrig finalen'))
await shot(guests[1], '91-final-gäst')

// Värden laddar om sidan mitt i: läget ska finnas kvar.
await host.reload()
await host.waitForSelector('.podium', { timeout: 10000 }).catch(() => errors.push('Värden tappade spelet vid omladdning'))
// En gäst lägger undan mobilen: sidan ska koppla ner, och hitta tillbaka
// till samma gäng när den visas igen efter att värden startat om.
const setVisibility = (page, state) => page.evaluate((st) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => st })
  document.dispatchEvent(new Event('visibilitychange'))
}, state)
await setVisibility(guests[1], 'hidden')
await guests[1].waitForSelector('.dot.off', { timeout: 5000 }).catch(() => errors.push('Gästen kopplade inte ner när fliken gömdes'))
await host.click('[data-act=restart]')
// Servrarna kan vara sega på att släppa in värden igen efter omladdningen.
await guests[0].waitForSelector('.roomcode', { timeout: 25000 }).catch(() => errors.push('Gästen kom inte tillbaka till lobbyn vid omstart'))
if (await guests[1].$('.roomcode')) errors.push('Den gömda gästen fick besked trots nedkoppling')
await setVisibility(guests[1], 'visible')
await guests[1].waitForSelector('.roomcode', { timeout: 25000 }).catch(() => errors.push('Den gömda gästen kom inte tillbaka till lobbyn'))
await host.waitForFunction(() => document.querySelectorAll('.chip').length >= 2 && !document.querySelector('.chip.away'), null, { timeout: 15000 }).catch(() => errors.push('Värden ser inte hela gänget som närvarande efter omstart'))
await shot(host, '92-omstart-värd')

console.log('skärmar:', [...seen].join(', '))
console.log(errors.length ? 'FEL:\n' + errors.join('\n') : 'Inga fel')
await browser.close()
server.close()
process.exit(errors.length ? 1 : 0)
