// Klappjaktens frågebank. Rätt svar står alltid först i `o`; motorn blandar
// alternativen när leken byggs.

const q = (id, text, ...o) => ({ id, text, options: o, correct: 0 })
const e = (id, emoji, ...o) => ({ id, emoji, options: o, correct: 0 })
const t = (id, year, text) => ({ id, year, text })
const n = (id, text, answer, min, max, unit) => ({ id, text, answer, min, max, unit })

const quiz = [
  q('ferdinand', 'Vad heter tjuren som hellre luktar på blommor i Kalle Ankas jul?', 'Ferdinand', 'Ferdinando', 'Bruno', 'Hugo'),
  q('korkek', 'Under vilket träd sitter tjuren Ferdinand helst?', 'Korkeken', 'Julgranen', 'Äppelträdet', 'Björken'),
  q('syrsa', 'Vem är värd i ”Kalle Anka och hans vänner önskar god jul”?', 'Benjamin Syrsa', 'Musse Pigg', 'Jan Långben', 'Farbror Joakim'),
  q('lucia', 'Vilket datum firar vi Lucia?', '13 december', '10 december', '6 december', '21 december'),
  q('kommunist', 'Vad utbrister Karl-Bertil Jonssons pappa att han har närt vid sin barm?', 'En kommunist', 'En tjuv', 'En tomte', 'En odåga'),
  q('robinhood', 'Vem är Karl-Bertil Jonssons stora idol?', 'Robin Hood', 'Jultomten', 'Zorro', 'Karlsson på taket'),
  q('posten', 'Var extrajobbar Karl-Bertil Jonsson före jul?', 'På posten', 'I en leksaksaffär', 'På ett varuhus', 'Hos en bagare'),
  q('tage', 'Vem är berättarrösten i ”Sagan om Karl-Bertil Jonssons julafton”?', 'Tage Danielsson', 'Hasse Alfredson', 'Gösta Ekman', 'Povel Ramel'),
  q('saffran', 'Vilken krydda gör lussekatten gul?', 'Saffran', 'Gurkmeja', 'Kardemumma', 'Ingefära'),
  q('julgalt', 'Vad kallas den klassiska S-formade lussekatten?', 'Julgalt', 'Julbock', 'Lussekrona', 'Tomteknut'),
  q('renar8', 'Hur många renar drar tomtens släde i dikten ”A Visit from St. Nicholas” (alltså utan Rudolf)?', '8', '6', '9', '12'),
  q('sparkle', 'Vilken av dessa är INTE en av tomtens renar?', 'Sparkle', 'Comet', 'Vixen', 'Cupid'),
  q('gavle', 'Vilken stad är känd för sin jättelika julbock av halm?', 'Gävle', 'Sundsvall', 'Falun', 'Västerås'),
  q('olaf', 'Vad heter snögubben i ”Frost”?', 'Olaf', 'Sven', 'Kristoffer', 'Hans'),
  q('kevin', 'Vad heter pojken som blir kvar i ”Ensam hemma”?', 'Kevin', 'Buzz', 'Charlie', 'Tommy'),
  q('paris', 'Vart flyger familjen i ”Ensam hemma” när de glömmer sonen?', 'Paris', 'London', 'Rom', 'Florida'),
  q('harrymarv', 'Vad heter de två inbrottstjuvarna i ”Ensam hemma”?', 'Harry och Marv', 'Tom och Jerry', 'Bill och Ted', 'Joe och Frank'),
  q('culkin', 'Vem spelar huvudrollen i ”Ensam hemma”?', 'Macaulay Culkin', 'Elijah Wood', 'Daniel Radcliffe', 'Haley Joel Osment'),
  q('norge', 'Vilket land skänker varje år julgranen på Trafalgar Square i London?', 'Norge', 'Sverige', 'Finland', 'Kanada'),
  q('knut', 'Vilket datum infaller tjugondag Knut, då julen dansas ut?', '13 januari', '6 januari', '20 januari', '1 januari'),
  q('trettondagen', 'Vilket datum är trettondedag jul?', '6 januari', '5 januari', '13 januari', '31 december'),
  q('max', 'Vad heter Grinchens hund?', 'Max', 'Rex', 'Buster', 'Fido'),
  q('dickens', 'Vem skrev ”En julsaga”?', 'Charles Dickens', 'H.C. Andersen', 'Mark Twain', 'Selma Lagerlöf'),
  q('scrooge', 'Vad heter den snåle huvudpersonen i ”En julsaga”?', 'Ebenezer Scrooge', 'Jacob Marley', 'Bob Cratchit', 'Oliver Twist'),
  q('marley', 'Vad heter Scrooges döde kompanjon som spökar först?', 'Jacob Marley', 'Bob Cratchit', 'Tiny Tim', 'Mr Fezziwig'),
  q('mandel', 'Vad sägs hända den som får mandeln i julgröten?', 'Man gifter sig inom ett år', 'Man får diska', 'Man får öppna första klappen', 'Man blir rik'),
  q('mexiko', 'Från vilket land kommer blomman julstjärna ursprungligen?', 'Mexiko', 'Sverige', 'Kina', 'Sydafrika'),
  q('cola', 'Vilken dryck brukar tappa i försäljning i Sverige i december – på grund av julmusten?', 'Coca-Cola', 'Mjölk', 'Kaffe', 'Apelsinjuice'),
  q('orebro', 'I vilken stad har julmustens essens tillverkats av Roberts i över hundra år?', 'Örebro', 'Göteborg', 'Malmö', 'Umeå'),
  q('rovaniemi', 'Var bor jultomten enligt finländarna?', 'Rovaniemi', 'Tromsø', 'Kiruna', 'Reykjavik'),
  q('joulupukki', 'Vad betyder tomtens finska namn ”Joulupukki” ordagrant?', 'Julbock', 'Julgubbe', 'Snöfarfar', 'Klappbärare'),
  q('apelsin', 'Vilken frukt brukar man sticka kryddnejlikor i till jul?', 'Apelsin', 'Äpple', 'Citron', 'Päron'),
  q('ansjovis', 'Vilken ”fisk” hör hemma i Janssons frestelse?', 'Ansjovis', 'Lax', 'Makrill', 'Tonfisk'),
  q('myrra', 'De tre vise männen kom med guld, rökelse och …?', 'Myrra', 'Mysk', 'Saffran', 'Silver'),
  q('betlehem', 'I vilken stad föddes Jesus enligt julevangeliet?', 'Betlehem', 'Nasaret', 'Jerusalem', 'Jeriko'),
  q('diehard', 'I vilken film förstörs julfesten på Nakatomi Plaza?', 'Die Hard', 'Dödligt vapen', 'Ensam hemma 2', 'Bad Santa'),
  q('rydberg', 'Vem skrev dikten ”Tomten” (”Midvinternattens köld är hård …”)?', 'Viktor Rydberg', 'Gustaf Fröding', 'Astrid Lindgren', 'Esaias Tegnér'),
  q('annandag', 'Vilket datum är annandag jul?', '26 december', '25 december', '27 december', '23 december'),
  q('greveholm', 'I vilken julkalender flyttar en familj in i ett slott med spöken?', 'Mysteriet på Greveholm', 'Sunes jul', 'Trolltider', 'Teskedsgumman'),
  q('paska', '”Nu är det jul igen och julen varar än till …”?', 'Påska', 'Nyår', 'Knut', 'Våren'),
  q('lustiga', '”Hej tomtegubbar, slå i glasen och låt oss … vara”?', 'Lustiga', 'Glada', 'Tokiga', 'Stilla'),
  q('kfc', 'I vilket land är det en jultradition att äta friterad kyckling från KFC?', 'Japan', 'USA', 'Australien', 'Brasilien'),
  q('tyskland', 'Från vilket land kom seden med julgran till Sverige?', 'Tyskland', 'Norge', 'England', 'Ryssland'),
  q('julotta', 'När hålls en julotta?', 'Tidigt på juldagens morgon', 'På julaftons kväll', 'På annandagen', 'Vid midnatt på nyårsafton'),
  q('dopparedan', 'Vad brukar den 23 december kallas?', 'Dan före dopparedan', 'Lillejulafton', 'Tomtenatten', 'Klappkvällen'),
  q('syrakusa', 'Från vilken stad kom helgonet Lucia?', 'Syrakusa', 'Neapel', 'Rom', 'Venedig'),
  q('premiar', 'Vilket jobb har Hugh Grants rollfigur i ”Love Actually”?', 'Premiärminister', 'Bokhandlare', 'Rockstjärna', 'Författare'),
  q('hanks', 'Vem gör konduktören i ”Polarexpressen”?', 'Tom Hanks', 'Jim Carrey', 'Tim Allen', 'Robin Williams'),
  q('merjul', 'Vilka sjunger ”Mer jul”?', 'Adolphson & Falk', 'Triad', 'Just D', 'Orup'),
  q('triad', 'Vilken grupp sjöng ”Tänd ett ljus”?', 'Triad', 'Adolphson & Falk', 'Freestyle', 'Style'),
  q('jussi', 'Vems inspelning av ”O helga natt” är den mest klassiska i Sverige?', 'Jussi Björling', 'Tommy Körberg', 'Peter Jöback', 'Sven-Bertil Taube'),
  q('nystrom', 'Vad är konstnären Jenny Nyström mest känd för att ha målat?', 'Jultomtar', 'Julgranar', 'Luciatåg', 'Pepparkakshus'),
  q('findus', 'Vad heter katten som firar jul med gubben Pettson?', 'Findus', 'Måns', 'Pelle', 'Gustaf'),
  q('fattighjon', 'Vilka bjuder Emil i Lönneberga på julkalas när föräldrarna är borta?', 'Fattighjonen', 'Prästens familj', 'Skolklassen', 'Grannbarnen'),
  q('knack', 'Vad är knäck?', 'Hård julkola', 'Ett julbröd', 'En sorts glögg', 'En pepparkaka'),
  q('ischoklad', 'Ischoklad görs av choklad och …?', 'Kokosfett', 'Grädde', 'Smör', 'Sirap'),
  q('lutfisk', 'Vad är lutfisk gjord av?', 'Torkad vit fisk', 'Rökt lax', 'Inlagd sill', 'Färsk gädda'),
  q('weihnachten', 'Hur säger man ”god jul” på tyska?', 'Frohe Weihnachten', 'Joyeux Noël', 'Feliz Navidad', 'Buon Natale'),
  q('grinchfarg', 'Vilken färg har Grinchen?', 'Grön', 'Röd', 'Blå', 'Lila'),
  q('advent', 'Hur många ljus har en adventsljusstake?', '4', '3', '5', '7')
]

const emoji = [
  e('ensamhemma', '🏠👦🪤🎄', 'Ensam hemma', 'Polarexpressen', 'Karl-Bertil Jonssons julafton', 'Gremlins'),
  e('kalleanka', '🦆📺🕒🎄', 'Kalle Ankas jul', 'Den fula ankungen', 'Sunes jul', 'Musse Piggs julsaga'),
  e('frost', '❄️👸⛄', 'Frost', 'Snödrottningen', 'Snögubben', 'Askungen'),
  e('polarexpressen', '🚂🎫🔔🎅', 'Polarexpressen', 'Orientexpressen', 'Tomten är far till alla barnen', 'Elf'),
  e('grinchen', '💚😠🎁🏔️', 'Grinchen – julen är stulen', 'Shrek', 'Hulken', 'The Nightmare Before Christmas'),
  e('julsaga', '👴💰👻👻👻', 'En julsaga', 'Ghostbusters', 'Familjen Addams', 'Livet är underbart'),
  e('rudolf', '🦌🔴👃', 'Rudolf med röda mulen', 'Bambi', 'Räven raskar över isen', 'Ferdinand'),
  e('stillanatt', '🤫🌙✨', 'Stilla natt', 'O helga natt', 'Jul, jul, strålande jul', 'Tomtarnas julnatt'),
  e('jinglebellrock', '🔔🔔🎸', 'Jingle Bell Rock', 'Bjällerklang', 'Carol of the Bells', 'Ding Dong Merrily on High'),
  e('tomtenarfar', '🎅👨‍👩‍👧‍👦🤰', 'Tomten är far till alla barnen', 'Jag såg mamma kyssa tomten', 'Bad Santa', 'Fanny och Alexander'),
  e('karlbertil', '👦📮🎁➡️🏚️', 'Karl-Bertil Jonssons julafton', 'Ensam hemma', 'Emil i Lönneberga', 'Postis Per'),
  e('lucia', '🕯️👑👧🎶', 'Lucia', 'Advent', 'Julotta', 'Trettondagen'),
  e('gavlebocken', '🐐🌾🔥', 'Gävlebocken', 'Bockarna Bruse', 'Julskinkan', 'Midsommarstången'),
  e('notknapparen', '🥜🔨🩰', 'Nötknäpparen', 'Svansjön', 'Törnrosa', 'Askungen'),
  e('mammakyssa', '👀👩💋🎅', 'Jag såg mamma kyssa tomten', 'Tomten är far till alla barnen', 'Love Actually', 'Mer jul'),
  e('ravenraskar', '🦊🏃🧊', 'Räven raskar över isen', 'Små grodorna', 'Rudolf med röda mulen', 'Bjällerklang'),
  e('diehard', '🏢💥🔫🎄', 'Die Hard', 'Ensam hemma 2', 'Skyskrapan brinner', 'Gremlins'),
  e('elf', '🧝🗽🍝🍁', 'Elf', 'Polarexpressen', 'Sagan om ringen', 'Miraklet på Manhattan'),
  e('drivinghome', '🚗🏠🎄🎶', 'Driving Home for Christmas', 'Last Christmas', 'Jag kommer hem igen till jul', 'Mer jul'),
  e('stralandejul', '🎄🎄✨☀️', 'Jul, jul, strålande jul', 'Nu tändas tusen juleljus', 'Stilla natt', 'Gläns över sjö och strand'),
  e('pepparkaksgubbar', '3️⃣🍪👨', 'Tre pepparkaksgubbar', 'Tre små grisar', 'Hej tomtegubbar', 'De tre vise männen'),
  e('lastchristmas', '🎁❤️➡️🗑️', 'Last Christmas', 'All I Want for Christmas Is You', 'Blue Christmas', 'Tänd ett ljus'),
  e('nightmare', '🎃💀🎅🌙', 'The Nightmare Before Christmas', 'Grinchen – julen är stulen', 'Familjen Addams', 'Coco'),
  e('whitechristmas', '💭⚪🎄', 'White Christmas', 'Snögubben', 'Let It Snow', 'Frost'),
  e('hejtomtegubbar', '👋🎅🎅🥂', 'Hej tomtegubbar', 'Tomtarnas julnatt', 'Mer jul', 'Nu är det jul igen'),
  e('tusenjuleljus', '🔥1️⃣0️⃣0️⃣0️⃣🕯️', 'Nu tändas tusen juleljus', 'Tänd ett ljus', 'Jul, jul, strålande jul', 'Sankta Lucia')
]

const timeline = [
  t('stillanatt', 1818, '”Stilla natt” framförs för första gången'),
  t('julsaga', 1843, 'Charles Dickens ger ut ”En julsaga”'),
  t('julkort', 1843, 'Världens första tryckta julkort säljs i London'),
  t('jinglebells', 1857, '”Jingle Bells” publiceras'),
  t('tomtendikt', 1881, 'Viktor Rydbergs dikt ”Tomten” publiceras'),
  t('notknapparen', 1892, 'Baletten ”Nötknäpparen” har urpremiär'),
  t('julmarke', 1904, 'Världens första julmärke ges ut i Danmark'),
  t('julmust', 1910, 'Julmusten skapas av Roberts'),
  t('julfreden', 1914, 'Julfreden i skyttegravarna under första världskriget'),
  t('stralandejul', 1921, '”Jul, jul, strålande jul” tonsätts'),
  t('sthlmlucia', 1927, 'Stockholm utser sin första officiella Lucia'),
  t('colatomten', 1931, 'Haddon Sundbloms tomte gör reklam för Coca-Cola första gången'),
  t('santacomin', 1934, '”Santa Claus Is Comin’ to Town” spelas in'),
  t('whitechristmas', 1942, 'Bing Crosbys ”White Christmas” ges ut'),
  t('letitsnow', 1945, '”Let It Snow! Let It Snow! Let It Snow!” skrivs'),
  t('wonderfullife', 1946, 'Filmen ”Livet är underbart” har premiär'),
  t('miraklet', 1947, 'Originalfilmen ”Miraklet på Manhattan” har premiär'),
  t('rudolf', 1949, '”Rudolph the Red-Nosed Reindeer” blir en hit med Gene Autry'),
  t('jinglebellrock', 1957, 'Bobby Helms ger ut ”Jingle Bell Rock”'),
  t('rockinaround', 1958, 'Brenda Lee ger ut ”Rockin’ Around the Christmas Tree”'),
  t('kalleanka', 1960, 'Kalle Ankas jul visas för första gången i svensk tv på julafton'),
  t('titteliture', 1960, 'Sveriges Television sänder sin första julkalender, ”Titteliture”'),
  t('rudolffilm', 1964, 'Dockfilmen om Rudolf med röda mulen har tv-premiär i USA'),
  t('charliebrown', 1965, '”Charlie Browns jul” (Snobben) har premiär'),
  t('gavlebocken', 1966, 'Den första Gävlebocken byggs'),
  t('teskedsgumman', 1967, 'Julkalendern ”Teskedsgumman” sänds för första gången'),
  t('apollo8', 1968, 'Apollo 8 skickar en julhälsning från månens omloppsbana'),
  t('feliznavidad', 1970, 'José Feliciano ger ut ”Feliz Navidad”'),
  t('happyxmas', 1971, 'John Lennon och Yoko Ono ger ut ”Happy Xmas (War Is Over)”'),
  t('slade', 1973, 'Slade ger ut ”Merry Xmas Everybody”'),
  t('trenotter', 1973, 'Filmen ”Tre nötter åt Askungen” har premiär'),
  t('karlbertil', 1975, '”Sagan om Karl-Bertil Jonssons julafton” visas för första gången'),
  t('trolltider', 1979, 'Julkalendern ”Trolltider” sänds för första gången'),
  t('wonderfultime', 1979, 'Paul McCartney ger ut ”Wonderful Christmastime”'),
  t('stopcavalry', 1980, 'Jona Lewie ger ut ”Stop the Cavalry”'),
  t('merjul', 1981, 'Adolphson & Falk ger ut ”Mer jul”'),
  t('fannyalexander', 1982, 'Ingmar Bergmans ”Fanny och Alexander” har premiär'),
  t('snogubben', 1982, 'Den tecknade filmen ”Snögubben” (The Snowman) visas första gången'),
  t('mussejulsaga', 1983, '”Musse Piggs julsaga” har premiär'),
  t('lastchristmas', 1984, 'Wham! ger ut ”Last Christmas”'),
  t('bandaid', 1984, 'Band Aid spelar in ”Do They Know It’s Christmas?”'),
  t('shakin', 1985, 'Shakin’ Stevens ger ut ”Merry Christmas Everyone”'),
  t('tandettljus', 1987, 'Triad ger ut ”Tänd ett ljus”'),
  t('fairytale', 1987, 'The Pogues och Kirsty MacColl ger ut ”Fairytale of New York”'),
  t('diehard', 1988, '”Die Hard” har premiär'),
  t('paron', 1989, '”Ett päron till farsa firar jul” har premiär'),
  t('ensamhemma', 1990, '”Ensam hemma” har premiär'),
  t('sunesjul', 1991, 'Julkalendern ”Sunes jul” sänds'),
  t('ensamhemma2', 1992, '”Ensam hemma 2 – vilse i New York” har premiär'),
  t('nightmare', 1993, '”The Nightmare Before Christmas” har premiär'),
  t('alliwant', 1994, 'Mariah Carey ger ut ”All I Want for Christmas Is You”'),
  t('vissla', 1994, 'Tv-filmen ”Kan du vissla Johanna?” visas för första gången'),
  t('greveholm', 1996, 'Julkalendern ”Mysteriet på Greveholm” sänds'),
  t('tomtenarfar', 1999, '”Tomten är far till alla barnen” har premiär'),
  t('grinchen', 2000, '”Grinchen – julen är stulen” med Jim Carrey har premiär'),
  t('joback', 2002, 'Peter Jöback ger ut ”Jag kommer hem igen till jul”'),
  t('loveactually', 2003, '”Love Actually” har premiär'),
  t('polarexpressen', 2004, '”Polarexpressen” har premiär'),
  t('theholiday', 2006, '”The Holiday” har premiär'),
  t('buble', 2011, 'Michael Bublé ger ut albumet ”Christmas”'),
  t('frost', 2013, 'Disneys ”Frost” har premiär'),
  t('santatellme', 2014, 'Ariana Grande ger ut ”Santa Tell Me”'),
  t('klaus', 2019, 'Den tecknade filmen ”Klaus” har premiär på Netflix')
]

const estimate = [
  n('tolvdagar', 'Hur många gåvor får man sammanlagt i sången ”The Twelve Days of Christmas”?', 364, 0, 1000, 'gåvor'),
  n('bockhojd', 'Hur många meter hög är Gävlebocken?', 13, 1, 60, 'meter'),
  n('ensamhemmamin', 'Hur många minuter lång är filmen ”Ensam hemma”?', 103, 30, 240, 'minuter'),
  n('renben', 'Hur många ben har tomtens nio renar tillsammans?', 36, 0, 100, 'ben'),
  n('spoken', 'Hur många spöken besöker Scrooge i ”En julsaga” (Marley inräknad)?', 4, 0, 20, 'spöken'),
  n('luciajul', 'Hur många dagar är det från Lucia till julafton?', 11, 0, 30, 'dagar'),
  n('elljusstake', 'Hur många ljus har en klassisk svensk elljusstake i fönstret?', 7, 1, 30, 'ljus'),
  n('alkohol', 'Vid hur många grader Celsius börjar alkoholen i glöggen koka bort?', 78, 0, 150, 'grader'),
  n('karlbertilmin', 'Hur många minuter lång är ”Sagan om Karl-Bertil Jonssons julafton”?', 23, 5, 90, 'minuter'),
  n('island', 'Hur många jultomtar (julgubbar) finns det enligt isländsk tradition?', 13, 1, 50, 'tomtar'),
  n('knutdagar', 'Hur många dagar efter julafton infaller tjugondag Knut?', 20, 1, 40, 'dagar'),
  n('adventsljus', 'Hur många ljuständningar blir det under advent om man varje söndag tänder alla ljus man kommit till (1+2+3+4)?', 10, 0, 40, 'tändningar'),
  n('pepparkakshus', 'Hur många bokstäver har ordet ”pepparkakshus”?', 13, 5, 30, 'bokstäver')
]

// Bara melodier som är fria att använda (upphovsrätten har gått ut).
const melodies = [
  {
    id: 'bjallerklang',
    name: 'Bjällerklang (Jingle Bells)',
    bpm: 200,
    notes: 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | E4 D4 D4 E4 | D4:2 G4:2'
  },
  {
    id: 'stillanatt',
    name: 'Stilla natt',
    bpm: 100,
    notes: 'G4:1.5 A4:.5 G4 | E4:3 | G4:1.5 A4:.5 G4 | E4:3 | D5:2 D5 | B4:3 | C5:2 C5 | G4:3'
  },
  {
    id: 'wewish',
    name: 'We Wish You a Merry Christmas',
    bpm: 160,
    notes: 'G4 | C5 C5:.5 D5:.5 C5:.5 B4:.5 | A4 A4 A4 | D5 D5:.5 E5:.5 D5:.5 C5:.5 | B4 G4 G4 | E5 E5:.5 F5:.5 E5:.5 D5:.5 | C5 A4 G4:.5 G4:.5 | A4 D5 B4 | C5:2'
  },
  {
    id: 'deckthehalls',
    name: 'Deck the Halls',
    bpm: 150,
    notes: 'G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4 B3 C4:2'
  },
  {
    id: 'otannenbaum',
    name: 'O Tannenbaum (O gran)',
    bpm: 110,
    notes: 'C4 | F4:.75 F4:.25 F4:1.5 G4:.5 | A4:.75 A4:.25 A4:1.5 A4:.5 | G4:.5 A4:.5 Bb4 E4 | G4 F4:2'
  },
  {
    id: 'joytotheworld',
    name: 'Joy to the World',
    bpm: 110,
    notes: 'C5 B4:.75 A4:.25 G4:1.5 F4:.5 | E4 D4 C4:1.5 G4:.5 | A4:1.5 A4:.5 B4:1.5 B4:.5 | C5:3'
  },
  {
    id: 'wenceslas',
    name: 'Good King Wenceslas',
    bpm: 150,
    notes: 'G4 G4 G4 A4 | G4 G4 D4:2 | E4 D4 E4 F#4 | G4:2 G4:2'
  },
  {
    id: 'godrestye',
    name: 'God Rest Ye Merry, Gentlemen',
    bpm: 150,
    notes: 'E4 | E4 B4 B4 A4 | G4 F#4 E4 D4 | E4 F#4 G4 A4 | B4:3'
  },
  {
    id: 'firstnoel',
    name: 'The First Noel',
    bpm: 120,
    notes: 'E4:.5 D4:.5 | C4:1.5 D4:.5 E4:.5 F4:.5 | G4:2 A4:.5 B4:.5 | C5 B4 A4 | G4:2 A4:.5 B4:.5 | C5 B4 A4 | G4 A4 B4 | C5 G4 F4 | E4:2'
  },
  {
    id: 'hark',
    name: 'Hark! The Herald Angels Sing',
    bpm: 120,
    notes: 'G4 C5 C5:1.5 B4:.5 | C5 E5 E5 D5 | G5 G5 G5:1.5 F5:.5 | E5 D5 E5:2'
  },
  {
    id: 'adeste',
    name: 'O Come, All Ye Faithful (Dagen är kommen)',
    bpm: 130,
    notes: 'G4 | G4:2 D4 G4 | A4:2 D4:2 | B4 A4 B4 C5 | B4:2 A4 G4 | G4:2 F#4 E4 | F#4 G4 A4 B4 | F#4:2 E4:1.5 D4:.5 | D4:3'
  },
  {
    id: 'auldlangsyne',
    name: 'Auld Lang Syne (nyårsklassikern)',
    bpm: 110,
    notes: 'C4 | F4:1.5 F4:.5 F4 A4 | G4:1.5 F4:.5 G4 A4 | F4:1.5 F4:.5 A4 C5 | D5:3'
  },
  {
    id: 'carolofbells',
    name: 'Carol of the Bells',
    bpm: 180,
    notes: 'Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | Bb4 A4:.5 Bb4:.5 G4 | D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4 | D5 C5:.5 D5:.5 Bb4'
  },
  {
    id: 'twelvedays',
    name: 'The Twelve Days of Christmas',
    bpm: 140,
    notes: 'C4:.5 C4:.5 | C4 F4:.5 F4:.5 F4 E4:.5 F4:.5 | G4:.5 A4:.5 Bb4:.5 G4:.5 A4:2 | Bb4:.5 | C5 D5:.5 Bb4:.5 A4:.5 F4:.5 G4 | F4:2'
  },
  {
    id: 'dingdong',
    name: 'Ding Dong Merrily on High',
    bpm: 150,
    notes: 'C5 C5 D5:.5 C5:.5 B4:.5 A4:.5 | G4:3 G4 | A4 C5 C5 B4 | C5:2 C5:2'
  },
  {
    id: 'greensleeves',
    name: 'What Child Is This (Greensleeves)',
    bpm: 140,
    notes: 'A4 | C5:2 D5 | E5:1.5 F5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:2'
  }
]

const melodyDecoys = [
  'Nu är det jul igen',
  'Sankta Lucia',
  'Rudolf med röda mulen',
  'Mer jul',
  'Last Christmas',
  'Hej tomtegubbar',
  'Räven raskar över isen',
  'Nu tändas tusen juleljus',
  'Tänd ett ljus',
  'Feliz Navidad'
]

export const CONTENT = { quiz, emoji, timeline, estimate, melodies, melodyDecoys }
