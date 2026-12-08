# app-test-trends

Aplikacja **Atlassian Forge** zespolu **FRG**, budowana i wydawana przez platforme CI/CD (Story FRG-4).

**Test trends** - strona w pasku bocznym projektu Jira: dzienna liczba **uruchomionych przypadkow testow automatycznych**
per komponent (wykres liniowy), przyrost wzgledem poprzedniego przebiegu i przebiegu sprzed 7 dni, wynik Pass/Fail
i link do cyklu QMetry. Okres: 7 / 14 / 30 dni.

- dane: cykle QMetry `Daily <komponent> - <RRRR-MM-DD>` zakladane co noc przez workflow `nightly-tests` w repo `platform`
  (testy na `main` kazdego komponentu z katalogu -> JUnit -> QMetry, przypadki `AT <komponent> <id testu>`)
- uruchomione = Pass + Fail (pominiete/Not Executed nie sa liczone); projekty: CCD, CCD2, FRG (`src/lib/trends.js`)
- klucz QMetry: zmienna Forge `QMETRY_API_KEY` (szyfrowana, ustawiana przez platforme z sekretu organizacji) - nie w kodzie
- srodowiska: TEST -> Forge `development`, UAT -> `staging`, PROD -> `production`; wszystkie na jednej stronie Jira
- testy logiki: `npm test` (node --test)

Zasady repo jak w kazdym komponencie platformy: PR do `main` z kluczem Story/Bug w tytule, squash merge,
wydanie sterowane zadaniem Release w Jira (FRG).
