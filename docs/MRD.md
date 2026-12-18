# MRD — aplikace pro podporu abstinence

**Typ dokumentu:** Market / Module Requirements Document  
**Verze:** 0.1 (návrh pro implementaci; změny této revize viz Příloha A, číslo verze nezměněno)  
**Stav buildu:** aplikace 0.5.0 (rozpracováno), build 24; číslování viz 6.3, záznam změn viz Příloha A  
**Jazyk produktu:** čeština jako první jazyk  
**Stav:** připraveno k technickému rozpracování; klinické a některé metodické body zůstávají neověřené  
**Název produktu:** Ember Pledge (rozhodnuto, dříve pracovně „Pledge“; 12.5)

> Tento dokument stanovuje produktové a modulové požadavky pro lokální aplikaci. Není klinickým protokolem. Výpočty, upozornění a doporučení aplikace nesmějí být vydávány za diagnózu, zdravotní radu, detoxikační plán ani potvrzení způsobilosti k řízení či jiné činnosti.

## 1. Cíl, vize a rozsah

### 1.1 Cíl produktu

Vytvořit jednoduchou, neodsuzující aplikaci, která člověku pomáhá zaznamenávat vlastní abstinenci od alkoholu, sledovat osobní průběh a motivovat ho lehkými herními prvky. Uživatelská data a výpočty zůstávají v zařízení. Aplikace je podpůrný nástroj, nenahrazuje odbornou péči.

### 1.2 Produktová vize

Uživatel si zvolí jméno avatara, nastaví si osobní profil a cíle, každý den může potvrdit, jak se mu dařilo, a průběžně vidí záznamy, milníky a virtuální bar. Bar znázorňuje příležitosti, které uživatel virtuálně nevyužil, a z nich odvozenou orientační hodnotu alkoholu a finanční úspory. Zobrazení musí být podporující, nikoli soutěživé nebo zahanbující.

### 1.3 Rozsah první fáze

**V první fázi (PWA):**
- profil a nastavení;
- denní abstinenční check-in a přehled historie;
- počítadlo abstinence a jeden ze dvou uživatelsky volitelných režimů relapsu;
- odměny / achievementy za definované milníky;
- virtuální bar a orientační přepočet virtuálního alkoholu a úspor;
- informační upozornění, včetně dotazníku rizikového dne až po klinickém posouzení jeho otázek a pravidel;
- výpočtové jádro se známými a testovanými rovnicemi, kde je pro produktový zážitek relevantní;
- export, import a lokální záloha dat podle existujících exportních schémat.

**Není součástí fáze 1:** účty, cloud, synchronizace, sociální funkce, reklama, diagnostika, automatické hodnocení závislosti, klinické vedení odvykání, evidence skutečné konzumace ve virtuálním baru (skutečná konzumace se zapisuje jen jako součást události relapsu, 4.2a) a tvrzení o konkrétní rychlosti orgánové nebo dopaminové obnovy. Nové samostatné moduly (například zdravé jídlo, vitaminy, sportovní bonusy) jsou rozšířením po MVP, nikoli podmínkou vydání.

### 1.4 Produktové principy

1. **Lokální první:** žádné síťové předávání osobních údajů ani účet v první fázi.
2. **Uživatel má kontrolu:** vstupní zdravotní a osobní údaje jsou dobrovolné; lze je změnit a odstranit.
3. **Bezpečnost před gamifikací:** aplikace neslibuje bezpečný průběh abstinence a nezlehčuje možný akutní odvykací stav.
4. **Transparentní nejistota:** neověřené zdroje, odhady a chybějící parametry označit; nevyplňovat mezery smyšlenými čísly.
5. **Bez trestání:** relaps není důvod k odebrání dříve získaných achievementů ani k moralizování.
6. **Sdílené výpočtové chování:** JavaScript a následná Kotlin implementace shodně dodržují specifikaci jádra a společné testovací případy.

## 2. Cíloví uživatelé a persony

### Persona A — „Chci si udržet denní rytmus“
Uživatel, který chce jednoduchý každodenní check-in, přehled série a nenáročnou připomínku vlastního cíle. Potřebuje rychlé použití, soukromí a povzbudivý tón. Nemusí vyplňovat zdravotní profil.

### Persona B — „Chci vidět vlastní motivaci“
Uživatel, kterého motivují milníky, pojmenovaný avatar a vizuální přehled pokroku. Potřebuje volitelné cíle a odměny, které nepředstavují zdravotní prognózu a netrestají případné přerušení abstinence.

### Persona C — „Chci si vést osobní záznamy“
Uživatel, který chce zaznamenat náladu, zvolené příznaky, poznámky a podle vlastního rozhodnutí i zadané profilové údaje. Očekává srozumitelné vysvětlení lokálního ukládání, možnost exportu a možnost údaje neuvést.

### Persona D — „Chci bezpečně vědět, kdy vyhledat pomoc“
Uživatel, který v rizikovém období potřebuje jasné, nepřehnané informační upozornění a doporučení kontaktovat zdravotníka. Dotazník nesmí působit jako náhrada vyšetření nebo jako záruka, že je bezpečné zůstat bez péče.

## 3. Funkční požadavky

Priority: **P0** = nezbytné pro MVP / bezpečné vydání; **P1** = důležité rozšíření MVP; **P2** = pozdější rozšíření. Každý požadavek je ověřitelný akceptačním testem.

| ID | Priorita | Požadavek |
|---|---|---|
| FR-01 | P0 | Aplikace umožní založit a upravit místní profil, případně pokračovat bez profilu. Jméno avatara je volitelné; uživatelská data nejsou podmínkou check-inu. |
| FR-02 | P0 | Profil může obsahovat volitelný věk, uživatelské označení pohlaví, výšku, hmotnost, historii typů a obvyklého množství nápojů, abstinenční cíle, dobrovolné zdravotní faktory a nastavení. Rozsahy validovat podle `profile.schema.json`. |
| FR-03 | P0 | Uživatel může vytvořit jeden denní check-in s datem, informací o dni bez alkoholu, volitelnou náladou 1–5, volitelnými příznaky a jejich subjektivní závažností 1–5 a nepovinnou poznámkou. Jedna lokální událost na kalendářní den; úprava již uloženého dne nesmí vytvořit duplicitní záznam. Jedinečnost data vynutí unikátní index `date` v úložišti, nikoli jen UI. |
| FR-04 | P0 | Přehled zobrazí aktuální sérii podle výslovně potvrzených check-inů a historii. Neukázaný den se nikdy nepovažuje za potvrzenou abstinenci. Pravidlo výpočtu série a změny časového pásma musí být jednoznačně testované; aplikace nesmí vyžadovat datum zahájení cíle, které není součástí aktuálního schématu. |
| FR-05 | P0 | Uživatel může v nastavení přepínat mezi režimy `reset_streak` a `log_lapse`. V obou režimech se relaps zaznamená jako samostatná událost; historie a již odemčené achievementy zůstávají zachovány. |
| FR-06 | P0 | Režim `reset_streak` po uložené události relapsu ukončí aktuální sérii podle stanoveného pravidla. Režim `log_lapse` zapíše událost, ale automaticky nemaže ani neresetuje historii série. Série se počítá z uživatelských check-inů; chybějící check-in se nepovažuje za potvrzenou abstinenci. Rozdíl se předem srozumitelně vysvětlí. |
| FR-07 | P0 | Uživatel může v nastavení uloženém v profilu zapnout/vypnout upozornění jako celek, zvlášť upozornění ke streaku a rizikovému dni a upravit prahové dny. Upozornění jsou pouze informační; nepoužívají nátlak, odměňovací penalizaci ani tvrzení o zdravotním stavu. |
| FR-08 | P0* | V rizikovém dni může uživatel vyplnit stručný dotazník o tom, jak se cítí a které příznaky má. Aplikace uloží odpovědi a zobrazí předem klinicky posouzené doporučení obrátit se na lékaře / příslušnou pomoc podle odpovědí. Obsah otázek, prahování, naléhavost a přesné texty vyžadují lékařskou/adiktologickou revizi před veřejným vydáním. Rozhodnutí vlastníka: testovací sestavení obsahuje dotazník i s vyhodnocením (4.4a), výslovně označené jako testovací a orientační. Pro veřejné vydání platí původní podmínka: bez revize lze vydat pouze nevyhodnocující záznam pocitů a obecné bezpečnostní sdělení. |
| FR-09 | P0 | Dotazník a výstupy výslovně sdělí, že nejsou diagnózou ani lékařskou radou a negativní výsledek nevylučuje potřebu péče. Aplikace nesmí prezentovat dotazník jako detoxikační plán. |
| FR-10 | P0 | Aplikace nabídne virtuální bar, vlastní definici nápoje a záznam počtu virtuálně „neobjednaných“ porcí. Každý záznam jasně označí jako virtuální motivaci, nikoli jako evidenci skutečně vypitého alkoholu. |
| FR-11 | P0 | Bar vypočítá `grams_alcohol_virtual = count × volume_ml × abv_percent / 100 × 0.789` a orientační `money_saved = count × price`. Zobrazí předpoklady, měnu a sdělení, že částka není ověřenou skutečnou úsporou ani odhad skutečné konzumace. |
| FR-12 | P0 | Achievementy se odemykají deterministicky podle deklarovaných kritérií (např. lokální dny s check-inem bez alkoholu nebo splnění vlastního cíle). Kritéria jsou viditelná; achievement se nepředstavuje jako biologické či klinické zotavení. |
| FR-13 | P0 | Aplikace uchovává odemčené achievementy i po události relapsu. Texty a vizuální stav jsou laskavé; uživatel může navázat bez „ztráty“ historie. |
| FR-14 | P0 | Uživatel může data exportovat a importovat jako verzovanou obálku odpovídající `export.schema.json`; před změnou dat ověřit schéma a SHA-256 dle JCS. Import musí být validován a atomický (jedna IndexedDB transakce přes všechny stores); neúspěšný import ponechá stávající data nedotčená. |
| FR-15 | P0 | Uživatel může smazat všechna lokální data a před nevratným smazáním dostane jasné potvrzení. Export je volitelný a výslovně iniciovaný uživatelem. |
| FR-16 | P0 | Výpočtové jádro poskytne jen specifikované deterministické výpočty z `core.mjs`, se stejnou validací a jednotkami; rozhraní nesmí používat odhad jako potvrzení bezpečnosti nebo schopnosti řídit. |
| FR-17 | P1 | Záznamy lze prohlížet v přehledu/kalendáři s filtrem na dny, poznámky, náladu a příznaky. Zobrazení nevyvozuje klinický závěr z nálady nebo příznaků. |
| FR-18 | P1 | Aplikace může nabídnout osobní, uživatelem nastavitelný rozpočet nebo hodnotu porce pro motivaci virtuálního baru; přednastavená měna a výchozí ceny nesmějí být prezentovány jako osobní realita. |
| FR-19 | P2 | Architektura umožní přidat moduly zdravého jídla, vitaminů a sportovních bonusů. Jakýkoli zdravotní nebo biologický přínos těchto modulů musí být nejprve samostatně specifikován a doložen; MVP tyto moduly neimplementuje. |
| FR-20 | P0 | Všechna uživatelská sdělení, upozornění a rozhodovací stavy musí být čitelné v češtině. Výpočtové identifikátory a uložená pole zůstávají stabilní podle schémat, nikoli závislé na přeloženém textu. |

\* FR-08 je P0 pouze pro finální vydání dotazníku po klinické revizi; bez revize je P0 pouze bezpečné nevyhodnocující zobrazení a záznam.

## 4. Moduly a herní mechaniky

### 4.1 Profil a avatar

- Avatar má uživatelem zvolené zobrazované jméno; grafická podoba může být jednoduchá a dekorativní.
- Profil je nepovinný a citlivé údaje se vyžadují pouze tehdy, když jsou nezbytné pro konkrétní uživatelem zvolenou funkci.
- Označení pohlaví v profilu je osobní údaj, nikoli automatická klinická klasifikace. Výpočtové rovnice přijímají pouze kategorie, pro které je rovnice definována; uživatel s jiným označením nesmí být bez upozornění zařazen do jedné z nich.
- Uživatel může uložené hodnoty kdykoli změnit, odstranit nebo ponechat neuvedené.
- Implementace (Profil a nastavení → Profil): všechna pole jsou nepovinná a prázdné pole znamená „neuvedeno“ (klíč se neukládá). Formulář obsahuje avatar, věk, pohlaví (vlastní označení), výšku, hmotnost, cíle abstinence, obvyklé pití a sbalené zdravotní údaje. Nezodpovězená zdravotní položka zůstává nevyplněná, nikdy se neukládá jako „ne“. Aplikace údaje nevyhodnocuje. Tlačítko „Odstranit osobní údaje z profilu“ (s potvrzením na stránce) smaže osobní pole a ponechá nastavení a potvrzení upozornění. Chybná hodnota se uživateli nikdy neopakuje v chybové zprávě. Jednotky (metrické nebo imperiální) se volí v Nastavení a přepočet platí okamžitě v profilu i ve Virtuálním baru; uložená data jsou vždy v kg, cm a ml (`src/domain/units.js`), přepočet se týká jen zobrazení a zadání.

### 4.2 Denní check-in a série

- Check-in je krátký, uživatelsky iniciovaný a upravitelný.
- Aplikace má jasně vysvětlit, jak počítadlo vychází z check-inů. Pravidlo je uzamčeno (viz 12.8):
  - **Neabstinentní den** je lokální den s check-inem `abstinent: false` nebo s relapsovou událostí; je-li obojí, neabstinentní den má přednost před check-inem `abstinent: true`.
  - **Potvrzený den** je pouze **uzavřený** den (lokální datum je dřívější než dnešek) s check-inem `abstinent: true`. Dnešek lze potvrdit nejdřív po místní půlnoci, tedy jako „včerejšek“ (viz 4.2a). Den bez záznamu není ani potvrzený, ani neabstinentní a sérii nepřerušuje.
  - **Otevřený den** je dnešek bez neabstinentního záznamu. Nepočítá se do série, do potvrzených dnů ani do achievementů a může se kdykoli změnit na neabstinentní (zápis nápoje, relaps). Check-in `abstinent: true` datovaný dnes se ignoruje a aplikace ho nedovolí uložit.
  - **Série** (`reset_streak`) se počítá od dne po posledním neabstinentním dni (jinak od prvního potvrzeného dne) do posledního potvrzeného dne; v `log_lapse` se počítá od prvního potvrzeného dne a nese počet neabstinentních dnů uvnitř. Dnešek (otevřený den) sérii neprodlužuje.
  - **Počet potvrzených dnů** je samostatná metrika za celou dobu a relaps ho nesnižuje. Achievementy smějí vycházet pouze z potvrzených dnů.
  - Záznamy datované po dnešku se ignorují; stejně se ignoruje check-in `abstinent: true` datovaný dnes. Časová značka s číselným posunem se přiřadí ke dni tak, jak je zapsána; značka `Z` se převede časovým pásmem zařízení.
- Výchozí režim je `reset_streak`; změna režimu v zobrazení Dnes uloží `settings.relapse_mode` do profilu. Pokud profil ještě neexistuje, vznikne profil obsahující jen `settings` (ostatní volitelná nastavení vypnutá: upozornění `false`, `threshold_days` prázdné, `unit_preference: metric`). Volba režimu tak nezapne žádné upozornění.
- Neabstinentní den nezapočítává body. Odebrání dříve získaných bodů ani achievementů se nekoná; tón sdělení je klidný a nestraší.
- Aplikace může u posledního neabstinentního úseku neutrálně uvést, zda šlo o jednorázový den, o více dnů po sobě, nebo zda další den zatím není zapsán. Neuvádí to jako hodnocení.
- Při chybějícím záznamu aplikace nabídne doplnění minulého dne (včerejšek v Dnes, starší dny v Historii, tlačítko „Zapsat“), ale nebude automaticky předpokládat odpověď; formulář začíná bez vybrané odpovědi. Upravit lze kterýkoli uzavřený den; dnešek lze zapsat jen jako neabstinentní, budoucí dny nelze zapsat vůbec.
- Přerušení série neodstraňuje osobní historii, dřívější milníky ani vlastní poznámky.

### 4.2a Zápis dne po jeho skončení a nápoje při relapsu

**Záměr (vlastník):** série nesmí začít před koncem dne. Kdo začne sérii večer a v noci pije, nemá mít už započtený den. Den se proto potvrzuje zpětně, ráno za včerejšek, podle skutečnosti.

- **Hranice dne je místní půlnoc** (rozhodnuto; 12.25). Pití po půlnoci patří novému dni, i když je to „ještě noc“.
- **Ranní zápis za včerejšek** (karta v Dnes): „Bez alkoholu“ jedním klepnutím uloží check-in `abstinent: true` za včerejšek; „Pil/a jsem“ otevře zápis nápojů a uloží událost relapsu s časem v rámci včerejška. Nálada, příznaky a poznámka zůstávají nepovinné (rozbalovací část). Má-li včerejšek už neabstinentní záznam (např. zapsaný večer), karta jen ukáže stav a nic se nevyžaduje. Starší dny bez záznamu aplikace počítá a odkazuje na Historii; nepředvybírá odpověď.
- **Zápis dnes večer a v noci:** „Dal/a jsem si“ (dříve „Uklouzl/a jsem“, 4.4b) zapíše událost relapsu s časem; den je neabstinentní okamžitě a sérii nepotvrdí.
- **Nápoje u relapsu (skutečná konzumace, uloženo vše):** volitelné položky `relapse_events[].drinks[]`: nápoj z katalogu (`drink_id`) nebo vlastní, vždy s uloženým názvem (`name`), `count` > 0 a volitelně `volume_ml` a `abv_percent`; u nápoje z katalogu se název, objem a síla uloží jako kopie, takže pozdější úprava katalogu historii nemění. Volný text je v `notes`. Jde o **skutečnou** konzumaci a je odděleně od virtuálního baru (`bar_consumption_log`), který zůstává virtuální (FR-10). Aplikace z nich neodvozuje žádné hodnocení ani koncentraci.
- **Začít novou sérii:** tlačítko (karta v Dnes) je dostupné vždy. Nastaví začátek série na „teď“ (`profile.abstinence_started_at`), takže hodinový průběh Těla (4.6a) běží od tohoto okamžiku, dokud nepřijde další záznam konzumace. Nic se nemaže. Je-li už nějaký začátek nebo relaps uložen, tlačítko vyžádá potvrzení, protože hodiny začnou znovu. Tlačítko **nic nepotvrzuje**: denní série se uzavírá až půlnocí a ranním potvrzením.
- **Dva časy, jedna pravda:** hodiny (0–48 h a dál) plní motivační vrstvu hned; denní série a achievementy se doplní zpětně, až se první den uzavře a potvrdí. Příklad: poslední sklenice v pondělí v 19:00 → pondělí je neabstinentní → první den série je úterý → potvrdí se ve středu ráno; do té doby nese motivaci hodinový plamen.
- Existující data se nemigrují: dnešní potvrzený check-in se ignoruje (testovací data se nepřenášejí, vlastník začíná od začátku).

### 4.3 Achievementy

- Achievement je odměnou za uživatelské chování nebo osobní milník, nikoli za tvrzenou fyziologickou změnu.
- Kritéria MVP jsou jednoduchá a stálá a jsou viditelná v aplikaci (Úspěchy → Jak se milníky odemykají). Dny 1–14 každý potvrzený den, dále 16., 18., 20., 23., 26., 29.; kalendářní milníky od prvního potvrzeného dne po 1, 3, 6, 9 a 12 měsících a stejně každý další rok (12.9). Počítají se jen potvrzené dny; odemčený milník zůstává vždy. Chování při změně osobního cíle zůstává otevřené.
- Dopamin se zmiňuje pouze kvalitativně, pokud vůbec; žádná číselná křivka, skóre, procento ani odhadovaný čas obnovy.
- Žádné žebříčky, veřejné porovnávání, penalizace, loot-boxy ani monetizované odměny v MVP.

### 4.4 Virtuální bar

- Bar je motivační metafora: uživatel může přidat virtuální položku jako příležitost, kterou vynechal.
- Přepočet gramů alkoholu a peněz je odvozen z údajů nápoje; musí nést označení „virtuální / orientační“.
- Výstup nikdy nesmí být zaměněn za odhad skutečně vypitého alkoholu, klinický zdravotní přínos nebo garantovanou úsporu.
- Data baru jsou oddělená od denního check-inu skutečné abstinence, aby záznam ve virtuálním baru nezměnil odpověď o reálném dni.
- Implementace (koncept převzat z původního počítadla jako inspirace, vzhled se řeší později): dlaždice nápojů (název, objem, síla, cena), jedno velké tlačítko „Přidat porci (virtuálně)“ a tlačítko pro vrácení posledního záznamu. Výchozí nápoje (Desítka, Ležáček, Speciálek, Craft; 500 ml) se nabídnou na žádost a jdou upravit i smazat; nápoj s již zapsanými záznamy smazat nejde (integrita `drink_id`).
- Přehled období jako v originále: dnes, včera, posledních 7 dní, posledních 30 dní, minulý týden (pondělí–neděle), minulý měsíc, minulý rok, poslední 3 měsíce, posledních 365 dní a celkem. U každého je počet porcí a gramy. Peníze se ukazují za 3, 7, 14, 30 a 365 dní v měně `settings.currency`. K tomu sloupcový graf posledních 7 dní (vlastní SVG bez knihovny).
- Mimo rozsah: žebříček, statistiky operačních systémů, telemetrie a jakékoli sdílení; heslo pro reset z originálu se nepřebírá.
- Hodnoty (gramy i peníze) se ukládají do každého záznamu v okamžiku zápisu; pozdější změna ceny nápoje starší záznamy nemění.

### 4.4a Dotazník rizikového dne (TESTOVACÍ ZNĚNÍ A PRAVIDLA)

Implementováno podle původního návrhu (MRD v0.1, kap. 6: uživatel vyplní, jak se cítí a které příznaky má, aplikace podle odpovědí doporučí kontaktovat lékaře). Rozhodnutí vlastníka: dotazník je v aplikaci kompletní s upozorněním, že je orientační. **Otázky, pravidla ani texty neprošly lékařskou revizí (12.3)**; jsou všude označené jako testovací a před veřejným vydáním je musí posoudit lékař/adiktolog.

- **Umístění:** samostatná obrazovka `#/dotaznik` (není záložka). Odkaz „Vyplnit dotazník“ je vždy na Dnes a v Nastavení. Nahoře je vždy výzva volat 155 nebo 112 při závažných potížích, aby uživatel nemusel dotazník vyplnit.
- **Otázky (16, každá vyžaduje odpověď Ano / Ne / Nevím):** skupina *Závažné potíže* (křeče, halucinace, zmatenost, bolest na hrudi/dušnost/mdloba, zvracení krve nebo černá stolice, myšlenky na sebepoškození), *Další příznaky* (třes, pocení/zimnice/horečka, rychlý tep, silná nevolnost, úzkost/nespavost, přecitlivělost na světlo a zvuk či brnění, silná bolest hlavy) a *Okolnosti* (pravidelné nebo velké pití před přerušením, dřívější těžká komplikace při vysazení, je-li poblíž pomoc). Identifikátory otázek jsou stabilní (`seizure`, `tremor`, `support_available` …).
- **Pravidla (deterministická, `src/domain/risk.js`):** jakékoli „Ano“ ve skupině závažných potíží → `urgent` (volat 155/112, nezůstávat samotný). Jakékoli „Ano“ u dalších příznaků nebo „Nevím“ u závažných či dalších příznaků → `contact` (kontaktovat lékaře ještě dnes). Jen okolnosti (pravidelné/velké pití, dřívější komplikace ano či nevím) → `advice` (probrat vysazení s lékařem). Jinak `none`. „Nevím“ se nikdy nebere jako „ne“. Přechod z „ne“ na „ano“ nikdy nesníží úroveň (testováno). Chybějící podpora pouze přidá větu, úroveň nesníží. Odpověď o sebepoškození přidá větu s krizovou linkou 116 123.
- **Výstup a uložení:** záznam podle `records.schema.json` bez změny schématu: odpovědi, `doctor_recommendation` (true pro `urgent`, `contact`, `advice`), `recommendation_text` a `disclaimer`. Úroveň se zvlášť neukládá, plyne z odpovědí a textu. Výstup nikdy neříká, že je něco bezpečné; text při „ne“ vždy uvádí, že to nevylučuje potřebu péče (FR-09). Dotazník nemění check-in ani sérii ani milníky.
- **Nabídka v rizikových dnech:** nepovinná, ve výchozím stavu vypnutá. Po zapnutí obou přepínačů v Nastavení (`settings.warnings.enabled` a `risk_day_enabled`) se na Dnes zvýrazní karta s dotazníkem ve dnech 1–3 aktuální série (1 = první den po posledním neabstinentním dni). Odpovídá původnímu „dny 2–3, 6.–72. hodina“ v hrubosti jednoho dne; schéma exportu 1.3.0 má volitelný čas poslední sklenice a hodinový režim Těla je v 4.6a; nabídka dotazníku ve dnech 1–3 zůstává dnová. Samostatně lze zapnout `streak_enabled` a zadat vlastní `threshold_days` (celé dny ≥ 1): když aktuální série přesně dosáhne zvolené hranice, na Dnes se zobrazí neutrální informace (ne hodnocení, ne tlak). Upozornění jsou jen uvnitř aplikace, systémové notifikace nejsou součástí fáze 1. Jednotlivé záznamy dotazníku lze v historii smazat po potvrzení.

### 4.5 Zdravotní bezpečnost a timeline

- **Upozornění (disclaimer), TESTOVACÍ ZNĚNÍ (12.6):** do klinické a právní revize je znění pracovní návrh a je všude označené „Testovací verze“ (štítek v záhlaví a v samotném upozornění, s větou, že neprošlo revizí). Karta s upozorněním se zobrazuje nad obsahem, dokud ji uživatel nepotvrdí tlačítkem „Beru na vědomí“; **nic se tím neblokuje** (NFR-08), potvrzení jen uloží čas `consent.disclaimer_accepted_at` (RFC 3339). Plné znění a čas potvrzení jsou trvale v Profil a nastavení. Obsah: pomůcka a ne zdravotnický prostředek ani náhrada lékaře; po dlouhodobém intenzivním pití může být náhlé vysazení nebezpečné, poradit se se zdravotníkem; při závažných příznacích volat 155 nebo 112; bar a částky jsou orientační; milníky nejsou měřítkem zotavení; aplikace neposuzuje způsobilost k činnosti; data jsou jen v zařízení, nešifrovaná, záloha je export.

- `timeline.json` obsahuje časové záznamy označené jako `unverified` a původní obsah obsahuje zdravotní tvrzení. Tyto texty se nesmějí automaticky zobrazit jako ověřené faktické sliby, zdravotní prognóza nebo katalog achievementů.
- V MVP lze timeline použít pouze jako interní návrhový podklad. Před případným publikováním je nutná odborná revize každého tvrzení, zdroje, časového okna a varování. Známé datové a obsahové vady souboru jsou v bodě 12.16; revize literatury je v `docs/timeline_review.md` a překryvném souboru `docs/timeline_review.json`.
- Uživatel musí vidět bezpečnostní sdělení, že po dlouhodobém intenzivním pití může být náhlé vysazení nebezpečné a je důležité poradit se se zdravotníkem. Konkrétní text a doporučení akutní pomoci musí posoudit klinický recenzent pro české prostředí.

### 4.6 Tělo a plamen (TESTOVACÍ, KVALITATIVNÍ, NEOVĚŘENÝ OBSAH)

Herní vrstva z původního návrhu (stav systémů těla a avatar), implementovaná bez čísel, protože `tau` a `Rmax` zůstávají `null` (12.1). Záložka „Tělo“ (`#/telo`, `src/ui/body.js`, `src/domain/body.js`, texty v `cs.body`).

- **Upozornění:** karta s upozorněním je v zobrazení vždy vidět a nelze ji skrýt. Říká, že jde o neověřený orientační obsah, ne o měření ani prognózu, a obsahuje bezpečnostní větu o 155/112. Celé zobrazení nese štítek „Testovací verze“.
- **Systémy:** játra, mozek, srdce, střeva, spánek. Fáze systému se určuje podle délky **aktuální série** (`summarize().streak.days`); po relapsu se vrací na začátek. Každá fáze má kvalitativní, opatrně formulovaný text, úroveň opory (`general`, `limited`, `mixed`, `unverified`) a odkazy na zdroje (DOI). U odkazu, který revize četla jen podle abstraktu, aplikace uvádí „(prověřeno jen podle souhrnu)“. Žádné procento, hodnota ani odhad času obnovy.
- **Avatar „plamen“ (malovaná grafika „Living Flame“, 4.6b):** šest úrovní: jiskra (0), uhlík (1), plamen (7), stálý (30), jasný (90), maják (365 dní). V **denní fázi** (po prvních 48 hodinách) se úroveň řídí vyšší z hodnot: počet celých dnů od kotvy a nejvyšší **odemčený milník**. Dny po hodinové cestě se tedy počítají jako vylepšení hned, bez čekání na ranní potvrzení, a úroveň neklesá, když přibývají milníky (princip bez trestání, 4.2). Karta v denní fázi výslovně hlásí vstup do nové fáze („Nová fáze: dny“) a ukazuje další vylepšení („Plamínek za 5 dní“); po dosažení nejvyššího stupně to oznámí. Úroveň je jen dekorace; achievementy dál vycházejí výhradně z potvrzených dnů. Avatar má textovou alternativu.
- **Zdroje:** `docs/timeline_review.md` (literatura, 12.16). Obsah odpovídá revizi: tam, kde zdroj tvrzení nepodporuje, je fáze označena `unverified` nebo `mixed` a tvrzení se neuvádí.
- Obsah neprošel klinickou revizí (12.23).
- **Hodinový režim prvních 48 hodin:** viz 4.6a. Bez zadaného času poslední sklenice zůstává Tělo denní, jak je popsáno výše.

### 4.6a Hodinový režim Těla a uklouznutí s časem (TESTOVACÍ)

**Záměr (vlastník):** aplikace má být především zábavná. První hodiny abstinence u silně pijících jsou nejtěžší a mají uživatele motivovat vydržet déle než hodiny: první hodiny ukazují ještě „destrukci“ a pomalou cestu zpět. Nejde jen o fakta, ale o emoce. Proto se prvních 48 hodin počítá po hodinách a po nich se přechází na denní průběh. Systémové notifikace zatím nejsou; hodinový průběh se projeví jen aktivnímu uživateli při otevření aplikace.

- **Kotva = čas poslední sklenice nebo začátku série** (`src/domain/anchor.js`). Odvozuje se jako **pozdější** z volitelného `profile.abstinence_started_at` (uživatel zadá čas poslední sklenice v Těle, nebo stiskne „Začít novou sérii“ v Dnes, 4.2a; lze zpětně, nikdy do budoucnosti) a nejnovějšího `relapse_events[].occurred_at`. Uplynulý čas se počítá v milisekundách z okamžiků, takže ho neovlivňuje přechod letního času ani kalendářní den. Bez kotvy zůstává Tělo denní a nabízí zadání času.
- **Kapitoly 0–48 h** (`src/domain/body-hours.js`, texty `cs.body.hours`): Žhavé uhlíky (0–6 h), Bouře (6–12 h), Dlouhá noc (12–24 h), Nejtěžší úsek (24–36 h), Obrat (36–48 h). Karta ukazuje kapitolu, scénu, uplynulý čas, odpočet do další kapitoly a ukazatel postupu z 48 hodin. Plamen začíná jako sotva žhnoucí uhlík s kouřem, v kapitolách 2–4 se mihotá (animace snímků se při `prefers-reduced-motion` vypíná) a v poslední se rozhořívá; plynule roste podle `flameScale`, tedy po hodinách a s každou splněnou misí (4.6b). Texty o plameni jsou obrazné; **žádná čísla o těle, žádné procento, žádný slib**. Tvrzení o načasování jsou obecná a podložená přehledovými studiemi přečtenými celé (Jesse et al. 2017, Bharadwaj & Kattimani 2013): drobné příznaky odvykání zhruba od 6. hodiny, záchvaty 6–48 h a většina z nich do 48 h, delirium obvykle 48–72 h. Texty výslovně říkají, že u uživatele to může být jinak.
- **Bezpečnost je součástí hry:** do 72 hodin je vždy vidět pruh „třes, křeče, halucinace nebo zmatenost → 155/112“ s odkazem na dotazník rizikového dne a rámování „vydržet znamená i požádat o pomoc“. Trvalé upozornění karty Tělo zůstává. Kapitola „Nejtěžší úsek“ nikdy nevyzývá k vydržení o samotě.
- **Malé kroky péče (dříve „mise“):** nahrazeny potřebami strážce ohně (4.6c), které se ukládají jako `care_actions` a exportují. Staré lokální mise (`metadata`) se nemigrují (testovací data).
- **Historie a „pocit“:** kapitoly se **odvozují** z kotvy, takže vždy odpovídají aktuálnímu času i zpětně. Volitelný zápis „Jak ti právě je?“ (nálada, pocit/příznak vlastními slovy, poznámka, čas zpětně do teď) se ukládá do nového úložiště `body_moments` (DB verze 2, export 1.3.0) a v Historii je v hodinové ose spolu s kapitolami aktuálního běhu a seznamem dřívějších běhů; zápis lze smazat.
- **Po 48 hodinách** se Tělo vrací na denní fáze (`body.js`), ale dny se počítají od kotvy (`floor(hodiny/24)`). Pruh 155/112 trvá do 72 hodin.
- **Dal/a jsem si (dříve Uklouzl/a jsem, 4.4b; nápoje viz 4.2a):** karta na Dnes zapíše `relapse_events` s časem, kdy se to skutečně stalo: před hodinou, 3 nebo 6 hodinami, v noci (kolem 2:00), nebo přesné datum a čas. Lze to zapsat až ráno. Čas v budoucnosti se odmítne (tolerance 60 s), čas dřívější než aktuální kotva zobrazí upozornění a vyžádá potvrzení. Kotva se tím posune na čas uklouznutí a plamen se znovu rozhoří; dřívější běh, jeho zápisy i získané milníky zůstávají, nic se netrestá. Série a úspěchy zůstávají **denní a beze změny** (varianta A, 4.2): událost relapsu se čte přes svůj místní den.
- **Rozpor kotvy a série:** kotva je přesná na hodiny, série na dny. Rozdíl může být nejvýše den a je záměrný; hodinový režim řídí jen Tělo.

### 4.6b Grafika plamene „Living Flame“ (malované assety)

Plamen je vykreslen z malovaných atlasů nahraných do repozitáře (`assets/brazier-atlas.png`, `assets/flame-atlas.png`, `assets/effects-atlas.png`, souřadnice v `assets/atlas.json`, popis ve stylu „Classic Painted RPG v0.2“; `assets/progression-reference.png` je jen vizuální reference a do aplikace se nenačítá ani se necachuje). Původní vektorový plamen je odstraněn.

- **Vykreslení:** SVG kontejner zůstává (`svg.avatar`, `role="img"`, `aria-label`, `data-tier`, `data-phase`, `data-mood`, `data-days`, popisek s dny), uvnitř jsou výřezy z atlasů. Geometrie (výřezy, velikost plamene na úroveň, pozice uhlíků) je čistý modul `src/domain/flame-art.js`; unit test ověřuje, že jeho konstanty odpovídají `assets/atlas.json`. Modul nepočítá žádný pokrok, jen z hotové úrovně, fáze a škály skládá scénu.
- **Ohniště** podle úrovně (jiskra, uhlík, plamen, stálý, jasný, maják). **Plamen** je smyčka 8 snímků přehrávaná skriptem (rychlost podle fáze: dim, flicker, rekindle); zastaví se, když karta zmizí nebo je záložka skrytá. Při `prefers-reduced-motion` zůstane jeden statický snímek a CSS animace jsou vypnuté. Úroveň jiskra nemá vysoký plamen, jen uhlíky, odlesk a kouř; v hodinovém režimu se v ní objeví malý tlumený plamínek a roste.
- **Velikost:** v hodinovém režimu z existující `flameScale(hours, fuel)` (max. 6 kroků paliva po 0,01), v denním režimu podle úrovně. Při přechodu z hodinové do denní fáze se plamen může zmenšit (rozhodnuto vlastníkem); popisek „Uplynulo: N dní“ je stálá část grafiky.
- **Palivo:** každá splněná potřeba v aktuálním okně a zapsaný pocit (dohromady nejvýše 6) rozžhaví jeden ze šesti uhlíků v ohništi, v hodinovém i denním režimu (4.6c). Krátký výbuch jisker (1,35 s) se spustí jen při zaškrtnutí uživatelem, nikdy při načtení stránky ani změně motivu; odškrtnutí uhlík zhasne.
- **Časové jiskry** zůstávají procedurální (přesný počet podle `sparkCount`, jedna za 8 hodin); odlesk a kouř jsou z atlasu efektů; barevná záře kolem plamene podle nálady zůstává.
- **Offline:** tři atlasy a modul `flame-art.js` jsou v precache `sw.js`; `SHELL_VERSION` zvyšuje vlastník při vydání. Váha atlasů je asi 3 MB (případný převod na WebP je volitelný).
- Grafika nic netvrdí o těle ani zdraví; je to jen hra.

### 4.6c Strážce ohně a jeho potřeby (TESTOVACÍ, herní fáze G0)

Návrh a pilíře jsou v `GAME_DESIGN.md` v projektu; zde je to, co je v kódu. Texty jsou pracovní a bez klinické revize (12.3).

- **Postava:** abstraktní silueta u ohně (bez obličeje, pohlaví a věku, bez vazby na profil), tři pózy podle naposledy splněné potřeby: sedí (výchozí, i po „Říct to někomu“), občerstvuje se (voda, jídlo) a odpočívá pod dekou (dech, odpočinek). Kreslí ji `src/ui/keeper.js` podle dat v `src/domain/keeper-art.js`; nadpis karty nese jméno z `profile.avatar_name`, je-li zadané („Jméno, strážce ohně“). Bez kotvy postava ani karta potřeb nejsou.
- **Pět potřeb:** napít se vody, sníst něco malého, pět pomalých nádechů a výdechů, lehnout si a odpočinout, říct to někomu blízkému. Splnění je klepnutí bez ověřování, jde vzít zpět. Potřeba se jen plní: nesplněná je „zatím ne“, nikdy „selhání“, nic neklesá a nikdo nic nevynucuje. Šestým krokem je dosavadní nepovinný zápis pocitu (`body_moments`) nebo přečkaná chuť (4.6d): zapsaný pocit či přečkaná chuť v okně přidá palivo, dohromady nejvýše jednu jednotku.
- **Okno:** v hodinovém režimu se potřeby obnovují po 6 hodinách od kotvy (poslední okno končí ve 48. hodině), v denním režimu o místní půlnoci (12.25 a). Splněné kroky z dřívějších oken zůstávají uložené, jen nepřidávají palivo do nového.
- **Palivo:** splněná potřeba v aktuálním okně = 1 jednotka, šestý slot vyplní zapsaný pocit nebo přečkaná chuť (stačí jedno), nejvýše 6. Palivo rozžhaví uhlíky (4.6b) a v hodinovém režimu přidá plamenu nejvýše 0,06 velikosti (`FUEL_STEP` 0,01). Péče nikdy nepřebije čas: základ plamene dává jen čas od kotvy. Žádná náhodná ani proměnlivá odměna.
- **Pomoc:** odkaz „Potřebuju pomoc“ je na kartě trvale, vede na stránku s čísly 155 a 112 a dotazníkem rizikového dne (`#/dotaznik`), není to potřeba a nemá stav.
- **Data:** nové úložiště `care_actions` (`id`, `need`, `occurred_at` s milisekundami, aby šly rychlé kroky za sebou seřadit), DB verze 3, export 1.4.0 (6.3). Stav hry počítá čistá funkce `gameState` v `src/domain/game.js` z kotvy, `care_actions` a `body_moments`; nic dalšího se neukládá a vše jde dopočítat zpětně.

### 4.6d Chuť (craving) (TESTOVACÍ, herní fáze C0 a C1)

Návrh a zdůvodnění jsou v `DESIGN_craving.md` v projektu; zde je to, co je v kódu. Texty jsou pracovní a bez klinické revize (12.3).

- **Zápis jedním klepnutím:** tlačítko „Mám chuť“ je na kartě Strážce ohně (Tělo), na Dnes a na obrazovce `#/chut`, i bez zadaného času poslední sklenice (bez kotvy se jen zapíše, hra se nehýbe). Klepnutí uloží běžící chuť (`craving_episodes`: `id`, `started_at`, `source: live`) a otevře obrazovku „Chuť právě teď“. Najednou běží nejvýše jedna chuť.
- **Aplikace délku neslibuje, jen ji měří:** z dokumentace ani z literatury se nepodařilo doložit „typicky 15 minut“ (12.27 a). Časovač proto jen **počítá nahoru**, texty nic neslibují a „kdy to odezní“ se nikde nepředpovídá. Délka se neukládá, odvozuje se z `started_at` a `ended_at`.
- **Obrazovka chuti:** časovač, nepovinná síla 1–5 (platí nejvyšší zadaná), „Co můžeš zkusit“ (pět potřeb strážce ohně jako běžné `care_actions` plus „Zaměstnat se něčím jiným“ a „Pohnout se“ do `coping`), trvalý odkaz „Potřebuju pomoc“ a v hodinovém režimu do 72 h pruh 155/112. Po 60 minutách přibude měkká karta „Trvá to dlouho“ s „Říct to někomu“ (zapíše potřebu „connection“) a pomocí. Žádné notifikace a žádný denní dotazník na chuť.
- **Konec chuti:** „Odeznělo to“ (kdy, nepovinná síla, spouštěč z pevného seznamu, co jsi zkoušel/a předvyplněné z kroků péče za dobu chuti, poznámka do 500 znaků) ukáže „Chuť trvala N min. Přečkaných chutí celkem: N.“ bez superlativů. „Dal/a jsem si“ otevře běžný formulář uklouznutí; záznam relapsu je jediný zdroj pravdy a chuť se uzavře jako `drank` s `relapse_event_id`. Nedokončená chuť se při dalším otevření nikdy tiše neuzavře: karta „Ještě ti trvá chuť?“ vede zpět; po 12 hodinách bez odpovědi se uloží jako `unknown` (počítá se jako chuť, nikdy jako přečkaná a ne do statistiky délky).
- **Zpětný zápis:** „Měl/a jsem chuť dřív“ (odhad začátku a hrubá délka v pěti pásmech) se počítá do počtů, ne do statistiky délky (`source: retro`).
- **Hra (C1):** přečkaná chuť v aktuálním okně obsadí **šestý** slot paliva společně s pocitem (stačí jedno z nich; strop 6 zůstává, uhlíky i vliv na velikost plamene se nemění, 4.6c). Po dobu chuti plamen rychleji mihotá, nemenší se. Po uzavření jedna dávka jisker (jednou za chuť) a poznámka „Chuť odezněla po N min.“; na kartě Strážce trvalé počítadlo „Přečkané chutě: N“ (zobrazí se od první). Nikdy: náhodné odměny, série chutí, odměna podle síly, tresty, žebříčky, rizikové skóre či předpovědi.
- **Nejde o achievement:** milníky se dál odemykají jen z potvrzených dnů (4.2, 4.3). Chuť nemění check-iny, sérii ani milníky.
- **Statistiky (jen z vlastních záznamů, neutrálně, s minimálním počtem):** počty za 7 a 30 dní (odeznělo / skončilo pitím), celkem přečkaných; délka (medián, rozsah a histogram) od 5 změřených chutí; denní doba od 10 živě zapsaných; spouštěče podle toho, co uživatel zaškrtl; „co jsi zkoušel/a“ od 3 přečkaných chutí s poznámkou, že to neznamená, že to způsobilo úlevu; týdenní počty bez hodnocení „lepší/horší“. Procenta se nezobrazují.
- **Data:** nové úložiště `craving_episodes` (DB verze 4, index `started_at`), export 1.5.0 (6.3). Čistá logika je v `src/domain/craving.js` (stavba záznamů, odvození délky, statistiky), napojení hry v `gameState` (`src/domain/game.js`), obrazovka a karty v `src/ui/craving.js`, společné odškrtnutí potřeby v `src/ui/care.js`.

### 4.6e Dům (TESTOVACÍ, katalog a karta; obraz viz 4.6f)

Koncept vlastníka a zdůvodnění jsou v `DESIGN_medieval_progression.md` v projektu; zde je to, co je v kódu. Texty předmětů jsou pracovní a bez klinické revize (12.3).

- **Katalog:** 30 předmětů, od 2. do 31. dne přibude každý den jeden (`SCENE_ITEMS` v `src/domain/scene.js`; pět jedinečných ve dnech 13, 19, 23, 26 a 28, ostatní jsou společné). Předmět dne N se odemkne po N − 1 dokončených dnech: 2. den ve 24. hodině (vlněná přikrývka), 3. den ve 48. hodině, 31. den po 30 dnech. Den 1 je základní přístřešek, který stojí od první chvíle a není předmětem katalogu (build 20, 12.29 a).
- **Postup domu (`sceneDays`):** nejvyšší ze tří hodnot: dny od kotvy (4.6a), počet potvrzených dnů za celou dobu (4.2, po uklouznutí se nesnižuje) a nejvyšší dosud ukázaná hodnota. Dům se po uklouznutí **nemaže a nezmenšuje**; po uklouznutí začíná hodinový režim Těla znovu (4.6a), dům zůstává (12.28 a).
- **Místní paměť nejvyšší hodnoty:** klíč `scene_best_days` v úložišti `metadata` (4.6, 6.3). Je jen lokální, **není součástí exportu**, import se jí nedotýká a smaže se se všemi daty. Bez ní by po uklouznutí zmizely uplynulé, ale nepotvrzené dny. Zápis i čtení jsou „nejlepším úsilím“: když selžou, dům se jen přepočítá z kotvy a potvrzených dnů.
- **Karta „Dům“ na Těle (do builda 23):** v hodinovém režimu pod pruhem 155/112, v denním pod kartou potřeb; ukázala počet předmětů, „Nově přibylo“, další předmět a rozbalovací seznam toho, co v domě je. **Od builda 24 dům vlastní kartu nemá:** jeho předměty jsou v zóně „Dům“ karty „Můj svět“ (4.6g), spolu se sekcemi „Základ domu“ (sedm základních předmětů, které stojí od první chvíle) a „Vybavení domu“ (šest předmětů domu, které nemají v katalogu protějšek téhož dne: den 4, 11, 17, 24, 25 a 30). Obraz domu (4.6f), katalog domu a pravidla odemykání se nemění.
- **Pravidla předmětů (z konceptu):** předměty se odemykají postupem; později přibývající předměty jen zlepšují podání již existujících akcí, základní péče je dostupná od prvního dne; jedinečné předměty se mohou animovat, ale nepřidávají povinnosti, statistiky ani mechaniky. Funkční předměty mohou mít stavy (neaktivní, použitý, vyčerpaný); to dostane až grafická fáze.
- **Režimy:** Medieval, Survivor, Tea House a Cyberpunk jsou zatím jen identifikátory (`MODES`, `MODE_VARIANTS`); platí Medieval jako konstanta. Změna režimu nikdy nepřeruší postup. Volba v Nastavení by potřebovala nové pole v profilu (export 1.6.0, 12.28 d).
- **Kameny chutí:** jeden kámen za každou přečkanou chuť (`gameState().passedTotal`, 4.6d) se má klást podél ohniště, po 30. dni na kamennou plošinu. Zatím jen data, vykreslení čeká na další build obrazu (4.6f).
- **Čím dům není:** není to achievement, body ani tvrzení o těle; nic nevyžaduje a nic neodebírá, nemění check-iny, sérii ani milníky (4.2, 4.3). Odměna je deterministická, odvozená jen z uplynulých dnů.

### 4.6f Malovaný domov na Těle (TESTOVACÍ, obraz domu s ohněm uvnitř)

Grafiku dodal vlastník jako balíček „Pledge Medieval, Asset Pack v0.1“ (místnost, 40 předmětů, pózy Strážce, data rozmístění). Build 20 z něj používá místnost, předměty podle dne, oblečení a pózy Strážce a vložený existující animovaný oheň; build 21 přidává model podlahy (viz „Podlaha a umístění“) a build 22 přebírá závazné podklady vlastníka „Pledge Medieval Isometry v0.2“ (viz „Izometrická kalibrace a krb“). Statické obrázky ohně z balíčku se nepoužívají.

- **Obraz:** jedno SVG (`svg.scene-stage`, `src/ui/scene-stage.js`) nahrazuje samostatný plamen v kartě Tělo (hodinový i denní režim). Vrstvy: obrázek místnosti 1448 × 1086 px, předměty na stěnách, položené předměty (koberec, plošina), měkké stíny na podlaze, předměty stojící na podlaze, Strážce a oheň (pořadí viz „Podlaha a umístění“). Předmět je vidět od svého dne; varianta (deka na lavici ve 2. dni, dřevěná postel v 7., jídelní stůl ve 12., křeslo ve 27.) nahradí základ na tomtéž místě; polštář se po příchodu křesla skryje, protože křeslo má vlastní. Nic jiného nemizí.
- **Oheň ve scéně:** je to stejný animovaný plamen jako dosud (`avatarSvg`, atlasy, uhlíky, jiskry, záblesk po splněné potřebě, mihotání při chuti), vložený jako vnořené SVG do otvoru krbu (build 22; do builda 21 na ohniště uprostřed místnosti); šířka ohně roste s úrovní plamene podle původních šířek (143, 155, 180, 202, 212, 220 px) v měřítku krbu a je omezena tak, aby celá měřená obrysová silueta nádoby i všech osmi snímků plamene zůstala uvnitř otvoru s odstupem 1 px (test na všech dnech, úrovních a režimech); plamen je vůči stěně za ním mírně nakloněn směrem ke komínu (asi 4°, `FLAME_LEAN`), jen vzhledově. Úroveň plamene určuje jako dosud výhradně engine (4.6, 4.6a); obraz do výpočtu nezasahuje.
- **Podlaha a umístění (build 21):** obrázek místnosti je izometrická podlaha. Souřadnice podlahy (s podél pravé stěny, t podél levé, počátek v zadním rohu; `FLOOR` v `src/domain/scene-art-data.js`) se na obraz promítají vzorcem `x = 735 + s − t`, `y = 283 + 0,55 s + 0,58 t`. Každý předmět stojící na podlaze má stopu (`FOOTPRINTS`: střed a délky podél s a t) a umisťuje se podle ní, ne podle spodního středu obrázku; to dříve způsobovalo, že předměty „vznášely“ nebo stály ve zdi (slámové lůžko, police, stůl, umyvadlo). Předměty u stěny se k ní přisunou (`snap`, mezera 2 px), takže dosednou na podlahu i při změně varianty (postel, stůl). Pořadí kreslení vyplývá ze stop (co leží dál od diváka, tedy na menším s nebo t, se kreslí dřív), předměty na stolech, polici a lavici se kreslí těsně nad svým nosičem a nic nestojí před sloupky dveří, které jsou součástí obrázku místnosti (umyvadlo bylo posunuto stranou od dveří). Pod každým stojícím předmětem je měkký kontaktní stín (elipsa v souřadnicích podlahy). Rozměry a polohy hlídají testy (stopy uvnitř místnosti, přisunutí ke stěně, žádné překryvy, pořadí, sloupky).
- **Izometrická kalibrace a krb (build 22, podklady „Isometry v0.2“):** podklady jsou pro umístění závazné. Projekce zůstává stejná; každý obrázek s měřenými hranami (`EDGE_CONTACTS`: skutečné okraje spritu na podlaze) dostane afinní korekci tak, aby jeho hrany ležely na osách podlahy (zrcadlení se počítá předem). Knihovna a polička stojí u levé stěny, umyvadlo je otočené podél jižní hrany se džbánem na desce (od 9. dne), od 22. dne mají okna dvě samostatná křídla okenic (nahrazují dřívější jednu okenici), nad policemi visí závěs, u věšáku váček. Krb s komínem stojí u pravé stěny místo ohniště uprostřed: do 13. dne menší zděný (`fireplace_masonry`), od 14. vizuálního dne (13 dokončených dní) větší (`fireplace_grand`); jde jen o vzhledovou variantu, žádný nový odemykací prvek, a obnovuje se tím čtení „oheň se přesune do domu“ (12.29). Nové malé předměty (rohožka, běhoun na stole a na posteli, stoh knih, květináč, zástěra u krbu) jsou jen ozdoba. Kotvy zůstávají jednotné pro 365 předmětů: nové předměty se dodávají s měřenými hranami nebo povrchy.
- **Nádobí a předměty na deskách (build 22):** co stojí na stole, pultu nebo umyvadlovém stolku, se neumisťuje posunem od středu stolu, ale souřadnicemi (u, v) na horní ploše desky (`SURFACES`: čtyři rohy desky změřené na obrázku nosiče; `surface` u předmětu), takže nic nemůže přesahovat okraj v žádné variantě stolu (hrnek na přední hraně stolu v buildu 21 byla tato chyba). Předmět dosedá středem své styčné plochy (`CONTACTS`, změřeno na obrázku předmětu), ne spodním středem obrázku, který u hrnku s uchem neleží pod jeho dnem. Test hlídá, že celá styčná plocha každého předmětu leží uvnitř desky nejméně 1 px od okraje ve všech dnech a variantách, a že kontrola skutečně zachytí hrnek přesunutý přes okraj.
- **Strážce:** jeden obrázek, oblečení podle dne (len od 1., vesta od 11., plášť od 20., kabátec od 25. dne), ve všech sedících pózách ve stejné velikosti a stojící postava je zvětšena tak, aby k sedící seděla poměrem výšky. Po splněné potřebě je na jejím místě: voda a dech na lavici (od 27. dne v křesle), jídlo na stoličce u stolu, odpočinek v posteli (otočený podél ní, hlavou k polštáři), kontakt stojí u stolu s hrnkem. Sedící Strážce spočívá pánví na sedáku svého sedadla (`SEATS`, `KEEPER_POSES`), takže sedí, ne visí. Rozhoduje nejnovější splněná potřeba v aktuálním okně, jako dosud pro tři pózy (4.6c); po znovunačtení nebo návratu na kartu se nic nepřehrává. Abstraktní silueta z 4.6c se v Těle už nekreslí.
- **Výřez:** obraz začíná zblízka (asi 1,5×: přístřešek, oheň a Strážce) a s dny se rozšiřuje až na celou místnost ve 31. dni. Výřez je vždy 4 : 3, nikdy neúží než to, co v místnosti už je, a nikdy se nevrací zpět; protože se předměty rozmísťují po celé místnosti, rozšiřuje se po několika větších krocích (nejvíc 8. den, kdy přibude koš s dřívím vpravo) a v ostatních dnech po malých.
- **Popisek a dny:** obraz má jeden přístupný popis (plamen, uplynulé dny, poloha Strážce, počet předmětů v domě). Řádek „Uplynulo: N dní“ je pod obrazem jako text.
- **Offline a váha:** obrázky jsou převedené na WebP (kvalita 90, dohromady asi 2,0 MB), jsou v precache `sw.js` (52 souborů obrazu) a nic se nestahuje ze sítě. Rozměry a existenci souborů hlídá test. Obrázky katalogu „Můj svět“ (4.6g) v precache nejsou.
- **Zatím není:** značky péče (druhý hrnek, otevřený deník, deka na posteli), póza psaní a pózy při chuti, koš s dřívím a přikládání, čtení u knihovny, ženská varianta Strážce, večerní osvětlení a reakce na omezený pohyb u předmětů. Patří do dalších buildů.

### 4.6g Můj svět (TESTOVACÍ, 365 předmětů na každý den roku, dříve „Sbírka“)

Grafiku dodal vlastník jako balíček „Pledge Medieval 365 Item Set v1.0“ (365 samostatných obrázků předmětů, katalog, návrh pořadí a podklady pro kodéra). Každému dni 1 až 365 patří jeden předmět. Build 23 je ukázal na kartě „Sbírka“ vedle karty „Dům“; **build 24 obě karty sloučil do jedné karty „Můj svět“** (12.31): jeden počet, čtyři zóny a stejné místo na Těle. Předměty se do místnosti zatím nerozmísťují (4.6f, „Kotvy“): obraz domu se nezměnil, ostatní předměty zatím jen přibývají v seznamu zón. Klepnutí na předmět, detail, přiblížení a nové scény (zahrada, dílna, knihovna) jsou další kroky.

- **Katalog:** 365 řádků v pořadí podle dne (`src/domain/catalog-data.js`, vygenerováno skriptem `scripts/catalog-data.mjs` z `catalog365.json` balíčku; 27 KB místo 770 KB), čistá doména v `src/domain/catalog.js`. Řádek: den, id `med_NNN`, skupina, název, rozměr, otisk souboru, zóna a příznak „v domě“ (build 24). Sedm skupin: psací kout a knihovna (30), kuchyň a ohniště (65), světnice a ložnice (55), šatna a textilní kout (50), dílna a hospodářství (65), zahrada a dvůr (50), kabinet a obec (50). **Zóny (build 24):** dům, knihovna, dílna, zahrada. Zóna se odvozuje ze zóny balíčku (obytná světnice, kuchyň, šatna a stěna → dům; psací kout a kabinet → knihovna; dílna a ohniště dílny → dílna; dvůr, voda, stáj, venkovní stavby a obec → zahrada); každý předmět, který balíček váže na existující místo v obraze domu (`existingScene`, 35 předmětů), patří vždy do domu. Počty: dům 170, knihovna 75, dílna 53, zahrada 67. První předmět zóny: dům den 1, dílna den 30, knihovna den 34, zahrada den 37.
- **Odemykání:** stejné pravidlo jako u domu (4.6e): předmět dne N je ve světě po N − 1 dokončených dnech, předmět dne 1 od první chvíle. Postup je stejný `sceneDays`, který po uklouznutí neklesá: **nic se neodebírá a odměna je deterministická**, bez náhody a bez povinností. Zóna se otevře dnem svého prvního předmětu. **Propojení s domem (build 24):** z 31 dnů domu má 25 protějšek v katalogu téhož dne (stejný předmět nebo příbuzný motiv, který je v obraze domu nakreslený; v seznamu nese značku „V obrázku“), šest dnů (4, 11, 17, 24, 25, 30) protějšek nemá a jsou ve zvláštní sekci „Vybavení domu“; sedm základních předmětů (lavice, krb, stůl s chlebem a miskou, umyvadlový stolek, hrnek, stolička, rohožka) je v sekci „Základ domu“. Do počtu 365 se počítá jen katalog.
- **Karta „Můj svět“ na Těle:** jedna karta, v hodinovém režimu pod pruhem 155/112 od první chvíle, v denním pod kartou potřeb; po uklouznutí zůstává a nezmenšuje se. Ukáže počet („Ve světě je N z 365 předmětů“), „Nově přibylo“ (předmět dne) a jeho funkci, další předmět a za kolik dní a čtyři zóny. **Zamčená zóna je jeden řádek** („Knihovna: zatím zamčeno, první předmět přibude za N dní“), bez obrázku a bez seznamu (nic se nestahuje předem). **Otevřená zóna** ukazuje jen odemčené předměty v pořadí podle dne a řádek s dalším předmětem zóny, žádná prázdná místa; zóna předmětu dne je rozbalená. Nový den překreslí jen tuto kartu, zachová rozbalené zóny a rozbalí zónu nového předmětu. V zóně „Dům“ jsou navíc sekce „Základ domu“, „Vybavení domu“ a rozbalovací „Co předměty v domě dělají“ (název a účinek podle dne). Klepnutí na předmět zatím nic nedělá. Názvy a věty jsou pracovní znění (12.3).
- **Názvy a citlivé předměty:** zobrazuje se neutrální `defaultVisualTitle` balíčku tam, kde ho má: „Džbán na vodu“, „Vodní soudek“, „Ovocinářský lis“, „Aparatura pro aromatické vody“, „Sudy na vodu a zásoby“ (původně víno a pivo). **Korbel a Kalich** zůstávají beze změny, rozhodl vlastník. Test hlídá, že žádný název nenese víno, pivo ani lihovinu. Předměty s historickou otázkou a se zobrazovacími pravidly balíčku (zbraně bez boje, historické léčitelství bez tvrzení o účincích, kulturní a náboženské předměty) mají v datech stejné id; označení v detailu přijde s modalem.
- **Offline a váha (mění 7.1 a NFR-11):** 365 obrázků je 18,3 MB (průměr 50 KB, nativní rozměry 57 až 312 × 99 až 320 px, bezeztrátový WebP). Do precache nepatří: nová verze aplikace maže starou cache a stáhla by je celé znovu. Service worker je drží v **samostatné cache** `pledge-catalog-v1`, kterou nová verze aplikace nemaže; uloží obrázek, který stránka zobrazí, a stránka mu zprávou `CATALOG_WARM` předá cesty obrázků odemčených předmětů, které ještě nejsou uložené (čtyři naráz, nejvýš 400). Zpráva nese jen cesty veřejných obrázků; zařízení nic neposílá a service worker pořád nečte ani neukládá uživatelská data. Odpovídá jen na GET stejného původu na soubor `.webp` přímo ve složce `assets/medieval/catalog/sprites/`. Při úsporném režimu dat se zpráva neposílá (obrázky se ukládají při zobrazení). Změnit-li se soubor obrázku, zvýší se název cache a stará se smaže. Za rok si uživatel stáhne nejvýš těch 18,3 MB, v jednom dni obvykle jeden obrázek.
- **Čím svět není:** není to achievement, body, žebříček ani tvrzení o těle a výkonu; nic nevyžaduje a nic neodebírá a nemění check-iny, sérii ani milníky (4.2, 4.3).
- **Zatím není:** klepnutí na předmět s detailem a popisem (popisy napíše Claude jako pracovní znění k revizi), přiblížení, velké detaily (48 z 365 je dodáno), umístění dalších předmětů do obrazu, nové scény (knihovna, dílna, zahrada), modulární přepínání motivů a zón, plán rozložení na 365 dní, grafický redesign navigace.

### 4.4b Uklouznutí s časem

Podrobnosti jsou v 4.6a. Událost relapsu je jediný zdroj pravdy o uklouznutí; check-in „Ne“ čas nemá a kotvu neposouvá (12.24).

## 5. Shrnutí výpočtového modelu

Kódová pravda pro první webovou verzi je `core.mjs`; podrobný kontrakt je v `SPEC_CORE.md`. Konstanty a stav doložení jsou evidovány v `model_constants.json`. Jádro je bez závislostí, čisté, deterministické a nic neukládá.

### 5.1 Závazné jednotky a rovnice

- Interní koncentrace: **g/L**; rychlost eliminace: **g/L/h**.
- Ethanol v nápoji: `volume_ml × (abv_percent / 100) × 0.789 × count`, výsledkem jsou gramy ethanolu.
- Watsonovo TBW v litrech:
  - mužská rovnice: `2.447 − 0.09516 × age_years + 0.1074 × height_cm + 0.3362 × weight_kg`;
  - ženská rovnice: `−2.097 + 0.1069 × height_cm + 0.2466 × weight_kg`.
- Konvence B: odhad špičkové koncentrace `gramsAlcohol / tbwL`. Při popisu metody se uvádí použití vody v krvi 0.844 kg/L a algebraické vykrácení v tomto převodu; nesmí se zavádět další násobení/dělení do jiné části implementace. Rozhodnutí vlastníka produktu: jde o **záměrnou konvenci**. Zdroj (`BezALk365.txt`) uvádí `0,844 · A / TBW`, jádro tedy dává hodnoty o 18,5 % vyšší (u času do nuly o stejný podíl delší), tj. konzervativněji. Odchylka je zdokumentována v bodě 12.14; `core.mjs`, `SPEC_CORE.md` ani `core_test_cases.json` se nemění.
- Eliminace: `max(0, BAC − β × elapsed_hours)`.
- Výchozí `β = 0.15 g/L/h`, konfigurovatelný rozsah nejistoty `0.10–0.22 g/L/h`. Jde o modelový odhad, nikoli individuální měření.
- Převod z g/L na promile se provádí **pouze** v `toPromile()` dělením `1.055`.
- `hoursToZero`: BAC 0 → 0; kladný BAC a β 0 → `Infinity`; jinak `BAC / β`.
- `recoveryFraction(tauDays, daysSince, rmax) = rmax × (1 − exp(−daysSince / tauDays))`, pouze pokud jsou parametry známé a platné. `tau` nebo `Rmax` null znamená výsledek null.

### 5.2 Omezení, prezentace a důkazní stav

- Číselný model BAC je informativní software odhad, ne měření ani rozhodovací pomůcka pro bezpečnost.
- Watsonova rovnice podle aktuálního jádra přijímá pouze `male` a `female`; věk, výška a hmotnost musí projít validací. Při jiném uživatelském označení nebo chybějícím vstupu výpočet nelze provést; aplikace nesmí potichu dosadit kategorii ani tvrdit přesnost.
- Koeficient věku −0.09516 a další Watsonovy rovnice jsou v podkladu uvedeny s částečným ověřením; před klinickým využitím je nutná kontrola primárního zdroje a rozsahu platnosti.
- β je v podkladu částečně ověřeno (zdroj uveden v `model_constants.json`). Zobrazení musí objasnit variabilitu mezi lidmi.
- Recovery matrix je návrh. Profilové faktory (věk, pohlaví, BMI, intenzita pití, jaterní onemocnění, kouření, spánek) mohou být koncepčně uvažovány jako modifikátory rychlosti `k` a stropu `Rmax`, ale jejich parametry nejsou doloženy: `tau`/`Rmax` zůstávají null do doplnění kvalitních zdrojů a nezávislé revize.
- Dopaminová část může být pouze kvalitativní. Volkow ND et al. 2002 slouží výhradně jako horní mez tvrzení: nelze tvrdit rychlé zotavení D2 do čtyř měsíců. Rominger et al. 2012 je pouze kvalitativní, předběžná evidence, nikoli zdroj číselných parametrů.
- Watsonova referenční práce uvedená v konstantách: Watson PE, Watson ID, Batt RD, *Am J Clin Nutr.* 1980;33(1):27–39. Citace je částečně ověřená; primární zdroj musí být před produkčním zdravotním tvrzením znovu zkontrolován.

### 5.3 Explicitní vyloučení zdrojů

**Výslovně a trvale vyloučené pro produkt i model:** Volkow 1996; MDPI *Life* 2026; citace Watson 1981 (jako zdroj i jako historická poznámka). Nezahrnovat do implementace, textů ani důkazního řetězce.

Podíl vody v krvi 0,80 kg/kg a z něj odvozená hodnota 0,844 kg/L (0,80 × 1,055) jsou v `model_constants.json` vedeny jako uzamčená konvence modelu (`convention_locked`) bez připsaného zdroje. Nesmějí se v textech aplikace ani v dokumentaci připisovat Watsonovi 1981. Doložení této konvence je otevřený bod 12.15. Tato zmínka je pouze záznam rozhodnutí o vyloučení.

## 6. Datový model a ukládání

### 6.1 Stávající kontrakty

Implementace se řídí existujícími soubory:
- `profile.schema.json` — volitelný profil, historie, cíle, zdravotní údaje, nastavení a souhlas s disclaimerem;
- `records.schema.json` — denní check-iny, dotazníky rizikového dne, relapsy a achievementy;
- `bar.schema.json` — virtuální definice nápojů a záznamy;
- `export.schema.json` — verzovaná exportní/importní obálka;
- `sample_export.json` — pouze fiktivní příklad;
- `README.md` — poznámky ke strukturám a mapování (v kostře PWA uloženo jako `docs/DATA_README.md`).

Datové názvy v JSON zůstávají stabilní v angličtině (např. `daily_checkins`, `avatar_name`), texty pro uživatele jsou v češtině. Neznámé hodnoty zůstávají explicitně nevyplněné / `null`, kde to schéma umožňuje; nesmějí být interpretovány jako „ne“.

### 6.2 Úložiště PWA

- Závazná první implementace je **IndexedDB** přes tenkou vlastní vrstvu bez knihovny. Databáze `abstinence-local`, object stores podle `README.md` (`profile`, `daily_checkins`, `risk_day_questionnaires`, `relapse_events`, `achievements_unlocked`, `bar_drinks`, `bar_consumption_log`, `metadata`). Verze databáze se spravuje odděleně od verze exportu a migrace běží v `onupgradeneeded`.
- `daily_checkins` má **unikátní** index na `date` (jeden check-in na kalendářní den, FR-03). `bar_consumption_log` má index na `drink_id`.
- Vzhledem k citlivým datům aplikace neukládá profil ani check-iny do URL, analytiky, konzole, logů třetích stran ani vzdálených služeb. Service worker a jeho cache nikdy neobsahují uživatelská data.
- Zápis musí probíhat přes jednu datovou vrstvu; UI nesmí samostatně vytvářet nevalidní částečné objekty. Datová vrstva před zápisem volá validaci podle schémat a bez nakonfigurované validace nezapisuje.
- Před importem validovat celý dokument, verzi a checksum. Import i mazání dat probíhají v **jedné** IndexedDB transakci přes všechny stores; při chybě se transakce zruší a původní data zůstanou nedotčená.
- Jedinečnost ID, vazby `drink_id`, časová pásma a data musí být kontrolovány při zápisu i importu (schéma je samo nevynutí, viz 12.19).
- Export/import je uživatelem iniciovaná záloha, nikoli synchronizace. Export může obsahovat zvlášť citlivé informace; uživatel musí být upozorněn před uložením nebo sdílením souboru.
- Mazání dat odstraní všechna aplikační data z IndexedDB. Aplikace nesmí slibovat bezpečné přepsání či forenzní vymazání média.
- Aplikace požádá o trvalé úložiště (`navigator.storage.persist()`) a uživateli srozumitelně sdělí, že export je jediná záloha.

### 6.3 Verze a migrace

- Verze exportního schématu ve formátu `major.minor.patch` je nezávislá na verzi aplikace a verzi Android databáze.
- **Verze aplikace a build** (`src/version.js`) jsou nezávislé na verzi exportního schématu, verzi IndexedDB i verzi tohoto dokumentu. Build je celé číslo, které roste o 1 při každém předání schválené verze a rovná se číslu v `SHELL_VERSION` (`sw.js`), shodu hlídá `tests/version.test.mjs`. Verze aplikace je `0.MINOR.PATCH` a mění se jen při vydání většího celku na žádost vlastníka; 1.0.0 až po klinické a právní revizi (12.3, 12.6). `app_version` v exportu má tvar `0.5.0+b18`. Historie verzí s daty vydání je v `src/changelog.js` a zobrazuje se v O aplikaci (`#/o-aplikaci`). Změny tohoto dokumentu se označují verzí nebo buildem v Příloze A.
- Kompatibilní přidání volitelných polí lze provést jako minor, oprava bez datové změny jako patch, nekompatibilní změna struktury nebo významu jako major.
- Každá migrace musí mít testy a zachovat původní export; nepodporovaná verze se nesmí tiše importovat.
- Kontrolní součet SHA-256 se počítá nad RFC 8785 (JCS) kanonickým JSON po odebrání `checksum`. Kontroluje integritu, nikoli identitu odesílatele ani autenticitu.
- **IndexedDB verze 2** přidává úložiště `body_moments` (jen přidání, existující data zůstávají; migrace je testována z databáze verze 1). Export 1.3.0 přidává volitelné `profile.abstinence_started_at` a volitelnou kolekci `records.body_moments`; exporty 1.0.0–1.2.0 se dál importují a chybějící kolekce se bere jako prázdná.
- **IndexedDB verze 3** přidává úložiště `care_actions` (jen přidání; migrace je testována z databáze verze 1 i 2). **Export 1.4.0** přidává volitelnou kolekci `records.care_actions` a formálně zavádí `relapse_events[].drinks` (4.2a); exporty 1.0.0–1.3.0 se dál importují a chybějící kolekce se bere jako prázdná.
- **IndexedDB verze 4** přidává úložiště `craving_episodes` (jen přidání; migrace je testována z databáze verze 1, 2 i 3). **Export 1.5.0** přidává volitelnou kolekci `records.craving_episodes` (4.6d); exporty 1.0.0–1.4.0 se dál importují a chybějící kolekce se bere jako prázdná. Pravidla, která schéma nevyjádří (konec ne před začátkem, tvar zpětného zápisu, odkaz na relaps jen u `drank`), hlídá kontrola integrity při importu.

## 7. Architektura a technologický stack

### 7.1 Fáze 1 — web

- Funkční PWA v čistém HTML/CSS/JavaScriptu s ES moduly; bez frameworku. Data v IndexedDB (6.2). Web app manifest a **service worker pouze pro předběžné uložení statických souborů aplikace (app shell) a pro samostatnou cache veřejných obrázků Sbírky (4.6g)**; service worker nesmí cachovat ani zpracovávat uživatelská data.
- `core.mjs` je jediným zdrojem pravdy pro výpočtovou logiku JavaScriptové verze. Výpočty zůstávají oddělené od UI, ukládání, lokalizace i herních pravidel.
- Aplikační moduly volají čisté funkce přes tenkou vrstvu adaptéru; výpočetní jádro nečte DOM, čas zařízení, síť ani úložiště. Adaptér zpřístupní jen funkce, jejichž výstup je schválen pro UI (viz 12.11).
- UI, úložiště, validace JSON schémat a export/import jsou samostatné části; nadměrné sdílení zodpovědností se nepřipouští.

### 7.2 Fáze 2 — Android

- Nativní aplikace v Kotlinu používá Room pro lokální trvalé uložení.
- Výpočtové jádro se přenese do Kotlinu jako samostatná čistá implementace se stejnými názvy, jednotkami, validacemi a chováním null/Infinity.
- `core_test_cases.json` je společným zdrojem referenčních případů pro JavaScript i Kotlin. Přenos musí prokázat shodu numerického chování v toleranci `1e-6` a projít doplňujícími okrajovými případy.
- Room entity mapují profil, check-iny, dotazníky, relapsy, achievementy, nápoje, záznamy baru a případná metadata. Exportní obálka se sestavuje z úložiště; není samostatnou databázovou entitou.
- PWA a Android zůstávají v první fázi oddělené lokální aplikace bez synchronizace.

### 7.3 Hranice modulů

Implementace má oddělit prezentační vrstvu, pravidla produktu, výpočtové jádro, validaci/datovou vrstvu, lokální úložiště, import/export a lokalizaci. Moduly profilu, check-inů, achievementů, virtuálního baru a rizikového dne mají komunikovat přes datovou vrstvu; nesmějí obcházet validaci ani zapisovat přímo do úložiště. Android port zachová tytéž funkční hranice v Kotlinu a Room.

Datová schémata dodaná pro tuto práci jsou umístěna v kořeni adresáře artefaktů; implementace musí respektovat skutečné relativní cesty v repozitáři. Konkrétně `core/core.test.mjs` čte `../core_test_cases.json`, takže `core/` a `core_test_cases.json` zůstávají sourozenci, a `export.schema.json` odkazuje na `./profile.schema.json` (a další), takže schémata zůstávají ve stejné složce.

## 8. Nefunkční požadavky

### 8.1 Soukromí a bezpečnost dat

- **NFR-01:** Fáze 1 nemá účty, cloudové API, analytické SDK, vzdálené zálohy ani telemetrii s uživatelským obsahem.
- **NFR-02:** Citlivá data zůstávají lokálně. Export je ruční, uživatelem zahájený a doprovázený upozorněním na citlivost souboru.
- **NFR-03:** Aplikace minimalizuje shromažďovaná data a nezobrazuje profilové zdravotní faktory, pokud k tomu není potřeba funkce.
- **NFR-04:** Ověřit závislosti na externích zdrojích a síťová volání; požadovaný provozní tok nesmí odesílat osobní údaje.
- **NFR-05:** Lokální uložení v prohlížeči (IndexedDB) není šifrováním dat a prohlížeč je může při nedostatku místa nebo po delší nečinnosti odstranit. Před vydáním zdokumentovat omezení pro sdílená zařízení, zálohy prohlížeče a ručně exportované soubory.

### 8.2 Přístupnost a použitelnost

- **NFR-06:** Klávesnicí ovladatelné rozhraní, viditelný fokus, popisky formulářů, chybové zprávy při poli a sémantické HTML.
- **NFR-07:** Kontrast, škálování textu, dotykové cíle a stavové informace nesmějí spoléhat pouze na barvu; cílit na WCAG 2.2 AA jako produktový cíl, ověřit testy přístupnosti. Stav: automatizované kontroly (axe-core, pravidla WCAG 2.0–2.2 A/AA a best-practice) nad všemi šesti obrazovkami i nad stavy s formuláři a potvrzovacími panely nehlásí žádné porušení; ovládání dotazníku jen klávesnicí a odkaz „Přeskočit na obsah“ jsou testovány; při šířce 320 px a 200 % textu nevzniká vodorovné posouvání (reflow). Zbývá ruční ověření čtečkou obrazovky (VoiceOver/TalkBack) a kontrola na skutečných zařízeních.
- **NFR-08:** Krátký každodenní check-in má být dosažitelný bez nutnosti vyplnit profil nebo řešit achievementy.
- **NFR-09:** Jazyk nesmí být stigmatizující, trestající ani slibovat zdravotní výsledek.

### 8.3 Offline a kompatibilita

- **NFR-10:** Veškeré hlavní funkce nad načtenými aplikačními soubory pracují bez síťových požadavků a zápisy probíhají lokálně.
- **NFR-11:** Service worker předem uloží statické soubory aplikace do verzované cache; po prvním úspěšném načtení aplikace funguje bez sítě. První spuštění vyžaduje připojení. Nová verze aplikace nahradí starou cache kontrolovaně (bez míchání souborů dvou verzí) a uživatel se o aktualizaci dozví. Obrázky katalogu „Můj svět“ (4.6g, asi 18 MB) nejsou v precache: service worker je ukládá do samostatné cache při zobrazení a na žádost stránky podle odemčených předmětů; bez sítě jsou k vidění ty, které už uložené jsou. Trvalá dostupnost nad rámec chování prohlížeče (vyčištění dat webu, evikce) se neslibuje.
- **NFR-12:** Testovat cílové mobilní a desktopové prohlížeče v aktuálně podporované matici, kterou tým před MVP zdokumentuje.
- **NFR-13:** Android aplikace musí fungovat bez přihlášení a bez připojení; databáze Room je lokální.

### 8.4 Lokalizace a formát

- **NFR-14:** Čeština je první a výchozí jazyk. Veškerý text oddělit od pravidel a identifikátorů; připravit rozhraní pro další jazyky.
- **NFR-15:** Data ukládat v kanonických strojových jednotkách podle schémat; preferované jednotky jsou pouze prezentační.
- **NFR-16:** Desetinné oddělovače, datum, čas, časové pásmo a měna se zobrazují lokalizovaně. Export zůstává strojově stabilní.

## 9. Testovací strategie

### 9.1 Výpočtové jádro

- Při každé změně spustit JavaScriptové testy `core.test.mjs` a všech šest případů z `core_test_cases.json`.
- Kotlin port spouští přesně stejné vstupy a očekávané hodnoty ze společného `core_test_cases.json`; tolerance absolutní `1e-6` pro hodnoty popsané testovacím souborem.
- Zachovat okrajové testy: záporné vstupy, neplatné ABV, neplatný věk, chybné pohlavní označení, nulové BAC, nulová β, nulové TBW a chybějící recovery parametry.
- Každé číslo v rozhraní sledovat k funkci jádra nebo k výslovně zdokumentovanému neklinickému pravidlu. Žádná duplicitní implementace převodu na promile mimo `toPromile()`.

### 9.2 Funkční a datové testy

- Schéma: validní/invalidní profil, check-in, dotazník, relaps, achievement, virtuální položka a export.
- Check-in: vytvoření, úprava, duplicitní datum, zpětné doplnění, nevyplněný den, přestupný rok, místní půlnoc a změna časového pásma.
- Relaps: oba režimy, zachování historie a achievementů, deterministické nové počítadlo.
- Bar: jednotky, ABV, počet, nulová cena, výpočet gramů a orientační úspory; záznam baru nikdy nemění check-in.
- Import/export: checksum, poškozený soubor, neznámá verze, ID kolize, chybějící drink reference a atomické odmítnutí neplatných dat.
- IndexedDB: vytvoření všech stores a indexů, `ConstraintError` při druhém check-inu téhož dne, rollback celé transakce při chybě uprostřed importu, smazání všech stores jednou transakcí, migrace `onupgradeneeded` a chování při `versionchange` ve více kartách.
- Service worker: instalace a aktivace, načtení aplikace v režimu offline po prvním načtení, výměna cache při nové verzi, žádná cache uživatelských dat.
- Soukromí: automatizovaný smoke test ověří, že základní provoz nevytváří odchozí požadavky s osobními daty.
- Přístupnost: automatizované kontroly plus manuální klávesnicové a čtečkové ověření.
- Dům: testy čisté logiky (`tests/scene.test.mjs`: katalog odpovídá plánu, texty ke všem předmětům, odemykání po N − 1 dnech, žádný předmět před 48 h, postup jako nejvyšší ze tří hodnot, uklouznutí nic neubírá, hodiny a budoucí kotva) a browserový test (`tests/browser/18_scene.py`: karta v hodinovém i denním režimu, nový den, uklouznutí, plný dům, vlastní hodnota mimo export, axe a reflow).
- Chuť: testy čisté logiky (`tests/craving.test.mjs`: stavba a uzavření záznamu, odvození délky, hranice 12 h, zpětný zápis, statistiky s minimálním počtem, šestý slot paliva), export 1.5.0 (`tests/export.test.mjs`) a browserový test celého toku (`tests/browser/16_craving.py`: zápis jedním klepnutím, časovač nahoru, uzavření, „Dal/a jsem si“, zpětný zápis, statistiky, export a import, axe a reflow).
- Rizikový dotazník: automatizované testy pravidel (monotónnost, „Nevím“ nikdy není „ne“, všechny úrovně, schéma záznamu) a browserový test všech výsledků jsou hotové pro testovací znění. Po schválení klinickým recenzentem je nutné je znovu projít s finálními otázkami a texty; před veřejným vydáním musí být logika schválena.

### 9.3 Pravidla změn

Jakákoli změna rovnice, konstanty, jednotky, datového schématu nebo významu uživatelského údaje vyžaduje aktualizaci dokumentace, společných testů a migrační strategie. Změna klinického textu vyžaduje revizi bezpečnosti a zdrojů.

## 10. Plán fází a milníků

### Fáze 0 — potvrzení kontraktů a bezpečnostního návrhu
- Zmrazit MVP pravidla check-inů, výpočtu série, achievementů, časového pásma a relapsu.
- Zkontrolovat skutečné cesty k podkladům, soulad JSON schémat, exportní checksum/JCS a chování zvoleného úložiště.
- Uzavřít otevřený bod 12.15 (doložení konvence 0,80 kg/kg) a rozhodnout 12.11 (zda UI koncentrační odhad vůbec potřebuje). Bod 12.14 (faktor 0,844) je uzavřen jako záměrná konvence.
- Klinická/adiktologická revize disclaimeru a návrhu dotazníku; do té doby bez automatického zdravotního doporučení.
- Ověřit citace a reprodukovatelnost výpočtů; označit omezení Watsonovy rovnice.

### Fáze 1 — PWA MVP
- Implementovat kostru bez frameworku (IndexedDB, service worker pro app shell, manifest), profil, check-in, lokální historii, dvě nastavení relapsu, základní achievementy a virtuální bar.
- Implementovat lokální export/import, mazání, validaci dat a ochranné texty.
- Spustit testy jádra a testy soukromí, přístupnosti, offline chování a mobilního UI.
- Nevydávat neověřenou timeline jako zdravotní obsah.

### Fáze 2 — klinicky revidovaný bezpečnostní tok
- Doplnit finální klinicky revidované otázky, prahy a české texty dotazníku rizikového dne.
- Zajistit, že doporučení lékaře odpovídá schváleným pravidlům a že žádná větev nevyvozuje „bezpečné pokračovat bez pomoci“.
- Zopakovat klinickou i technickou regresi před veřejným nasazením.

### Fáze 3 — Android
- Přenést moduly do Kotlinu, implementovat Room a migrace.
- Portovat jádro a spustit sdílené referenční testy `core_test_cases.json` i okrajové případy.
- Ověřit lokální export/import kompatibilní s PWA obálkou; bez synchronizace.

### Fáze 4 — rozšíření
- Vyhodnotit moduly zdravého jídla, vitaminů a sportovních bonusů, případně další personalizaci.
- Každý nový modul má samostatný scope, datovou minimizaci, evidenční revizi, přístupnost a testovací sadu.

## 11. Rizika a mitigace

| Riziko | Dopad | Mitigace |
|---|---|---|
| Náhlé vysazení může být pro některé osoby zdravotně nebezpečné. | Vysoký; gamifikace by mohla podporovat nebezpečné jednání. | Výrazný, klinicky revidovaný disclaimer; doporučení odborné pomoci; žádný detox plán ani tvrzení o bezpečnosti; revize dotazníku před aktivací. |
| Neověřené časové body obnovy v `timeline.json`. | Zavádějící zdravotní tvrzení a falešná očekávání. | Veřejné zdravotní texty nepublikovat bez individuální revize tvrzení; `source_status: unverified` respektovat; nulové číselné tau/Rmax. |
| Watson a Widmark jsou populační odhady, ne osobní měření. | Falešná přesnost nebo nebezpečné rozhodnutí. | V MVP nezobrazovat jako nástroj pro řízení/bezpečnost; nepovinné vstupy; jasná omezení, validace a odborná kontrola. |
| Koncentrační odhad z `core.mjs` je záměrně o 18,5 % vyšší než podle zdroje (12.14). | Nesprávná interpretace odhadu, falešná jistota nebo zbytečná obava. | BAC se v UI nezobrazuje, dokud není rozhodnuto o 12.11; adaptér jádro nezpřístupňuje; odchylka od zdroje je zdokumentována. |
| Sexuální dimenze Watsonovy rovnice nepokrývá identitu všech uživatelů. | Vyloučení nebo chybný výpočet. | Umožnit `intersex`, `other`, `prefer_not_to_say` v profilu; rovnici nespouštět bez definovaného vstupu; vyřešit otevřenou otázku vhodného alternativního modelu. |
| Zastaralé soubory aplikace v cache service workeru po vydání nové verze. | Uživatel běží na staré verzi nebo na směsi souborů dvou verzí. | Verzovaná cache, mazání starých cache při aktivaci, kontrolovaná aktualizace, test výměny cache. |
| IndexedDB není šifrované a prohlížeč ho může odstranit (nedostatek místa, vyčištění dat webu, u některých prohlížečů i nečinnost). | Ztráta dat nebo expozice na sdíleném zařízení. | `navigator.storage.persist()`, jasné upozornění na zálohu exportem, zdokumentovaná omezení, test chování v cílových prohlížečích. |
| Rozdíl v datech/časových pásmech mezi PWA a Androidem. | Nesprávné série a duplicitní check-iny. | Ukládat lokální kalendářní datum podle schématu, RFC 3339 pro události, specifikovat chování změny pásma a testovat přestupné dny. |
| Úspory nebo virtuální alkohol působí jako skutečná spotřeba. | Nesprávná interpretace, stud nebo rizikové chování. | Oddělit virtuální bar od abstinenčního záznamu; vždy označit orientační a uživatelem zadané údaje. |

## 12. Otevřené body a neověřené položky

1. **Recovery `tau` a `Rmax`:** pro všechny systémy zůstávají null, dokud nejsou nalezeny a přezkoumány odpovídající zdroje. Profilové modifikátory rychlosti `k` a stropu `Rmax` jsou návrh, nikoli hotový model.
2. **Primární zdroj Watson:** ověřit původní publikaci, definice, koeficienty, jednotky a populaci; aktuální podklad označuje stav jako částečně ověřený.
3. **Dotazník rizikového dne (implementován v testovacím znění, 4.4a):** otázky, závažnost odpovědí, pravidla doporučení lékaře, eskalace a české kontakty (155, 112, 116 123 včetně ověření názvu a dostupnosti linky) musí posoudit lékař/adiktolog a právní/produktový recenzent. Do revize zůstává označení „testovací“ a bez revize se aplikace nesmí veřejně vydat jako ověřený bezpečnostní nástroj. Rozhodnutí o zpřísnění nebo uvolnění pravidel (zejména `advice` pro každého, kdo označí pravidelné pití) patří revizi. Verze otázek se ukládá v záznamu jako `questionnaire_version` (`test-1`; schéma exportu 1.2.0, 12.12).
4. **Pohlaví mimo male/female:** vyřešit bezpečný postup, když profil obsahuje `intersex`, `other` nebo `prefer_not_to_say`, a zda je pro jiný validovaný výpočet dostupná vhodná rovnice. Do rozhodnutí nepřiřazovat odhad.
5. **Název aplikace (uzavřeno):** Ember Pledge. Název je v manifestu, záhlaví, README a testech; ikony jsou zatím zástupné (12.7).
6. **Právní a zdravotní disclaimer (testovací znění implementováno):** pracovní znění je v aplikaci označené jako testovací (4.5, `cs.disclaimer` v `src/i18n/cs.js`). Před veřejným vydáním je nutné finální české znění schválit lékařsky a právně, ověřit čísla (155, 112) a doplnit případné odborné kontakty a pravidla souhlasu; po změně textu zvážit, zda se má potvrzení vyžádat znovu (čas potvrzení je uložen, verze textu zatím ne). Schválení se nesmí tvářit jako provedené, dokud neproběhne.
7. **Offline a instalace PWA:** ověřit chování service workeru (precache app shellu, aktualizace verze, instalace na Androidu a iOS) a hosting (HTTPS, hlavičky cache pro `sw.js` a `index.html`). Rozhodnutí použít service worker je uzavřeno, rozsah jeho cache nikoli.
8. **Check-in série (uzavřeno):** pravidlo schváleno ve variantě A (viz 4.2): neabstinentní den = check-in `abstinent: false` nebo relapsová událost; nezapsané dny sérii nepřerušují a nejsou potvrzené; potvrzené dny se počítají odděleně. Výchozí režim `reset_streak` je potvrzen vlastníkem; profil jen s `settings` při první změně režimu (viz 4.2) zůstává implementačním předpokladem k potvrzení. Doplnění minulosti je v Historii implementováno bez limitu zpětně (budoucí dny nelze zapsat; odpověď se nepředvybírá) — implementační předpoklad k potvrzení, případný limit je změna jedné podmínky. Zobrazení nezapsaných dnů: v Historii jako „Bez záznamu“, v Dnes jako počet v rámci série. Aktuální datové schéma neobsahuje datum zahájení cíle; MVP nesmí takovou hodnotu tiše předpokládat. Doplněno (4.2a): abstinenci lze potvrdit jen za uzavřený den.
9. **Achievement katalog (rozhodnuto, zbývá potvrdit detaily):** milníky počítají jen potvrzené dny. Dny 1–14 každý den, dále 16., 18., 20., 23., 26. a 29. potvrzený den. Kalendářní milníky se počítají od prvního potvrzeného dne po kalendářních měsících: první (`month-1`) uzavírá první měsíc (28–31 dní), dále za rok 3 milníky v první půlce a 2 ve druhé, poslední vždy uzavírá rok (365 dní). Návrh měsíců k potvrzení: 1, 3, 6 | 9, 12, a stejně každý další rok (13, 15, 18 | 21, 24 …); implementace generuje 10 let. Klíč `achievements_unlocked` je `id` (jedno odemčení na milník; složený klíč z README se nepoužije). Texty musí být neutrální (od prvního zapsaného dne, ne „měsíce bez alkoholu“); nesmí přebírat neověřená tvrzení z timeline. Podmínka kalendářních milníků viz 12.22 (90 % potvrzených dnů, čeká na potvrzení).
10. **Úložiště PWA:** IndexedDB je zvoleno (6.2). Ověřit kvótu, `navigator.storage.persist()`, chování při evikci (zejména Safari/iOS), chování při `versionchange` ve více kartách a migrace v `onupgradeneeded`.
11. **Model BAC ve vlastním UI (rozhodnuto: připravit, nezobrazovat):** odhad koncentrace se implementuje až po klinické revizi. Do té doby je jádro za vypínačem `BAC_UI_ENABLED = false` v `src/core-adapter.js` a v aplikaci (karta ve Virtuálním baru) je uživateli sděleno, že se čeká na klinickou revizi; nezobrazuje se žádné číslo. Před zapnutím je nutné vyřešit 12.4 (pohlaví mimo male/female), samostatnou revizi uživatelského rizika a doplnit formulář profilu (12.21). Odhad se nikdy nepoužívá k posouzení způsobilosti či bezpečnosti.
12. **Měna a jednotky (měna rozhodnuta):** volitelné `settings.currency` jako kód ISO 4217 (vzor `^[A-Z]{3}$`), výchozí CZK při nepřítomnosti. Přidáno do `profile.schema.json` jako minor verze schématu exportu 1.1.0; exporty 1.0.0 se dál importují. **Jednotky (uzavřeno):** volba metric/imperial je v Nastavení, přepočet se uplatní okamžitě a data zůstávají kg/cm/ml. Schéma exportu 1.2.0 přidalo volitelné `questionnaire_version` u záznamů dotazníku (testovací znění `test-1`); exporty 1.0.0 a 1.1.0 se dál importují. Otevřené zůstává zaokrouhlování částek.
13. **Klinické tvrzení versus disclaimer:** určit, kdo je vlastníkem průběžné revize zdravotního obsahu a jak se verzují zdroje a schválení.
14. **Faktor 0,844 v `widmarkPeakGPerL` (uzavřeno: záměrná konvence):** `core.mjs` počítá `gramsAlcohol / tbwL`. Zdroj (`BezALk365.txt` §3: `r_g/L = TBW / (0,844 · m)`, tedy `C = 0,844 · A / TBW`) i kontrolní případ v MRD v0.1 (40 g, muž, 80 kg, 180 cm, 35 let → 0,7445 g/L, 4,96 h) dávají hodnotu o faktor 0,844 nižší; jádro vrací pro týž případ 0,8821 g/L a 5,88 h, tedy o 18,5 % víc. Rozhodnutí vlastníka produktu: jádro zůstává, jde o konzervativnější odhad (vyšší koncentrace, delší čas do nuly). Důsledky, které platí dál: (a) `SPEC_CORE.md` a `core_test_cases.json` se nemění a Kotlin port musí reprodukovat jádro, nikoli zdroj; (b) texty aplikace nesmějí tvrdit shodu se zdrojem ani s Widmarkovou rovnicí; (c) tři případy `widmark_*` v `core_test_cases.json` dosazují `r × hmotnost` (Widmarkův distribuční faktor vztažený ke krvi) jako `tbwL`, což není totéž co TBW u případů `watson_*`: jsou to testy aritmetiky funkce, nikoli důkaz správnosti modelu; (d) zdroj uvádí β v ‰/h (model používá g/L/h) a rozsah 0,10–0,20 pro běžné konzumenty, kdežto `model_constants.json` má 0,10–0,22. Zobrazení koncentračního odhadu uživateli řeší bod 12.11.
15. **Doložení konvence 0,80 kg/kg a 0,844 kg/L:** `model_constants.json` je vede jako `convention_locked` bez zdroje a hustotu ethanolu 0,789 g/mL jako `unverified: source needed`. Doplnit zdroj nebo odůvodnění před jakýmkoli klinickým použitím; nepřipisovat Watsonovi 1981 (5.3).
16. **Datová kvalita `timeline.json`:** (a) `source_file` je `365dbez_alk_den_po_dni.txt`, v projektu je `Bez_Alkace_Den_po_dni.txt`; (b) pole `sources[]` u záznamů d019, d023, d030, m07 a y4 je useknuté na tečce za „et al.“ a v „51Cr-EDTA“, takže nejsou použitelné jako citace; (c) `warning_flags` vznikly podle klíčových slov a nelze je použít jako bezpečnostní filtr (m06 je označen kvůli „záchvatům fibrilace síní“, h006 a h015 popisující odvykací okno označeny nejsou); (d) `source_status` ve `timeline.schema.json` připouští pouze `unverified`, schéma tedy nezachytí stav revize; (e) texty m04, m09, m12 a y1 tvrdí nárůst nebo upregulaci D2 receptorů v konkrétních obdobích, což naráží na zarážku z 5.2 (Volkow 2002); (f) pořadí `entries` není chronologické (h001, d001, m01, y1, pak h002 …), aplikace musí řadit podle `offset_hours`. **Stav (2026-12-09):** literatura je zrevidována (`docs/timeline_review.md`); body (a), (b), (c), (e) a (f) mají navržené opravy v `docs/timeline_review.json`, (d) čeká na rozšíření schématu. `timeline.json` nebyl přepsán a všechny jeho záznamy zůstávají `unverified`, dokud se overlay nesloučí. Revize je částečná: hodinové a odvykací záznamy, EtG, CDT, PEth, MCV a tvrzení o kostech, nervech, hormonech a imunitě nebyly ověřeny.
17. **Chybějící podklad (uzavřeno):** `timeline_import_report.md` v projektu není; jeho roli přebírá `docs/timeline_review.md`.
18. **Položky z MRD v0.1, které tento MRD nepřebírá:** kalorie (7,1 kcal/g), definice standardního drinku (WHO 10 g, NIAAA 14 g, ČR 16 g), metoda relapsu „částečný návrat“ (nahrazena `log_lapse`), stav systémů těla z matice obnovy. Potvrdit, že jde o záměrné vypuštění z MVP.
19. **Mezery schématu oproti MRD:** `drinking_history[]` má všech pět polí povinných, takže nelze uložit položku bez ceny (FR-02 říká dobrovolně); `health_factors.sleep` není nullable, a `sample_export.json` proto používá řetězec `not_provided` místo `null` (6.1); schémata nevynutí unikátní `date` check-inu, referenční integritu `drink_id` ani unikátní ID achievementu, to musí hlídat datová vrstva (6.2). Obálka exportu vyžaduje člen `profile`, ale profil je volitelný; `src/data/export.js` proto bez profilu exportuje `{}` a při importu se uloží prázdný profil. Potvrdit, nebo zavést nullable `profile` v další minor verzi schématu.
20. **Množství při uklouznutí a zpomalení postupu:** množství se nově ukládá (4.2a, `relapse_events[].drinks`), ale neabstinentní den dál nezapočítává body a číselné zpomalení dalšího postupu podle množství nemá žádný podložený model (`tau` a `Rmax` zůstávají null). Rozhodnutí, zda a jak množství ovlivní postup, zůstává otevřené.
21. **Úprava profilu v UI (implementováno, k potvrzení):** formulář profilu je v Profil a nastavení (4.1). K potvrzení: (a) formulář profilu `settings` nevytváří ani nemění (jednotky jsou v Nastavení); (b) horní meze překlepů hmotnost ≤ 500 kg a výška ≤ 300 cm jsou jen ochrana ve formuláři, schéma je nemá; (c) řádek „obvyklé pití“ se uloží jen kompletní (schéma vyžaduje všech pět polí, 12.19); (d) volba jednotek se řídí Nastavením (12.12); (e) pohlaví `intersex`/`other`/`prefer_not_to_say` se ukládá, ale blokuje budoucí BAC (12.4). Měna zůstává v nastavení Virtuálního baru.
22. **Podmínka kalendářních milníků (doporučení implementováno, čeká na potvrzení vlastníka):** vlastník rozhodl, že kalendářní milníky lze získat jen při garantovaném postupu a za nic jiného se neodměňují; přesné pravidlo přenechal na doporučení. Implementováno: období se počítá od začátku aktuálního souvislého běhu (první potvrzený den, po neabstinentním dni den po něm) a milník se odemkne, když kalendářní doba uplynula a potvrzených dnů v ní je alespoň 90 % (`MIN_CONFIRMED_SHARE` v `src/domain/achievements.js`, zaokrouhleno nahoru). Důsledek k potvrzení: po neabstinentním dni se kalendářní počítání začíná znovu od dne následujícího, takže další kalendářní milníky lze získat až po novém uplynutí doby; již odemčené zůstávají vždy. Neodemčený milník s uplynulou dobou se v Úspěších zobrazí jen jako neutrální poznámka. Texty zůstávají „od prvního zapsaného dne“, ne „bez alkoholu“.

23. **Obsah vrstvy Tělo (implementováno v testovacím znění, 4.6):** texty, úrovně opory a odkazy neprošly klinickou revizí. K rozhodnutí: (a) zda zobrazovat odkazy na zdroje uživateli; (b) zda ponechat fáze s úrovní `unverified` (játra za 3 měsíce, střeva po 90 dnech); (c) zda se do aplikace dostane něco z `timeline_review.json` (zatím ne). Revize literatury je částečná (12.16).
24. **Hodinový režim Těla (implementováno v testovacím znění, 4.6a):** k potvrzení: (a) hranice 48 hodin pro hodinový režim a 72 hodin pro pruh 155/112; (b) názvy a hranice kapitol (6, 12, 24, 36 h) jsou herní členění, ne klinické; texty a obecná tvrzení o načasování musí projít klinickou revizí (12.3); (c) check-in „Ne“ nemá čas a kotvu neposouvá, uživatel musí použít „Uklouzl/a jsem“ (možné doplnit dotaz na čas u odpovědi „Ne“); (d) relapsy dovezené před verzí 1.3.0 mají čas jen tak, jak byl zapsán, a posouvají kotvu; (e) odpočet je bez notifikací, které jsou odložené (mise nahradily potřeby strážce ohně, 4.6c a 12.26); (f) zápisy `body_moments` se při uklouznutí nepřesouvají, patří běhu podle svého času; (g) **denní fáze plamene (rozhodnuto vlastníkem, 4.6):** po 48 hodinách plamen viditelně nezmizí; vyšší z dnů od kotvy a nejvyššího milníku určuje úroveň, karta oznamuje vstup do nové fáze a další vylepšení. Důsledek k potvrzení: úroveň plamene může předběhnout potvrzené dny (je to dekorace, ne milník), po uklouznutí se plamen rozhoří znovu od hodin a získané milníky zůstávají; (h) po 48 h se plamen proti konci hodinové fáze zmenší (úroveň uhlík je menší než konec hodinové cesty), rozhodnuto vlastníkem; (i) velikosti plamene na úroveň v `flame-art.js` jsou odhad podle reference a čekají na vizuální schválení.
25. **Uzavírání dne a zápis nápojů (implementováno, 4.2a):** rozhodnuto vlastníkem: (a) hranice dne je místní půlnoc (večer přesahující půlnoc se tedy rozdělí na dva neabstinentní dny; případné nastavení „konec dne“ je změna jedné konstanty a není implementováno); (b) u relapsu se ukládá všechno, co uživatel zadá (nápoj z katalogu i vlastní, počet, objem, síla, poznámka); (c) „Začít novou sérii“ je dostupné vždy, při už běžící sérii po potvrzení; (d) testovací data se nemigrují. (e) schéma `relapse_events[].drinks` je kompatibilní přidání volitelného pole, takže patří do minor verze exportu; **schváleno vlastníkem: 1.4.0 společně s `care_actions`** (6.3). K potvrzení: (f) sémantika `abstinence_started_at` se rozšířila z „čas poslední sklenice“ na „začátek série“ (popis ve schématu profilu upraven); (g) rizikový den (`runDayOf`) se počítá jako dosud od dne po posledním neabstinentním dni a nečeká na potvrzený den (jinak by dotazník zmizel právě v prvních dnech).
26. **Strážce ohně a potřeby (implementováno v testovacím znění, 4.6c):** rozhodnuto vlastníkem (doporučené varianty z `GAME_DESIGN.md`): `care_actions` se exportují, export 1.4.0, postava je abstraktní silueta, okno potřeb v hodinovém režimu je 6 hodin, role se jmenuje „Strážce ohně“ (pracovní název). K potvrzení: (a) pět potřeb, jejich znění a pózy jsou herní, ne léčebné; texty musí projít klinickou revizí (12.3), zejména „Lehnout si a odpočinout“ a „Pět pomalých nádechů“, aby nepůsobily jako léčebná rada; (b) strop paliva 6 jednotek a vliv nejvýše 0,06 velikosti plamene; (c) zpětné odškrtnutí smaže záznam potřeby v aktuálním okně (nic jiného se nemaže); (d) krok splněný po nové kotvě se počítá do nového běhu (např. relaps nahlášený se zpětným časem); (e) v denním režimu je okno kalendářní den; (f) vzhled siluety a póz čeká na vizuální schválení; (g) mise z 4.6a a jejich lokální uložení jsou nahrazeny bez migrace; (h) „Potřebuju pomoc“ vede na stránku dotazníku, samostatná krizová obrazovka není.
27. **Chuť (implementováno v testovacím znění, 4.6d):** rozhodnuto vlastníkem (doporučené varianty z `DESIGN_craving.md`): samostatné úložiště `craving_episodes`, šestý slot paliva sdílený s pocitem, tlačítko na kartě Strážce a na Dnes, zpětný zápis povolen (počítá se do počtů, ne do délky), pevný seznam spouštěčů a „co jsem zkoušel/a“, měkká karta po 60 minutách, chuť není achievement, DB verze 4 a export 1.5.0, nepovinná síla 1–5. K potvrzení: (a) tvrzení „chuť trvá asi 15 minut a odezní“ není v podkladech projektu ani v dohledané literatuře doloženo; aplikace ho proto nepoužívá a délku jen měří; kdyby se doložilo, musí je potvrdit klinická revize; (b) seznam spouštěčů, pět pásem délky a hranice 60 minut jsou pracovní a patří klinické revizi (12.3); (c) hranice 12 hodin do stavu „nevím“ a minimální počty pro zobrazení čísel (5, 10, 3); (d) texty „Trvá to dlouho“ a „Říct to někomu“ nesmějí působit jako léčebná rada; (e) „co jsem zkoušel/a“ je jen přehled, aplikace nic netvrdí o příčině úlevy; (f) vizuální podoba karet a plamene při chuti čeká na schválení; (g) odloženo: statistika „kdy v běhu“ (hodiny a dny od kotvy, C2) a hvězdné kameny ohniště (C3); (h) karta „Ještě ti trvá chuť?“ má místo dvou tlačítek jeden odkaz na obrazovku chuti, kde je „Odeznělo to“ s volbou času.
28. **Dům (implementováno v testovacím znění, 4.6e):** rozhodnuto vlastníkem (build 19): (a) uklouznutí dům neubírá, postup je vyšší z dnů od kotvy a počtu potvrzených dnů za celou dobu; (b) build 19 je čistý modul a textová karta bez grafiky, bez změny databáze a exportu; (c) kameny chutí se kladou podél ohniště, po 30. dni na kamennou plošinu. K potvrzení: (a) **odchylka od schváleného znění:** k oběma hodnotám je přidána třetí, nejvyšší dosud ukázaná hodnota uložená lokálně v `metadata` (neexportuje se); důvod: test ukázal, že bez ní by po uklouznutí zmizely uplynulé, ale nepotvrzené dny a dům by se zmenšil, což odporuje „nic se neubírá“; alternativy (odvozovat dny z dřívějších běhů, nebo použít jen milníky) se nehodí, protože „Začít novou sérii“ přepisuje začátek a milníky jsou po 14. dni příliš hrubé; (b) základní scéna dne 1 a vlněná přikrývka dne 2 jsou od builda 20 součástí obrazu (12.29); (c) po 31. dni nic nepřibývá, dokud nepřijde další koncept; (d) volba režimu (Medieval, Survivor, Tea House, Cyberpunk) jako nastavení vyžaduje nové pole a tedy export 1.6.0, čeká na schválení čísla verze; (e) texty předmětů a jejich „účinky“ jsou pracovní a patří klinické revizi (12.3), zvlášť u předmětů spojených s potřebami (spánek, voda, dech); (f) grafiku dodá vlastník, rozložení vrstev a stavy funkčních předmětů se určí až s ní.
29. **Malovaný domov (implementováno v testovacím znění, 4.6f):** rozhodnuto vlastníkem (build 20, zpráva „1 ano / … / 3 ano, ať nic nezmizí, prostě oheň se přesune do domu“): (a) 2. den přibude jako 30. předmět „Vlněná přikrývka“ (ve 24. hodině); (b) oheň se přesouvá do scény a zůstává stejně k dispozici, vše ostatní se zachová, mění se jen grafika; (c) nejvyšší dosud ukázaný postup zůstává lokální a nic nemizí; (d) obraz začíná větším výřezem na oheň a postavu a s dny se rozšiřuje. K potvrzení: (a) vzhled schvaluje vlastník na nasazené verzi; kotevní body z balíčku byly přibližné (předměty se vznášely, build 20), od buildu 21 je nahrazuje model podlahy a od buildu 22 jsou závazné podklady „Isometry v0.2“ (4.6f); změna ohniště uprostřed místnosti na krb u stěny, větší krb od 14. vizuálního dne a nové malé předměty jsou jen vzhledové varianty, vlastník je schvaluje na nasazené verzi; (b) čtení u knihovny a přikládání do ohně (pózy „read“ a „tend_fire“ z balíčku) zatím nemají spouštěč: čtení by mohlo být podáním existující volby „Zaměstnat se něčím jiným“ v obrazovce chuti, nová hodnota by změnila schéma záznamů a export (1.6.0); přikládání je navrženo jako podání po splněné potřebě od 8. dne (koš s dřívím); obojí čeká na schválení; (c) volba vzhledu Strážce (ženská varianta z balíčku „Avatar Addon“) by potřebovala uložené nastavení: lokální pole v `metadata`, nebo export 1.6.0; čeká na schválení; (d) obrazy jsou malé na úzkém displeji (320 px); možné je rozbalení na celou šířku, čeká na odezvu z testování; (e) abstraktní silueta Strážce (4.6c) zůstává v kódu, ale Tělo ji nekreslí; po schválení vzhledu se může odstranit.
30. **Sbírka 365 (implementováno v testovacím znění, 4.6g):** rozhodnuto vlastníkem (build 23, zpráva „korbel a kalich necháme / popisy ok, navrhni / jinak souhlas“): (a) build 23 přidává katalog a pořadí 365 předmětů a kartu „Sbírka“, klepnutí s detailem následuje; (b) obrázky mají samostatnou cache v service workeru, ne precache (mění 7.1 a NFR-11); (c) Korbel a Kalich zůstávají s původním názvem; (d) popisy předmětů navrhne Claude. K potvrzení: (a) **zmenšení obrázků:** bezeztrátový WebP má 18,3 MB; ztrátový (kvalita 90) by měl asi 8,5 MB s průměrnou odchylkou asi 3 z 255, zatím nepoužito, protože podklad je závazný; (b) 15 předmětů má v balíčku otevřenou historickou otázku (např. kvadrant místo dalekohledu, zimní chvojí místo adventního věnce) a mají se v detailu označit jako pracovní; (c) předměty se zobrazovacími pravidly (zbraně bez boje, historické léčitelství bez tvrzení o účincích, kulturní a náboženské předměty) a názvy typu „Léčivé masti“ nebo „Lektvar“ je třeba před veřejným vydáním projít s ohledem na zásadu bez tvrzení o těle (1.4); (d) kolik předmětů se vejde do stávající místnosti a kolik potřebuje nový prostor: podle zón balíčku 126 z 365 (dílna, dvůr, stáj, voda a venkovní zóny), plán rozložení čeká na schválení; (e) popisy a „účinky“ předmětů jsou pracovní a patří klinické revizi (12.3).
31. **Můj svět (implementováno v testovacím znění, 4.6g):** rozhodnuto vlastníkem (build 24, zprávy „chtěl bych to sloučit, s tím že všechny předměty se pak zobrazí v domě“ a „ano“ k návrhu): (a) karty „Dům“ a „Sbírka“ jsou jedna karta „Můj svět“ na Těle, obraz domu se nemění; (b) čtyři zóny (Dům 170, Knihovna 75, Dílna 53, Zahrada 67): předměty, které balíček váže na existující místo v obraze domu, patří do domu; (c) šest dnů domu bez protějšku v katalogu je v sekci „Vybavení domu“, sedm základních předmětů v sekci „Základ domu“; (d) zamčená zóna je jeden řádek a otevře se prvním předmětem; (e) export 1.5.0, databáze 4 a verze aplikace 0.5.0 beze změny. Další kroky (bez schválení nejsou součástí buildu): klepnutí s detailem a popisy (build 25), přiblížení (build 26), nové scény po dodání grafiky, grafický redesign (samostatná řada; musí zachovat pruh 155/112 do 72 hodin, trvalé upozornění na Těle, štítek „Testovací verze“, předpoklady u úspory a zdravotní údaje jen podle volby funkce, 4.1, 4.5, 4.6, FR-11). Modulární model (motiv × zóna) je v `DESIGN_world_365.md` v projektu.

## 13. Akceptační kritéria MVP

MVP je přijatelné k vydání pouze při splnění všech kritérií:

1. PWA je implementována v čistém HTML/CSS/JavaScriptu s ES moduly; nepoužívá framework. Data ukládá do IndexedDB; service worker cachuje pouze statické soubory aplikace.
2. Všechna data zůstávají lokálně; není účet, cloudová služba, synchronizace ani analytické odesílání osobních dat.
3. Profil je volitelný; uživatel může vytvořit, upravit a smazat svůj profil a může používat aplikaci bez zdravotních údajů.
4. Denní check-in validuje denní datum, abstinenci, náladu a příznaky podle schématu, nepovolí nechtěné duplicity a neoznačuje chybějící den jako abstinentní a nedovolí potvrdit abstinenci dne před jeho skončením.
5. Oba režimy relapsu lze přepnout; jejich chování je zdokumentované a otestované; relaps nemaže historii ani získané odměny.
6. Achievementy mají viditelná deterministická pravidla, nejsou klinickými tvrzeními a nezakládají se na časové ose s neověřenými tvrzeními.
7. Virtuální bar vypočítá přesně definované gramy a orientační úspory, zřetelně je označí jako virtuální a neovlivní check-in skutečné abstinence.
8. Veřejné vydání: automatické doporučení dotazníku rizikového dne smí být zapnuté jen s doloženou klinickou revizí otázek, prahů, textů a bezpečnostního toku. Testovací sestavení (4.4a) obsahuje neschválené testovací znění označené jako testovací.
9. Výpočty z `core.mjs` odpovídají `SPEC_CORE.md`; interní koncentrace a rychlosti používají g/L a g/L/h; dělení 1.055 se provádí pouze v `toPromile()`; beta výchozí 0.15 a rozsah 0.10–0.22; recovery parametry neznámé zůstávají null. Koncentrační odhad se v UI nezobrazuje, dokud není rozhodnuto o bodu 12.11; odchylka od zdroje o faktor 0,844 je zdokumentována v bodě 12.14.
10. Nezobrazují se neodůvodněné číselné křivky dopaminu ani číselné tau/Rmax; Volkow 2002 není používán jinak než jako horní mez uvedená výše.
11. Šest případů `core_test_cases.json` i okrajové případy `core.test.mjs` projdou v JS; Kotlin port bude při své fázi používat stejný JSON a toleranci `1e-6`.
12. Export odpovídá `export.schema.json`; import ověří verzi, schéma a checksum; neplatný import nezmění stávající data; mazání dat funguje po potvrzení.
13. Čeština je kompletní pro hlavní toky; základní formuláře jsou ovladatelné klávesnicí, čitelné při zvětšení a používají sémantické popisky a přístupné stavové zprávy.
14. Po prvním úspěšném načtení aplikace funguje bez sítě (ověřeno v režimu offline). První spuštění bez sítě a zachování dat po vyčištění dat webu se neslibují a jsou zdokumentovány.
15. Klinický disclaimer je viditelný, právně a zdravotně revidovaný a uživateli srozumitelný; výpočty ani upozornění nejsou prezentovány jako diagnóza, lékařská rada či test způsobilosti.

## 14. Podklady a zdroje pravdy

Tento MRD vychází z existujících artefaktů v kořeni dodaného adresáře: `model_constants.json`, `core_test_cases.json`, `timeline.schema.json`, `timeline.json`, `core.mjs`, `core.test.mjs`, `SPEC_CORE.md`, `profile.schema.json`, `records.schema.json`, `bar.schema.json`, `export.schema.json`, `sample_export.json` a `README.md`. Zdrojové texty časové osy a výpočtů jsou `Bez_Alkace_Den_po_dni.txt` a `BezALk365.txt`. `timeline_import_report.md`, který měl sloužit jako kontrolní záznam importu časové osy, v projektu není (12.17); stav `unverified` je nutné respektovat i bez něj. Dokument `MRD v0.1` je starší návrh; při rozporu platí tento dokument.

Při implementačním rozporu mají přednost uzamčená produktová rozhodnutí v tomto MRD pro stack, lokální provoz, jednotky a limity zdrojů; pro výpočtové chování JavaScriptu je zdrojem pravdy `core.mjs` a `SPEC_CORE.md`; pro datový tvar příslušné JSON schéma. Rozpor nebo změna kteréhokoli kontraktu se musí zapsat do verzované specifikace a testů, nikoli řešit skrytou odchylkou v UI.

## Příloha A — Záznam revize

Změny proti předchozímu znění MRD.md (číslo verze nezměněno, čeká na schválení):

| Místo | Změna | Důvod | Verze / build |
|---|---|---|---|
| 6.2, 7.1, 8.3 (NFR-11), 13.1, 13.14, 12.7, 12.10, 10, 11 | Stack změněn z `localStorage` bez service workeru na IndexedDB + service worker (app shell) + manifest. | Rozhodnutí uživatele; původní znění odporovalo README (návrh IndexedDB), MRD v0.1, FR-14 (atomický import není v `localStorage` možný) i samotnému pojmu PWA (NFR-11 vylučoval offline). | 0.1.0 |
| FR-03, 6.2 | Unikátní index `date` pro check-iny. README uváděl „neunikátní“. | FR-03 žádá jeden záznam na den. | 0.1.0 |
| FR-14 | Atomicita upřesněna: jedna IndexedDB transakce. | Odpovídá zvolenému úložišti. | 0.1.0 |
| 5.1, 5.3, 7.1, 9.2, 11, 12.14, 12.15, 13.9 | Faktor 0,844: rozhodnutí vlastníka, že jádro zůstává jako záměrná konvence (12.14 uzavřen); BAC se v UI dál nezobrazuje do rozhodnutí 12.11. Opraven údaj „0.80 g/L“ na kg/kg; vyloučena citace Watson 1981, nikoli konvence 0,80 kg/kg. | Ověřeno výpočtem: jádro je o 18,5 % výše než zdroj a kontrolní případ z v0.1. | 0.1.0 |
| 12.8, 12.9, 12.12, 12.16–12.19 | Doplněny nově zjištěné nesrovnalosti (relaps vs. check-in, katalog achievementů, měna ve schématu, vady `timeline.json`, chybějící podklad, vypuštěné položky v0.1, mezery schémat). | Křížová kontrola dokumentů a schémat. | 0.1.0 |
| 4.2, 12.8, 12.20 | Uzamčeno pravidlo série a potvrzených dnů (varianta A), definice neabstinentního dne, bod za neabstinentní den nepřiznán; 12.8 uzavřen, nový bod 12.20. | Rozhodnutí uživatele; implementace `src/domain/streak.js` s testy. | 0.1.0 |
| 4.2, 12.8 | Zobrazení Dnes (check-in, série, přepínač režimu) implementováno; výchozí `relapse_mode` = `reset_streak`, profil jen s `settings` při první změně režimu. | Implementace `src/ui/today.js`, `src/domain/today.js`; předpoklady k potvrzení v 12.8. | 0.1.0 |
| 4.2, 6.2, 12.8, 12.21 | Implementována Historie (měsíční přehled, filtr, úprava a doplnění dnů), záloha/obnova/smazání dat v UI a stav trvalého úložiště; doplnění minulosti bez limitu zpětně; nový bod 12.21. | Implementace `src/ui/history.js`, `src/ui/settings.js`; předpoklady k potvrzení v 12.8. | 0.1.0 |
| 4.3, 12.9, 12.22 | Schválen katalog milníků (dny, kalendářní měsíce a roky), implementováno `src/domain/achievements.js`, zobrazení Úspěchy a odemykání po uložení check-inu; nový bod 12.22. | Rozhodnutí vlastníka; detaily měsíců a podmínka kalendářních milníků k potvrzení. | 0.1.0 |
| 6.3, 12.12 | Přidáno `settings.currency` (ISO 4217, výchozí CZK), schéma exportu 1.1.0, import 1.0.0 zůstává podporován. | Rozhodnutí vlastníka o měně. | 0.1.0 |
| 12.11, 12.4 | BAC: připravit za vypínačem, v aplikaci oznámit čekání na klinickou revizi (karta ve Virtuálním baru). | Rozhodnutí vlastníka. | 0.1.0 |
| 4.4, FR-10, FR-11, 12.12 | Implementován Virtuální bar (`src/domain/bar.js`, `src/ui/bar.js`): dlaždice nápojů, virtuální porce, všechna období jako v originále, peníze v nastavené měně, 7denní graf, úprava nápojů a měny; kombinace s kartou čekání na BAC. | Rozhodnutí vlastníka (období jako v originále, výchozí nápoje, měna); originální počítadlo použito jen jako koncept. | 0.1.0 |
| 4.3, 12.22 | Podmínka kalendářních milníků: nový souvislý běh po neabstinentním dni a nejméně 90 % potvrzených dnů v období. | Vlastník zadal „jen při garantovaném postupu“ a pravidlo přenechal na doporučení; čeká na potvrzení 90 % a důsledku restartu. | 0.1.0 |
| 4.5, 4.1, 12.6, 12.21 | Implementováno testovací znění upozornění (štítek „Testovací verze“, nezamykající karta, uložení času potvrzení) a formulář profilu s odstraněním osobních údajů (`src/domain/profile.js`, `src/ui/profile.js`, `src/ui/disclaimer.js`). | Zadání vlastníka: navrhnout disclaimer jako testovací verzi a pokračovat; finální znění čeká na revizi (12.6). | 0.1.0 |
| 4.4a, FR-08, FR-09, 12.3, FR-07 | Implementován dotazník rizikového dne v testovacím znění (16 otázek, pravidla `urgent`/`contact`/`advice`/`none`, historie, nabídka ve dnech 1–3 a dva přepínače upozornění v Nastavení; `src/domain/risk.js`, `src/ui/risk.js`). | Zadání vlastníka: kompletní dotazník podle původního návrhu s upozorněním, že je orientační. Uvolnění logiky před revizí je jeho rozhodnutí, revize před veřejným vydáním zůstává povinná. | 0.1.0 |
| FR-07, 4.1, 4.4a | Hranice série (`streak_enabled`, `threshold_days`) s neutrální informací na Dnes, zobrazení jména avatara na Dnes, smazání jednotlivého záznamu dotazníku. | Dokončení FR-07 a zbytků po dotazníku; pokračování bez dalších rozhodnutí. | 0.1.0 |
| NFR-06, NFR-07, 9.2 | Audit přístupnosti: opraveno pořadí nadpisů u karty upozornění (h2 místo h3) a vodorovné přetékání při 320 px a 200 % textu (historie, nastavení); do balíku přidány browserové testy včetně axe (`tests/browser`, `npm run test:browser`). | Pokračování po dotazníku; ruční test čtečkou zůstává otevřený. | 0.1.0 |
| 14 | Uvedeny zdrojové TXT, chybějící `timeline_import_report.md`, nadřazenost tohoto dokumentu nad `MRD v0.1`. | Odstranění odkazu na neexistující soubor. | 0.1.0 |
| 7.3 | Doplněna závislost relativních cest (`core/` ↔ `core_test_cases.json`, schémata vedle sebe). | Test jádra čte `../core_test_cases.json`. | 0.1.0 |
| 4.1, 12.5, 12.12 | Uzavřeno: název Ember Pledge; jednotky metric/imperial v Nastavení s okamžitým přepočtem (`src/domain/units.js`); schéma exportu 1.2.0 s `questionnaire_version`. | Rozhodnutí vlastníka. | 0.1.0 |
| 4.6, 12.23 | Nová vrstva Tělo (kvalitativní fáze pěti systémů, neověřený obsah s trvalým upozorněním) a avatar „plamen“; odstraněn prázdný `placeholder()` z `views.js`. | Rozhodnutí vlastníka; blokace `tau`/`Rmax` obejita bez čísel. | 0.1.0 |
| 4.5, 12.16, 12.17 | Revize literatury `timeline.json`: `docs/timeline_review.md`, `docs/timeline_review.json`, `docs/timeline_review.schema.json`; `timeline.json` nepřepsán. | Rozhodnutí vlastníka („proveďme revizi“); revize částečná. | 0.1.0 |
| 12.21 | Opraveno znění bodu (a), (d): formulář profilu nevytváří `settings`; jednotky řídí Nastavení. | Soulad s implementací. | 0.1.0 |
| 4.6a, 4.4b, 4.4a, 6.3, 12.24 | Hodinový režim Těla pro prvních 48 hodin (kapitoly, odpočet, plamen, mise, pruh 155/112 do 72 h), kotva = čas poslední sklenice, „Uklouzl/a jsem“ se zpětným časem, hodinová osa v Historii; schéma exportu 1.3.0 (`abstinence_started_at`, `body_moments`), IndexedDB verze 2. | Zadání vlastníka (hodinová progrese, herní a emoční smysl, noční uklouznutí hlášené ráno); prahy 48 h, historie „odvozené kapitoly + volitelný pocit“ a okamžitá implementace potvrzeny. Načasování ověřeno přehledovými studiemi (Jesse 2017, Bharadwaj & Kattimani 2013). | 0.1.0 |
| 4.6, 4.6b, 12.24 | Plamen přepracován na malované sprity „Living Flame“ (6 ohnišť, 8 snímků plamene, odlesk, kouř, jiskry, rozžhavené uhlíky za mise), čistý modul `src/domain/flame-art.js`, assety v precache. | Zadání vlastníka: použít nahrané assety; pouze plamen, ne celá herní vrstva. | 0.3.0 |
| 4.6c, 4.6b, 6.3, 12.25, 12.26 | Strážce ohně (abstraktní silueta, tři pózy) a pět potřeb místo lokálních misí, čistý modul `src/domain/game.js` (`gameState`), úložiště `care_actions` (DB verze 3), export 1.4.0 (`care_actions` a `relapse_events[].drinks`), karta „Strážce ohně“ v hodinovém i denním režimu, trvalý odkaz „Potřebuju pomoc“. | Zadání vlastníka: plamen jako engine, kolem postava a její potřeby (`GAME_DESIGN.md`); doporučené varianty schváleny. Hra jen plní, nic neubírá ani nevynucuje; bez náhodných odměn. | 0.4.0 |
| 4.6, 12.24 | Denní fáze plamene: úroveň podle vyššího z dnů od kotvy a milníku, karta „Nová fáze: dny“ a „Další vylepšení za N dní“, upraveny texty úrovní a poznámka karty (dřív „nikdy se nezmenšuje“). | Zadání vlastníka: po 48 h má být viditelný vstup do jiné fáze a dny se počítají jako vylepšení. | 0.3.0 |
| 4.2, 4.2a, 4.6a, 1.3, 12.8, 12.20, 12.25 | Potvrzení abstinence jen za uzavřený den (včerejšek), otevřený dnešek se nepočítá; ranní karta za včerejšek; zápis nápojů při relapsu (`relapse_events[].drinks`); tlačítko „Začít novou sérii“; hranice dne = místní půlnoc. | Zadání vlastníka: série nesmí začít před koncem dne a noční relaps se hlásí ráno; rozsah „skutečná konzumace“ rozšířen jen na události relapsu. Číslo verze exportu 1.4.0 schváleno vlastníkem (12.25 e). | 0.2.0 |
| 4.6d, 4.6c, 6.3, 9.2, 12.27 | Chuť (craving): zápis jedním klepnutím, obrazovka s časovačem nahoru, uzavření („Odeznělo to“ / „Dal/a jsem si“), zpětný zápis, statistiky s minimálním počtem, napojení hry (šestý slot paliva, počítadlo „Přečkané chutě“), úložiště `craving_episodes` (DB verze 4), export 1.5.0; modul `src/domain/craving.js`. | Zadání vlastníka: zaznamenávat přečkané chutě a využít je ve statistikách a v enginu plamene. Doporučené varianty D1–D9 schváleny; tvrzení „asi 15 minut“ není doloženo, proto se délka jen měří. Chuť není achievement (4.2, 4.3). | 0.4.0 |
| 6.3, 9.3, Příloha A | Zavedeno číslování buildů a verzí aplikace: `src/version.js`, hlavička s verzí a buildem, zobrazení O aplikaci s historií verzí (`src/changelog.js`), `app_version` v exportu ve tvaru `0.5.0+b18`; sloupec „Verze / build“ v této příloze; historické řádky označeny verzí podle gitu (commity 14.–16. 12. 2026). Číslo verze tohoto dokumentu nezměněno. | Zadání vlastníka: verzovat aplikaci po větších celcích, číslovat buildy a označovat jimi MRD; verzování začíná 14. 12. 2026, další build je 18. | 0.5.0 / build 18 |
| 4.6e, 6.3, 9.2, 12.28, Příloha A | Dům: katalog 29 předmětů pro dny 3 až 31 (`src/domain/scene.js`), karta „Dům“ na Těle zatím jen s textem (`src/ui/scene.js`), po uklouznutí se dům nemaže (lokální nejvyšší hodnota v `metadata`, mimo export); režimy a kameny chutí zatím jen jako data. Bez změny databáze a exportu. Bod 12.27 (Chuť) přesunut z konce dokumentu za kapitolou 14 do kapitoly 12 k bodům 12.23–12.26. | Zadání vlastníka: koncept „Medieval: progrese 3.–31. dne“, rozhodnutí 1–3 ze zprávy „1 ano / 2 ano / 3 ano dle návrhu“. Odchylka (třetí hodnota postupu) je popsána v 12.28 a. | 0.5.0 / build 19 |
| 4.6e, 4.6f, 12.28, 12.29, Příloha A | Malovaný domov na Těle: obraz s místností, předměty podle dne, Strážcem v oblečení podle dne a existujícím animovaným ohněm uvnitř (`src/domain/scene-art.js`, `src/domain/scene-art-data.js`, `src/ui/scene-stage.js`, `assets/medieval/`); výřez se rozšiřuje od detailu ohně k celé místnosti; 30. předmět „Vlněná přikrývka“ ve 2. dni; Strážce stojí na místě poslední splněné potřeby (`gameState().lastNeed`); WebP v precache. Bez změny databáze a exportu. | Zadání vlastníka: balíček „Pledge Medieval v0.1“ s návrhem lepší progrese a zpráva „1 ano / 2 … / 3 ano, ať nic nezmizí, prostě oheň se přesune do domu“. | 0.5.0 / build 20 |
| 4.6f, 12.29, Příloha A | Oprava umístění v domě: předměty, Strážce i umyvadlo sedí na podlaze. Model podlahy (souřadnice s, t, stopy předmětů, přisunutí ke stěně), pořadí kreslení ze stop, měkké kontaktní stíny, Strážce sedí pánví na sedáku lavice, křesla a stoličky a v posteli leží podél ní, umyvadlo mimo sloupky dveří, stejná velikost Strážce ve všech sedících pózách (`src/domain/scene-art.js`, `src/domain/scene-art-data.js`, `src/ui/scene-stage.js`). Bez změny databáze a exportu. | Zpětná vazba vlastníka k buildu 20: předměty se vznášejí, Strážce sedí posunutě, umyvadlo se vznáší u dveří; rozmístění musí být základem pro 365 předmětů a rozšiřující se prostor. | 0.5.0 / build 21 |
| 4.6f, 12.29, Příloha A | Dům podle podkladů „Pledge Medieval Isometry v0.2“: afinní kalibrace obrázků podle měřených hran, krb s komínem u pravé stěny (menší do 13., větší od 14. vizuálního dne) s ohněm uvnitř, umyvadlo podél jižní hrany se džbánem, knihovna a polička u levé stěny, dvě křídla okenic od 22. dne, nové malé předměty (rohožka, běhoun, stoh knih, květináč, zástěra, váček); nádobí a předměty na stole a pultu se umisťují souřadnicemi na horní ploše desky a test hlídá, že nepřesahují okraj; plamen mírně nakloněn ke komínu; skrytý pruh „lůžka“ plamene ve scéně (`src/domain/scene-art.js`, `src/domain/scene-art-data.js`, `src/ui/scene-stage.js`, `styles.css`, `assets/medieval/objects/`, 12 nových WebP v precache). Bez změny databáze a exportu. | Zadání vlastníka: „zde je updatovaný balíček s podklady pro grafický fix, tím se musíme řídit … nádobí nebylo umístěno mimo stůl … náklon plamene“. | 0.5.0 / build 22 |
| 4.6g, 7.1, 8.3 (NFR-11), 12.30, Příloha A | Sbírka: 365 předmětů na každý den roku (`src/domain/catalog.js`, `src/domain/catalog-data.js` generované skriptem `scripts/catalog-data.mjs`, `src/ui/collection.js`, `assets/medieval/catalog/sprites/`), karta „Sbírka“ na Těle (od druhého předmětu, v hodinovém i denním režimu), odemykání jako u domu a bez odebírání; neutrální názvy předmětů s vínem a pivem; obrázky (18,3 MB) mimo precache v samostatné cache `pledge-catalog-v1` service workeru (`sw.js`, `src/ui/catalog-cache.js`). Bez změny databáze a exportu. | Zadání vlastníka: balíček „Pledge Medieval 365 Item Set v1.0“ a zpráva „zatím můžeme jen přidat všechny items do 365 pořadí, pak klik na items s info modalem“; rozhodnutí „korbel a kalich necháme / popisy ok, navrhni / jinak souhlas“. | 0.5.0 / build 23 |
| 4.6e, 4.6g, 12.31, Příloha A | Můj svět: karty „Dům“ a „Sbírka“ sloučeny do jedné karty „Můj svět“ na Těle (`src/ui/world.js`, `src/domain/world.js`; `src/ui/scene.js` a `src/ui/collection.js` zrušeny), čtyři zóny (dům, knihovna, dílna, zahrada) s jedním počtem 365, zamčená zóna jako jeden řádek, sekce „Základ domu“ a „Vybavení domu“, značka „V obrázku“ u předmětů nakreslených v obraze domu, rozbalovací „Co předměty v domě dělají“; katalog má sloupce zóna a příznak „v domě“ (`scripts/catalog-data.mjs`, `src/domain/catalog-data.js`, `src/domain/catalog.js`). Obraz domu, odemykání, export 1.5.0 a databáze 4 beze změny. | Zadání vlastníka: „chtěl bych to sloučit, s tím že všechny předměty se pak zobrazí v domě“, „ano“ ke třem volbám návrhu (rozdělení zón 170/75/53/67, šest rozdílných dnů do „Vybavení domu“, název „Můj svět“). | 0.5.0 / build 24 |

Ověřeno beze změny: 10 testů jádra projde, `sample_export.json` odpovídá schématům a jeho SHA-256 (JCS) souhlasí, beta a konstanty v MRD odpovídají `model_constants.json`, nastavení `relapse_mode` a `sex` odpovídají schématu.
