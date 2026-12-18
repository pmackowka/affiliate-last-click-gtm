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

## Następna iteracja

Przeniesienie mechanizmu na server-side GTM: ciasteczko ustawiane nagłówkiem HTTP z serwera (dłuższe życie w Safari/ITP), decyzja i wysyłka do sieci po stronie serwera. Obecna wersja jest wyłącznie client-side — opis ograniczeń w README, sekcja „Ograniczenia”.
