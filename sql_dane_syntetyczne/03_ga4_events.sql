-- 03: eksport GA4 w formacie `events_YYYYMMDD` (dataset `ga4_affiliate_syntetyczny`) ze zdarzeniami `affiliate_attribution`, które wysyła tag AFF 06.
-- Zdarzenie to decyzja z tagu 03 dla jednego zamówienia: `aff_order_id`, `aff_winner`, `aff_reason`, `aff_touch`, `aff_path`. Zamówienie bez zgody nie ma zdarzenia, a zamówienie 1017 ma też zdarzenie `duplikat_zamowienia`.

CREATE SCHEMA IF NOT EXISTS `ab-test-sandbox.ga4_affiliate_syntetyczny` OPTIONS (location = 'US');

FOR stara IN (SELECT table_name FROM `ab-test-sandbox.ga4_affiliate_syntetyczny.INFORMATION_SCHEMA.TABLES` WHERE STARTS_WITH(table_name, 'events_')) DO
  EXECUTE IMMEDIATE FORMAT('DROP TABLE `ab-test-sandbox.ga4_affiliate_syntetyczny.%s`', stara.table_name);
END FOR; -- kasuje stare szardy events_*, żeby po zmianie danych nie zostały dni, których już nie ma

CREATE OR REPLACE TEMP TABLE decyzje AS
SELECT * FROM UNNEST([
  STRUCT('EXAMPLE-1001' AS order_id, TIMESTAMP '2026-09-02 10:16:00+00' AS ts, 'partner_a' AS winner, 'ostatni_klik_partnera' AS reason, 'partner_a' AS touch, 'partner_a' AS path, 'USER-1001' AS user_pseudo_id),
  ('EXAMPLE-1002', TIMESTAMP '2026-09-03 18:41:00+00', 'partner_b', 'ostatni_klik_partnera', 'partner_b', 'partner_a>partner_b', 'USER-1002'),
  ('EXAMPLE-1003', TIMESTAMP '2026-09-04 08:06:00+00', 'partner_a', 'ostatni_klik_partnera', 'partner_a', 'partner_a', 'USER-1003'),
  ('EXAMPLE-1006', TIMESTAMP '2026-09-07 11:01:00+00', 'brak', 'ostatni_klik_spoza_partnerow', 'google-ads', 'partner_a>google-ads', 'USER-1006'),
  ('EXAMPLE-1007', TIMESTAMP '2026-09-08 09:21:00+00', 'partner_d', 'ostatni_klik_partnera', 'comparison-d.example', 'comparison-d.example', 'USER-1007'),
  ('EXAMPLE-1008', TIMESTAMP '2026-09-09 16:46:00+00', 'brak', 'okno_partnera_wygaslo', 'partner_c', 'partner_c', 'USER-1008'),
  ('EXAMPLE-1009', TIMESTAMP '2026-09-10 12:01:00+00', 'partner_c', 'ostatni_klik_partnera', 'partner_c', 'partner_c', 'USER-1009'),
  ('EXAMPLE-1010', TIMESTAMP '2026-09-11 19:31:00+00', 'brak', 'brak_wejsc', '', '', 'USER-1010'),
  ('EXAMPLE-1011', TIMESTAMP '2026-09-12 13:11:00+00', 'brak', 'tylko_wyszukiwarki', '', 'organic.google', 'USER-1011'),
  ('EXAMPLE-1013', TIMESTAMP '2026-09-14 21:01:00+00', 'retargeting_a', 'ostatni_klik_partnera', 'retargeting_a', 'retargeting_a', 'USER-1013'),
  ('EXAMPLE-1014', TIMESTAMP '2026-09-15 15:16:00+00', 'partner_b', 'ostatni_klik_partnera', 'partner_b', 'partner_b', 'USER-1014'),
  ('EXAMPLE-1015', TIMESTAMP '2026-09-16 09:01:00+00', 'partner_c', 'ostatni_klik_partnera', 'partner_c', 'partner_c', 'USER-1015'),
  ('EXAMPLE-1016', TIMESTAMP '2026-09-17 17:26:00+00', 'partner_a', 'ostatni_klik_partnera', 'partner_a', 'partner_a', 'USER-1016'),
  ('EXAMPLE-1017', TIMESTAMP '2026-09-18 11:46:00+00', 'partner_a', 'ostatni_klik_partnera', 'partner_a', 'partner_a', 'USER-1017'),
  ('EXAMPLE-1017', TIMESTAMP '2026-09-18 11:56:00+00', 'brak', 'duplikat_zamowienia', '', 'partner_a', 'USER-1017'),
  ('EXAMPLE-1018', TIMESTAMP '2026-09-22 14:01:00+00', 'brak', 'ostatni_klik_spoza_partnerow', 'newsletter', 'partner_b>newsletter', 'USER-1018'),
  ('EXAMPLE-1019', TIMESTAMP '2026-09-24 10:31:00+00', 'partner_a', 'ostatni_klik_partnera', 'partner_a', 'google-ads>partner_a', 'USER-1019'),
  ('EXAMPLE-1020', TIMESTAMP '2026-09-25 12:01:00+00', 'partner_b', 'ostatni_klik_partnera', 'partner_b', 'partner_b', 'USER-1020')
]);

CREATE OR REPLACE TEMP TABLE zdarzenia AS
SELECT
  FORMAT_DATE('%Y%m%d', DATE(ts, 'Europe/Warsaw')) AS event_date,
  UNIX_MICROS(ts) AS event_timestamp,
  'affiliate_attribution' AS event_name,
  ARRAY(
    SELECT AS STRUCT
      p.key,
      STRUCT(p.val AS string_value, CAST(NULL AS INT64) AS int_value,
        CAST(NULL AS FLOAT64) AS float_value, CAST(NULL AS FLOAT64) AS double_value) AS value
    FROM UNNEST([STRUCT('aff_order_id' AS key, order_id AS val), ('aff_winner', winner), ('aff_reason', reason),
      ('aff_touch', touch), ('aff_path', path)]) AS p
  ) AS event_params,
  user_pseudo_id
FROM decyzje;

FOR dzien IN (SELECT DISTINCT event_date FROM zdarzenia ORDER BY event_date) DO
  EXECUTE IMMEDIATE FORMAT(
    'CREATE TABLE `ab-test-sandbox.ga4_affiliate_syntetyczny.events_%s` AS SELECT * FROM zdarzenia WHERE event_date = "%s"',
    dzien.event_date, dzien.event_date);
END FOR;

SELECT
  _TABLE_SUFFIX AS tabela,
  event_name,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'aff_order_id') AS aff_order_id,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'aff_winner') AS aff_winner,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'aff_reason') AS aff_reason,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'aff_path') AS aff_path
FROM `ab-test-sandbox.ga4_affiliate_syntetyczny.events_*`
ORDER BY event_timestamp;

/*
Struktura szardu events_YYYYMMDD (np. events_20260902, kolejność kolumn jak w BigQuery), przykładowy wiersz:

event_date  event_timestamp   event_name             event_params      user_pseudo_id
STRING      INTEGER           STRING                 RECORD, REPEATED  STRING
20260902    1788344160000000  affiliate_attribution  (niżej)           USER-1001

event_params: tablica rekordów key (STRING) + value (RECORD: string_value STRING, int_value INTEGER,
float_value FLOAT, double_value FLOAT). Wypełnione jest tylko string_value:
  aff_order_id = EXAMPLE-1001
  aff_winner   = partner_a
  aff_reason   = ostatni_klik_partnera
  aff_touch    = partner_a
  aff_path     = partner_a
*/
