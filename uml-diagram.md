# Diagram sekwencji UML: wejście partnera → decyzja → rozliczenie

Przykład: klient klika link Partnera A, 2 dni później link Partnera B i kupuje za 250 PLN. Opis projektu: [README](README.md).

```mermaid
sequenceDiagram
    autonumber
    actor K as Klient
    participant W as :SklepWWW
    participant G as :GTM
    participant T as :TagiAFF
    participant C as :Cookies
    participant PX as :SiecPartneraB
    participant GA as :GA4
    participant BQ as :BigQuery
    participant BE as :BazaTransakcyjna
    participant S as :RozliczenieSQL
    actor A as Analityk

    Note over K,A: Etap 1: odsłony, ścieżka wejść

    K-)W: wejście z linku Partnera A (utm_source = partner_a)
    W-)G: Initialization
    G->>T: uruchom gtm/01-library.html
    W-)G: DOM Ready
    alt ad_storage = granted
        G->>T: uruchom gtm/02-capture-touchpoint.html
        T->>C: zapisz _aff_path (partner_a, czas)
    else ad_storage = denied
        G->>T: uruchom gtm/05-consent-revoke.html
        T->>C: usuń _aff_path, _aff_tx
    end

    opt klient odpowiada w banerze zgód
        K-)W: zgoda albo odmowa
        W-)G: OneTrustGroupsUpdated
        alt ad_storage = granted
            G->>T: uruchom gtm/02-capture-touchpoint.html
            T->>C: zapisz _aff_path (partner_a, czas)
        else ad_storage = denied
            G->>T: uruchom gtm/05-consent-revoke.html
            T->>C: usuń _aff_path, _aff_tx
        end
    end

    K-)W: 2 dni później: wejście z linku Partnera B (utm_source = partner_b)
    W-)G: Initialization
    G->>T: uruchom gtm/01-library.html
    W-)G: DOM Ready
    opt ad_storage = granted
        G->>T: uruchom gtm/02-capture-touchpoint.html
        T->>C: dopisz do _aff_path (partner_b, czas)
    end

    Note over K,A: Etap 2: zakup, jedna decyzja

    K-)W: zakup za 250 PLN
    W-)G: purchase
    opt ad_storage = granted
        G->>T: uruchom gtm/03-decide-winner.html
        T->>C: odczytaj _aff_path, _aff_tx
        C--)T: partner_a, partner_b, ostatnie zamówienia
        alt zamówienie było już zgłoszone
            T->>T: winner = brak, reason = duplikat_zamowienia
        else nowe zamówienie
            T->>T: ostatnie źródło bez organic, w oknie atrybucji: winner = partner_b
            T->>C: dopisz ID zamówienia do _aff_tx (5 ostatnich)
        end
        T-)W: dataLayer.push aff_decision (winner, reason, touch, path)
        W-)G: aff_decision
        opt aff.winner = partner_b
            G->>T: uruchom gtm/04-partner-purchase-example.html
            T-)PX: zgłoszenie sprzedaży
        end
        G->>T: uruchom AFF 06 - GA4 affiliate_attribution
        T-)GA: affiliate_attribution
        GA-)BQ: eksport zdarzeń
    end

    Note over K,A: Etap 3: po okresie zwrotów, prowizja

    A->>S: uruchom sql_dane_syntetyczne/04_order_attribution.sql
    S->>BQ: odczytaj decyzję dla zamówienia
    BQ--)S: winner = partner_b
    S->>BE: odczytaj zamówienie i zwroty
    BE--)S: 250 PLN, wysyłka 20 PLN, zwrot 80 PLN
    S->>S: podstawa = 250 - 20 - 80 = 150 PLN
    S--)A: zamówienie przypisane do partner_b, podstawa 150 PLN
    A->>S: uruchom sql_dane_syntetyczne/05_settlement.sql
    S->>BQ: odczytaj stawkę z partner_contracts na dzień zakupu
    BQ--)S: 8%
    S->>S: prowizja = 150 × 8% = 12 PLN
    S--)A: prowizja 12 PLN
```
