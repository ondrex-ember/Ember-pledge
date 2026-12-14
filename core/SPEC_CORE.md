# Specifikace výpočetního jádra

`core.mjs` je čistý ES modul bez závislostí. Funkce jsou deterministické a nic neukládají. Vstupy musí být konečná čísla; chyba vstupu vyvolá `TypeError` nebo `RangeError` s názvem pole a důvodem.

## Rozhraní a jednotky

- `gramsFromDrink(volumeMl, abvPercent, count = 1) → g`: čistý ethanol `volumeMl × (abvPercent / 100) × 0,789 g/ml × count`. ABV je procento 0–100, objem i počet jsou nezáporné. Názvy odpovídají polím virtuálního baru `volume_ml`, `abv_percent` a záznamu `count` po mapování do camelCase.
- `watsonTBW({sex, ageYears, heightCm, weightKg}) → L`: odhad celkové tělesné vody podle dostupné Watsonovy rovnice. Pro `male`: `2,447 − 0,09516 × věk + 0,1074 × výška + 0,3362 × hmotnost`; pro `female`: `−2,097 + 0,1069 × výška + 0,2466 × hmotnost`. Věk je v rozmezí 0–130; výška a hmotnost musí být kladné. Ostatní hodnoty `sex` nemají zde definovanou rovnici a jsou odmítnuty.
- `widmarkPeakGPerL(gramsAlcohol, tbwL) → g/L`: špičkový odhad koncentrace. Konvence B používá obsah vody v krvi `0,844 kg/L`; při vyjádření koncentrace na litr vody je převod přes kg vody na litr algebraicky zkrácen, takže výsledek je `gramsAlcohol / tbwL`. Obojí vstupní množství musí být nezáporné, TBW kladné.
- `eliminate(bacGPerL, hours, betaGPerLH) → g/L`: lineární pokles `max(0, BAC − β × hodiny)`. BAC, čas i β jsou nezáporné. β je v `g/L/h`.
- `hoursToZero(bacGPerL, betaGPerLH) → h`: `BAC / β`; při nulovém BAC vrací 0, při kladném BAC a nulovém β vrací `Infinity`.
- `toPromile(gPerL) → ‰`: `g/L / 1,055`. Dělení 1,055 je záměrně pouze v této funkci.
- `recoveryFraction(tauDays, daysSince, rmax) → číslo | null`: `rmax × (1 − exp(−daysSince / tauDays))`, s `tauDays > 0`, `daysSince ≥ 0` a `0 ≤ rmax ≤ 1`. Pokud `tauDays` nebo `rmax` je `null`, vrací `null` (parametry nejsou doloženy a nedoplňují se odhadem).

## Bezpečnost a interpretace

Výpočty jsou pouze informativní softwarové odhady. Nejde o diagnózu, zdravotní doporučení ani test způsobilosti k řízení či jiné činnosti. Individuální průběh může být odlišný; výstupy se nesmějí prezentovat jako záruka bezpečnosti ani jako lékařská rada. Všechny interní koncentrace a rychlosti jsou v `g/L` a `g/L/h`; promile vznikají až explicitním převodem.

Dopaminová část může být zobrazena pouze kvalitativně (bez číselné křivky nebo odhadované hodnoty). Návrhové parametry zotavení `tau` a `Rmax` zůstávají neznámé, dokud nejsou doložené; `null` se nesmí nahrazovat vymyšlenými konstantami.

## Poznámky pro port do Kotlinu

Použijte stejné názvy polí po převodu snake_case → camelCase, jednotky, validační hranice a vzorce. Zachovejte `null` pro nezadané parametry; u času do nuly odpovídá `Infinity` kladnému BAC při nulové rychlosti. Pro shodu spusťte všech šest záznamů z `../core_test_cases.json` se zadanou absolutní tolerancí `1e-6` a doplňte okrajové testy z `core.test.mjs`. Testovací JSON je společný zdroj očekávaných výsledků pro JS i Kotlin.
