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
//   buildNote   optional Czech note shown under the entry
//   title       Czech one-line name of the milestone
//   features    Czech feature list
//   mrd         MRD sections the version implements
//
// Entries up to 0.4.0 were reconstructed from the git history (commit dates, SHELL_VERSION
// values) and MRD Appendix A; nothing here is invented, but the dates are commit dates.

export const CHANGELOG = Object.freeze([
  Object.freeze({
    version: '0.5.0',
    status: 'working',
    date: null,
    builds: Object.freeze([18, 25]),
    title: 'Verzování, O aplikaci, Dům a Můj svět',
    features: Object.freeze([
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
    ]),
    mrd: Object.freeze(['4.6e', '4.6f', '4.6g', '6.3', '12.28', '12.29', '12.30', '12.31', '12.32', 'Příloha A']),
  }),
  Object.freeze({
    version: '0.4.0',
    status: 'released',
    date: '2026-12-16',
    builds: Object.freeze([16, 16]),
    labelReused: true,
    buildNote: 'Štítek buildu 16 měly tři po sobě jdoucí commity a build 17 se do této řady nedostal.',
    title: 'Strážce ohně a Chuť',
    features: Object.freeze([
      'Strážce ohně: abstraktní postava ve třech pózách a pět potřeb plamene',
      'Chuť: zápis jedním klepnutím, časovač, uzavření a zpětný zápis, statistiky s minimálním počtem',
      'Přečkané chutě jako šestý slot paliva plamene',
      'Export 1.4.0 a 1.5.0 (care_actions, craving_episodes), IndexedDB verze 4',
    ]),
    mrd: Object.freeze(['4.6c', '4.6d', '12.25', '12.26', '12.27']),
  }),
  Object.freeze({
    version: '0.3.0',
    status: 'released',
    date: '2026-12-16',
    builds: Object.freeze([15, 17]),
    labelReused: true,
    title: 'Plamen „Living Flame“',
    features: Object.freeze([
      'Malovaný plamen z nahraných assetů: šest ohnišť, osm snímků plamene, odlesk, kouř, jiskry, uhlíky',
      'Denní fáze po 48 hodinách: viditelný vstup do nové fáze a vylepšení za dny od kotvy',
      'Popisek pruhu postupu prvních 48 hodin v hodinách',
    ]),
    mrd: Object.freeze(['4.6', '4.6b', '12.24']),
  }),
  Object.freeze({
    version: '0.2.0',
    status: 'released',
    date: '2026-12-15',
    builds: Object.freeze([14, 14]),
    title: 'Potvrzení dne po jeho skončení',
    features: Object.freeze([
      'Den se potvrzuje až po skončení: ranní karta za včerejšek, otevřený dnešek se nepočítá',
      'Zápis nápojů u relapsu: z katalogu nebo vlastní nápoj, počet, objem, síla, poznámka',
      'Tlačítko „Začít novou sérii“',
      'Hranice dne je místní půlnoc',
    ]),
    mrd: Object.freeze(['4.2', '4.2a', '12.20', '12.25']),
  }),
  Object.freeze({
    version: '0.1.0',
    status: 'released',
    date: '2026-12-14',
    builds: Object.freeze([13, 13]),
    title: 'Základ aplikace',
    features: Object.freeze([
      'Dnes: denní check-in, série a režim počítání po relapsu',
      'Historie s měsíčním přehledem, filtrem a úpravou či doplněním dnů',
      'Záloha, obnovení a smazání dat (export s kontrolním součtem SHA-256)',
      'Úspěchy: katalog milníků ve dnech, měsících a letech',
      'Virtuální bar s přepočtem na úspory v nastavené měně',
      'Profil, jednotky metric/imperial, upozornění a dotazník rizikového dne v testovacím znění',
      'Tělo a plamen, hodinový režim prvních 48 hodin a uklouznutí se zpětným časem',
      'Offline provoz a instalace jako PWA (service worker, manifest)',
    ]),
    mrd: Object.freeze(['4.1', '4.2', '4.3', '4.4', '4.4a', '4.5', '4.6', '4.6a', '6.2']),
  }),
]);
