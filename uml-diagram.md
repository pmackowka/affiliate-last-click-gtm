# Diagram sekwencji UML: wejście partnera → decyzja → rozliczenie

Jak jedno zamówienie dostaje co najwyżej jednego partnera i jak z tego powstaje prowizja. Opis projektu: [README](README.md).

## Trzy etapy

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
        GA["DANE: tabele w BigQuery<br/>eksport z GA4<br/>decyzje z tagu"]:::tool --> S2["SKRYPT SQL w BigQuery<br/>sql/02_order_attribution.sql<br/>łączy decyzje z zamówieniami<br/>i odejmuje zwroty<br/>trigger: ręcznie, po okresie zwrotów"]:::own
        BE["BAZA TRANSAKCYJNA<br/>kwoty, kanał, zwroty"]:::ext --> S2
        S2 --> S3["SKRYPT SQL w BigQuery<br/>sql/03_settlement.sql<br/>prowizja wg stawki z dnia zakupu<br/>z tabeli partner_contracts<br/>trigger: ręcznie, po sql/02"]:::own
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

## Scenariusz krok po kroku

Przykład: klient klika link Partnera A, 2 dni później link Partnera B i kupuje za 250 PLN.

Przy strzałce z GTM: co robi skrypt → który plik się odpala → na dole trigger.

```mermaid
sequenceDiagram
    autonumber
    box rgba(244,67,54,0.25) przeglądarka
        actor K as Klient
        participant W as sklep www<br/>strona i dataLayer
    end
    box rgba(33,150,243,0.25) narzędzie
        participant G as GTM<br/>odpala tagi
    end
    box rgba(76,175,80,0.25) nasze tagi
        participant T as tagi<br/>Custom HTML i zdarzenie GA4
    end
    box rgba(244,67,54,0.25) przeglądarka
        participant C as cookies<br/>_aff_path, _aff_tx
    end
    box rgba(255,152,0,0.25) tag od sieci
        participant PX as pixel Partnera B
    end
    box rgba(33,150,243,0.25) dane
        participant BQ as dane w BigQuery<br/>eksport z GA4
    end
    box rgba(158,158,158,0.25) sklep, serwer
        participant BE as baza transakcyjna<br/>zamówienia, zwroty
    end
    box rgba(76,175,80,0.25) nasz SQL
        participant S as rozliczenie<br/>02, 03
    end

    Note over G,C: zapis i odczyt cookies tylko przy zgodzie ad_storage, po odmowie oba cookies są kasowane

    Note over K,S: ETAP 1: każda odsłona, ścieżka wejść
    K->>W: wejście z linku Partnera A<br/>[utm_source=partner_a]
    rect rgba(76,175,80,0.25)
        G->>T: 🟩 ładuje funkcje dla pozostałych skryptów<br/>Custom HTML: gtm/01-library.html<br/>trigger: Initialization
    end
    rect rgba(76,175,80,0.25)
        G->>T: 🟩 zapisuje, skąd przyszedł klient: gtm/02-capture-touchpoint.html<br/>kasuje _aff_path i _aff_tx po odmowie: gtm/05-consent-revoke.html<br/>trigger: DOM Ready
    end
    T->>T: rozpoznaj źródło wejścia
    T->>C: zapisz partner_a~czas

    opt klient odpowiada w banerze zgód
        rect rgba(76,175,80,0.25)
            G->>T: 🟩 przy zgodzie zapis: gtm/02-capture-touchpoint.html<br/>po odmowie kasowanie: gtm/05-consent-revoke.html<br/>trigger: OneTrustGroupsUpdated (event banera zgód, nazwa zależy od CMP)
        end
    end

    K->>W: 2 dni później: wejście z linku Partnera B<br/>[utm_source=partner_b]
    rect rgba(76,175,80,0.25)
        G->>T: 🟩 te same dwa skrypty co wyżej<br/>trigger: DOM Ready
    end
    T->>C: dopisz partner_b~czas
    Note over T,C: wejście direct niczego nie dopisuje, organic jest zapisywane, ale pomijane przy decyzji

    Note over K,S: ETAP 2: zakup, jedna decyzja
    K->>W: zakup za 250 PLN<br/>[sklep]
    rect rgba(76,175,80,0.25)
        G->>T: 🟩 wybiera partnera<br/>Custom HTML: gtm/03-decide-winner.html<br/>trigger: purchase
    end
    C-->>T: ścieżka partner_a, partner_b i ostatnie zamówienie
    alt to zamówienie było już zgłoszone
        T->>T: nikt, reason duplicate_transaction<br/>[porównanie z _aff_tx]
    else nowe zamówienie
        T->>T: ostatnie źródło, bez organic: czy to partner<br/>w swoim oknie atrybucji? → tak, partner_b
        T->>C: zapisz ID zamówienia w _aff_tx
    end
    T->>W: push aff_decision (winner, reason, touch, path)

    opt wygrał partner
        rect rgba(255,152,0,0.25)
            G->>PX: 🟧 powiadamia sieć zwycięzcy (Partnera B) o sprzedaży<br/>Custom HTML: gtm/04-partner-purchase-example.html<br/>trigger: aff_decision<br/>warunek: aff.winner = partner_b
        end
        Note over PX: pixel zakupu dostaje tylko ta sieć, Partner A nic
    end
    rect rgba(76,175,80,0.25)
        G->>T: 🟩 wysyła każdą decyzję do GA4, także „nikt”<br/>zdarzenie GA4, wyklikane w GTM, bez pliku<br/>trigger: aff_decision
    end
    T->>BQ: event affiliate_attribution

    Note over K,S: ETAP 3: po okresie zwrotów, prowizja
    BE->>S: kwoty, wysyłka, zwroty, kanał
    BQ-->>S: pierwsza decyzja dla zamówienia
    S->>S: łączy decyzje z zamówieniami i odejmuje zwroty<br/>250 − 20 wysyłki − 80 zwrotu = 150 PLN<br/>SQL: sql/02_order_attribution.sql<br/>trigger: ręcznie, po okresie zwrotów
    S->>S: prowizja wg stawki z dnia zakupu, z tabeli partner_contracts<br/>150 × 8% = 12 PLN<br/>SQL: sql/03_settlement.sql<br/>trigger: ręcznie, po sql/02
```

Kolory: 🟩 nasze tagi i SQL, 🟧 skrypt od sieci partnera, 🟦 GTM, GA4 i BigQuery, 🟥 klient i przeglądarka, ⬜ baza transakcyjna.
