# CLAUDE.md

Kontekst projektu dla kolejnych sesji. Pełny opis mechanizmu, konfiguracji GTM i rozliczeń: `README.md`.

## Co to jest

Deduplikacja konwersji partnerów rozliczanych od sprzedaży (CPS) w modelu last click, po stronie klienta w GTM, tylko przy zgodzie `ad_storage`. Do tego zasady rozliczeń (bez zgody = bez prowizji, tylko sklep WWW, kody rabatowe nie przypisują zamówień) i skrypty BigQuery na danych syntetycznych (łańcuch od zamówień do rozliczenia per zamówienie). Repozytorium publiczne na GitHubie (`pmackowka/affiliate-last-click-gtm`, MIT).

## Komendy

```bash
npm test        # scenariusze z simulation/scenarios.js + testy jednostkowe, Node ≥ 22, zero zależności; to samo CI odpala na Node 22 i 24
npm run simulate  # decyzje dla każdego partnera z configu → simulation/simulation.csv
```

## Struktura i zasady

- `gtm/01-library.html` — jedyne źródło logiki, edytowane ręcznie; testy wyciągają z niego `<script>`. **ES5** (bez `let`/`const`/strzałek/template stringów), bo to tag Custom HTML w GTM. Plik nie dotyka `document.cookie` przy ładowaniu — tylko definiuje funkcje.
- `gtm/00-variable-config.js` — jedyne miejsce konfiguracji (domena, partnerzy, okna atrybucji, źródła przezroczyste). Testy czytają ten plik, nie kopię.
- `gtm/0X-*.html` — tagi do wklejenia. Każdy tag czytający lub zapisujący ciasteczko wymaga zgody `ad_storage`; wyjątek: 05 kasuje ciasteczka po wycofaniu zgody i działa bez niej.
- `docs/contract/umowa-zalacznik-techniczny.md` — draft sekcji technicznej umowy z partnerem, dla prawnika. README, sekcje „Wdrożenie zmian” i „Weryfikacja” — co zmienić w GTM/BigQuery i testy w Podglądzie GTM. **Zmiana logiki lub konfiguracji = sprawdź, czy oba pliki dalej się zgadzają.**
- Nazwy encji GTM: `AFF NN - …` (np. `AFF 00 - config`, `AFF 03 - decide winner`, `AFF 06 - GA4 affiliate_attribution`) — te same w README, `gtm/*.html` i w kontenerze GTM. Zmiana nazwy zmiennej = zmiana odwołań `{{…}}` w kodzie tagów.
- `simulation/scenarios.js` — ścieżki klientów z oczekiwanym wynikiem (jedyne źródło). `test/harness.js` przepuszcza je przez tagi 01–03; po zmianie tagów, configu albo scenariuszy `npm run simulate`, bo test pilnuje `simulation/simulation.csv`. Ta sama struktura co w `web-to-app-attribution-gtm`.
- `sql_dane_syntetyczne/` — skrypty BigQuery `01`–`05` z fikcyjnymi danymi, wklejane ręcznie do konsoli (osobny projekt testowy, lokalizacja US), zastępują dawny folder `sql/`; produkcyjne zapytania odtworzymy z nich po zamknięciu projektu. Tylko `CREATE TABLE`/`DROP`, każdy skrypt można uruchamiać wielokrotnie; na prawdziwych danych żadne zapytanie nie było uruchomione, przy pierwszym użyciu zrób dry-run. Sandbox kasuje tabele po 60 dniach (wklej 01–05 jeszcze raz), stąd brak `PARTITION BY` w `04`, a `DROP` przed `CREATE`, bo `CREATE OR REPLACE` nie zmienia partycjonowania.
- `uml-diagram.md`, `bpmn-diagram.*` — diagramy poglądowe procesu, bez wpływu na kod i testy.
- Nazwy w przykładach: `partner_a…partner_d`, `retargeting_a` (CPS post-click, w deduplikacji), `retargeting_b` (CPC/CPM, poza deduplikacją), domena `example-shop.pl`.
- Kod i nazwy po angielsku, komentarze i dokumentacja po polsku.

## Twarde ograniczenia

- **Żadnych nazw klientów, byłych pracodawców, sieci z realnych wdrożeń, identyfikatorów kontenerów ani ofert** — w kodzie, README, testach i commitach. Przykłady zawsze fikcyjne (Partner A, Retargeting B).
- Zgoda: bez `ad_storage` nic nie jest zapisywane ani czytane. Nie dodawaj trybu „bez zgody” opartego na localStorage, sessionStorage czy ciasteczku sesyjnym — to też zapis na urządzeniu (art. 399 PKE).
- Push na GitHub tylko na wyraźne polecenie.
- Commity i PR-y: Conventional Commits po polsku w trybie rozkazującym, tytuł ≤ 72 znaki, prefiks `feat|fix|docs|refactor|test|ci|build|chore|perf|revert:` bez zakresu, bez stopek Claude'a; autor i committer `Piotr` z prywatnym e-mailem z `git config`.

## Debugowanie na stronie pmdata.pl (tymczasowe, do usunięcia po teście)

Piotr debuguje projekt w Podglądzie GTM i w DevTools na swojej stronie (Astro, repo `../personal-page`, tylko do odczytu), w nieopublikowanym kontenerze testowym z importu JSON. Pytania w stylu „co wkleić w konsolę” rozwiązuj z poniższych faktów, sprawdzonych w `src/layouts/BaseLayout.astro` i `src/data/events.ts` strony. Kontener GTM własnej strony ładuje się dopiero po zgodzie analitycznej, a kontener testowy trzeba na stronę dołożyć lokalnie (DevTools Local Overrides, plan jeszcze nie uruchomiony).

- `gtag()` jest globalne i wrzuca do `dataLayer` obiekt `arguments`. `consent default` ustawia wszystko na `denied` poza `security_storage`.
- `window.applyConsent({ analytics: true|false })` wysyła `gtag('consent','update', …)` z `ad_storage: 'denied'` zawsze, także po akceptacji, potem `{ event: 'cookie_consent_update' }` przy każdej zmianie, a `{ event: 'cookie_consent_analytics' }` tylko przy przejściu na zgodę analityczną. Wybór zapisuje baner w `localStorage` pod kluczem `consent` jako `{ analytics: true|false, ts, v: 1 }`.
- Trigger `AFF 02 - consent update` w kontenerze testowym nasłuchuje `cookie_consent_update`. W configu testowym `ownHosts: ['pmdata.pl']` (w repo zostaje `example-shop.pl`).
- Strona nie ma e-commerce, więc `purchase` i `ecommerce.transaction_id` pushuje się ręcznie. Zdarzenia strony (`email_click`, `linkedin_click` itd.) trafiają do `dataLayer` przez `pushEvent`, tylko gdy `window.analyticsGranted === true`; pełna lista w `EVENTS` w `src/data/events.ts`.
- Parametry w adresie (`?utm_source=…`) strona zostawia; usuwa tylko hash na `/kalkulatory/`.
- Przez baner `ad_storage` nigdy nie będzie `granted`, więc tagi 02, 03 i 04a się nie odpalą, a tag 05 skasuje ciasteczka. Zgodę trzeba dać ręcznie, a kliknięcie w banerze po tym ją cofa.

Sekwencja testowa (incognito, adres `pmdata.pl/?utm_source=partner_a`):

```js
// 1. zgoda reklamowa i zdarzenie, które nasłuchuje tag 02 → powstaje _aff_path
gtag('consent', 'update', { ad_storage: 'granted' }); dataLayer.push({ event: 'cookie_consent_update' })
// 2. zakup → tag 03 wysyła do dataLayer aff_decision
dataLayer.push({ event: 'purchase', ecommerce: { transaction_id: 'TEST-1' } })
// 3. drugie zamówienie, potem ponownie pierwsze → duplikat starszego zamówienia
dataLayer.push({ event: 'purchase', ecommerce: { transaction_id: 'TEST-2' } })
dataLayer.push({ event: 'purchase', ecommerce: { transaction_id: 'TEST-1' } })
// 4. podgląd stanu
document.cookie; dataLayer.filter(e => e.event === 'aff_decision'); window.affAttribution
```

Oczekiwany wynik: `aff_decision` z `winner: 'partner_a'` dla `TEST-1` i `TEST-2`, a powtórny `purchase` z `TEST-1` (także po `TEST-2`) daje `duplikat_zamowienia`. Tag 04a ładuje skrypt z nieistniejącej domeny przykładowej, a tag 06 ma zastępcze Measurement ID, więc błędy sieci dla nich są normalne.

## Następna iteracja

Przeniesienie mechanizmu na server-side GTM: ciasteczko ustawiane nagłówkiem HTTP z serwera (dłuższe życie w Safari/ITP), decyzja i wysyłka do sieci po stronie serwera. Obecna wersja jest wyłącznie client-side — opis ograniczeń w README, sekcja „Ograniczenia”.
