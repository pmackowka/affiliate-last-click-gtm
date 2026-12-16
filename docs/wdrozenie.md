# Wdrożenie zmian i testy w GTM

## Co zmienić i gdzie

| Sytuacja | Gdzie | Co zmienić |
|---|---|---|
| Nowy partner | zmienna `AFF 00 - config` | dopisz w `partners`: `<id>: { sources: ['<utm_source>'], windowDays: <dni>, clearPathOnPurchase: false }` |
| | wyzwalacz (nowy) | zdarzenie `aff_decision` i `{{AFF 04 - aff.winner}}` równa się `<id>` |
| | tag (nowy) | pixel sieci na tym wyzwalaczu, zgoda `ad_storage` |
| | BigQuery `partner_contracts` | wiersz ze stawkami i `valid_from` |
| Inne okno atrybucji | `AFF 00 - config` | `windowDays` partnera; jeśli jest dłuższe niż `cookieMaxAgeDays`, podnieś też `cookieMaxAgeDays` |
| Drugi zakup bez nowego kliknięcia | `AFF 00 - config` | `clearPathOnPurchase` partnera: `false` = idzie do partnera, `true` = wymaga nowego kliknięcia |
| Nowy `utm_source` partnera | `AFF 00 - config` | dopisz do `sources`, starą wartość zostaw do końca okna |
| Nowa bramka płatności albo adres koszyka | `AFF 00 - config` | `passThroughHosts` (host) albo `noCapturePaths` (ścieżka) |
| Inne stawki | BigQuery `partner_contracts` | nowy wiersz z `valid_from`, staremu `valid_to` = dzień wcześniej |
| Koniec współpracy | BigQuery, tag, config | `valid_to` = data końca, wstrzymaj tag, wpis w `partners` usuń po upływie okna |
| Inny baner zgód | wyzwalacz `AFF 02 - consent update` | nazwa eventu nowego banera; sprawdź, czy wysyła `gtag('consent', 'update', …)`, bo czyta to tag 05 |

Kolejność: `npm run simulate` i przegląd `simulation/simulation.csv` → osobny obszar roboczy → testy w Podglądzie → publikacja → po 24–48 h `sql/05_qa_checks.sql`.

## Testy w Podglądzie

Kliknięcie symulujesz, wpisując adres sklepu z parametrem w pasek adresu, zakup: event `purchase` w dataLayer.

Wynik po zakupie, do konsoli:

```js
dataLayer.filter(e => e.event === 'aff_decision').pop()?.aff
```

Reset między testami, do konsoli:

```js
['_aff_path','_aff_tx'].forEach(n => document.cookie = n + '=; Max-Age=0; Path=/')
```

| # | Co robisz | Oczekiwany wynik |
|---|---|---|
| 1 | `?utm_source=partner_a` → zakup | wygrywa `partner_a`, odpala się tylko jego pixel |
| 2 | `?utm_source=partner_a` → `?utm_source=partner_b` → zakup | wygrywa `partner_b` |
| 3 | `?utm_source=partner_a` → `?gclid=test123` → zakup | `none` / `non_partner_last_click`, żadnego pixela |
| 4 | `?utm_source=partner_a` → wejście bez parametrów → zakup | wygrywa `partner_a` |
| 5 | `?utm_source=partner_a` → `/checkout?utm_source=partner_b` → zakup | wygrywa `partner_a`, koszyk niczego nie zapisuje |
| 6 | zakup bez żadnego wejścia | `none` / `no_touchpoints` |
| 7 | po teście 1 ten sam zakup drugi raz, bez resetu | `none` / `duplicate_transaction` |
| 8 | incognito, `?utm_source=partner_a`, odrzuć marketing → zakup | brak `_aff_path` i brak `aff_decision` |
| 9 | incognito, `?utm_source=partner_a`, zaakceptuj na tej samej stronie | `_aff_path` powstaje bez przeładowania |
| 10 | po teście 1 wycofaj zgodę na marketing | `_aff_path` i `_aff_tx` znikają |
| 11 | snippet niżej → zakup | `none` / `partner_window_expired` |

Snippet do testu 11, czyli kliknięcie sprzed 31 dni:

```js
document.cookie = '_aff_path=partner_a~' + (Math.floor(Date.now() / 1000) - 31 * 86400).toString(36) + '; Path=/'
```

W GA4 DebugView przy każdej decyzji ma być event `affiliate_attribution` z parametrami `aff_order_id`, `aff_winner`, `aff_reason`, `aff_touch`, `aff_path`.

Powrotów z bramek płatności, banków i poczty ręcznie nie odtworzysz, bo potrzebują prawdziwego referrera. Sprawdza je `npm test`.
