// Version history shown on the About view (#/o-aplikaci). Bundled data: the app makes no network
// calls (CSP is own-origin only), so the changelog cannot be fetched.
//
// Newest first. Entry shape:
//   version     'MAJOR.MINOR.PATCH' (see src/version.js for the rule)
//   status      'released' | 'working'   (a working entry has date: null)
//   date        'YYYY-MM-DD' of the release day confirmed by the owner, or null when unknown/unreleased
//   builds      [first, last] build numbers contained in this version
//   labelReused true only for history before numbering was enforced (see buildNote); exempt from
//               the monotonic build check in tests/version.test.mjs
//   buildNote   optional note shown under the entry, as a language map { cs: '...', en: '...' }
//   title       one-line name of the milestone, as a language map
//   features    feature list, as a language map of arrays
//   mrd         MRD sections the version implements ('appendix-a' stands for the Appendix A of the MRD; the About view writes it
//               in the active language)
//
// A language map has the default language `cs` (required, the source) and optionally other languages
// of src/i18n/index.js; the About view shows the active language and falls back to `cs`.
//
// Entries up to 0.4.0 were reconstructed from the git history (commit dates, SHELL_VERSION
// values) and MRD Appendix A; nothing here is invented, but the dates are commit dates.

export const CHANGELOG = Object.freeze([
  Object.freeze({
    version: '0.5.0',
    status: 'working',
    date: null,
    builds: Object.freeze([18, 36]),
    title: Object.freeze({ cs: 'Verzování, O aplikaci, Dům, Můj svět a vzhled Atlas', en: 'Versioning, About, the home, My world and the Atlas look' }),
    features: Object.freeze({
      cs: Object.freeze([
        'Verze a číslo buildu v hlavičce s odkazem na tuto stránku',
        'Přehled verzí s funkcemi a daty vydání (tato stránka)',
        'Verze aplikace a číslo buildu se zapisují do exportu',
        'Dům: 30 předmětů prvního měsíce (dny 2 až 31) a karta na Tělu s přehledem; po uklouznutí se dům nemaže',
        'Středověký domov na Těle: malovaná místnost, ve které přibývá předmět každý den; výřez se s dny zvětšuje od detailu ohně a Strážce k celé místnosti',
        'Oheň hoří uvnitř domu a zůstává stejně živý (uhlíky, jiskry, plápolání); Strážce sedí u ohně v oblečení podle dne a při potřebě přejde na její místo',
        'Dům stojí na podlaze: předměty, umyvadlo i Strážce dosedají na podlahu a ke zdem, mají měkké stíny a správné pořadí; Strážce sedí na lavici, křesle a stoličce a spí v posteli',
        'Krb s komínem u stěny, původní živý oheň uvnitř; umyvadlo s keramickým džbánem na desce a sladěné rozložení domova',
        'Izometrická kalibrace podle hran spritů; větší krb od 14. vizuálního dne, celý Maják uvnitř, okenice na původním rámu',
        'Nádobí a předměty na stole, pultu a umyvadle leží celé na desce (souřadnice na horní ploše, test okraje); plamen mírně nakloněn ke komínu',
        'Sbírka: 365 předmětů na každý den roku; obrázky se ukládají do vlastní cache po odemčení',
        'Můj svět: karty Dům a Sbírka jsou sloučené do jedné; předměty jsou ve čtyřech zónách (Dům, Knihovna, Dílna, Zahrada), zamčená zóna je jeden řádek a otevře se prvním předmětem; předměty domu mají značku „V obrázku“, základ a vybavení domu jsou vypsané zvlášť; obraz domu se nemění',
        'Detail předmětu: klepnutím na předmět v Mém světě se otevře okno se jménem, zónou a skupinou, dnem příchodu, obrázkem a krátkým popisem; u předmětů z obrázku domu i s tím, co dělají v domě. Popisy prvních 31 dnů jsou pracovní znění; velký obrázek se stáhne až při otevření detailu',
        'Jazyková vrstva (build 26): texty, množná čísla, data a řazení podle zvoleného jazyka (čeština je výchozí); záznamy verzí mají jazykové mapy',
        'Angličtina (build 35, L1): celé rozhraní je přeložené do angličtiny jako pracovní překlad bez revize, včetně zdravotních a bezpečnostních textů, s 365 názvy předmětů, 31 popisy a touto historií verzí; řádek „Jazyk · Language“ v Profilu přepíná mezi češtinou a angličtinou (volba se uloží jen v zařízení a aplikace se znovu načte); region zůstává český (155, 112 a 116 123, výchozí nápoje a ceny); čeština je pro všechny výchozí, bez automatického rozpoznání',
        'Vzhled Atlas: tmavé a světlé téma (výchozí je tmavé, volba v Profilu se uloží jen v zařízení a platí hned), místní písma DM Sans a Lora, nová paleta s kontrolou kontrastu',
        'Navigace: pět záložek ve spodní liště (Dnes, Svět, Záznamy, Pokrok, Profil), Pokrok se dvěma oddíly (Milníky, Úspora); staré adresy (#/telo, #/historie, #/uspechy, #/bar, #/nastaveni) dál fungují',
        'Pokrok má třetí oddíl Tělo (#/pokrok/telo): přehled systémů těla a jejich zdrojů se přesunul ze Světa, texty beze změny; Svět má na něj odkaz a obsahuje scénu, hodinovou cestu, Strážce ohně a Můj svět; upozornění k neověřenému obsahu je sdílená součást každé obrazovky, která ukazuje kapitoly hodin nebo systémy',
        'Čtení běhu (kotva, hodiny, série, hra, domov) je jedno sdílené místo pro Svět i Tělo; časovače obrazovek se při odchodu zastaví',
        'Nové Dnes: datum, malovaný plamen a velké číslo potvrzených dní s údajem, kolik dní a hodin uplynulo od začátku; v prvních 48 hodinách je v horní kartě hodinový blok (kapitola, uplynulý čas, 48 dílků, odpočet) a upozornění zůstává plně viditelné; rychlé akce Mám chuť, Dal/a jsem si a Potřebuju pomoc; Můj svět jako nehybná miniatura s odkazem na Svět. Svět si nechal scénu, Strážce ohně a Můj svět a odkazuje na Dnes; v prvních hodinách je pruh 155 / 112 před obrázkem. Světlé téma je schválené, anglické texty jsou pracovní překlady',
        'Vzhled Dnes podle návrhu Atlas: velké číslo potvrzených dní vedle plamene, ukazatel otevřeného dne („N. potvrzený den“, kolik dne uplynulo do půlnoci), včerejšek jako jeden řádek, který se rozbalí, dvě velké akce (Mám chuť, Dal/a jsem si) a řádek Potřebuju pomoc, široká dlaždice Můj svět; beze změny pravidel',
        'Záznamy mají tři oddíly (Kalendář, Chutě, Pocity): Kalendář je měsíční mřížka se značkou pod každým dnem (bez alkoholu, neabstinentní, otevřený dnešek, bez záznamu; značka je tvar i text, ne jen barva), klepnutím na den se otevře formulář, pod mřížkou zůstává seznam dnů s filtrem; tlačítko Včerejší záznam vede na Dnes, dokud včerejšek čeká na odpověď. Chutě sdružují Mám chuť, zpětný zápis chuti, statistiky a pomoc; Pocity formulář „Jak ti právě je?“ a hodinový průběh přesunutý z Historie (funguje i bez zadaného času poslední sklenice). Obrazovka Chuť právě teď má zpětnou šipku, velký čas, intenzitu 1 až 5 v dílcích a dva konce (Odeznělo to, Dal/a jsem si); pravidla beze změny',
        'Profil v novém vzhledu: hlavička se znakem, jménem a štítkem „Svět: Medieval“; Osobní údaje, Cíle abstinence, Historie pití a Zdravotní údaje jsou řádky, které se otevřou na místě, v jednom formuláři s jedním tlačítkem Uložit (chybná hodnota otevře svůj řádek a nikdy se neopakuje v hlášce); Nastavení jsou řádky Vzhled, Jednotky a měna (měna se přesunula z Úspory, Úspora ukazuje jen odkaz), Upozornění, Záloha a obnova a Soukromí a úložiště; upozornění zůstává trvale rozepsané a poslední řádek vede na O aplikaci. Svět už nemá nahoře kartu „Orientační a neověřený obsah“ a začíná obrazem domu; upozornění zůstává na Dnes v prvních 48 hodinách a na Pokroku v Těle, pruh 155 / 112 a Potřebuju pomoc na Světě zůstávají; pravidla, databáze a export beze změny',
        'Pokrok v novém vzhledu: Milníky mají velké číslo potvrzených dní s dalším milníkem a časovou osu (posledních pět, ostatní po „Zobrazit všechny“) s odkazy na Tělo a Úspora; Tělo má řádky Játra, Mozek, Srdce a tlak, Střeva a Spánek, které se rozbalí na místě, a řádek „Zdroje a metodika“ (úrovně podložení, všechny zdroje, způsob volby období; pracovní znění); upozornění a pruh 155 / 112 zůstávají vždy vidět; Virtuální úspora (dříve Virtuální bar) začíná orientační částkou a počtem virtuálních porcí za posledních 30 dní, pak graf 7 dní a přidání porce, dlaždice nápojů zůstávají; pravidla milníků a výpočty beze změny',
        'Svět v denní fázi: věta pod názvem plamene je milník aktuální série podle dne („Šestý den je za tebou“, „Týden je za tebou“, „Dva týdny a víc jsou za tebou“, měsíce, rok) a druhý řádek říká, co se v ohništi opravdu změnilo (růst plamene, koš s dřívím, větší krb, kamenná podesta) nebo jaký předmět toho dne přibyl v domě; po uklouznutí se nic nenárokuje, co se nestalo; texty jsou pracovní znění',
        'Relaps vždy ukončí sérii (build 36): přepínač „Jak se počítá série“ zmizel z Dnes, neabstinentní den sérii vždy ukončí a nová začne dalším dnem; potvrzené dny, úspěchy a záznamy zůstávají a plamen se dál řídí nejvyšším milníkem; karta Série to říká jednou větou',
      ]),
      en: Object.freeze([
        'Version and build number in the header, linking to this page',
        'Overview of versions with their features and release dates (this page)',
        'The app version and build number are written into the export',
        'The home: 30 objects of the first month (days 2 to 31) and a card on Body with an overview; after a slip the home is not erased',
        'A medieval home on Body: a painted room in which an object is added every day; the crop widens with the days from a close-up of the fire and the Keeper to the whole room',
        'The fire burns inside the house and stays just as lively (embers, sparks, flicker); the Keeper sits by the fire in clothes that depend on the day and walks to the place of a need when one arises',
        'The house stands on a floor: objects, the washstand and the Keeper settle on the floor and against the walls, have soft shadows and the right order; the Keeper sits on the bench, the armchair and the stool and sleeps in the bed',
        'A fireplace with a chimney against the wall, the original live fire inside; a washstand with a ceramic jug on the top and a harmonised layout of the home',
        'Isometric calibration to the edges of the sprites; a larger fireplace from the 14th visual day, the whole Beacon inside, shutters on the original frame',
        'Dishes and objects on the table, the counter and the washstand lie entirely on the top (coordinates on the upper surface, an edge test); the flame leans slightly towards the chimney',
        'Collection: 365 objects, one for every day of the year; the pictures are saved to their own cache after unlocking',
        'My world: the House and Collection cards are merged into one; the objects are in four zones (House, Library, Workshop, Garden), a locked zone is a single row and opens with its first object; the objects of the house carry an “In the picture” mark, the base and the furnishings of the house are listed separately; the picture of the house does not change',
        'Object detail: tapping an object in My world opens a window with its name, zone and group, the day it arrived, a picture and a short description; for objects from the picture of the house also what they do in the house. The descriptions of the first 31 days are working wording; the large picture is downloaded only when the detail is opened',
        'Language layer (build 26): texts, plurals, dates and sorting follow the chosen language (Czech is the default); version records have language maps',
        'English (build 35, L1): the whole interface is translated into English as a working translation without review, health and safety texts included, with 365 object names, 31 descriptions and this version history; a “Language · Jazyk” row in Profile switches between Czech and English (the choice is stored on the device only and the app reloads); the region stays Czech (155, 112 and 116 123, default drinks and prices); Czech remains the default for everybody, with no autodetection',
        'Atlas look: dark and light themes (the default is dark; the choice in Profile is stored on the device only and applies at once), local DM Sans and Lora fonts, a new palette with a contrast check',
        'Navigation: five tabs in the bottom bar (Today, World, Records, Progress, Profile), Progress with two sections (Milestones, Savings); the old addresses (#/telo, #/historie, #/uspechy, #/bar, #/nastaveni) keep working',
        'Progress has a third section, Body (#/pokrok/telo): the overview of the body systems and their sources moved here from World, texts unchanged; World links to it and contains the scene, the hourly journey, the Keeper of the fire and My world; the notice about unverified content is a shared part of every screen that shows hour chapters or systems',
        'Reading of the run (anchor, hours, streak, game, home) is one shared place for World and Body; screen timers stop when you leave',
        'New Today: the date, a painted flame and a large number of confirmed days with the days and hours elapsed since the start; in the first 48 hours the top card holds an hourly block (chapter, elapsed time, 48 segments, countdown) and the notice stays fully visible; quick actions I have a craving, I had a drink and I need help; My world as a still miniature linking to World. World kept the scene, the Keeper of the fire and My world and links to Today; in the first hours the 155 / 112 strip is in front of the picture. The light theme is approved, the English texts are working translations',
        'Today look following the Atlas design: a large number of confirmed days beside the flame, an indicator of the open day (“Nth confirmed day”, how much of the day has passed until midnight), yesterday as one row that expands, two large actions (I have a craving, I had a drink) and an I need help row, a wide My world tile; rules unchanged',
        'Records have three sections (Calendar, Cravings, Feelings): the Calendar is a monthly grid with a mark under every day (no alcohol, non-abstinent, open today, no entry; the mark is a shape and text, not just colour), tapping a day opens a form, and a list of days with a filter stays under the grid; the Yesterday’s entry button leads to Today while yesterday awaits an answer. Cravings groups I have a craving, retroactive entry, statistics and help; Feelings the “How are you right now?” form and the hourly journey moved from History (it works even without a time of the last drink). The Craving right now screen has a back arrow, a large time, an intensity of 1 to 5 in segments and two endings (It has passed, I had a drink); rules unchanged',
        'Profile in the new look: a header with a mark, the name and the “World: Medieval” label; Personal details, Abstinence goals, Drinking history and Health details are rows that open in place, in one form with one Save button (a faulty value opens its row and is never repeated in the message); the Settings are the rows Appearance, Units and currency (the currency moved from Savings, Savings only shows a link), Notices, Backup and restore and Privacy and storage; the notice stays written out permanently and the last row leads to About. World no longer has the “Indicative and unverified content” card at the top and starts with the picture of the house; the notice stays on Today in the first 48 hours and on Progress in Body, the 155 / 112 strip and I need help on World stay; rules, database and export unchanged',
        'Progress in the new look: Milestones has a large number of confirmed days with the next milestone and a timeline (the last five, the rest after “Show all”) with links to Body and Savings; Body has the rows Liver, Brain, Heart and blood pressure, Gut and Sleep, which expand in place, and a “Sources and method” row (levels of evidence, all sources, how the period is chosen; working wording); the notice and the 155 / 112 strip always stay visible; Virtual savings (formerly Virtual bar) starts with an indicative amount and the number of virtual portions in the last 30 days, then a 7-day chart and adding a portion, the drink tiles stay; milestone rules and calculations unchanged',
        'World in the daily phase: the sentence under the name of the flame is the milestone of the current streak by day (“The sixth day is behind you”, “A week is behind you”, “Two weeks and more are behind you”, months, a year) and the second line says what really changed at the hearth (growth of the flame, a basket of firewood, a larger fireplace, a stone platform) or which object of that day arrived in the home; after a slip nothing is claimed that did not happen; the texts are working wording',
        'A relapse always ends the streak (build 36): the “How the streak is counted” switch is gone from Today, a non-abstinent day always ends the streak and a new one starts the next day; confirmed days, milestones and records stay and the flame still follows the highest milestone; the Streak card says so in one sentence',
      ]),
    }),
    mrd: Object.freeze(['4.6e', '4.6f', '4.6g', '6.3', '8.4', '12.28', '12.29', '12.30', '12.31', '12.32', '12.33', '12.34', '12.35', '12.36', '12.37', '12.38', '12.39', '12.40', '12.41', '12.42', '12.43', 'appendix-a']),
  }),
  Object.freeze({
    version: '0.4.0',
    status: 'released',
    date: '2026-12-16',
    builds: Object.freeze([16, 16]),
    labelReused: true,
    buildNote: Object.freeze({ cs: 'Štítek buildu 16 měly tři po sobě jdoucí commity a build 17 se do této řady nedostal.', en: 'Three consecutive commits carried the build label 16, and build 17 did not make it into this series.' }),
    title: Object.freeze({ cs: 'Strážce ohně a Chuť', en: 'Keeper of the fire and Craving' }),
    features: Object.freeze({
      cs: Object.freeze([
        'Strážce ohně: abstraktní postava ve třech pózách a pět potřeb plamene',
        'Chuť: zápis jedním klepnutím, časovač, uzavření a zpětný zápis, statistiky s minimálním počtem',
        'Přečkané chutě jako šestý slot paliva plamene',
        'Export 1.4.0 a 1.5.0 (care_actions, craving_episodes), IndexedDB verze 4',
      ]),
      en: Object.freeze([
        'Keeper of the fire: an abstract figure in three poses and five needs of the flame',
        'Craving: recorded with one tap, a timer, closing and retroactive entry, statistics with a minimum count',
        'Cravings waited out as the sixth fuel slot of the flame',
        'Export 1.4.0 and 1.5.0 (care_actions, craving_episodes), IndexedDB version 4',
      ]),
    }),
    mrd: Object.freeze(['4.6c', '4.6d', '12.25', '12.26', '12.27']),
  }),
  Object.freeze({
    version: '0.3.0',
    status: 'released',
    date: '2026-12-16',
    builds: Object.freeze([15, 17]),
    labelReused: true,
    title: Object.freeze({ cs: 'Plamen „Living Flame“', en: 'The “Living Flame”' }),
    features: Object.freeze({
      cs: Object.freeze([
        'Malovaný plamen z nahraných assetů: šest ohnišť, osm snímků plamene, odlesk, kouř, jiskry, uhlíky',
        'Denní fáze po 48 hodinách: viditelný vstup do nové fáze a vylepšení za dny od kotvy',
        'Popisek pruhu postupu prvních 48 hodin v hodinách',
      ]),
      en: Object.freeze([
        'Painted flame from uploaded assets: six hearths, eight flame frames, glint, smoke, sparks, embers',
        'Daily phase after 48 hours: a visible entry into the new phase and upgrades by days since the anchor',
        'Caption of the progress bar of the first 48 hours, in hours',
      ]),
    }),
    mrd: Object.freeze(['4.6', '4.6b', '12.24']),
  }),
  Object.freeze({
    version: '0.2.0',
    status: 'released',
    date: '2026-12-15',
    builds: Object.freeze([14, 14]),
    title: Object.freeze({ cs: 'Potvrzení dne po jeho skončení', en: 'Confirming a day after it ends' }),
    features: Object.freeze({
      cs: Object.freeze([
        'Den se potvrzuje až po skončení: ranní karta za včerejšek, otevřený dnešek se nepočítá',
        'Zápis nápojů u relapsu: z katalogu nebo vlastní nápoj, počet, objem, síla, poznámka',
        'Tlačítko „Začít novou sérii“',
        'Hranice dne je místní půlnoc',
      ]),
      en: Object.freeze([
        'A day is confirmed only after it ends: a morning card for yesterday, the open today does not count',
        'Recording drinks for a relapse: from the catalogue or a custom drink, count, volume, strength, note',
        '“Start a new streak” button',
        'The day boundary is local midnight',
      ]),
    }),
    mrd: Object.freeze(['4.2', '4.2a', '12.20', '12.25']),
  }),
  Object.freeze({
    version: '0.1.0',
    status: 'released',
    date: '2026-12-14',
    builds: Object.freeze([13, 13]),
    title: Object.freeze({ cs: 'Základ aplikace', en: 'The foundation of the app' }),
    features: Object.freeze({
      cs: Object.freeze([
        'Dnes: denní check-in, série a režim počítání po relapsu',
        'Historie s měsíčním přehledem, filtrem a úpravou či doplněním dnů',
        'Záloha, obnovení a smazání dat (export s kontrolním součtem SHA-256)',
        'Úspěchy: katalog milníků ve dnech, měsících a letech',
        'Virtuální bar s přepočtem na úspory v nastavené měně',
        'Profil, jednotky metric/imperial, upozornění a dotazník rizikového dne v testovacím znění',
        'Tělo a plamen, hodinový režim prvních 48 hodin a uklouznutí se zpětným časem',
        'Offline provoz a instalace jako PWA (service worker, manifest)',
      ]),
      en: Object.freeze([
        'Today: daily check-in, streak and the counting mode after a relapse',
        'History with a monthly overview, a filter and editing or filling in of days',
        'Backup, restore and deletion of data (export with a SHA-256 checksum)',
        'Achievements: a catalogue of milestones in days, months and years',
        'Virtual bar with a conversion to savings in the chosen currency',
        'Profile, metric/imperial units, notices and the risk-day questionnaire in test wording',
        'Body and flame, the hourly mode of the first 48 hours and a slip with retroactive time',
        'Offline operation and installation as a PWA (service worker, manifest)',
      ]),
    }),
    mrd: Object.freeze(['4.1', '4.2', '4.3', '4.4', '4.4a', '4.5', '4.6', '4.6a', '6.2']),
  }),
]);
