// All user-facing Czech strings live here (MRD NFR-14, FR-20).
// Stored field names and identifiers stay English and never depend on these texts.
// Wording of disclaimer/safety texts is a placeholder until clinical and legal review (MRD 12.3, 12.6).
//
// This is the source catalog of the default language. Other modules never import it directly: they
// import `msg` and the formatting helpers from src/i18n/index.js, which gives the active language
// (tests/i18n-literals.test.mjs checks that). Another language is an overlay of this catalog
// (src/i18n/en.js), complete when every key is translated (tests/i18n.test.mjs).

import { plural, pluralForm } from './plural.js';

const TAG = 'cs';

const DAY_FORMS = Object.freeze({ one: 'den', few: 'dny', other: 'dní' });
const MONTH_FORMS = Object.freeze({ one: 'měsíc', few: 'měsíce', other: 'měsíců' });
const YEAR_FORMS = Object.freeze({ one: 'rok', few: 'roky', other: 'let' });
const CRAVING_FORMS = Object.freeze({ one: 'chuť', few: 'chutě', other: 'chutí' });
const CONFIRMED_DAY_FORMS = Object.freeze({ one: 'potvrzený den', few: 'potvrzené dny', other: 'potvrzených dní' });
const VIRTUAL_PORTION_FORMS = Object.freeze({ one: 'virtuální porce', few: 'virtuální porce', other: 'virtuálních porcí' });
const WEEK_FORMS = Object.freeze({ one: 'týden', few: 'týdny', other: 'týdnů' });
const BE_FORMS = Object.freeze({ one: 'je', few: 'jsou', other: 'je' });
const COUNT_WORDS = Object.freeze(['', 'Jeden', 'Dva', 'Tři', 'Čtyři', 'Pět', 'Šest', 'Sedm', 'Osm', 'Devět', 'Deset', 'Jedenáct', 'Dvanáct']);
const DAY_ORDINALS = Object.freeze(['', 'První', 'Druhý', 'Třetí', 'Čtvrtý', 'Pátý', 'Šestý']);
const RUN_UNITS = Object.freeze({ week: ['Týden', WEEK_FORMS], month: ['Měsíc', MONTH_FORMS], year: ['Rok', YEAR_FORMS] });

/**
 * The milestone line of a run (src/domain/day-notes.js `runMilestone`): "Šestý den je za tebou.", "Týden je za tebou.",
 * "Dva týdny a víc jsou za tebou.", "Pět měsíců je za tebou." The verb follows the count (1 je, 2-4 jsou, 5+ je).
 */
function runLine({ unit, count, exact }) {
  if (unit === 'day') return `${DAY_ORDINALS[count] ?? `${count}.`} den je za tebou.`;
  const [first, forms] = RUN_UNITS[unit];
  const subject = count === 1 ? first : `${COUNT_WORDS[count] ?? count} ${pluralForm(TAG, count, forms)}`;
  return `${subject}${exact ? '' : ' a víc'} ${pluralForm(TAG, count, BE_FORMS)} za tebou.`;
}

/** Czech plural of "den" for a count: 1 den, 2–4 dny, 0 and 5+ dní. */
export function pluralDays(n) {
  return plural(TAG, n, DAY_FORMS);
}

/** Czech plurals: 1 měsíc, 2–4 měsíce, 0 and 5+ měsíců. */
export function pluralMonths(n) {
  return plural(TAG, n, MONTH_FORMS);
}

/** 1 rok, 2–4 roky, 0 and 5+ let. */
export function pluralYears(n) {
  return plural(TAG, n, YEAR_FORMS);
}

/** Whole chutě: 1 chuť, 2–4 chutě, 0 and 5+ chutí. */
export function pluralCravings(n) {
  return plural(TAG, n, CRAVING_FORMS);
}

/** YYYY-MM-DD -> "8. 12. 2026". */
export function formatDate(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return `${day}. ${month}. ${year}`;
}

/** Instant (ms) -> "9. 12. 2026 02:10" in the device time zone. */
export function formatDateTime(ms) {
  const date = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getDate()}. ${date.getMonth() + 1}. ${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export const MONTH_NAMES = Object.freeze([
  'leden', 'únor', 'březen', 'duben', 'květen', 'červen',
  'červenec', 'srpen', 'září', 'říjen', 'listopad', 'prosinec',
]);

export const cs = Object.freeze({
  appName: 'Ember Pledge',
  skipLink: 'Přeskočit na obsah',

  nav: Object.freeze({
    label: 'Hlavní navigace',
    subLabel: (tab) => `${tab}: oddíly`,
    today: 'Dnes',
    world: 'Svět',
    records: 'Záznamy',
    progress: 'Pokrok',
    profile: 'Profil',
    milestones: 'Milníky',
    savings: 'Úspora',
    body: 'Tělo',
    calendar: 'Kalendář',
    cravings: 'Chutě',
    feelings: 'Pocity',
  }),

  appearance: Object.freeze({
    heading: 'Vzhled',
    intro: 'Barevné téma aplikace. Volba se uloží jen v tomto zařízení a použije se hned.',
    legend: 'Barevné téma',
    dark: 'Tmavé',
    light: 'Světlé',
  }),

  views: Object.freeze({
    today: Object.freeze({ title: 'Dnes' }),
    history: Object.freeze({ title: 'Kalendář' }),
    cravings: Object.freeze({ title: 'Chutě' }),
    feelings: Object.freeze({ title: 'Pocity' }),
    bar: Object.freeze({ title: 'Virtuální úspora' }),
    achievements: Object.freeze({ title: 'Milníky' }),
    body: Object.freeze({ title: 'Tělo a plamen' }),
    bodySystems: Object.freeze({ title: 'Tělo' }),
    settings: Object.freeze({ title: 'Profil a nastavení' }),
    risk: Object.freeze({ title: 'Dotazník rizikového dne' }),
    craving: Object.freeze({ title: 'Chuť' }),
    about: Object.freeze({ title: 'O aplikaci' }),
  }),

  about: Object.freeze({
    headerLink: (version, build) => `v${version} · build ${build}`,
    headerLinkLabel: (version, build) => `v${version} · build ${build} – O aplikaci`,
    currentHeading: 'Tato verze',
    versionLabel: 'Verze',
    buildLabel: 'Build',
    buildDateLabel: 'Datum buildu',
    stateLabel: 'Stav',
    stateReleased: 'Vydáno',
    stateWorking: 'Rozpracovaná verze',
    testNote: 'Testovací verze. Číslo buildu se zvyšuje při každém předání nové verze, verze aplikace se mění až u většího celku.',
    historyHeading: 'Historie verzí',
    entryTitle: (version, title) => `Verze ${version}: ${title}`,
    releasedOn: (date) => `Vydáno ${date}`,
    dateUnknown: 'datum neuvedeno',
    working: 'Rozpracováno',
    build: (n) => `build ${n}`,
    buildRange: (first, last) => `buildy ${first}–${last}`,
    mrdRefs: (list) => `Požadavky v MRD: ${list}`,
    mrdAppendix: 'Příloha A',
  }),

  today: Object.freeze({
    summaryHeading: 'Přehled',
    // The hero of Dnes (build 29): the date, the flame and the number of confirmed days (only days the person confirmed; never the time since the last drink).
    dateLine: (ms) => new Intl.DateTimeFormat('cs-CZ', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(ms),
    confirmedLabel: (n) => pluralForm(TAG, n, CONFIRMED_DAY_FORMS),
    since: (days, hours) => `${days} d ${hours} h od začátku`,
    actionsLabel: 'Rychlé akce',
    portal: Object.freeze({
      title: 'Můj svět',
      count: (n, total) => `${n} z ${total} předmětů`,
    }),
    // The open day under the big number (build 30): how far the day is from the midnight after which it can be confirmed.
    dayProgress: Object.freeze({
      label: (n) => `${n}. potvrzený den`,
      open: 'Dnešní den',
      percent: (percent) => `${percent} % dne`,
      aria: (percent) => `Dnešní den: uplynulo ${percent} % do půlnoci`,
    }),
    streak: (days) => `Série: ${pluralDays(days)}`,
    streakNone: 'Série začne prvním dnem bez alkoholu, který potvrdíš po jeho skončení (zítra ráno za včerejšek).',
    greeting: (name) => `Ahoj, ${name}.`,
    thresholdNote: (days) => `Série dosáhla hranice, kterou sis zvolil/a: ${pluralDays(days)}.`,
    streakUnrecorded: (n) => `Z toho ${pluralDays(n)} bez záznamu; do potvrzených se nepočítají.`,
    streakLapses: (n) => `V sérii jsou ${pluralDays(n)} zapsané jako neabstinentní.`,
    confirmed: (days) => `Potvrzené dny celkem: ${days}`,
    status: Object.freeze({
      open: 'Dnešek je zatím otevřený a do série se nepočítá. Po půlnoci ho zítra ráno potvrdíš podle toho, jak to opravdu bylo.',
      lapse: 'Dnešek je zapsaný jako neabstinentní den. Nic se neodebírá, dosavadní dny, záznamy i úspěchy zůstávají. Zítra můžeš navázat.',
    }),
    notClosed: 'Den bez alkoholu lze potvrdit až po jeho skončení, tedy od půlnoci.',
    // Morning card for yesterday (MRD 4.2a).
    morning: Object.freeze({
      // The row that opens the card (build 30): the name and, when the card is closed, the short state of yesterday.
      row: 'Včerejší záznam',
      rowState: Object.freeze({ unrecorded: 'čeká na zápis', confirmed: 'bez alkoholu', lapse: 'neabstinentní den' }),
      heading: (date) => `Jak se dařilo včera (${date})?`,
      intro: 'Den se potvrzuje až po skončení. Zapiš, jak to doopravdy bylo; nic se nepředvybírá.',
      yes: 'Bez alkoholu',
      no: 'Pil/a jsem',
      saved: 'Včerejšek je zapsaný jako den bez alkoholu.',
      state: Object.freeze({
        confirmed: 'Včerejšek je zapsaný jako den bez alkoholu.',
        lapse: 'Včerejšek je zapsaný jako neabstinentní den. Nic se neodebírá, dosavadní dny, záznamy i úspěchy zůstávají.',
      }),
      // 1, 2-4 and fractions: porce; 5 and more: porcí
      portions: (n) => `Zapsáno ${String(n).replace('.', ',')} ${Number.isInteger(n) && n >= 5 ? 'porcí' : 'porce'}.`,
      drinkHeading: 'Co a kdy jsi včera pil/a?',
      timeLabel: 'V kolik byl včera poslední drink?',
      detailsSummary: 'Nálada, příznaky a poznámka k včerejšku',
      older: (n) =>
        n === 1
          ? 'Další 1 den před včerejškem je bez záznamu. Doplnit ho můžeš v Kalendáři (Záznamy).'
          : `Dalších ${n} ${n >= 2 && n <= 4 ? 'dny' : 'dní'} před včerejškem je bez záznamu. Doplnit je můžeš v Kalendáři (Záznamy).`,
      olderLink: 'Otevřít Kalendář',
      failed: 'Zápis se nepodařilo uložit. Zkontroluj údaje a zkus to znovu.',
    }),
    // Series and hours card, "Začít novou sérii".
    series: Object.freeze({
      heading: 'Série a hodiny',
      none: 'Série zatím neběží. Hodiny prvních 48 hodin se spustí, až ji začneš.',
      running: (when) => `Hodiny běží od ${when}.`,
      note: 'Hodiny se počítají hned. Dny se potvrzují zvlášť, vždy až po půlnoci.',
      start: 'Začít novou sérii',
      confirmText: 'Série už běží. Začít znovu od teď? Hodiny se vynulují; záznamy, dny a úspěchy zůstávají.',
      confirm: 'Ano, začít znovu',
      cancel: 'Zrušit',
      saved: 'Nová série začala. Hodiny běží od teď.',
      failed: 'Sérii se nepodařilo spustit.',
    }),
    // Real drinks of a relapse event (MRD 4.2a); not the virtual bar.
    drinks: Object.freeze({
      legend: 'Co sis dal/a (nepovinné)',
      note: 'Skutečné pití, ne virtuální bar. Zapisuje se jen to, co zadáš; nic se nehodnotí.',
      add: 'Přidat nápoj',
      remove: 'Odebrat',
      pick: 'Nápoj',
      custom: 'Jiný nápoj (vlastní)',
      name: 'Název',
      count: 'Počet porcí',
      volume: (unit) => `Objem porce (${unit}, nepovinné)`,
      abv: 'Alkohol (% obj., nepovinné)',
      errors: Object.freeze({
        count: 'Počet porcí musí být kladné číslo.',
        name: 'Vlastní nápoj potřebuje název (nejvýše 60 znaků).',
        volume: 'Objem musí být kladné číslo.',
        abv: 'Síla musí být číslo od 0 do 100.',
        unknown_drink: 'Vybraný nápoj už není v katalogu. Vyber jiný.',
      }),
    }),
    lapse: Object.freeze({
      isolated: (date) => `Poslední neabstinentní den byl ${date}. Byl to jednotlivý den, další den už je zapsaný bez alkoholu.`,
      multi_day: (date, days) => `Poslední neabstinentní úsek skončil ${date} a trval ${pluralDays(days)}.`,
      open: (date) => `Poslední neabstinentní den byl ${date}. Den po něm zatím není zapsaný bez alkoholu.`,
    }),
    formHeading: 'Denní check-in',
    formHeadingEdit: 'Dnešní check-in (úprava)',
    abstinentLegend: 'Jaký byl ten den?',
    abstinentYes: 'Bez alkoholu',
    abstinentNo: 'Neabstinentní den',
    mood: 'Nálada (nepovinné)',
    moodNone: 'Neuvedeno',
    moodOption: (n) => `${n}${n === 1 ? ' (nejhorší)' : n === 5 ? ' (nejlepší)' : ''}`,
    symptomsLegend: 'Příznaky (nepovinné)',
    symptomName: 'Příznak',
    symptomSeverity: 'Závažnost (1–5)',
    symptomAdd: 'Přidat příznak',
    symptomRemove: 'Odebrat',
    notes: 'Poznámka (nepovinné)',
    save: 'Uložit',
    cancel: 'Zavřít',
    saveEdit: 'Uložit změnu',
    saved: 'Uloženo.',
    saveFailed: 'Záznam se nepodařilo uložit. Zkontroluj údaje a zkus to znovu.',
    loadFailed: 'Data se nepodařilo načíst.',
    modeSummary: 'Jak se počítá série',
    modeIntro: 'Neabstinentní den nikdy nemaže historii ani získané úspěchy. Zvol, jak se zobrazuje aktuální série:',
    modeLabels: Object.freeze({
      reset_streak: 'Po neabstinentním dni série začne znovu',
      log_lapse: 'Série se neresetuje, neabstinentní den se zobrazí zvlášť',
    }),
    // "Uklouzl/a jsem": records a relapse event at the time it really happened (MRD 4.4b).
    slip: Object.freeze({
      summary: 'Dal/a jsem si',
      intro: 'Stává se to. Nic se tím nemaže: série dnů, úspěchy i záznamy zůstávají. Plamen se jen znovu rozhoří od chvíle, kdy se to stalo.',
      whenLegend: 'Kdy to bylo?',
      choices: Object.freeze({
        h1: 'Před hodinou',
        h3: 'Před 3 hodinami',
        h6: 'Před 6 hodinami',
        night: 'V noci (kolem 2:00)',
        exact: 'Přesný čas',
      }),
      exactLabel: 'Datum a čas',
      noteLabel: 'Poznámka (nepovinná)',
      save: 'Uložit a rozhořet znovu',
      saveDay: 'Uložit včerejšek jako neabstinentní',
      saveAnyway: 'Uložit přesto',
      cancel: 'Zrušit',
      errors: Object.freeze({
        future: 'Čas nesmí být v budoucnu.',
        invalid: 'Zadej platný čas.',
        needChoice: 'Vyber, kdy to bylo.',
        needTime: 'Zadej čas.',
      }),
      beforeAnchor: 'Tenhle čas je dřívější než tvoje poslední zapsaná sklenice, takže hodiny neposune. Uložit přesto?',
      saved: (when) => `Zapsáno. Plamen se znovu rozhořívá od ${when}.`,
      failed: 'Zápis se nepodařilo uložit.',
    }),
    modeSaved: 'Nastavení uloženo.',
    modeNote:
      'Den bez záznamu sérii nepřeruší, ale ani se nepočítá jako potvrzený. Potvrzené jsou jen dny, které jsi zapsal/a.',
  }),

  feelings: Object.freeze({
    intro: 'Zapiš, jak ti právě je. Zápisy jsou nepovinné a zůstávají jen v tomto zařízení.',
  }),

  history: Object.freeze({
    prevMonth: 'Předchozí měsíc',
    nextMonth: 'Další měsíc',
    filterLabel: 'Zobrazit',
    filters: Object.freeze({
      all: 'Všechny dny',
      confirmed: 'Bez alkoholu',
      lapse: 'Neabstinentní',
      unrecorded: 'Bez záznamu',
      notes: 'S poznámkou nebo příznaky',
    }),
    counts: (confirmed, lapse, unrecorded) =>
      `Za měsíc: ${confirmed} bez alkoholu, ${lapse} neabstinentních, ${unrecorded} bez záznamu.`,
    status: Object.freeze({ confirmed: 'Bez alkoholu', lapse: 'Neabstinentní den', open: 'Dnešek: zatím otevřený', unrecorded: 'Bez záznamu', future: 'Ještě nenastal' }),
    mood: (n) => `nálada ${n}/5`,
    symptoms: (n) => (n === 1 ? '1 příznak' : n >= 2 && n <= 4 ? `${n} příznaky` : `${n} příznaků`),
    edit: 'Upravit',
    add: 'Zapsat',
    empty: 'V tomto výběru nejsou žádné dny.',
    editHeading: (date) => `Záznam ze dne ${date}`,
    relapseNote: 'Pro tento den je zaznamenán relaps; počítá se jako neabstinentní bez ohledu na odpověď níže.',
    notClosed: 'Dnešek lze zapsat jen jako neabstinentní; bez alkoholu ho potvrdíš zítra, až skončí.',
    backfillNote: 'Doplnění minulého dne: odpověď vybereš sám/sama, nic se nedoplňuje automaticky.',
    gridHint: 'Klepnutím na den ho zapíšeš nebo upravíš. Dnešek se potvrzuje zítra, na stránce Dnes.',
    legendLabel: 'Význam značek',
    today: 'dnes',
    yesterday: 'Včerejší záznam',
    listHeading: 'Dny měsíce',
    hours: Object.freeze({
      heading: 'Hodinový průběh',
      intro: 'Kapitoly prvních 48 hodin se odvozují z času poslední sklenice, takže vždy odpovídají aktuálnímu času.',
      runStart: (when) => `Aktuální běh od ${when}`,
      runHours: (h) => `uplynulo ${h} h`,
      reached: 'Dosažené kapitoly',
      chapterAt: (name, when) => `${name} (od ${when})`,
      momentsHeading: 'Zápisy pocitu',
      noMoments: 'Zatím žádný zápis. Zapsat můžeš výše.',
      moodOf: (n) => `nálada ${n}/5`,
      remove: 'Smazat',
      removed: 'Zápis smazán.',
      removeFailed: 'Zápis se nepodařilo smazat.',
      earlierHeading: 'Dřívější běhy',
      earlierItem: (start, end, hours) => `${start} → ${end} (${hours} h)`,
      earlierMoments: (n) => (n === 1 ? '1 zápis' : n >= 2 && n <= 4 ? `${n} zápisy` : `${n} zápisů`),
      looseHeading: 'Zápisy mimo běh',
      noAnchor: 'Zatím tu nic není. Zapiš výše, jak ti je. Hodinový průběh se zobrazí, jakmile na stránce Svět zadáš čas poslední sklenice nebo zapíšeš uklouznutí v přehledu Dnes.',
    }),
  }),

  settings: Object.freeze({
    aboutLink: (version, build) => `O aplikaci a historie verzí (v${version}, build ${build})`,
    settingsHeading: 'Nastavení',
    rowLanguage: 'Jazyk · Language',
    rowUnits: 'Jednotky a měna',
    rowBackup: 'Záloha a obnova',
    rowPrivacy: 'Soukromí a úložiště',
    // Build 35: the language row of Profil. The endonyms are the same in every language; the new choice is stored and the
    // app reloads (src/ui/settings.js), so no text says "saved".
    languageIntro: 'Jazyk aplikace. Volba se uloží jen v tomto zařízení a po změně se aplikace znovu načte. Data a export na jazyku nezávisí.',
    languageLegend: 'Jazyk aplikace',
    languageOptions: Object.freeze({ cs: 'Čeština', en: 'English' }),
    languageNote: 'Anglická verze je pracovní překlad bez revize, včetně zdravotních a bezpečnostních textů. Region zůstává český: tísňová čísla, výchozí nápoje a ceny jsou české.',
    languageFailed: 'Volbu se nepodařilo uložit (úložiště prohlížeče je zablokované). Jazyk zůstává beze změny.',
    privacyIntro: 'Data zůstávají jen v tomto zařízení a nikam se neodesílají. Aplikace nemá účet ani analytiku.',
    relapseModeNote: 'Režim počítání série najdeš v přehledu Dnes.',
    backupHeading: 'Záloha dat',
    backupIntro:
      'Všechna data jsou jen v tomto zařízení a prohlížeč je není šifrovaný. Export je jediná záloha. Soubor obsahuje osobní údaje, ulož ho na bezpečné místo.',
    exportAction: 'Exportovat data',
    exportDone: 'Export je stažený.',
    exportFailed: 'Export se nepodařilo vytvořit.',
    importHeading: 'Obnovení ze zálohy',
    importIntro: 'Import nahradí všechna současná data v tomto zařízení obsahem souboru. Nejdřív se ověří celý soubor; při chybě se nic nezmění.',
    importFileLabel: 'Soubor zálohy (.json)',
    importConfirm: 'Opravdu nahradit všechna současná data obsahem tohoto souboru?',
    importAction: 'Importovat a nahradit',
    importDone: 'Import je dokončen.',
    importTooLarge: 'Soubor je příliš velký. Stávající data zůstala beze změny.',
    importErrors: Object.freeze({
      invalid_json: 'Soubor není platný JSON.',
      unsupported_version: 'Soubor je z jiné verze formátu, kterou tato aplikace neumí načíst.',
      schema_invalid: 'Soubor neodpovídá očekávané struktuře.',
      checksum_mismatch: 'Kontrolní součet nesouhlasí, soubor byl změněn nebo poškozen.',
      integrity: 'Data v souboru jsou vnitřně nekonzistentní (duplicity nebo chybné odkazy).',
      other: 'Import se nezdařil.',
    }),
    importUnchanged: 'Stávající data zůstala beze změny.',
    cancel: 'Zrušit',
    deleteHeading: 'Smazání dat',
    deleteIntro: 'Odstraní profil, záznamy, úspěchy i virtuální bar z tohoto zařízení. Nelze to vrátit; před smazáním zvaž export.',
    deleteStart: 'Smazat všechna data…',
    deleteAck: 'Rozumím, že se data nedají obnovit, pokud nemám zálohu.',
    deleteAction: 'Smazat vše',
    deleteDone: 'Všechna data v tomto zařízení byla smazána.',
    deleteFailed: 'Data se nepodařilo smazat.',
    storageHeading: 'Úložiště',
    storageStatus: Object.freeze({
      persisted: 'Prohlížeč má data označená jako trvalá.',
      notPersisted: 'Data nejsou označená jako trvalá; prohlížeč je může při nedostatku místa odstranit.',
      unsupported: 'Tento prohlížeč neumí požádat o trvalé úložiště.',
    }),
    storageAction: 'Požádat o trvalé úložiště',
    storageDenied: 'Prohlížeč trvalé úložiště nepovolil. Spolehni se na export.',
  }),

  bar: Object.freeze({
    intro:
      'Každé klepnutí je jedna porce, kterou sis virtuálně nedal/a. Jde o motivační přepočet, ne o záznam skutečné spotřeby ani o ověřenou úsporu.',
    noDrinks: 'Zatím tu není žádný nápoj.',
    usePresets: 'Použít výchozí nápoje',
    presetsNote: 'Názvy, objemy, procenta i ceny jsou jen výchozí hodnoty; uprav si je podle sebe.',
    pickLegend: 'Nápoj',
    drinkMeta: (volume, abv, price) => `${volume} · ${abv} % · ${price}`,
    add: 'Přidat porci (virtuálně)',
    added: (name) => `Přidáno: ${name} (virtuálně).`,
    undo: 'Vrátit poslední záznam',
    undone: 'Poslední záznam byl vrácen.',
    statsHeading: 'Porce podle období (virtuální)',
    windows: Object.freeze({
      today: 'Dnes', yesterday: 'Včera', last7: '7 dní', last30: '30 dní', lastWeek: 'Minulý týden',
      lastMonth: 'Minulý měsíc', lastYear: 'Minulý rok', last3Months: '3 měsíce', last365: '365 dní', total: 'Celkem',
    }),
    grams: (value) => `${value} g alkoholu`,
    // Build 32: the hero of the view (last 30 days).
    heroCaption: 'Orientační virtuální úspora (za posledních 30 dní)',
    heroPortions: (n) => `${n} ${pluralForm(TAG, n, VIRTUAL_PORTION_FORMS)}`,
    moneyHeading: 'Orientační úspora',
    moneyWindow: (days) => pluralDays(days),
    moneyNote: 'Částka je orientační a vychází z cen, které jsi zadal/a; není ověřenou úsporou.',
    chartHeading: 'Posledních 7 dní',
    chartLabel: (parts) => `Počet virtuálních porcí za posledních 7 dní: ${parts.join(', ')}.`,
    settingsSummary: 'Nápoje',
    currencyNote: (code) => `Měna: ${code}.`,
    currencyLink: 'Změnit v Profilu',
    typeLabels: Object.freeze({
      beer: 'Pivo', wine: 'Víno', spirit: 'Destilát', cider: 'Cider', cocktail: 'Koktejl', other: 'Jiné',
    }),
    drinkHeadingNew: 'Nový nápoj',
    drinkHeadingEdit: 'Úprava nápoje',
    fieldName: 'Název',
    fieldType: 'Druh',
    fieldAbv: 'Alkohol (% obj.)',
    fieldVolume: (unit) => `Objem porce (${unit})`,
    fieldPrice: 'Cena porce',
    addDrink: 'Přidat nápoj',
    saveDrink: 'Uložit nápoj',
    edit: 'Upravit',
    remove: 'Smazat',
    removed: 'Nápoj byl smazán.',
    removeBlocked: 'Nápoj má záznamy v historii, proto ho nejde smazat. Můžeš ho upravit.',
    drinkSaved: 'Nápoj uložen.',
    failed: 'Akci se nepodařilo provést. Zkontroluj zadané hodnoty.',
    bacHeading: 'Odhad koncentrace alkoholu',
    bacPending:
      'Odhad koncentrace alkoholu se zatím nezobrazuje. Čeká se na klinickou revizi; do té doby aplikace žádný takový údaj nepočítá ani neukazuje. Nikdy ho nebude možné použít k posouzení, zda je bezpečné řídit.',
  }),

  achievements: Object.freeze({
    unlockedHeading: 'Odemčené milníky',
    none: 'Zatím žádný milník. První přijde po prvním dni zapsaném jako bez alkoholu.',
    unlockedAt: (date) => `odemčeno ${date}`,
    nextHeading: 'Další milník',
    // Timeline (build 32): the circle holds the day number or the length of the calendar milestone.
    dotLabel(id) {
      const [kind, value] = id.split('-');
      const n = Number(value);
      if (kind === 'days') return String(n);
      return n % 12 === 0 ? `${n / 12} r` : `${n} m`;
    },
    showAll: (n) => `Zobrazit všechny (${n})`,
    showLess: 'Zobrazit méně',
    linksLabel: 'Související přehledy',
    linkBody: 'Co studie popisují',
    linkSavings: 'Virtuální úspora',
    nextDays: (n, remaining) => `${n}. potvrzený den (ještě ${pluralDays(remaining)})`,
    nextMonthsDated: (name, date, confirmed, needed) =>
      `${name} (od ${date}; zatím potvrzeno ${confirmed} z potřebných ${needed} dní)`,
    missed: (name, confirmed, needed) =>
      `${name}: období skončilo, potvrzeno bylo ${confirmed} z potřebných ${needed} dní, tentokrát se milník neodemkl.`,
    nextMonthsUndated: (name) => `${name} (počítá se od prvního potvrzeného dne)`,
    rulesSummary: 'Jak se milníky odemykají',
    rules: Object.freeze([
      'Dny 1–14: milník každý potvrzený den; dále 16., 18., 20., 23., 26. a 29. potvrzený den.',
      'Dny se počítají jen z potvrzených check-inů „Bez alkoholu“. Neabstinentní den se nepočítá, nic se neodebírá.',
      'Kalendářní milníky (1, 3, 6, 9 a 12 měsíců, každý další rok stejně) se odemykají jen za souvislé období bez neabstinentního dne, ve kterém je potvrzeno aspoň 90 % dní. Období se počítá od prvního potvrzeného dne, po neabstinentním dni od dne následujícího.',
      'Získané milníky zůstávají vždy zachované. Jsou odměnou za zapsané dny, nikoli tvrzením o zdravotním stavu.',
    ]),
    name(id) {
      const [kind, value] = id.split('-');
      const n = Number(value);
      if (kind === 'days') return `${n}. potvrzený den`;
      return n % 12 === 0 ? `${pluralYears(n / 12)} od začátku` : `${pluralMonths(n)} od začátku`;
    },
    description(id) {
      const [kind, value] = id.split('-');
      const n = Number(value);
      if (kind === 'days') return `Máš ${n} potvrzených dnů zapsaných jako bez alkoholu.`;
      return `Od prvního dne zapsaného jako bez alkoholu uplynulo kalendářně ${n % 12 === 0 ? pluralYears(n / 12) : pluralMonths(n)}.`;
    },
    newlyUnlocked: (names) => `Nový milník: ${names.join(', ')}.`,
  }),

  // TESTOVACÍ VERZE: pracovní znění bez lékařské a právní revize (MRD 12.3, 12.6).
  // "Tělo" game layer. Qualitative and UNVERIFIED by design (MRD 12.16): no numbers about the
  // user's body, no percentages, no promises. Every statement describes what studies of
  // certain groups reported, never what is happening in this user's body.
  body: Object.freeze({
    // Hourly mode for the first 48 hours after the last drink (MRD 4.6a). Emotional and
    // figurative about the FLAME, never numbers about the body. Timing wording follows what
    // the reviews read in full report in general (Jesse 2017; Bharadwaj & Kattimani 2013).
    // Game layer (GAME_DESIGN.md G0): the keeper of the fire and five small, optional needs.
    // A need only fills, it never "fails"; the texts must stay calm and never demand anything.
    game: Object.freeze({
      heading: 'Strážce ohně',
      headingNamed: (name) => `${name}, strážce ohně`,
      intro: 'Malé nepovinné kroky. Každý splněný přidá plamenu trochu paliva. Nic se tím neubírá a nic se nevynucuje.',
      needs: Object.freeze({
        water: 'Napít se vody',
        food: 'Sníst něco malého',
        breath: 'Pět pomalých nádechů a výdechů',
        rest: 'Lehnout si a odpočinout, i když nespíš',
        connection: 'Říct to někomu blízkému',
      }),
      count: (done, total) => `Splněno ${done} z ${total}`,
      feelingDone: 'Zápis pocitu: hotovo.',
      feelingOpen: 'Zápis pocitu: zatím ne. Najdeš ho níže, je nepovinný.',
      renewHours: (hours, minutes) => `Potřeby se obnoví za ${hours} h ${minutes} min.`,
      renewDay: 'Potřeby se obnoví o půlnoci.',
      help: 'Potřebuju pomoc',
      helpHint: 'Otevře stránku s čísly 155 a 112 a dotazníkem rizikového dne.',
      cravingCount: (n) => `Přečkané chutě: ${n}`,
      cravingPassedNote: (minutes) => `Chuť odezněla po ${minutes} min.`,
      cravingActiveNote: 'Právě trvá chuť. Plamen se mihotá, nic se neubírá.',
      keeperAlt: (pose) => ({ sit: 'Strážce sedí u ohně', refresh: 'Strážce se občerstvuje u ohně', rest: 'Strážce odpočívá u ohně' })[pose],
    }),
    hours: Object.freeze({
      heading: 'První hodiny',
      intro: 'Prvních 48 hodin se počítá po hodinách. Je to nejtěžší začátek a právě proto se každá hodina počítá.',
      elapsed: (hours, minutes) => `Od poslední sklenice: ${hours} h ${minutes} min`,
      elapsedShort: (hours) => `Uplynulo ${hours} h.`,
      chapterOf: (index, total) => `Kapitola ${index} z ${total}`,
      nextIn: (name, hours, minutes) => `Další kapitola „${name}“ za ${hours} h ${minutes} min`,
      dailyIn: (hours, minutes) => `Za ${hours} h ${minutes} min přecházíš na denní průběh`,
      stripLabel: (done, total) => `Uplynulo ${done} z ${total} hodin`,
      stripCaption: (done, total) => `${done} / ${total} h`,
      sceneLabel: 'Scéna',
      todayLink: 'Kapitola, uplynulý čas a odpočet jsou na Dnes',
      flameNote: 'Plamen je jen hra: v prvních hodinách sotva žhne, mihotá se a pak se rozhoří. O tvém zdraví nic nevypovídá.',
      daysMode: (days) => `Od poslední sklenice: ${pluralDays(days)}. První dva dny máš za sebou, Tělo teď běží po dnech.`,
      phases: Object.freeze({
        dim: 'Plamen sotva žhne',
        flicker: 'Plamen se mihotá',
        rekindle: 'Plamen se rozhořívá',
      }),
      safety: Object.freeze({
        heading: 'Varovné příznaky',
        text: 'Třes, křeče, halucinace nebo zmatenost: volej 155 nebo 112. Vydržet znamená i požádat o pomoc.',
        questionnaire: 'Otevřít dotazník rizikového dne',
      }),
      start: Object.freeze({
        heading: 'Kdy byla tvoje poslední sklenice?',
        text: 'Zadej čas, od kterého se počítají hodiny. Můžeš ho zadat zpětně; do budoucnosti ne. Nepovinné, jen pro hodinový průběh.',
        label: 'Datum a čas poslední sklenice',
        save: 'Spustit hodiny',
        saved: 'Čas uložen. Hodiny běží od zadaného okamžiku.',
        needTime: 'Zadej datum a čas.',
        errors: Object.freeze({
          future: 'Čas nesmí být v budoucnu.',
          invalid: 'Zadej platný čas.',
        }),
        none: 'Bez zadaného času zůstává Tělo po dnech, jak bylo.',
      }),
      moment: Object.freeze({
        heading: 'Jak ti právě je?',
        intro: 'Nepovinný zápis. Uloží se s časem a uvidíš ho v Záznamech, v oddílu Pocity.',
        mood: 'Nálada',
        moodNone: 'Neuvádět',
        symptom: 'Pocit nebo příznak (vlastními slovy)',
        severity: 'Jak moc (1–5)',
        notes: 'Poznámka',
        when: 'Kdy (nepovinné, výchozí je teď)',
        errors: Object.freeze({
          future: 'Čas nesmí být v budoucnu.',
          invalid: 'Zadej platný čas.',
        }),
        save: 'Uložit zápis',
        saved: 'Zápis uložen.',
        failed: 'Zápis se nepodařilo uložit.',
        empty: 'Vyplň aspoň náladu, pocit nebo poznámku.',
      }),
      chapters: Object.freeze({
        embers: Object.freeze({
          name: 'Žhavé uhlíky',
          lead: 'Poslední sklenice dohořívá.',
          scene: 'Kolem plamene je popel a studený vítr.',
          text: 'Plamen sotva žhne a začátky bývají tiché. Teď stačí malé věci: voda, jídlo a nebýt na to sám/sama. Hodiny, které teď přibývají, se počítají.',
        }),
        storm: Object.freeze({
          name: 'Bouře',
          lead: 'Plamen se mihotá. Tělo si zvyká na ticho.',
          scene: 'Vítr sílí a plamen se tiskne k zemi.',
          text: 'Podle přehledové studie se u lidí po dlouhém a silném pití první příznaky odvykání (třes, pocení, neklid, nespavost) obvykle začínají objevovat zhruba od šesté hodiny po poslední sklenici. U tebe to může být jinak. Nemusíš to zvládat hrdinsky: když ti není dobře, řekni to někomu.',
        }),
        night: Object.freeze({
          name: 'Dlouhá noc',
          lead: 'Hodiny se táhnou a plamen drží.',
          scene: 'Tma, ale uhlíky pořád hřejí.',
          text: 'Tohle může být těžký úsek a čas v něm plyne pomalu. Každá hodina, kterou přečkáš, zůstane v historii. Zapiš si, jak ti je: budeš mít černé na bílém, že to jde.',
        }),
        peak: Object.freeze({
          name: 'Nejtěžší úsek',
          lead: 'Tohle je nejtěžší úsek, a proto se počítá.',
          scene: 'Plamen se zmítá, přesto nezhasl.',
          text: 'Podle přehledové studie se většina záchvatů spojených s odvykáním objeví do 48 hodin po poslední sklenici. Nejde o sílu vůle, ale o to nebýt na to sám/sama. Pokud jsi pil/a dlouho a hodně, měj po ruce kontakt na lékaře nebo záchranku a dej o sobě vědět.',
        }),
        turn: Object.freeze({
          name: 'Obrat',
          lead: 'První den a půl máš za sebou.',
          scene: 'Na obzoru se rozednívá a plamen se zvedá.',
          text: 'Plamen se rozhořívá. Nic se tím nezaručuje a těžší chvíle mohou ještě přijít, ale tenhle úsek je tvůj. Za pár hodin přecházíš na denní průběh. Dej si malou odměnu, jen ne alkohol.',
        }),
      }),
    }),
    streakLine: (days) => (days > 0 ? `Aktuální série: ${pluralDays(days)}` : 'Zatím nemáš aktuální sérii.'),
    disclaimerHeading: 'Orientační a neověřený obsah',
    disclaimer: Object.freeze([
      'Tato obrazovka je herní vizualizace, ne zdravotní měřidlo. Neukazuje stav tvého těla a nic z ní nelze použít k diagnóze.',
      'Texty shrnují, co popsaly vybrané studie u určitých skupin lidí (často malých a specifických). U tebe se načasování i rozsah změn může lišit, nebo se nemusí projevit vůbec. Obsah nebyl klinicky ani právně posouzen.',
      'Není to lékařská rada. Stav jater, srdce, mozku a spánku posoudí lékař (krevní testy, ultrazvuk či FibroScan, EKG, vyšetření spánku).',
      'Po dlouhém a silném pití může být náhlé vysazení život ohrožující (záchvaty, delirium). Nevysazuj sám bez lékaře; při záchvatu, zmatenosti, halucinacích nebo silném třesu volej záchrannou službu (155 nebo 112).',
    ]),
    avatar: Object.freeze({
      heading: 'Tvůj plamen',
      note: 'Po hodinové cestě roste plamen po dnech od posledního doušku, nejméně ale podle nejvyššího získaného milníku. Po uklouznutí se znovu rozhoří od hodin, získané milníky zůstávají. Je to jen hra, o tvém zdraví nic nevypovídá.',
      phaseHeading: 'Nová fáze: dny',
      phaseEntered: 'Hodinová cesta je za tebou. Od teď plamen roste po dnech a každý další den se počítá do vylepšení.',
      nextUpgrade: (name, days) => `Další vylepšení plamene: ${name} za ${pluralDays(days)}.`,
      topTier: 'Plamen dosáhl nejvyššího stupně.',
      alt: (name) => `Plamen: ${name}`,
      daysLabel: (days) => `Uplynulo: ${pluralDays(days)}`,
      // Build 34: only the spark has a sentence of its own (no run yet). From the first day the line under the name is the
      // milestone of the run (`run`), and `notes` says what changed at the hearth that day (src/domain/day-notes.js, MRD 12.41).
      tiers: Object.freeze({
        spark: Object.freeze({ name: 'Jiskra', text: 'Začátek. Každý den přidává do ohně.' }),
        ember: Object.freeze({ name: 'Žhavé uhlíky' }),
        flame: Object.freeze({ name: 'Plamínek' }),
        steady: Object.freeze({ name: 'Stálý oheň' }),
        bright: Object.freeze({ name: 'Jasný oheň' }),
        beacon: Object.freeze({ name: 'Maják' }),
      }),
      run: runLine,
      notes: Object.freeze({
        flame: (name) => `Plamen vyrostl na úroveň „${name}“.`,
        firewood: 'U krbu leží koš s dřívím.',
        fireplace: 'Krb je větší.',
        platform: 'U krbu přibyla kamenná podesta.',
        item: (name) => `V domě přibylo: ${name}.`,
      }),
    }),
    systemsHeading: 'Co studie popisují',
    // Build 32: the page of Pokrok > Tělo has its own heading and the rows open in place; the sources row is new, working wording.
    pageHeading: 'Co se v těle mění',
    pageSubtitle: 'Obecné informace, nikoli diagnóza',
    sourcesRow: Object.freeze({
      title: 'Zdroje a metodika',
      legendHeading: 'Co znamená podložení',
      referencesHeading: 'Použité zdroje',
      methodHeading: 'Jak se období volí',
      method:
        'Které období se u systému ukáže, se řídí počtem dní od poslední sklenice, případně délkou aktuální série potvrzených dnů. Texty popisují, co o skupinách lidí uvádějí uvedené studie; neříkají, co se děje v tvém těle.',
      methodNote: 'Pracovní znění bez lékařské a právní revize.',
    }),
    // Build 28: the overview of the body systems moved from Svět to Pokrok > Tělo (MRD 12.35); the texts of the systems are unchanged.
    systemsLink: 'Systémy těla a zdroje: Pokrok → Tělo',
    systemsHoursNote: 'Během prvních 48 hodin přehled systémů nahrazují kapitoly hodinové cesty. Najdeš je na obrazovce Dnes; přehled se zobrazí, až hodinová cesta skončí.',
    systemsHoursLink: 'Otevřít Dnes',
    stageLabel: 'Období',
    evidenceLabel: 'Podložení',
    evidence: Object.freeze({
      general: 'Obecně známé, v revizi neověřeno',
      limited: 'Omezené (malé nebo specifické studie)',
      mixed: 'Nejednotné',
      unverified: 'Neověřeno',
    }),
    sourcesSummary: 'Zdroje tohoto období',
    abstractOnly: '(prověřeno jen podle souhrnu)',
    noSources: 'Bez zdroje; tvrzení je převzato z podkladů a nebylo ověřeno.',
    systems: Object.freeze({
      liver: Object.freeze({
        name: 'Játra',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'První týdny',
            text: 'Po vysazení alkoholu přestávají být játra zatěžována dalším přísunem a začíná ústup akutní zátěže. Jak rychle a jak výrazně, závisí na tom, kolik a jak dlouho se pilo, a na předchozím stavu jater.',
          }),
          month1: Object.freeze({
            label: 'Kolem prvního měsíce',
            text: 'V jedné menší studii s pravidelnými pijáky bez závislosti klesly po měsíci bez alkoholu jaterní testy (ALT, GGT). Jde o krevní hodnoty, ne o záruku zhojení jater.',
            caveat: 'Studie nebyla randomizovaná a trvala jen měsíc; zda změny vydrží, neověřila.',
          }),
          months3: Object.freeze({
            label: 'Měsíce',
            text: 'Ztučnění jater a zvýšené jaterní testy se u řady lidí během měsíců zlepšují. Tento údaj pochází z podkladů a nebyl ověřen. Jediný spolehlivý způsob, jak zjistit stav jater, je vyšetření u lékaře.',
            caveat: 'Naměřená tuhost jater po vysazení klesá i proto, že ustupuje zánět. Nemusí to znamenat ústup jizvení.',
          }),
          year1: Object.freeze({
            label: 'Rok a déle',
            text: 'U pokročilého poškození jater (jizvení, cirhóza) bývá obnova jen částečná, ale život bez alkoholu patří k nejdůležitějším opatřením. Riziko jaterního nádoru se po ukončení pití snižuje velmi pomalu, v řádu let až desetiletí.',
            caveat: 'Odhady rychlosti poklesu rizika vycházejí z malého počtu studií a jejich autoři je označují za předběžné.',
          }),
        }),
      }),
      brain: Object.freeze({
        name: 'Mozek',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'První dny a týdny',
            text: 'Mozek se přizpůsobuje životu bez alkoholu. Časté jsou nervozita, špatný spánek, výkyvy nálad a silné bažení. U dlouhodobého těžkého pití může být odvykání nebezpečné a patří pod lékařský dohled.',
          }),
          weeks2: Object.freeze({
            label: 'Po dvou týdnech',
            text: 'V jedné studii s hospitalizovanými lidmi se závislostí se objem šedé hmoty částečně vracel už během prvních čtrnácti dnů.',
            caveat: 'Příčina změn objemu není jednoznačná a skupina byla specifická.',
          }),
          months: Object.freeze({
            label: 'Měsíce',
            text: 'Zobrazovací studie popisují postupné zvětšování tloušťky mozkové kůry. Nejrychleji na začátku, později pomaleji.',
            caveat: 'Data pocházejí z léčených lidí se závislostí, většinou mužů. Část z nich začala znovu pít a do dlouhodobého sledování se nedostala.',
          }),
          months7: Object.freeze({
            label: 'Kolem sedmého měsíce',
            text: 'U souboru, který zůstal abstinentní, se po zhruba sedmi měsících tloušťka kůry ve většině sledovaných oblastí statisticky nelišila od lidí bez poruchy. V několika oblastech rozdíly zůstaly, zejména u lidí s cévními či metabolickými obtížemi.',
            caveat: 'Malý soubor. Výsledek neznamená, že se mozek vrátil do původního stavu.',
          }),
          year1: Object.freeze({
            label: 'Rok a déle',
            text: 'O delší době je dat méně. Obnova dopaminového systému (receptorů odměny) se zkoumá, ale důkazy jsou malé a nejednotné: jedna studie obnovu během detoxikace nezachytila, jiná zaznamenala zvýšení jen u několika pacientů po roce.',
            caveat: 'Tvrzení z podkladů o přesné době obnovy receptorů se nepotvrdilo.',
          }),
        }),
      }),
      heart: Object.freeze({
        name: 'Srdce a tlak',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'První týdny',
            text: 'Při odvykání po těžkém pití bývá tep a tlak zvýšený a hrozí poruchy rytmu. Při bušení srdce, bolesti na hrudi nebo dušnosti vyhledej lékaře.',
          }),
          month1: Object.freeze({
            label: 'Kolem prvního měsíce',
            text: 'V jedné menší studii s pravidelnými pijáky bez závislosti klesl po měsíci krevní tlak. Souhrnné analýzy pokusů ukazují, že snížení pití tlak snižuje, výrazněji u těch, kdo pili hodně.',
            caveat: 'Účinek se liší člověk od člověka. Tlak je potřeba měřit.',
          }),
          months6: Object.freeze({
            label: 'Po půl roce',
            text: 'V randomizované studii u lidí s fibrilací síní, kteří pravidelně pili, se při abstinenci během šesti měsíců porucha rytmu vracela méně často než při pokračování v pití.',
            caveat: 'Týká se konkrétní skupiny (fibrilace síní, bez závislosti) a šestiměsíčního sledování.',
          }),
          year1: Object.freeze({
            label: 'Rok a déle',
            text: 'U mužů s alkoholovým oslabením srdečního svalu bylo po prvním roce abstinence popsáno zlepšení srdeční funkce. U pokročilého zjizvení se funkce nemusí plně vrátit.',
            caveat: 'Malý soubor pacientů s těžkým postižením; neplatí pro každého.',
          }),
        }),
      }),
      gut: Object.freeze({
        name: 'Střeva',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'První dny',
            text: 'U části lidí s dlouhodobě těžkým pitím bývá střevní bariéra propustnější než normálně. V jedné studii to platilo u necelé poloviny hospitalizovaných lidí se závislostí.',
            caveat: 'Pozorovací studie; propustnost nemá každý.',
          }),
          weeks3: Object.freeze({
            label: 'Kolem tří týdnů',
            text: 'Ve stejné studii se propustnost u skupiny s původně vysokou hodnotou po zhruba třech týdnech abstinence srovnala s kontrolami. U těchto lidí ale přetrvávala vyšší míra úzkosti, deprese a bažení a střevní mikrobiom se vracel jen částečně.',
            caveat: 'Mikrobiom byl analyzován jen u malé skupiny; pozorovací studie nemůže prokázat příčinu.',
          }),
          months: Object.freeze({
            label: 'Měsíce',
            text: 'Delší průběh nebyl v podkladech ověřen. Tvrzení o plné obnově střevní flóry v určitý den je třeba brát jako neověřená.',
          }),
        }),
      }),
      sleep: Object.freeze({
        name: 'Spánek',
        stages: Object.freeze({
          start: Object.freeze({
            label: 'První týdny',
            text: 'Spánek bývá po vysazení narušený: obtížné usínání, přerušovaný spánek, živé sny. U řady lidí to trvá déle, než by čekali.',
          }),
          month1: Object.freeze({
            label: 'Po prvním měsíci',
            text: 'Zlepšení bývá postupné a individuální. Tvrzení z podkladů, že se spánek za pár týdnů vrátí do normálu, se v revizi nepotvrdilo; poruchy spánku mohou trvat měsíce.',
          }),
          months3: Object.freeze({
            label: 'Měsíce',
            text: 'Měření mozkové aktivity ve spánku ukázala postupné, ale jen částečné zotavení v průběhu měsíců abstinence.',
            caveat: 'Malé studie; netýká se každého.',
          }),
          year1: Object.freeze({
            label: 'Rok a déle',
            text: 'Po dvanácti měsících abstinence se mozková aktivita ve spánku u většiny sledovaných zlepšila, ale oproti lidem bez poruchy zůstávaly rozdíly.',
            caveat: 'Malý soubor lidí s dřívější těžkou závislostí.',
          }),
        }),
      }),
    }),
  }),

  // TESTOVACÍ VERZE: pracovní znění bez lékařské revize (MRD 12.3). Chuť na alkohol (DESIGN_craving.md).
  // Aplikace neslibuje, jak dlouho chuť potrvá: jen zapisuje, jak dlouho trvala. Žádná čísla o těle,
  // žádné předpovědi, žádné hodnocení "lepší/horší". Seznam spouštěčů a hranice 60 minut čekají na revizi.
  craving: Object.freeze({
    badge: 'testovací znění',
    button: 'Mám chuť',
    entryHeading: 'Chuť na alkohol',
    entryHint: 'Jedno klepnutí zapíše, že chuť začala. Nic dalšího se po tobě nechce.',
    entryRunning: (since, minutes) => `Chuť začala ${since} a zatím trvá ${minutes} min.`,
    runningHeading: 'Ještě ti trvá chuť?',
    runningOpen: 'Otevřít chuť',
    intro: 'Zapisuju, jak dlouho chuť trvá právě tobě. Předem nic neslibuju, čísla si později přečteš ve svých záznamech.',
    heading: 'Chuť právě teď',
    elapsedLabel: 'Uplynulý čas',
    back: 'Zpět',
    log: Object.freeze({
      intro: 'Tady zapíšeš novou chuť, doplníš starší a přečteš si svoje čísla.',
      running: 'Právě ti trvá chuť.',
    }),
    startHeading: 'Chuť na alkohol',
    startText: 'Zapsat chuť můžeš kdykoli, i bez zadaného času poslední sklenice. Chuť neovlivní tvoje dny, sérii ani milníky.',
    started: (time) => `Začala ${time}.`,
    timer: (minutes, seconds) => `Trvá: ${minutes} min ${String(seconds).padStart(2, '0')} s`,
    intensityLegend: 'Jak silná je chuť teď? (nepovinné)',
    intensityNone: 'neuvádím',
    intensity: (n) => ({ 1: '1 – slabá', 2: '2', 3: '3', 4: '4', 5: '5 – velmi silná' })[n],
    tryHeading: 'Co můžeš zkusit',
    tryHint: 'Nepovinné. Nic z toho není úkol a nic nemusíš splnit.',
    tryNoAnchor: 'Malé kroky se zapíšou do hry, až zadáš čas poslední sklenice na stránce Svět. Zatím je máš jako nápady.',
    extras: Object.freeze({
      distract: 'Zaměstnat se něčím jiným',
      move: 'Pohnout se: projít se nebo se protáhnout',
    }),
    passedButton: 'Odeznělo to',
    drankButton: 'Dal/a jsem si',
    drankText: 'Zapíše se jako běžný záznam „Dal/a jsem si“. Nic se tím neubírá, dosavadní dny, záznamy i úspěchy zůstávají.',
    help: 'Potřebuju pomoc',
    helpHint: 'Otevře stránku s čísly 155 a 112 a dotazníkem rizikového dne.',
    soft: Object.freeze({
      heading: 'Trvá to dlouho',
      text: 'Chuť trvá už přes hodinu. Řekni to někomu nebo se poraď. Vydržet znamená i požádat o pomoc.',
      tell: 'Říct to někomu',
      told: 'Zapsáno jako krok péče.',
    }),
    close: Object.freeze({
      heading: 'Chuť odezněla',
      whenLegend: 'Kdy odezněla?',
      whenNow: 'Právě teď',
      whenExact: 'V jiný čas',
      exactLabel: 'Datum a čas',
      intensityLabel: 'Nejsilnější chuť (nepovinné)',
      triggersLegend: 'Co chuť spustilo? (nepovinné)',
      copingLegend: 'Co jsi zkoušel/a? (nepovinné)',
      copingNote: 'Jen zápis toho, co jsi dělal/a. Neznamená, že to způsobilo úlevu.',
      noteLabel: 'Poznámka (nepovinná)',
      save: 'Zapsat, že chuť odezněla',
      failed: 'Zápis se nepodařil.',
      errors: Object.freeze({
        invalid: 'Zadej platné datum a čas.',
        future: 'Čas nemůže být v budoucnu.',
        before_start: 'Konec nemůže být dřív, než chuť začala.',
        note: 'Poznámka může mít nejvýš 500 znaků.',
        not_running: 'Tahle chuť už je uzavřená.',
      }),
    }),
    result: Object.freeze({
      heading: 'Zapsáno',
      lasted: (minutes) => `Chuť trvala ${minutes} min.`,
      total: (n) => `Přečkaných chutí celkem: ${n}.`,
      back: 'Zpět na Tělo',
      drank: 'Zapsáno. Nic se neubírá, dosavadní dny, záznamy i úspěchy zůstávají. Zítra můžeš navázat.',
    }),
    triggers: Object.freeze({
      stress: 'Stres',
      boredom: 'Nuda',
      loneliness: 'Samota',
      social: 'Společnost nebo oslava',
      place: 'Místo nebo situace',
      tiredness: 'Únava',
      hunger: 'Hlad',
      conflict: 'Hádka nebo konflikt',
      seeing_alcohol: 'Viděl/a jsem alkohol',
      other: 'Něco jiného',
    }),
    coping: Object.freeze({
      other: 'Něco jiného',
    }),
    retro: Object.freeze({
      summary: 'Měl/a jsem chuť dřív',
      text: 'Zapíše se jako přečkaná chuť. Čas a délka jsou odhad, proto se nepočítají do statistiky délky.',
      whenLegend: 'Kdy chuť začala?',
      choices: Object.freeze({ h1: 'Před hodinou', h3: 'Před 3 hodinami', h6: 'Před 6 hodinami', exact: 'Přesný čas' }),
      exactLabel: 'Datum a čas',
      bucketLegend: 'Jak dlouho zhruba trvala?',
      buckets: Object.freeze({ le5: 'Do 5 minut', '5to15': '5 až 15 minut', '15to30': '15 až 30 minut', '30to60': '30 až 60 minut', gt60: 'Přes hodinu' }),
      save: 'Zapsat zpětně',
      saved: 'Zapsáno zpětně.',
      errors: Object.freeze({
        needChoice: 'Vyber, kdy chuť začala.',
        needBucket: 'Vyber, jak dlouho zhruba trvala.',
        invalid: 'Zadej platné datum a čas.',
        future: 'Čas nemůže být v budoucnu.',
        bucket: 'Vyber, jak dlouho zhruba trvala.',
        note: 'Poznámka může mít nejvýš 500 znaků.',
      }),
    }),
    stats: Object.freeze({
      heading: 'Moje chutě',
      empty: 'Zatím nemáš nic zapsaného.',
      note: 'Počítá se jen z toho, co sis zapsal/a. Nic z toho není předpověď ani hodnocení.',
      recent: (days, total, passed, drank) =>
        `Posledních ${days} dní: ${pluralCravings(total)}; odeznělo ${passed}${drank > 0 ? `, skončilo pitím ${drank}` : ''}.`,
      passedTotal: (n) => `Přečkaných chutí celkem: ${n}.`,
      durationsHeading: 'Jak dlouho trvaly',
      durations: (n, median, min, max) => `Z ${n} změřených chutí: typicky ${median} min, od ${min} do ${max} min.`,
      durationsLater: (n, need) => `Délku ukážu od ${need} změřených chutí. Zatím jich je ${n}.`,
      buckets: Object.freeze({ le5: 'do 5 min', '5to15': '5–15 min', '15to30': '15–30 min', '30to60': '30–60 min', gt60: 'přes 60 min' }),
      timeHeading: 'Kdy se objevují',
      timeLater: (n, need) => `Denní dobu ukážu od ${need} živě zapsaných chutí. Zatím jich je ${n}.`,
      bands: Object.freeze({ night: 'v noci (0–6 h)', morning: 'ráno (6–12 h)', afternoon: 'odpoledne (12–18 h)', evening: 'večer (18–24 h)' }),
      triggersHeading: 'Co je spustilo (podle tebe)',
      copingHeading: 'Co jsi zkoušel/a',
      copingNote: 'Jen přehled toho, co jsi dělal/a. Neznamená, že to způsobilo úlevu.',
      copingLater: (n, need) => `Přehled ukážu od ${need} přečkaných chutí s vyplněným „co jsem zkoušel/a“. Zatím jich je ${n}.`,
      weeklyHeading: 'Počet po týdnech',
      weeklyNote: 'Jen počty. Víc nebo méně zapsaných chutí neříká nic o tom, jak se ti daří.',
      week: (weeksAgo) => (weeksAgo === 0 ? 'posledních 7 dní' : `před ${weeksAgo} t.`),
      count: (n) => String(n),
    }),
    errors: Object.freeze({
      start: 'Chuť se nepodařilo zapsat.',
      load: 'Chutě se nepodařilo načíst.',
      step: 'Krok se nepodařilo uložit.',
    }),
  }),

  testBadge: 'Testovací verze',
  // The home's own objects (scene.js SCENE_ITEMS, MRD 4.6e, 4.6f): their names and the line that says what each does
  // in the home (shown by the Můj svět card, `world` below). The picture's alt text is here too. Working texts without
  // clinical review (MRD 12.3).
  scene: Object.freeze({
    stageAlt: (n, total) => (n === 0 ? 'Domov: zatím jen základní přístřešek' : `Domov: v domě je ${n} z ${total} předmětů`),
    items: Object.freeze({
      wool_blanket: Object.freeze({ name: 'Vlněná přikrývka', effect: 'Teplejší lavice u ohně' }),
      pillow: Object.freeze({ name: 'Polštář', effect: 'Pohodlnější posezení na lavici' }),
      wall_shelf: Object.freeze({ name: 'Nástěnná police', effect: 'První úložný prostor' }),
      lantern: Object.freeze({ name: 'Lucerna', effect: 'Další zdroj teplého světla' }),
      herb_pot: Object.freeze({ name: 'Květináč s bylinkou', effect: 'První živá zeleň' }),
      wooden_bed: Object.freeze({ name: 'Dřevěná postel', effect: 'Výrazná proměna místa odpočinku' }),
      firewood_basket: Object.freeze({ name: 'Koš s palivovým dřevem', effect: 'Strážce může vizuálně přikládat do ohně' }),
      ceramic_jug: Object.freeze({ name: 'Keramický džbán', effect: 'Nalévání vody do hrnku' }),
      wooden_chest: Object.freeze({ name: 'Dřevěná truhla', effect: 'Ukládání osobních věcí' }),
      wool_vest: Object.freeze({ name: 'Nová vlněná vesta', effect: 'Změna oděvu avatara' }),
      dining_table: Object.freeze({ name: 'Jídelní stůl', effect: 'Strážce se při jídle přesune ke stolu' }),
      dried_herbs: Object.freeze({ name: 'Sušené byliny na stěně', effect: 'Rozvoj středověkého interiéru' }),
      woven_rug: Object.freeze({ name: 'Tkaný koberec', effect: 'Teplejší a útulnější podlaha' }),
      writing_desk: Object.freeze({ name: 'Psací stolek', effect: 'Nové místo pro zapisování pocitů' }),
      leather_journal: Object.freeze({ name: 'Kožený deník a brk', effect: 'Animace psaní' }),
      iron_kettle: Object.freeze({ name: 'Železná konvice', effect: 'Příprava teplého nápoje' }),
      second_stool_cup: Object.freeze({ name: 'Druhá stolička a hrnek', effect: 'Symbol kontaktu s druhým člověkem' }),
      hourglass: Object.freeze({ name: 'Přesýpací hodiny', effect: 'Doprovod klidového cvičení' }),
      wool_cloak: Object.freeze({ name: 'Vlněný plášť', effect: 'Další varianta oblečení postavy' }),
      bookcase: Object.freeze({ name: 'Knihovna', effect: 'Nová činnost: klidné čtení' }),
      wooden_shutters: Object.freeze({ name: 'Dřevěné okenice', effect: 'Otevírání a zavírání podle denní doby' }),
      herb_mortar: Object.freeze({ name: 'Hmoždíř s bylinkami', effect: 'Volitelná animace přípravy bylin' }),
      pottery_shelf: Object.freeze({ name: 'Zásobní police s keramikou', effect: 'Rozmanitější předměty a vybavení' }),
      fine_coat: Object.freeze({ name: 'Kvalitnější kabátec', effect: 'Výraznější proměna Strážce' }),
      carved_figurine: Object.freeze({ name: 'Vyřezávaná dřevěná figurka', effect: 'Osobitost středověkého domova' }),
      wooden_armchair: Object.freeze({ name: 'Pohodlné dřevěné křeslo', effect: 'Nový postoj a způsob odpočinku' }),
      woven_hanging: Object.freeze({ name: 'Tkaný závěs na stěnu', effect: 'Výraznější vizuální proměna interiéru' }),
      second_plant: Object.freeze({ name: 'Druhá rostlina', effect: 'Rozvoj zeleně a živého prostředí' }),
      stone_hearth_platform: Object.freeze({ name: 'Kamenná podesta ohniště', effect: 'Proměna centrální části místnosti' }),
      iron_hearth: Object.freeze({ name: 'Nové železné ohniště', effect: 'Výrazný růst plamene a proměna útočiště' }),
    }),
  }),

  // Můj svět: the home and the collection as one (MRD 4.6g): one object for each day of the year, in zones.
  // Working texts without clinical review (MRD 12.3).
  world: Object.freeze({
    heading: 'Můj svět',
    lead: 'Svět se po dnech plní předměty, za rok jich je 365. Nic se neodebírá, ani po uklouznutí.',
    count: (n, total) => `Ve světě je ${n} z ${total} předmětů.`,
    latest: (name, effect, arrived) => `${arrived ? 'Nově přibylo' : 'Poslední přírůstek'}: ${name}.${effect ? ` ${effect}.` : ''}`,
    next: (name, days) => `Další předmět: ${name} za ${pluralDays(days)}.`,
    nextHours: (name, hours) => `Po ${hours} hodinách přibude další předmět: ${name}.`,
    complete: (total) => `Ve světě je všech ${total} předmětů.`,
    zones: Object.freeze({ house: 'Dům', library: 'Knihovna', workshop: 'Dílna', garden: 'Zahrada' }),
    zoneCount: (n, total) => `${n} z ${total}`,
    zoneNext: (name, days) => `Další předmět tady: ${name} za ${pluralDays(days)}.`,
    zoneComplete: (total) => `Všech ${total} předmětů je tady.`,
    zoneLocked: (zone, days) => `${zone}: zatím zamčeno, první předmět přibude za ${pluralDays(days)}.`,
    inPicture: 'V obrázku',
    baseHeading: 'Základ domu',
    base: Object.freeze({
      bench: 'Lavice u ohně',
      fireplace: 'Krb',
      table: 'Stůl s chlebem a miskou',
      water_stand: 'Umyvadlový stolek',
      cup: 'Hrnek na vodu',
      stool: 'Stolička u stolu',
      door_mat: 'Rohožka',
    }),
    extrasHeading: 'Vybavení domu',
    extra: (name, day) => `${name} (den ${day})`,
    notesHeading: 'Co předměty v domě dělají',
    note: 'Názvy a věty jsou pracovní znění. Značka „V obrázku“ říká, že předmět už stojí v obrázku domu. Obrázky předmětů se do zařízení ukládají postupně, jak přibývají; bez sítě jsou k vidění ty, které už uložené jsou.',
    // Detail of an object (build 25, MRD 4.6g). The descriptions are working wording without review (MRD 12.3, 12.32):
    // plain facts about the object, no effect, no claim about the body or health, no alcohol. Days 1-31 so far.
    modal: Object.freeze({
      close: 'Zavřít',
      place: (zone, group) => `${zone} • ${group}`,
      day: (day) => (day === 1 ? 'Den příchodu: 1, je tu od první chvíle.' : `Den příchodu: ${day}.`),
      inPicture: 'Je vidět v obrázku domu.',
      doesHeading: 'Co dělá v domě',
      workingNote: 'Texty jsou pracovní znění bez revize.',
    }),
    descriptions: Object.freeze({
      med_097: 'Pytel naplněný slámou, který ve středověkých domech nahrazoval matraci. Slámu bylo možné vyměnit za čerstvou.',
      med_100: 'Hrubě tkaná přikrývka z ovčí vlny patřila k běžnému vybavení domácnosti. Přehazovala se přes lůžko nebo lavici.',
      med_099: 'Plátěný povlak vycpaný peřím, slámou nebo vlnou. Patřil k lůžku, ale hodil se i na lavici.',
      med_048: 'Lžíce vyřezaná z jednoho kusu dřeva byla v domácnosti všední věc. Používala se při vaření i u stolu.',
      med_114: 'Stěny lucerny tvoří tenké destičky z rohoviny, které propouštějí světlo a chrání plamen před větrem. Svíčku v ní šlo nosit po domě i venku.',
      med_307: 'Máta je aromatická bylina, která se pěstovala v zahradách, v hrncích i na záhonech. V kuchyni se používala pro svou vůni a chuť.',
      med_186: 'Plátno ze lnu nebo konopí, které se kladlo přes slamník. Dalo se sundat a vyprat, takže se nemusela čistit celá sláma.',
      med_090: 'Pletený proutěný košík na polena a třísky. Stával u ohniště, aby bylo dřevo po ruce.',
      med_107: 'Džbán s vodou a mělká nádoba na mytí stávaly v domě na stolku nebo na polici. Voda se nosila ze studny nebo z potoka.',
      med_103: 'Dřevěná truhla s víkem, v níž se uchovávalo oblečení, plátno a drobné cennosti. Často sloužila i jako lavice.',
      med_151: 'Košile ze lněného plátna se nosila pod ostatním oblečením. Len se pěstoval, předl a tkal v domácnosti nebo v okolí.',
      med_115: 'Dřevěný stůl býval ve světnici místem, kde se jedlo, pracovalo a odkládaly věci.',
      med_137: 'Svazky bylin se věšely k sušení pod strop nebo ke zdi. Usušené se uchovávaly přes zimu a používaly se jako koření nebo pro vůni.',
      med_132: 'Tkaný koberec s geometrickým vzorem zdobil podlahu, truhlu nebo stůl. Ve světnici dodával barvu.',
      med_001: 'Pult se šikmou deskou držel pergamen nebo knihu při psaní a čtení. V klášterních skriptoriích sloužil k opisování knih.',
      med_002: 'Husí brk se zaříznutým hrotem sloužil k psaní inkoustem na pergamen. Hrot se pravidelně ořezával.',
      med_044: 'Hliněný hrnec s kulatým břichem se stavěl k ohni nebo do žhavého popela. Na trzích patřil mezi běžné zboží.',
      med_117: 'Dřevěná stolička na třech nohách stojí pevně i na nerovné podlaze. Posadil se na ni, kdo seděl u stolu nebo u ohně.',
      med_146: 'Přesýpací hodiny odměřují čas průtokem jemného písku mezi dvěma skleněnými baňkami. Používaly se v domech, kostelích i na lodích.',
      med_161: 'Plášť z husté vlny se přehazoval přes ramena a zapínal sponou. Chránil před deštěm a větrem.',
      med_014: 'Armarium je zamykatelná skříň, v níž kláštery a školy uchovávaly vzácné rukopisy.',
      med_134: 'Dřevěné okenice zavíraly okno proti větru, chladu i zvědavým pohledům. Ráno se otevíraly, aby do světnice vnikl denní svit.',
      med_042: 'V kamenném hmoždíři se tloukla koření, sůl a sušené bylinky. Tlouček drtí zrnka o stěnu nádoby.',
      med_046: 'Miska vydlabaná nebo soustružená z jednoho kusu dřeva. U stolu se z ní jedlo, v kuchyni se v ní mísilo.',
      med_152: 'Tunika je jednoduchý svrchní oděv z vlny nebo lnu, který sahal po kolena nebo níž. Přepásávala se opaskem.',
      med_120: 'Koník na kolečkách vyřezaný ze dřeva patří k nejstarším dětským hračkám. Dřevo bylo po ruce a dalo se snadno opracovat.',
      med_118: 'Křeslo s opěradlem a područkami bývalo vzácnější než lavice nebo stolička. Sedával v něm hospodář u ohně nebo u stolu.',
      med_131: 'Tkaný gobelín se věšel na zeď, aby zakryl holou stěnu a dodal místnosti barvu. Obrazy na něm vyprávěly o lovu, zahradách i legendách.',
      med_308: 'Meduňka je bylina s lístky, které voní po citronu. Pěstovala se v zahradách, v hrncích i na záhonech.',
      med_088: 'Dlouhé železné kleště slouží k uchopení žhavého uhlí nebo polen. Držely se u ohniště, aby se dalo přikládat bez doteku plamene.',
      med_031: 'Otevřené ohniště uprostřed nebo u zdi bylo srdcem světnice: vařilo se na něm a svítilo se jím. Kouř odcházel střechou nebo komínem.',
    }),
    groups: Object.freeze({
      library: 'Psací kout a knihovna',
      hearth: 'Kuchyň a ohniště',
      living: 'Světnice a ložnice',
      textile: 'Šatna a textilní kout',
      workshop: 'Dílna a hospodářství',
      garden: 'Zahrada a dvůr',
      community: 'Kabinet a obec',
    }),
  }),

  disclaimer: Object.freeze({
    heading: 'Důležité upozornění',
    badge: 'Testovací verze',
    testNote:
      'Toto znění je pracovní návrh pro testování. Neprošlo lékařskou ani právní revizí a před veřejným vydáním bude nahrazeno.',
    points: Object.freeze([
      'Ember Pledge je pomůcka pro vlastní záznamy a motivaci. Není zdravotnický prostředek, nestanovuje diagnózu a nenahrazuje lékaře ani odbornou péči.',
      'Po dlouhodobém intenzivním pití může být náhlé vysazení alkoholu zdravotně nebezpečné. Než přestaneš, poraď se s lékařem nebo jiným zdravotníkem.',
      'Při silném třesu, zmatenosti, halucinacích, křečích, rychlém bušení srdce nebo jiných závažných potížích volej záchrannou službu: 155 nebo 112.',
      'Virtuální bar a částky jsou orientační motivace. Nejsou záznamem skutečné spotřeby ani ověřenou úsporou.',
      'Milníky jsou osobní záznam dnů, které sis sám/sama potvrdil/a. Nejsou měřítkem zdravotního zotavení.',
      'Aplikace nikdy neposuzuje, zda smíš řídit nebo vykonávat jinou činnost, u které jde o bezpečnost.',
      'Data zůstávají jen v tomto zařízení, nejsou šifrovaná a prohlížeč je může smazat. Jedinou zálohou je export; soubor exportu může obsahovat citlivé údaje.',
    ]),
    accept: 'Beru na vědomí',
    acceptedAt: (when) => `Upozornění potvrzeno: ${when}.`,
    notAccepted: 'Upozornění zatím nebylo potvrzeno. Aplikaci můžeš používat i bez potvrzení.',
    saved: 'Potvrzení je uloženo.',
    failed: 'Potvrzení se nepodařilo uložit.',
    settingsHeading: 'Upozornění',
  }),

  profile: Object.freeze({
    heading: 'Profil',
    head: Object.freeze({ noName: 'Zatím bez jména', world: 'Svět', mode: 'Medieval' }),
    sectionNames: Object.freeze({ personal: 'Osobní údaje', goals: 'Cíle abstinence', history: 'Historie pití', health: 'Zdravotní údaje' }),
    intro:
      'Všechny údaje jsou nepovinné a zůstávají jen v tomto zařízení. Check-in, bar i milníky fungují i bez profilu. Prázdné pole znamená „neuvedeno“.',
    avatar: 'Jméno avatara',
    age: 'Věk (roky)',
    sex: 'Pohlaví (vlastní označení)',
    sexOptions: Object.freeze({
      '': 'Neuvedeno',
      female: 'Žena',
      male: 'Muž',
      intersex: 'Interpohlavní',
      other: 'Jiné',
      prefer_not_to_say: 'Nechci uvést',
    }),
    weight: (unit) => `Hmotnost (${unit})`,
    height: (unit) => `Výška (${unit})`,
    unitsIntro: 'Platí pro hmotnost, výšku a objem nápojů v profilu a ve Virtuální úspoře. Přepočet se projeví hned. Údaje se vždy ukládají v kg, cm a ml (export je stejný v obou volbách); množství alkoholu se počítá v gramech.',
    unitsLegend: 'Soustava jednotek',
    unitOptions: Object.freeze({
      metric: 'Metrické (kg, cm, ml)',
      imperial: 'Imperiální (lb, in, US fl oz)',
    }),
    unitsSaved: 'Jednotky uloženy, hodnoty jsou přepočtené.',
    unitNames: Object.freeze({ metric: 'Metrické', imperial: 'Imperiální' }),
    currencyLabel: 'Měna',
    currencySaved: 'Měna uložena.',
    currencyNote: 'Měna mění jen označení částek ve Virtuální úspoře a u cen nápojů. Částky se nepřepočítávají.',
    unitsRounding: 'V imperiálních jednotkách se hodnoty zobrazují zaokrouhlené na 0,1; uložená hodnota se nezmění, dokud pole neupravíte.',
    goalsHint: 'Například 5 dní týdně nebo 20 dní měsíčně. Jde o tvůj vlastní cíl, aplikace ho nehodnotí.',
    goalValue: 'Počet dnů',
    goalPeriod: 'Za období',
    periodOptions: Object.freeze({ week: 'týden', month: 'měsíc' }),
    addGoal: 'Přidat cíl',
    historyHint: 'Nepovinné. Slouží jako tvůj vlastní odhad obvyklého pití, nejde o zdravotní hodnocení.',
    drinkType: 'Druh nápoje',
    drinkTypes: Object.freeze({
      beer: 'Pivo', wine: 'Víno', spirit: 'Destilát', cider: 'Cider', cocktail: 'Koktejl', other: 'Jiné',
    }),
    abv: 'Alkohol (% obj.)',
    volume: (unit) => `Objem porce (${unit})`,
    price: 'Cena porce',
    frequency: 'Porcí týdně',
    addHistory: 'Přidat nápoj',
    removeRow: 'Odebrat',
    healthHint: 'Aplikace je nevyhodnocuje a nedělá z nich žádný závěr. Vyplň je jen tehdy, když chceš.',
    liver: 'Onemocnění jater',
    diabetes: 'Cukrovka',
    smoking: 'Kouření',
    triOptions: Object.freeze({ '': 'Neuvedeno', yes: 'Ano', no: 'Ne' }),
    sleep: 'Poznámka ke spánku',
    medications: 'Léky (oddělené čárkou)',
    otherHealth: 'Jiná poznámka',
    save: 'Uložit profil',
    saved: 'Profil je uložen.',
    failed: 'Profil se nepodařilo uložit. Zkontroluj zadané hodnoty; neúplný řádek nápoje nelze uložit.',
    failedSection: (name) => `Profil se nepodařilo uložit. Zkontroluj zadané hodnoty v oddílu „${name}“.`,
    clearStart: 'Odstranit osobní údaje z profilu…',
    clearConfirm: 'Odstranit z profilu avatar, údaje, cíle i zdravotní poznámky? Check-iny, bar a nastavení zůstanou.',
    clearAction: 'Odstranit údaje',
    cleared: 'Osobní údaje byly z profilu odstraněny.',
  }),

  // TESTOVACÍ ZNĚNÍ dotazníku: otázky a pravidla nejsou klinicky revidované (MRD 12.3).
  risk: Object.freeze({
    heading: 'Dotazník rizikového dne',
    badge: 'Testovací verze',
    intro:
      'Krátký dotazník o tom, jak se cítíš. Je orientační: nestanovuje diagnózu, nenahrazuje vyšetření ani radu lékaře a odpověď „ne“ nevylučuje potřebu péče. Vyplnění je dobrovolné a odpovědi zůstávají jen v tomto zařízení.',
    testNote: 'Otázky i pravidla doporučení jsou pracovní návrh pro testování a neprošly lékařskou revizí.',
    emergency:
      'Při křečích, halucinacích, zmatenosti, silné bolesti na hrudi nebo jiných závažných potížích nečekej na dotazník a volej záchrannou službu: 155 nebo 112.',
    groups: Object.freeze({
      urgent: 'Závažné potíže',
      symptom: 'Další příznaky',
      context: 'Okolnosti',
    }),
    answers: Object.freeze({ yes: 'Ano', no: 'Ne', unknown: 'Nevím' }),
    questions: Object.freeze({
      seizure: 'Měl/a jsi křeče nebo záchvat (ztráta vědomí, třes celého těla)?',
      hallucinations: 'Vidíš, slyšíš nebo cítíš věci, které tam podle ostatních nejsou?',
      confusion: 'Jsi zmatený/á: nevíš, kde jsi nebo jaký je den, nebo ti ostatní nerozumí?',
      chest: 'Máš silnou bolest na hrudi, silnou dušnost nebo hrozí, že omdlíš?',
      vomit_blood: 'Zvracíš krev nebo máš černou, dehtovitou stolici?',
      self_harm: 'Napadá tě, že si ublížíš nebo že už nechceš žít?',
      tremor: 'Máš výrazný třes rukou nebo těla?',
      sweating: 'Silně se potíš, máš zimnici nebo horečku?',
      heartbeat: 'Máš rychlý nebo nepravidelný tep či bušení srdce?',
      nausea: 'Je ti silně zle, zvracíš nebo nedokážeš udržet tekutiny?',
      anxiety: 'Cítíš silnou úzkost nebo neklid, nebo vůbec nemůžeš spát?',
      sensory: 'Je pro tebe nesnesitelné světlo nebo zvuk, nebo máš pocit brnění či svědění kůže?',
      headache: 'Máš silnou bolest hlavy?',
      heavy_daily: 'Pil/a jsi před přerušením pravidelně každý den nebo ve velkém množství?',
      past_complications: 'Měl/a jsi někdy při vysazení alkoholu záchvat, delirium nebo jinou těžkou komplikaci?',
      support_available: 'Je teď poblíž někdo, kdo ti může pomoci nebo zavolat pomoc?',
    }),
    submit: 'Zobrazit doporučení',
    missing: 'Odpověz prosím na všechny otázky. „Nevím“ je také odpověď.',
    saved: 'Dotazník je uložen.',
    failed: 'Dotazník se nepodařilo uložit.',
    resultHeading: 'Orientační doporučení',
    result: Object.freeze({
      urgent:
        'Podle tvých odpovědí jde o možné závažné potíže. Nečekej a zavolej záchrannou službu: 155 nebo 112. Nezůstávej sám/sama a nikam nejezdi sám/sama.',
      contact:
        'Některé odpovědi mohou souviset s potížemi, které je dobré rychle probrat s lékařem. Doporučujeme kontaktovat lékaře ještě dnes (praktického lékaře, ambulanci nebo lékařskou pohotovost). Pokud se potíže zhorší, volej 155 nebo 112.',
      advice:
        'Podle tvých odpovědí je vhodné vysazení alkoholu probrat s lékařem nebo jiným zdravotníkem, ideálně dřív, než se objeví potíže. Po dlouhodobém pití může být náhlé vysazení nebezpečné.',
      none:
        'Podle tvých odpovědí teď neoznačuješ žádný z uvedených příznaků ani rizikových okolností. To nevylučuje potřebu péče: pokud se cokoli zhorší nebo máš obavy, kontaktuj lékaře. V prvních dnech po vysazení se stav může změnit rychle.',
    }),
    selfHarm:
      'Myšlenky na sebepoškození ber vážně: zavolej 112 nebo Linku první psychické pomoci 116 123 a buď s někým, komu věříš.',
    noSupport: 'Zkus, aby u tebe byl někdo blízký nebo ti byl alespoň k dispozici telefonicky.',
    noSupportNone: 'Je dobré mít po ruce někoho, komu můžeš zavolat.',
    disclaimer:
      'Orientační informace, ne diagnóza ani lékařská rada; negativní výsledek nevylučuje potřebu péče. Testovací znění bez lékařské revize.',
    historyHeading: 'Dřívější dotazníky',
    historyEmpty: 'Zatím žádný dotazník.',
    historyRow: (when, recommended) =>
      `${when}: ${recommended ? 'bylo doporučeno kontaktovat lékaře' : 'bez doporučení kontaktovat lékaře'}`,
    again: 'Vyplnit znovu',
    remove: 'Smazat',
    removeConfirm: 'Opravdu smazat?',
    removeCancel: 'Ponechat',
    removed: 'Záznam dotazníku byl smazán.',
    card: Object.freeze({
      heading: 'Cítíš se po vysazení špatně?',
      text: 'Krátký orientační dotazník ti pomůže zvážit, zda kontaktovat lékaře.',
      promptText:
        'V prvních dnech po vysazení alkoholu bývají potíže častější a mohou být závažné. Dotazník ti pomůže zvážit, zda kontaktovat lékaře.',
      link: 'Vyplnit dotazník',
    }),
    warnings: Object.freeze({
      heading: 'Upozornění v rizikových dnech',
      intro: 'Informační připomenutí dotazníku v prvních třech dnech série. Ve výchozím stavu je vypnuté.',
      enabled: 'Zapnout informační upozornění',
      riskDay: 'Nabízet dotazník v prvních třech dnech série',
      streak: 'Informovat o dosažení zvolených hranic série',
      thresholds: 'Hranice série ve dnech (oddělené čárkou)',
      thresholdsSave: 'Uložit hranice',
      thresholdsInvalid: 'Hranice zadej jako celá čísla dnů, například 7, 30, 100.',
      saved: 'Nastavení upozornění je uloženo.',
    }),
  }),

  footer:
    'Ember Pledge je podpůrný nástroj. Není lékařskou radou ani diagnózou a nenahrazuje odbornou péči.',

  update: Object.freeze({
    message: 'Je dostupná nová verze aplikace.',
    action: 'Aktualizovat',
  }),

  errors: Object.freeze({
    storage:
      'Lokální úložiště se nepodařilo otevřít. Aplikace v tomto stavu nemůže ukládat data.',
  }),
});
