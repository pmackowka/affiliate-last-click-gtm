CREATE TABLE IF NOT EXISTS `your-project.affiliate.oltp_orders` ( -- zamówienia z backendu sklepu: jedyne źródło prawdy o przychodzie, zwrotach i anulacjach (GA4 mówi, kto wygrał, a ile zapłacić, mówi backend)
  order_id         STRING    NOT NULL,  -- to samo ID co ecommerce.transaction_id w dataLayer
  order_ts         TIMESTAMP NOT NULL,
  revenue          NUMERIC   NOT NULL,  -- brutto z wysyłką, w walucie zamówienia
  shipping         NUMERIC   NOT NULL,
  currency         STRING    NOT NULL,
  is_new_customer  BOOL      NOT NULL,
  sales_channel    STRING    NOT NULL,  -- web | app | phone | marketplace | b2b — do atrybucji wchodzi tylko web
  status           STRING    NOT NULL,  -- paid | cancelled | returned | partially_returned
  returned_amount  NUMERIC              -- kwota zwrotu brutto bez wysyłki
);

-- Warunki umów. Wersjonowane datami, bo stawki zmieniają się w trakcie współpracy.
CREATE TABLE IF NOT EXISTS `your-project.affiliate.partner_contracts` ( -- warunki umów wersjonowane datami, bo stawki zmieniają się w trakcie współpracy
  partner_id              STRING  NOT NULL,
  valid_from              DATE    NOT NULL,
  valid_to                DATE,
  rate_new                NUMERIC NOT NULL,  -- np. 0.08 = 8% od podstawy, nowy klient
  rate_returning          NUMERIC NOT NULL   -- powracający klient
);

-- Wynik atrybucji per zamówienie — budowany skryptem 02, czytany przez 03 i 05.
CREATE TABLE IF NOT EXISTS `your-project.affiliate.order_attribution` ( -- wynik atrybucji na zamówienie: budowany przez 02, czytany przez 03 i 05
  order_id          STRING  NOT NULL,
  order_date        DATE    NOT NULL,
  is_new_customer   BOOL    NOT NULL,
  commission_base   NUMERIC NOT NULL,  -- przychód − wysyłka − zwroty
  currency          STRING  NOT NULL,  -- waluta podstawy, z zamówienia w backendzie
  partner_id        STRING,            -- NULL = nikt z partnerów
  method            STRING  NOT NULL,  -- cookie_last_click | cookie_no_partner | unattributed | out_of_scope
  decision_reason   STRING,            -- powód z tagu AFF 03 (gdy była zgoda)
  decision_path     STRING
)
PARTITION BY order_date;

/*
BigQuery (konsola albo `bq query`), jednorazowo, po podmianie `your-project` i `affiliate`
      │
      ▼
┌─ sql/01_tables.sql ───────────────────────────────────────┐
│  CREATE TABLE IF NOT EXISTS, więc drugie uruchomienie     │
│  niczego nie psuje i niczego nie zmienia                  │
│                                                           │
│  oltp_orders         backend: 1 wiersz = 1 zamówienie     │
│  partner_contracts   umowy: stawki od daty do daty        │
│  order_attribution   wynik 02: kto dostał zamówienie      │
└───────────────────────────────────────────────────────────┘
      │
      ▼
przykład po uruchomieniu: puste tabele w datasecie `affiliate`
      │
      ├── 02 wstawia do order_attribution zamówienia z okresu
      ├── 03 łączy je z partner_contracts i liczy prowizję
      └── 05 sprawdza, czy liczby się zgadzają
*/
