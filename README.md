# Klappjakten 🎁

Ett julspel för hela sällskapet där alla spelar på sin egen mobil.
En person skapar spelet och blir värd, resten går med med en kod eller QR-kod.

Spela: https://nlintinor.github.io/julspel/

## Så går spelet till

Man samlar klappar (poäng) i blandade ronder:

- **⚡ Snabbquiz** – fyra alternativ, snabbast rätt svar ger flest klappar.
- **🎤 Musikquiz** – samma sak, men bara julmusik, mest svensk.
- **⏳ Tidslinjen** – lägg en julhändelse på rätt plats bland dina egna kort. Rätt placerat kort får du behålla, så det blir svårare (och värt mer) för varje kort.
- **🎶 Gissa julmelodin** – en klassisk julmelodi spelas upp, gissa vilken.
- **🧩 Emoji-rebus** – vilken jullåt, film eller tradition är det?
- **🎯 Närmast vinner** – gissa ett tal, närmast får flest klappar.

Dessutom: svitbonus från tredje rätta svaret i rad, en **dubbelklapp** per spelare
och spel, och **julbocken** som i halvtid låter den som ligger sist stånga till sig
klappar från valfri spelare.

Värden kan spela med själv eller visa spelet på storbild (tv eller dator).

## Teknik

Spelet är en enda fristående sida, `docs/index.html`, som GitHub Pages serverar.
Det finns ingen egen server: värdens webbläsare håller spelets tillstånd och
mobilerna pratar med den via publika MQTT-mäklare över WebSocket
(broker.emqx.io, broker.hivemq.com och public.cloud.shiftr.io, alla används
samtidigt). Den sista går på port 443 och fungerar även på nät som spärrar
ovanliga portar; `BLOCK=1 node e2e/play.mjs` provar just det fallet.
Namn och svar går alltså över en öppen meddelandeserver – använd smeknamn.

| Fil | Innehåll |
|---|---|
| `js/engine.js` | Spelregler och poäng, ren logik |
| `js/host.js` | Värden: kopplar motor, klocka och nätverk |
| `js/net.js`, `js/mqtt.js` | Rum och en minimal MQTT-klient |
| `js/data.js` | Frågor, tidslinjekort och melodier |
| `js/melody.js`, `js/audio.js` | Melodier som text, uppspelning med Web Audio |
| `js/app.js`, `js/uilogic.js` | Gränssnittet |
| `js/humor.js` | Repliker, julskämt och hederstitlar |
| `src/` | HTML-mall och stilmall |

Melodierna är äldre julsånger vars upphovsrätt har gått ut, och spelas som
syntade klockor. QR-koden ritas med [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).

## Utveckla

```sh
npm install
npm test          # enhetstester
npm run build     # bygger docs/index.html
npm run e2e       # spelar hela spel i Chrome via de riktiga mäklarna
```

`npm run e2e` kräver Chrome (sökväg kan anges med miljövariabeln `CHROME`).
Efter en ändring: kör testerna, bygg och checka in `docs/index.html` tillsammans
med källkoden.

## Publicera

Sidan serveras av GitHub Pages från `docs/` på grenen `main`. `publish.mjs`
laddar upp det som är incheckat lokalt som en ny commit via GitHubs API:

```sh
KJ_GITHUB_HEADER=/sökväg/till/headerfil node publish.mjs
BASE_URL=https://nlintinor.github.io/julspel/ node e2e/play.mjs   # prova den publicerade sidan
```

Headerfilen innehåller en rad, `Authorization: Bearer <token>`.
