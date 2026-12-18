-- 02: tabela `02_partner_contracts`, czyli warunki umów z partnerami: stawka prowizji dla nowego i powracającego klienta, z datami obowiązywania.
-- 7 fikcyjnych wierszy; partner A i partner C mają po dwie wersje stawki (zmiana 1 i 16 września).

CREATE SCHEMA IF NOT EXISTS `ab-test-sandbox.affiliate_syntetyczny` OPTIONS (location = 'US');

DROP TABLE IF EXISTS `ab-test-sandbox.affiliate_syntetyczny.02_partner_contracts`;

CREATE TABLE `ab-test-sandbox.affiliate_syntetyczny.02_partner_contracts` AS
SELECT * FROM UNNEST([
  STRUCT('partner_a' AS partner_id, DATE '2026-01-01' AS valid_from, DATE '2026-08-31' AS valid_to, NUMERIC '0.08' AS rate_new, NUMERIC '0.04' AS rate_returning),
  ('partner_a', DATE '2026-09-01', NULL, 0.10, 0.05),
  ('partner_b', DATE '2026-01-01', NULL, 0.08, 0.04),
  ('partner_c', DATE '2026-01-01', DATE '2026-09-15', 0.06, 0.03),
  ('partner_c', DATE '2026-09-16', NULL, 0.09, 0.045),
  ('partner_d', DATE '2026-01-01', NULL, 0.07, 0.035),
  ('retargeting_a', DATE '2026-01-01', NULL, 0.05, 0.05)
]);

SELECT * FROM `ab-test-sandbox.affiliate_syntetyczny.02_partner_contracts` ORDER BY partner_id, valid_from;

/*
Struktura tabeli 02_partner_contracts (kolejność kolumn jak w BigQuery), przykładowe wiersze:

partner_id  valid_from  valid_to    rate_new  rate_returning
STRING      DATE        DATE        NUMERIC   NUMERIC
partner_a   2026-09-01  null        0.1       0.05
partner_a   2026-01-01  2026-08-31  0.08      0.04
*/
