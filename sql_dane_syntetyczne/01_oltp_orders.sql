-- 01: tabela `01_oltp_orders`, czyli zamówienia z backendu sklepu (baza transakcyjna, jedyne źródło prawdy o przychodzie, zwrotach i anulacjach).

CREATE SCHEMA IF NOT EXISTS `ab-test-sandbox.affiliate_syntetyczny` OPTIONS (location = 'US'); -- US, bo konsola uruchamia zapytania w regionie US; tabele w sandboxie wygasają po 60 dniach, wtedy wklej 01-04 jeszcze raz

DROP TABLE IF EXISTS `ab-test-sandbox.affiliate_syntetyczny.01_oltp_orders`; -- DROP + CREATE, żeby skrypt dało się wklejać wielokrotnie

CREATE TABLE `ab-test-sandbox.affiliate_syntetyczny.01_oltp_orders` AS
SELECT * FROM UNNEST([
  STRUCT('EXAMPLE-1001' AS order_id, TIMESTAMP '2026-09-02 10:15:00+00' AS order_ts, NUMERIC '249.99' AS revenue, NUMERIC '10.00' AS shipping, 'PLN' AS currency, TRUE AS is_new_customer, 'web' AS sales_channel, 'paid' AS status, CAST(NULL AS NUMERIC) AS returned_amount),
  ('EXAMPLE-1002', TIMESTAMP '2026-09-03 18:40:00+00', 120.00, 0.00, 'PLN', FALSE, 'web', 'partially_returned', 40.00),
  ('EXAMPLE-1003', TIMESTAMP '2026-09-04 08:05:00+00', 89.90, 12.00, 'PLN', TRUE, 'web', 'cancelled', NULL),
  ('EXAMPLE-1004', TIMESTAMP '2026-09-05 14:30:00+00', 310.00, 15.00, 'EUR', FALSE, 'app', 'paid', NULL),
  ('EXAMPLE-1005', TIMESTAMP '2026-09-06 20:10:00+00', 59.00, 9.00, 'PLN', TRUE, 'web', 'paid', NULL),
  ('EXAMPLE-1006', TIMESTAMP '2026-09-07 11:00:00+00', 199.00, 10.00, 'PLN', FALSE, 'web', 'paid', NULL),
  ('EXAMPLE-1007', TIMESTAMP '2026-09-08 09:20:00+00', 450.00, 0.00, 'PLN', TRUE, 'web', 'paid', NULL),
  ('EXAMPLE-1008', TIMESTAMP '2026-09-09 16:45:00+00', 75.00, 8.00, 'PLN', FALSE, 'web', 'paid', NULL),
  ('EXAMPLE-1009', TIMESTAMP '2026-09-10 12:00:00+00', 640.00, 0.00, 'PLN', TRUE, 'web', 'paid', NULL),
  ('EXAMPLE-1010', TIMESTAMP '2026-09-11 19:30:00+00', 89.00, 9.00, 'PLN', FALSE, 'web', 'paid', NULL),
  ('EXAMPLE-1011', TIMESTAMP '2026-09-12 13:10:00+00', 260.00, 10.00, 'PLN', FALSE, 'web', 'paid', NULL),
  ('EXAMPLE-1012', TIMESTAMP '2026-09-13 10:05:00+00', 150.00, 10.00, 'PLN', TRUE, 'phone', 'paid', NULL),
  ('EXAMPLE-1013', TIMESTAMP '2026-09-14 21:00:00+00', 330.00, 15.00, 'PLN', FALSE, 'web', 'paid', NULL),
  ('EXAMPLE-1014', TIMESTAMP '2026-09-15 15:15:00+00', 99.00, 9.00, 'EUR', TRUE, 'web', 'paid', NULL),
  ('EXAMPLE-1015', TIMESTAMP '2026-09-16 09:00:00+00', 500.00, 0.00, 'PLN', TRUE, 'web', 'paid', NULL),
  ('EXAMPLE-1016', TIMESTAMP '2026-09-17 17:25:00+00', 120.00, 10.00, 'PLN', FALSE, 'web', 'returned', 110.00),
  ('EXAMPLE-1017', TIMESTAMP '2026-09-18 11:45:00+00', 80.00, 0.00, 'PLN', TRUE, 'web', 'paid', NULL),
  ('EXAMPLE-1018', TIMESTAMP '2026-09-22 14:00:00+00', 210.00, 10.00, 'PLN', FALSE, 'web', 'paid', NULL),
  ('EXAMPLE-1019', TIMESTAMP '2026-09-24 10:30:00+00', 175.00, 10.00, 'PLN', TRUE, 'web', 'paid', NULL),
  ('EXAMPLE-1020', TIMESTAMP '2026-09-25 12:00:00+00', 130.00, 10.00, 'PLN', FALSE, 'web', 'unpaid', NULL)
]);

SELECT * FROM `ab-test-sandbox.affiliate_syntetyczny.01_oltp_orders` ORDER BY order_id;

/*
Struktura tabeli 01_oltp_orders (kolejność kolumn jak w BigQuery), przykładowe wiersze:

order_id      order_ts             revenue  shipping  currency  is_new_customer  sales_channel  status  returned_amount
STRING        TIMESTAMP            NUMERIC  NUMERIC   STRING    BOOLEAN          STRING         STRING  NUMERIC
EXAMPLE-1009  2026-09-10 12:00:00  640      0         PLN       true             web            paid    null
EXAMPLE-1001  2026-09-02 10:15:00  249.99   10        PLN       true             web            paid    null
*/
