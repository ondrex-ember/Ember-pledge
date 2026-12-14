# Revize časové osy těla (`timeline.json`) — MRD 12.16, 12.17

**Stav:** částečná revize, 2026-12-09. Nahrazuje chybějící `timeline_import_report.md` (12.17).
**Rozsah:** `timeline.json` (71 záznamů + 7 souhrnných tabulek), zdroj `Bez_Alkace_Den_po_dni.txt`.
**Výstup:** tento report a překryvný soubor `timeline_review.json` (+ `timeline_review.schema.json`). Původní `timeline.json` se nepřepisuje; všechny jeho záznamy zůstávají `source_status: unverified`, dokud se overlay nesloučí (viz „Návrh sloučení“).

Coverage: Čtyři práce (Leclercq 2014, Mehta 2018, Durazzo 2024, Heckley 2011) jsem četl přes zpracovaný výtah z full-textové stránky, nikoli jako původní PDF, takže přesná čísla před dalším použitím ověřte přímo v práci. Ostatní práce jsem posoudil jen podle abstraktu nebo souhrnu a jsou označené „(not read in full)“. Neověřil jsem hodinové a odvykací záznamy (h006–h024, d001–d004), EtG, CDT, PEth a MCV, regiony v Durazzo, ani tvrzení o kostech, periferních nervech, hormonech a imunitě.

## Výsledek ve stručnosti

| Stav | Záznamů | Význam |
|---|---|---|
| `corrected` | 9 | tvrzení bylo upraveno podle zdroje (populace, rozsah, načasování) |
| `not_supported` | 4 | zdroj tvrzení nepodporuje nebo mu odporuje |
| `hedged` | 1 | předběžný nebo sekundární údaj, jen s výhradou |
| `partially_verified` | 2 | směr tvrzení sedí, detail ne |
| `unverified` | 55 | v revizi nekontrolováno, zůstává neověřené |

Hlavní zjištění: čísla z Mehta 2018 pocházejí od pijáků **bez závislosti** a jsou mediány, takže je nelze vydávat za průběh u modelu dlouhodobého denního konzumenta, který timeline popisuje. Řada konkrétních termínů (D2 receptory, regrese fibrózy, LVEF od 6. měsíce, „normalizace“ spánku) není ve zdrojích doložena.

## Ověřená zjištění podle systémů

### Střeva
- [Leclercq 2014](https://doi.org/10.1073/pnas.1415174111) měřil střevní propustnost (51Cr-EDTA) u alkoholově závislých pacientů při detoxifikaci a po zhruba 3 týdnech abstinence. Zvýšená propustnost byla u asi 43 % pacientů (timeline říká „40–43 %“ a vztahuje to na „druhý den“). K přiblížení kontrolám došlo u podskupiny s původně vysokou propustností, ne u všech. Psychické příznaky se zcela nevrátily k normě, takže věta o poklesu úzkosti a depresivity „na normu zdravé populace“ (d019) nemá oporu. K práci existuje addendum (Gut Microbes, [10.1080/19490976.2015.1107696](https://doi.org/10.1080/19490976.2015.1107696)), které jsem neotevřel.
- Stage `gut/months` (90+ dní) je bez zdroje a zůstává `unverified`.

### Játra
- [Mehta 2018](https://doi.org/10.1136/bmjopen-2017-020673): po 1 měsíci abstinence se u střední až těžší konzumace **bez závislosti** snížily mediány jaterních enzymů, inzulinové rezistence, krevního tlaku a hmotnosti. Údaj o poklesu tuku v játrech „o 10–15 %“ (d025, m01) a rozsah „3–7 mmHg“ ve zdroji nejsou.
- [Mueller 2010](https://doi.org/10.3748/wjg.v16.i8.966) (not read in full): jaterní tuhost u alkoholového onemocnění jater klesá brzy po vysazení hlavně s ústupem zánětu, což není regrese fibrózy. Tvrzení o ústupu fibrózy „od 6. měsíce“ (m06, y1) proto není podložené. Stage `liver/months3` zůstává `unverified`.
- [Heckley 2011](https://doi.org/10.1186/1471-2407-11-446): přehled uvádí po vysazení pokles rizika rakoviny jater, ale jde o předběžné odhady (zhruba 6–7 % ročně). Extrapolace „třetina po pěti letech“ (y5) je aritmetika, ne zjištění.

### Mozek
- [Durazzo 2024](https://doi.org/10.1016/j.alcohol.2023.08.011): nárůst tloušťky kůry po zhruba 7,3 měsíce abstinence v „25 ze 34“ oblastí platí pro vybranou podskupinu 40 osob (asi 55 % se vrátilo k pití). Abstrakt uvádí 25/34, diskuse 26/34 a 24/34 oblastí bylo srovnatelných s kontrolami (podle mého čtení, ověřit v textu).
- [van Eijk 2013](https://doi.org/10.1111/j.1530-0277.2012.01853.x) (not read in full): rychlá částečná regenerace objemu mozku v prvních 14 dnech; podle abstraktu, bez ověření detailů.
- D2 receptory: [Volkow 2002](https://doi.org/10.1016/s0925-4927(02)00087-2) (not read in full) byla předběžná studie a [Rominger 2012](https://doi.org/10.1111/j.1369-1600.2011.00355.x) (not read in full) nemění závěr, že časování obnovy „v 6.–12. měsíci“ není doloženo. Záznamy m04, m09 a y1 jsou proto `not_supported` nebo `corrected`; v aplikaci je fáze 1 roku označena `mixed`.

### Srdce
- [Voskoboinik 2020](https://doi.org/10.1056/NEJMoa1817591) (not read in full): abstinence snížila návrat fibrilace síní u lidí s fibrilací síní, kteří pili pravidelně, v horizontu 6 měsíců. Nejde o obecný pokles rizika v populaci.
- [Roerecke 2017](https://doi.org/10.1016/S2468-2667(17)30003-8) (not read in full): meta-analýza snížení spotřeby a krevního tlaku; přesná čísla jsem neověřoval.
- [Nicolás 2002](https://doi.org/10.7326/0003-4819-136-3-200202050-00007) (not read in full): kontrolované pití u alkoholové kardiomyopatie; načasování „zlepšení ejekční frakce od 6. měsíce“ v ní nemám doloženo.

### Spánek
- [Colrain 2012](https://doi.org/10.3389/fneur.2012.00013) (not read in full) a [Colrain 2014](https://doi.org/10.1016/b978-0-444-62619-6.00024-0) (not read in full) popisují jen částečné zotavení spánku u závislých. Tvrzení o „plné normalizaci spánkové architektury“ (m01, m11, y1, y2) je proto `not_supported` nebo `unverified`.

## Neověřeno (zůstává `unverified`)

- Hodinové záznamy h001–h024 a odvykací okno (záchvaty 8–48 h, delirium 48–72+ h): časování nekontrolováno; bezpečnostní text vyžaduje klinickou revizi (MRD 12.3, 12.6).
- EtG „1–5 dnů“, CDT (poločas 14–17 dní), PEth a MCV.
- „75 % červených krvinek obměněno do 3. měsíce“ a „stoprocentně nová krev ve 4. měsíci“: jde o aritmetiku ze životnosti 120 dní, ne o měření.
- Kosti, periferní nervy (1 mm/den), hormony, spermatogeneze, imunita, kůže, mikrocirkulace.
- Relaps „pod 15 % po pěti letech“: sekundární údaj, primární práci (Jin 1998) jsem neotevřel a nemám ověřený DOI.
- Pokles rizika nádorů „po roce“ a odhady IARC (y4).

## Globální opravy datového souboru

1. `source_file` nastavit na `Bez_Alkace_Den_po_dni.txt`.
2. `entries` seřadit podle `offset_hours` (původní pořadí není chronologické).
3. Obnovit useknutá `sources[]` u d019, d023, d030, m07, y4.
4. Klíčové `warning_flags` nahradit obsahovým `safety_flags: withdrawal_window` u h006–h024 a d001–d004.
5. `source_status` ve `timeline.schema.json` rozšířit o `partially_verified`, `corrected`, `not_supported`, `hedged`.

## Návrh sloučení

Overlay `timeline_review.json` nese pro každý záznam stav, poznámku revize, odkazy a u opravených záznamů náhradní hedged text `replacement_text_cs`. Aplikace ho zatím nepoužívá: vrstva „Tělo“ (4.6) čerpá z `src/domain/body.js` a `cs.body`, které jsou kvalitativní a mají vlastní seznam zdrojů. Sloučení do `timeline.json` lze provést skriptem po schválení globálních oprav; čeká na rozhodnutí vlastníka.

## Co by revizi nejvíc posunulo

Plné texty těchto prací by vyřešily největší mezery (načasování, populace, čísla): Mueller 2010 (tuhost jater), Nicolás 2002 a Voskoboinik 2020 (srdce), Colrain 2012 (spánek), Volkow 2002 a Rominger 2012 (D2), van Eijk 2013 (mozek), Roerecke 2017 (tlak) a primární práce k relapsu po 5 letech.
