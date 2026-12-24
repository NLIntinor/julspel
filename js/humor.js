// Klappjaktens repliker, skämt och titlar – allt som ska locka till skratt
// men inte påverkar spelets regler.

export const RIGHT = [
  'Mitt i klappen!',
  'Tomten nickar gillande.',
  'Blankt som en nyputsad julgranskula!',
  'Rätt! Glöggen är serverad.',
  'Rakt in på tomtens snälla lista.',
  'Du är varmare än glöggen.',
  'Renarna gör vågen.',
  'Så rätt att skinkan rodnar.',
  'Hjärnan går på högvarv – eller på julmust.',
  'Till och med Grinchen applåderar.',
  'Det där satt som ett snöre på en klapp.',
  'Tomtemor vill ha din autograf.',
  'Smartare än en gran med wifi.',
  'Karl-Bertil hade varit stolt.'
]

export const WRONG = [
  'Aj då – det blev en mjuk klapp.',
  'Tomten skakar på skägget.',
  'Fel paket under granen.',
  'Det luktade bränd pepparkaka.',
  'Grötfatet står orört i natt.',
  'Lika rätt som sill på pizza.',
  'Det där var en klapp till soptunnan.',
  'Renarna tittar bort av ren artighet.',
  'Du gissade som en gran: barrskt men fel.',
  'Nära! Sa ingen.',
  'Tomten flyttar dig till listan ”bubblare”.',
  'Skyll på glöggen.',
  'Till och med Kalle Anka blev arg.',
  'Bra försök. Säger mormor alltid.'
]

export const MISSED = [
  'Du somnade visst framför brasan.',
  'Tiden tog slut – tomten väntar inte.',
  'Paltkoma? Redan?',
  'Du satt fast i skorstenen.',
  'Svaret kom bort på posten.',
  'Någon kollade visst på Kalle i stället.',
  'Tummarna fastnade i knäcken.'
]

export const BOCK_TAUNTS = [
  'Håll i paketen …',
  'Göm klapparna bakom granen!',
  'Bocken sniffar efter den fetaste klapphögen …',
  'Nu ångrar ledaren att den ledde.',
  'Ingen är säker – utom halmen.',
  'Se oskyldig ut. Det hjälper inte, men ändå.'
]

export const QUIPS = {
  quiz: [
    'Fyra svar. Ett är rätt. Resten är tomtebloss.',
    'Tänk fort – men gärna lite också.',
    'Att chansa är också en strategi. En dålig, men ändå.',
    'Den som googlar får kol i strumpan.',
    'Svara som om skinkan stod på spel.'
  ],
  music: [
    'Nu gäller det att ha lyssnat på mer än bara refrängen.',
    'Sjung gärna svaret. Det hjälper inte, men det låter fint.',
    'Allsångsledaren i dig får äntligen betalt.',
    'Den som nynnar högst har oftast fel.',
    'Svensktoppen möter skinkspadet.'
  ],
  timeline: [
    'Äldre än farmors fruktkaka eller färskare än glöggen?',
    'Före eller efter att morfar somnade framför Kalle?',
    'Historia är lätt: allt hände förr.',
    'Känn efter. Luktar det 1800-tal eller 90-tal?',
    'Tiden går fort när man har klappar.'
  ],
  melody: [
    'Framförd av en tomtenisse på en synt från 1983.',
    'Nynna gärna med – det stör bara de andra.',
    'Öronen på skaft, glöggmuggen åt sidan.',
    'Orkestern består av en enda pipig nisse.',
    'Låter det falskt? Då är det med flit. Typ.'
  ],
  emoji: [
    'Tomten skriver bara i emojier sedan han fick mobil.',
    'Hieroglyfer, fast med mer glitter.',
    'Så här sms:ar din moster.',
    'Kisa lite, så blir det tydligare.',
    'Renarna ritade. Ha överseende.'
  ],
  estimate: [
    'Ingen vet. Gissa med självförtroende.',
    'Magkänslan är din bästa ren.',
    'Hellre ungefär rätt än exakt fel.',
    'Mattelärarens hämnd, i julförpackning.',
    'Dra i reglaget som om du visste.'
  ]
}

export const JOKES = [
  { q: 'Vad får man om man korsar en snögubbe med en vampyr?', a: 'Frostbett.' },
  { q: 'Varför gick pepparkaksgubben till doktorn?', a: 'Han kände sig smulig.' },
  { q: 'Vad sa granen till julpyntet?', a: 'Häng med!' },
  { q: 'Vilken jullåt gillar småbarnsföräldrar mest?', a: 'Stilla natt.' },
  { q: 'Hur vet man att tomten kan karate?', a: 'Han har svart bälte.' },
  { q: 'Vad gör en snögubbe på fest?', a: 'Försöker smälta in.' },
  { q: 'Vad kallar man en ren som inte hör?', a: 'Vad som helst – den kommer ändå inte.' },
  { q: 'Vad kostar tomtens släde?', a: 'Ingenting. Den går på huset.' },
  { q: 'Vad är rött och vitt och åker upp och ner?', a: 'Tomten i en hiss.' },
  { q: 'Varför är granen så dålig på att sticka?', a: 'Den tappar alltid barren.' },
  { q: 'Vad sa den ena julgranskulan till den andra?', a: 'Jag hänger här ett tag. Du då?' },
  { q: 'Varför fick lussekatten inte följa med ut?', a: 'Den var för degig.' },
  { q: 'Vad sa skinkan till senapen?', a: 'Du är för stark för mig.' },
  { q: 'Varför tar tomten alltid skorstenen?', a: 'Det sotar honom bäst.' },
  { q: 'Vad sa det ena adventsljuset till det andra?', a: 'Ska vi gå ut i kväll?' },
  { q: 'Vad säger en snögubbe när han blir irriterad?', a: 'Nu rinner det över!' }
]

const FIRST = 'Klappkung'
const LAST = 'Grötfatsvaktare'
const MIDDLE = [
  'Vice tomte',
  'Glöggmästare',
  'Överren',
  'Pepparkaksbaron',
  'Lussekattsdomptör',
  'Granbarrsräknare',
  'Knäckkokare',
  'Sillsmakare',
  'Paketsnörare',
  'Julmustprovare',
  'Skumtomte',
  'Nötknäppare'
]

/** Hederstitel i slutställningen. `lastRank` är den sämsta placeringen i spelet. */
export function rankTitle (rank, lastRank) {
  if (!(rank >= 1)) return ''
  if (rank === 1) return FIRST
  if (rank >= lastRank) return LAST
  return MIDDLE[(rank - 2) % MIDDLE.length]
}
