# affiliate-last-click-gtm

[![CI](https://github.com/pmackowka/affiliate-last-click-gtm/actions/workflows/ci.yml/badge.svg)](https://github.com/pmackowka/affiliate-last-click-gtm/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/github/license/pmackowka/affiliate-last-click-gtm)](LICENSE)

Tagi Google Tag Managera (Custom HTML), które zapamiętują, od którego partnera afiliacyjnego przyszedł klient, i przy zakupie wysyłają pixel **tylko do partnera, który przyprowadził go jako ostatni**. Bez tego każda sieć policzy prowizję od tego samego zamówienia. Decyzja trafia do GA4, a SQL w BigQuery łączy ją z bazą transakcyjną i liczy prowizje.

## Co dzieje się w GTM

| Tag | Trigger i wariant odpalenia | Co skrypt robi przy tym odpaleniu |
|---|---|---|
| [`AFF 01 - library`](gtm/01-library.html) | `Initialization - All Pages` | Definiuje funkcje dla tagów `02`, `03` i `05`. Niczego nie zapisuje ani nie wysyła. |
| [`AFF 02 - capture touchpoint`](gtm/02-capture-touchpoint.html) | `DOM Ready`, wejście z UTM, click id albo z innej strony | Dopisuje źródło wejścia do `_aff_path`. |
| | `DOM Ready`, wejście bezpośrednie, koszyk, powrót z bramki płatności, banku albo poczty | Źródła nie dopisuje, tylko odświeża istniejące `_aff_path`. |
| | Event banera zgód (np. `OneTrustGroupsUpdated`), zgoda dana na tej stronie | Zapisuje wejście, którego nie mógł zapisać na `DOM Ready`, bo nie było jeszcze zgody. |
| [`AFF 03 - decide winner`](gtm/03-decide-winner.html) | `purchase`, ostatnie źródło to partner w swoim oknie atrybucji | Wysyła do dataLayer `aff_decision` z `winner` = ID partnera. Wyszukiwarki organiczne po drodze pomija. |
| | `purchase`, partner po oknie albo ostatnie źródło to inny kanał | Wysyła `aff_decision` z `winner` = `brak`. Do starszego partnera się nie cofa. |
| | `purchase`, to samo zamówienie drugi raz | Wysyła `aff_decision` z `winner` = `brak` i powodem `duplikat_zamowienia`. |
| [`AFF 04x - <Partner>`](gtm/04-partner-purchase-example.html) | `aff_decision` i warunek `aff.winner` = ID partnera | Powiadamia sieć zwycięzcy o sprzedaży. Osobny tag na każdego partnera, kod dostarcza sieć. |
| [`AFF 05 - consent revoke`](gtm/05-consent-revoke.html) | `DOM Ready` albo event banera zgód, klient odmówił albo wycofał zgodę | Kasuje `_aff_path` i `_aff_tx`. |
| `AFF 06 - GA4 affiliate_attribution` | `aff_decision`, bez warunku | Wysyła do GA4 event `affiliate_attribution` z `aff_order_id`, `aff_winner`, `aff_reason`, `aff_touch`, `aff_path`. Tag wyklikany w GTM, bez pliku. |

Tagi `02`, `03` i `04x` działają tylko przy zgodzie `ad_storage`, ustawionej w GTM jako dodatkowa zgoda wymagana przez tag. Tag `05` działa bez zgody, bo to on kasuje ciasteczka po jej wycofaniu. Consent Mode musi startować z `ad_storage: denied`, bo zgodę nieustawioną GTM traktuje jako udzieloną.

Tagi `02`, `03` i `05` czytają zmienną `AFF 00 - config` z pliku [`gtm/00-variable-config.js`](gtm/00-variable-config.js), tam są partnerzy i ich okna atrybucji. Zmienne warstwy danych: `aff.order_id`, `aff.winner`, `aff.reason`, `aff.touch`, `aff.path`, `ecommerce.transaction_id`, `ecommerce.currency`.

Diagramy: [`uml-diagram.md`](uml-diagram.md) (sekwencja UML), [`bpmn-diagram.svg`](bpmn-diagram.svg) (proces, BPMN 2.0; źródło do otwarcia w [demo.bpmn.io](https://demo.bpmn.io): [`bpmn-diagram.bpmn`](bpmn-diagram.bpmn)), [schemat poglądowy trzech etapów](#schemat-poglądowy-trzy-etapy) na dole.

## Weryfikacja

Kolejność pracy po zmianie w `gtm/00-variable-config.js` albo `simulation/scenarios.js`:

```bash
# 1. Zmień gtm/00-variable-config.js (partnerzy) albo simulation/scenarios.js (ścieżki klientów)

# 2. Przepuść ścieżki przez tagi i wygeneruj na nowo simulation/simulation.csv
npm run simulate

# 3. Sprawdź, czy w wyniku zmieniło się tylko to, czego się spodziewasz
git diff simulation/simulation.csv

# 4. Sprawdź tagi, scenariusze i aktualność CSV (to samo uruchamia CI)
#    kod wyjścia 0 = wszystkie testy przeszły, CI zielone; inny niż 0 = któryś test padł, CI czerwone
npm test
```

Wynik symulacji ([`simulation/simulation.csv`](simulation/simulation.csv)): ścieżka klienta i to, co trafia do GA4. Trzy wiersze z 36:

| Ścieżka | `aff_winner` | `aff_reason` | `aff_path` |
|---|---|---|---|
| Partner A → Partner B → zakup | `partner_b` | `ostatni_klik_partnera` | `partner_a>partner_b` |
| Partner A → Google Ads → zakup | `brak` | `ostatni_klik_spoza_partnerow` | `partner_a>google-ads` |
| Partner D → zakup po 10 dniach, okno 7 dni | `brak` | `okno_partnera_wygaslo` | `partner_d` |

- **Debug w przeglądarce:** `dataLayer.filter(e => e.event === 'aff_decision').pop()?.aff`.
- **BigQuery:** skrypty w [`sql_dane_syntetyczne/`](sql_dane_syntetyczne/) działają na fikcyjnych zamówieniach w osobnym projekcie testowym; zapytania produkcyjne na prawdziwych danych nie były uruchomione, zrób dry-run.
- Testy nie obejmują triggerów GTM, prawdziwego banera zgód ani tagów `04x` i `06`. Sprawdź je w Podglądzie GTM: po odmowie nie ma `_aff_path`, po akceptacji powstaje bez przeładowania, po wycofaniu znika.

## Ciasteczka

| Cookie | Kto tworzy | Jak długo żyje | Przykładowa wartość | Po co (co przechowuje) |
|---|---|---|---|---|
| `_aff_path` | `AFF 02 - capture touchpoint`, `AFF 03` czyta, `AFF 05` kasuje | 30 dni od ostatniego zapisu, w Safari 7 | `partner_a~tq4k2o\|partner_b~tq6x1d` | do 10 ostatnich źródeł wejścia, każde z czasem |
| `_aff_tx` | `AFF 03 - decide winner`, `AFF 05` kasuje | 30 dni | `example-1001\|example-1002` | numery 5 ostatnich zamówień, żeby odświeżenie strony (także starszego zamówienia) nie dało drugiej prowizji |

## Wdrożenie zmian

| Sytuacja | Gdzie | Co zmienić |
|---|---|---|
| Nowy partner | `AFF 00 - config` | dopisz w `partners`: `<id>: { sources: ['<utm_source>'], windowDays: <dni>, clearPathOnPurchase: false }` |
| | GTM | trigger `aff_decision` i `aff.winner` = `<id>`, na nim tag z pixelem sieci, zgoda `ad_storage` |
| | BigQuery `partner_contracts` | wiersz ze stawkami i `valid_from` |
| Inne okno atrybucji | `AFF 00 - config` | `windowDays`; jeśli jest dłuższe niż `cookieMaxAgeDays`, podnieś też `cookieMaxAgeDays` |
| Drugi zakup bez nowego kliknięcia | `AFF 00 - config` | `clearPathOnPurchase` partnera: `false` = idzie do partnera, `true` = wymaga nowego kliknięcia |
| Nowy `utm_source` partnera | `AFF 00 - config` | dopisz do `sources`, starą wartość zostaw do końca okna |
| Nowa bramka płatności albo adres koszyka | `AFF 00 - config` | `passThroughHosts` (host) albo `noCapturePaths` (ścieżka) |
| Inne stawki | BigQuery `partner_contracts` | nowy wiersz z `valid_from`, staremu `valid_to` = dzień wcześniej |
| Koniec współpracy | BigQuery, GTM, config | `valid_to` = data końca, wstrzymaj tag, wpis w `partners` usuń po upływie okna |
| Inny baner zgód | trigger tagów `02` i `05` | nazwa eventu nowego banera; sprawdź, czy wysyła `gtag('consent', 'update', …)`, bo czyta to tag `05` |

## Rozliczenie

[`sql_dane_syntetyczne/`](sql_dane_syntetyczne/): `01`–`03` tworzą tabele z fikcyjnymi zamówieniami, umowami i zdarzeniami GA4, `04` przypisuje zamówienia do partnerów, `05` liczy prowizję per zamówienie. Przykład: Partner B wygrał zamówienie za 250 PLN (w tym 20 PLN wysyłki), klient zwrócił 80 PLN, więc prowizja 8% liczy się od 150 PLN i wynosi **12 PLN**. Draft warunków dla partnera: [`umowa-zalacznik-techniczny.md`](docs/contract/umowa-zalacznik-techniczny.md).

## Ograniczenia

- **Jedno urządzenie:** klik na telefonie i zakup na laptopie się nie połączą.
- **Zgoda:** bez `ad_storage` nie ma ścieżki ani prowizji. Przy zgodzie na marketing i odmowie analityki pixel może się odpalić, a decyzja nie trafić do BigQuery.
- **Safari (ITP):** skraca cookie z JavaScriptu do 7 dni od ostatniego zapisu. Rozwiąże to dopiero server-side GTM, czyli cookie ustawiane z serwera.
- **Adblockery:** mogą zablokować GTM albo GA4.
- **Tylko sklep WWW:** aplikacje, telefon, marketplace i B2B są poza rozliczeniem.

Dokumentacja: [Consent Mode: zgoda nieustawiona w GTM](https://developers.google.com/tag-platform/tag-manager/templates/api#isconsentgranted).

## Schemat poglądowy: trzy etapy

```mermaid
---
config:
  themeVariables:
    fontSize: 12px
  flowchart:
    nodeSpacing: 20
    rankSpacing: 25
    padding: 6
---
flowchart LR
    subgraph E1["ETAP 1: każda odsłona, ścieżka wejść"]
        T1["Custom HTML<br/>gtm/01-library.html<br/>ładuje funkcje dla pozostałych skryptów<br/>trigger: Initialization"]:::own
        URL["AKCJA KLIENTA<br/>wejście na stronę<br/>utm_source, click id, referrer"]:::site --> T2["Custom HTML<br/>gtm/02-capture-touchpoint.html<br/>zapisuje, skąd przyszedł klient<br/>trigger: DOM Ready, OneTrustGroupsUpdated (event banera zgód, nazwa zależy od CMP)"]:::own
        T2 --> CK["COOKIE w przeglądarce<br/>_aff_path<br/>ostatnie 10 wejść, 30 dni"]:::site
        NO["AKCJA KLIENTA<br/>odmowa albo wycofanie zgody"]:::site --> T5["Custom HTML<br/>gtm/05-consent-revoke.html<br/>kasuje _aff_path i _aff_tx<br/>trigger: DOM Ready, OneTrustGroupsUpdated (event banera zgód, nazwa zależy od CMP)"]:::own
        T5 -->|usuwa| CK
    end

    subgraph E2["ETAP 2: zakup, jedna decyzja"]
        T3["Custom HTML<br/>gtm/03-decide-winner.html<br/>wybiera partnera<br/>trigger: purchase"]:::own -->|wygrał partner| PX["Custom HTML, kod od sieci<br/>gtm/04-partner-purchase-example.html<br/>powiadamia sieć zwycięzcy o sprzedaży<br/>osobny skrypt na partnera:<br/>04a Partner X, 04b Partner Y itd.<br/>trigger: aff_decision<br/>warunek: aff.winner = ID partnera, np. partner_b"]:::vendor
        T3 -->|zawsze, także gdy wygrał partner| T6["Zdarzenie GA4, wyklikane w GTM, bez pliku<br/>wysyła każdą decyzję do GA4, także „nikt”<br/>event affiliate_attribution<br/>trigger: aff_decision"]:::own
    end

    subgraph E3["ETAP 3: po okresie zwrotów, prowizja"]
        GA["DANE: tabele w BigQuery<br/>eksport z GA4<br/>decyzje z tagu"]:::tool --> S2["SKRYPT SQL w BigQuery<br/>sql_dane_syntetyczne/04_order_attribution.sql<br/>łączy decyzje z zamówieniami<br/>i odejmuje zwroty<br/>trigger: ręcznie, po okresie zwrotów"]:::own
        BE["BAZA TRANSAKCYJNA<br/>kwoty, kanał, zwroty"]:::ext --> S2
        S2 --> S3["SKRYPT SQL w BigQuery<br/>sql_dane_syntetyczne/05_settlement.sql<br/>prowizja wg stawki z dnia zakupu<br/>z tabeli partner_contracts<br/>trigger: ręcznie, po skrypcie 04"]:::own
    end

    CK -->|odczyt ścieżki| T3
    T6 --> GA

    classDef tool fill:#2196f340,stroke:#2196f3
    classDef vendor fill:#ff980040,stroke:#ff9800
    classDef own fill:#4caf5040,stroke:#4caf50
    classDef site fill:#f4433640,stroke:#f44336
    classDef ext fill:#9e9e9e40,stroke:#9e9e9e
```

Kolory: 🟩 nasze tagi i SQL, 🟧 skrypt od sieci partnera, 🟦 GTM, GA4 i BigQuery, 🟥 klient i przeglądarka, ⬜ baza transakcyjna.

## Testy i Continuous Integration

Przy każdym pushu do `main` i pull requeście workflow [`ci.yml`](.github/workflows/ci.yml) uruchamia `npm test` na Node 22 i 24 (oba przebiegi muszą przejść). To de facto od nowa przetwarza wszystkie 36 scenariuszy z [`simulation/scenarios.js`](simulation/scenarios.js): każda ścieżka klienta przechodzi przez kod tagów `gtm/01`–`03`, uruchamiany w wirtualnym środowisku przeglądarki ([`test/harness.js`](test/harness.js): moduł `vm` z Node i atrapa ciasteczek, bez prawdziwej przeglądarki). Wynikiem jest lista testów, jeden wiersz na scenariusz:

![Wynik npm test: lista scenariuszy S01–S10 z oczekiwanym zwycięzcą i powodem](docs/img/npm-test.png)

W CI porównujemy dwie rzeczy:

1. Czy wynik każdego scenariusza (ciasteczko, zwycięzca, powód) zgadza się z oczekiwaniem zapisanym w `simulation/scenarios.js`.
2. Czy plik [`simulation/simulation.csv`](simulation/simulation.csv) zapisany w repozytorium zgadza się z tym, co te same tagi wygenerowały przed chwilą. Rozjazd daje czerwone CI i komunikat „CSV nieaktualny: odpal `npm run simulate`”.

![Plik simulation.csv: scenariusz, ścieżka klienta i wynik (zwycięzca, powód, źródło, ścieżka)](docs/img/simulation-csv.png)
