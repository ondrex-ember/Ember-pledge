# Datové schéma lokální aplikace

Všechna data zůstávají v zařízení; tato sada neurčuje cloud, účet ani synchronizační protokol. JSON používá anglické názvy polí a identifikátorů, uživatelské popisy schémat jsou česky.

## Entity

- `profile.schema.json` – volitelný profil, historie užívání, cíle abstinence, uživatelsky zadané zdravotní faktory, nastavení a souhlas s časem přijetí disclaimeru.
- `records.schema.json` – denní check-iny, dotazníky rizikového dne s informačním výstupem doporučení lékaře, události relapsu a odemčené achievementy. Nejde o lékařskou radu ani diagnózu.
- `bar.schema.json` – definice nápojů a virtuální záznamy. `grams_alcohol_virtual = count × volume_ml × abv_percent / 100 × 0.789`; `money_saved = count × price`. Jde o odvozené, orientační hodnoty, nikoli měření skutečné konzumace či ověřené úspory.
- `export.schema.json` – verzovaná obálka zálohy/importu s profilem, záznamy, barem a kontrolou SHA-256. Kontrolní součet SHA-256 se počítá nad RFC 8785 (JCS) kanonickým JSON po vynechání položky `checksum`; jde o kontrolu integrity, nikoli podpis ani ověření původu.
- `sample_export.json` – fiktivní demonstrační export; není skutečnými osobními údaji.

## Návrh IndexedDB

Doporučená databáze `abstinence-local`, verze databáze spravovaná odděleně od verze exportu. Object stores:

| Store | Key | Obsah |
|---|---|---|
| `profile` | klíč `current` (explicitní klíč při `put`) | Jeden profil dle `profile.schema.json`. |
| `daily_checkins` | `id` | Denní check-in; `date` musí být **unikátní** index (jeden check-in na den, MRD FR-03). |
| `risk_day_questionnaires` | `id` | Záznamy dotazníků rizikového dne. |
| `relapse_events` | `id` | Záznamy relapsů. |
| `achievements_unlocked` | `id` (výchozí návrh, k potvrzení: MRD 12.9) | Identifikátor achievementu a čas odemčení; složený klíč `[id, unlocked_at]` by dovolil opakované odemykání téhož achievementu. |
| `bar_drinks` | `id` | Vlastní definice nápojů. |
| `bar_consumption_log` | `id` | Virtuální historie; `drink_id` indexovat pro vazbu na definici nápoje. |
| `metadata` | `key` | Volitelná lokální metadata aplikace a verze migrace; nepatří do profilu. |

Více-store zápisy při importu provádět v jedné IndexedDB transakci. Kontrolovat jedinečnost ID, vazbu `drink_id`, verzi a checksum. Export skládat do obálky uvedené ve schématu.

## Android / Room

Mapujte stores na samostatné `@Entity` třídy: `ProfileEntity` (stálý klíč `current`), `DailyCheckinEntity`, `RiskDayQuestionnaireEntity`, `RelapseEventEntity`, `AchievementEntity`, `BarDrinkEntity`, `BarConsumptionEntity` a případně `MetadataEntity`. Vnořené seznamy (`drinking_history`, odpovědi, příznaky, cíle) ukládejte přes TypeConverter do JSON nebo normalizovaných tabulek; zachovejte ID, datum/čas, enum hodnoty a null jako „neuvedeno“. `drink_id` může být cizí klíč na `BarDrinkEntity`. Exportní obálku sestavujte z Room entit, nepovažujte ji za samostatnou databázovou entitu.

## Verze a migrace

`schema_version` exportu je semver `major.minor.patch` a nezávisí na verzi IndexedDB/Room databáze ani aplikace. Před importem ověřte schéma a checksum; starší export migrujte explicitní, testovanou migrací. Kompatibilní přidání volitelných polí lze vydat jako minor, opravy bez změny datového kontraktu jako patch; nekompatibilní změna struktury nebo významu vyžaduje major. Nikdy nepřepisujte původní zálohu; import dokončete atomicky a při chybě obnovte původní lokální data.


## Změna 1.1.0 (schéma exportu)

- `profile.settings.currency` (volitelné, ISO 4217, např. `CZK`). Pokud chybí, aplikace použije CZK.
- Exporty verze 1.0.0 se nadále importují beze změny; aplikace vytváří exporty verze 1.1.0.
- `achievements_unlocked` má klíč `id`; ID milníků jsou `days-N` (N-tý potvrzený den) a `month-N` (N kalendářních měsíců od prvního potvrzeného dne).


## Změna 1.2.0 (schéma exportu)

- `risk_day_questionnaires[].questionnaire_version` (volitelné, neprázdný řetězec): verze znění a pravidel dotazníku, podle kterých byl záznam vytvořen. Testovací znění má `test-1`. Starší záznamy pole nemají.
- Exporty verzí 1.0.0 a 1.1.0 se nadále importují beze změny; aplikace od 1.5.0 vytváří exporty verze 1.5.0 (viz níže). Exporty 1.2.0 až 1.4.0 se importují také.

## Změna 1.3.0 (schéma exportu)

- `profile.abstinence_started_at` (volitelné, RFC 3339 date-time): čas poslední sklenice zadaný uživatelem; kotva hodinového průběhu v záložce Tělo. Kotva je pozdější z tohoto času a nejnovějšího `relapse_events[].occurred_at`.
- `records.body_moments` (volitelná kolekce): zápisy „pocit“ s `id`, `occurred_at`, volitelně `mood` (1–5 nebo null), `symptoms` (`name`, `severity` 1–5) a `notes`. V importu starším než 1.3.0 chybí a bere se jako prázdná.
- Exporty verzí 1.0.0 až 1.2.0 se nadále importují beze změny. Novější minor, než aplikace zná (od 1.5.0 např. 1.6.0), a jiný major se odmítají.
- IndexedDB `abstinence-local` má od této verze verzi 2 (přibylo úložiště `body_moments`); data starší databáze zůstávají při otevření zachována.

## Změna 1.4.0 (schéma exportu)

- `relapse_events[].drinks` (volitelné pole): skutečně vypité nápoje při události relapsu (ne virtuální bar). Položka má `name` (povinný) a `count` (> 0, povinný), volitelně `drink_id` (odkaz na katalog baru), `volume_ml` a `abv_percent`. U nápoje z katalogu se hodnoty ukládají jako kopie, takže úprava katalogu historii nemění.
- `records.care_actions` (volitelná kolekce): splněné kroky péče herní vrstvy (strážce ohně, MRD 4.6c). Položka má `id`, `need` (jedna z `water`, `food`, `breath`, `rest`, `connection`) a `occurred_at` (RFC 3339, smí mít zlomek sekundy, nikdy v budoucnu). Žádné body ani hodnocení: hra se z těchto záznamů a z kotvy odvozuje zpětně, proto se exportují. V importu starším než 1.4.0 chybí a bere se jako prázdná.
- `profile.abstinence_started_at` znamená „poslední sklenice, nebo začátek nové série“ (tlačítko „Začít novou sérii“); datový tvar se nemění.
- Obojí jsou kompatibilní přidání volitelných polí, tedy minor verze (schváleno vlastníkem, MRD 12.25 e). Exporty 1.0.0 až 1.3.0 se nadále importují beze změny. Starší aplikace se schématem 1.3.0 by export 1.4.0 odmítla.
- IndexedDB `abstinence-local` má od této verze verzi 3 (přibylo úložiště `care_actions` s indexem `occurred_at`; existující data zůstávají, migrace je testována z verze 1 i 2).
- Android / Room: `CareActionEntity` (`id`, `need` jako enum, `occurred_at`).

## Změna 1.5.0 (schéma exportu)

- `records.craving_episodes` (volitelná kolekce): zaznamenané chutí na alkohol (MRD 4.6d). Položka má povinné `id`, `started_at` (RFC 3339, nikdy v budoucnu) a `source` (`live` = zapsáno za chodu, `retro` = zpětně). Volitelně `ended_at` (jen uzavřený živý zápis, ne před začátkem), `outcome` (`passed` = odeznělo, `drank` = uživatel si dal, `unknown` = zápis zůstal 12 hodin bez odpovědi; chybí-li, chuť zatím trvá), `duration_bucket` (jen `retro`: `le5`, `5to15`, `15to30`, `30to60`, `gt60`), `peak_intensity` (1–5, platí nejvyšší zadaná), `triggers[]` (`stress`, `boredom`, `loneliness`, `social`, `place`, `tiredness`, `hunger`, `conflict`, `seeing_alcohol`, `other`), `coping[]` (`water`, `food`, `breath`, `rest`, `connection`, `distract`, `move`, `other`), `note` (1 až 500 znaků) a `relapse_event_id` (jen u `drank`; záznam relapsu zůstává jediným zdrojem pravdy). **Délka se neukládá**, odvozuje se z `started_at` a `ended_at`.
- Tvar, který schéma nevyjádří, kontroluje import jako integritu (`ExportError` s kódem `integrity`): konec před začátkem, zpětný zápis bez pásma délky nebo s koncem, živý zápis s pásmem délky, `ended_at` bez `outcome` passed/drank a naopak, `relapse_event_id` mimo `drank`. Odkaz na relaps se při importu nekontroluje (relaps jde smazat, chuť zůstane).
- Chuť nemění check-iny, sérii ani milníky. V importu starším než 1.5.0 kolekce chybí a bere se jako prázdná. Exporty 1.0.0 až 1.4.0 se nadále importují beze změny; starší aplikace se schématem 1.4.0 by export 1.5.0 odmítla.
- IndexedDB `abstinence-local` má od této verze verzi 4 (přibylo úložiště `craving_episodes` s indexem `started_at`; existující data zůstávají, migrace je testována z verze 1, 2 i 3).
- Android / Room: `CravingEpisodeEntity` (`id`, `started_at`, `ended_at?`, `outcome?` jako enum, `source` jako enum, `duration_bucket?`, `peak_intensity?`, `triggers` a `coping` jako seznamy enumů, `note?`, `relapse_event_id?`).

## Poznámky k jednotkám a vrstvě Tělo

- Data se ukládají vždy v kg, cm a ml. Volba `unit_preference` (`metric` / `imperial`) ovlivňuje jen zobrazení a zadání (`src/domain/units.js`); export proto na jednotkách nezávisí.
- Vrstva Tělo (`src/domain/body.js`, hodinový režim `src/domain/body-hours.js`) ukládá jen volitelné zápisy `body_moments` a čas `abstinence_started_at`; kapitoly a odpočet se vždy odvozují z času. Mise se ukládají jen lokálně (`metadata`) a neexportují se. Fáze systémů se počítají z check-inů a relapsů, úroveň avataru z odemčených milníků (`achievements_unlocked`); `tau` a `Rmax` z `model_constants.json` se nepoužívají.
- Revize `timeline.json`: `timeline_review.json` (validace `timeline_review.schema.json`) je překryv po záznamech `id`; aplikace ho nečte.
