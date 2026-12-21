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
//   mrd         MRD sections the version implements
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
    builds: Object.freeze([18, 34]),
    title: Object.freeze({ cs: 'Verzování, O aplikaci, Dům, Můj svět a vzhled Atlas' }),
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
        'Jazyková vrstva: texty, množná čísla, data a řazení podle zvoleného jazyka (čeština je výchozí, angličtina je připravená, ale zatím bez překladu a bez přepínače); záznamy verzí mají jazykové mapy',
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
      ]),
    }),
    mrd: Object.freeze(['4.6e', '4.6f', '4.6g', '6.3', '8.4', '12.28', '12.29', '12.30', '12.31', '12.32', '12.33', '12.34', '12.35', '12.36', '12.37', '12.38', '12.39', '12.40', '12.41', 'Příloha A']),
  }),
  Object.freeze({
    version: '0.4.0',
    status: 'released',
    date: '2026-12-16',
    builds: Object.freeze([16, 16]),
    labelReused: true,
    buildNote: Object.freeze({ cs: 'Štítek buildu 16 měly tři po sobě jdoucí commity a build 17 se do této řady nedostal.' }),
    title: Object.freeze({ cs: 'Strážce ohně a Chuť' }),
    features: Object.freeze({
      cs: Object.freeze([
        'Strážce ohně: abstraktní postava ve třech pózách a pět potřeb plamene',
        'Chuť: zápis jedním klepnutím, časovač, uzavření a zpětný zápis, statistiky s minimálním počtem',
        'Přečkané chutě jako šestý slot paliva plamene',
        'Export 1.4.0 a 1.5.0 (care_actions, craving_episodes), IndexedDB verze 4',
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
    title: Object.freeze({ cs: 'Plamen „Living Flame“' }),
    features: Object.freeze({
      cs: Object.freeze([
        'Malovaný plamen z nahraných assetů: šest ohnišť, osm snímků plamene, odlesk, kouř, jiskry, uhlíky',
        'Denní fáze po 48 hodinách: viditelný vstup do nové fáze a vylepšení za dny od kotvy',
        'Popisek pruhu postupu prvních 48 hodin v hodinách',
      ]),
    }),
    mrd: Object.freeze(['4.6', '4.6b', '12.24']),
  }),
  Object.freeze({
    version: '0.2.0',
    status: 'released',
    date: '2026-12-15',
    builds: Object.freeze([14, 14]),
    title: Object.freeze({ cs: 'Potvrzení dne po jeho skončení' }),
    features: Object.freeze({
      cs: Object.freeze([
        'Den se potvrzuje až po skončení: ranní karta za včerejšek, otevřený dnešek se nepočítá',
        'Zápis nápojů u relapsu: z katalogu nebo vlastní nápoj, počet, objem, síla, poznámka',
        'Tlačítko „Začít novou sérii“',
        'Hranice dne je místní půlnoc',
      ]),
    }),
    mrd: Object.freeze(['4.2', '4.2a', '12.20', '12.25']),
  }),
  Object.freeze({
    version: '0.1.0',
    status: 'released',
    date: '2026-12-14',
    builds: Object.freeze([13, 13]),
    title: Object.freeze({ cs: 'Základ aplikace' }),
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
    }),
    mrd: Object.freeze(['4.1', '4.2', '4.3', '4.4', '4.4a', '4.5', '4.6', '4.6a', '6.2']),
  }),
]);
