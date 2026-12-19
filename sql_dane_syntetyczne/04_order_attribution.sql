-- 04: tabela `04_order_attribution`, czyli wynik atrybucji: do każdego zamówienia z 01 dopisuje partnera, metodę i powód decyzji z GA4 (03).
-- Logika atrybucji, z której powstanie skrypt produkcyjny. Uruchom po 01 i 03; można go uruchamiać wielokrotnie.

DECLARE period_start DATE DEFAULT DATE '2026-09-01';
DECLARE period_end   DATE DEFAULT DATE '2026-09-30';
DECLARE tz STRING DEFAULT 'Europe/Warsaw';

CREATE SCHEMA IF NOT EXISTS `ab-test-sandbox.affiliate_syntetyczny` OPTIONS (location = 'US');

DROP TABLE IF EXISTS `ab-test-sandbox.affiliate_syntetyczny.04_order_attribution`;

CREATE TABLE `ab-test-sandbox.affiliate_syntetyczny.04_order_attribution` -- bez PARTITION BY: datasety w sandboxie kasują partycje starsze niż 60 dni, a zamówienia są z września
AS
WITH decisions AS (
  SELECT
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'aff_order_id') AS order_id,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'aff_winner')   AS winner,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'aff_reason')   AS reason,
    (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'aff_path')     AS path,
    event_timestamp
  FROM `ab-test-sandbox.ga4_affiliate_syntetyczny.events_*`
  -- Dzień zapasu z obu stron: tabele GA4 są w strefie czasowej property, zamówienia w UTC.
  WHERE _TABLE_SUFFIX BETWEEN FORMAT_DATE('%Y%m%d', DATE_SUB(period_start, INTERVAL 1 DAY))
                          AND FORMAT_DATE('%Y%m%d', DATE_ADD(period_end, INTERVAL 1 DAY))
    AND event_name = 'affiliate_attribution'
),

first_decision AS (
  SELECT order_id, winner, reason, path
  FROM decisions
  WHERE order_id IS NOT NULL
    AND reason != 'duplikat_zamowienia'
  QUALIFY ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY event_timestamp) = 1
),

orders AS (
  SELECT
    order_id,
    DATE(order_ts, tz) AS order_date,
    is_new_customer,
    sales_channel,
    currency,
    revenue - shipping - IFNULL(returned_amount, 0) AS commission_base
  FROM `ab-test-sandbox.affiliate_syntetyczny.01_oltp_orders`
  WHERE DATE(order_ts, tz) BETWEEN period_start AND period_end
    AND status IN ('paid', 'partially_returned', 'returned') -- anulowane i nieopłacone nie wchodzą do rozliczenia (§5 ust. 1 załącznika); nowy, nieznany status też odpada, dopóki go tu nie dopiszesz
)

SELECT
  o.order_id,
  o.order_date,
  o.is_new_customer,
  GREATEST(o.commission_base, 0) AS commission_base,
  o.currency,
  IF(o.sales_channel = 'web' AND d.order_id IS NOT NULL, NULLIF(d.winner, 'brak'), NULL) AS partner_id,
  CASE
    WHEN o.sales_channel != 'web'                      THEN 'out_of_scope'
    WHEN d.order_id IS NOT NULL AND d.winner != 'brak' THEN 'cookie_last_click'
    WHEN d.order_id IS NOT NULL                        THEN 'cookie_no_partner'
    ELSE 'unattributed'
  END AS method,
  d.reason AS decision_reason,
  d.path   AS decision_path
FROM orders o
LEFT JOIN first_decision d
  ON d.order_id = o.order_id;  -- tag wysyła surowe ID z dataLayer, bez normalizacji

SELECT * FROM `ab-test-sandbox.affiliate_syntetyczny.04_order_attribution` ORDER BY order_id;

/*
Struktura tabeli 04_order_attribution (kolejność kolumn jak w BigQuery), przykładowe wiersze:

order_id      order_date  is_new_customer  commission_base  currency  partner_id  method             decision_reason        decision_path
STRING        DATE        BOOLEAN          NUMERIC          STRING    STRING      STRING             STRING                 STRING
EXAMPLE-1017  2026-09-18  true             80               PLN       partner_a   cookie_last_click  ostatni_klik_partnera  partner_a
EXAMPLE-1016  2026-09-17  false            0                PLN       partner_a   cookie_last_click  ostatni_klik_partnera  partner_a
*/
