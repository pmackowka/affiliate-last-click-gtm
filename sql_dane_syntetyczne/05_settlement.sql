-- 05: finalna tabela `05_settlement`, czyli rozliczenie per zamówienie, bez agregacji: dla każdego `order_id` partner, podstawa prowizji, zastosowana stawka i kwota prowizji. Z niej biznes wystawia faktury.
-- Uruchom po 02 i 04; można go uruchamiać wielokrotnie.

DECLARE period_start DATE DEFAULT DATE '2026-09-01';
DECLARE period_end   DATE DEFAULT DATE '2026-09-30';

-- Każde przypisane zamówienie musi mieć dokładnie jedną stawkę: zakładka dat w 02 podwoiłaby prowizję, a luka usunęłaby zamówienie z wyniku.
ASSERT NOT EXISTS (
  SELECT a.order_id
  FROM `ab-test-sandbox.affiliate_syntetyczny.04_order_attribution` a
  LEFT JOIN `ab-test-sandbox.affiliate_syntetyczny.02_partner_contracts` k
    ON k.partner_id = a.partner_id
   AND a.order_date BETWEEN k.valid_from AND IFNULL(k.valid_to, DATE '9999-12-31')
  WHERE a.order_date BETWEEN period_start AND period_end
    AND a.method = 'cookie_last_click'
  GROUP BY a.order_id
  HAVING COUNT(k.partner_id) != 1
) AS 'Zamówienie bez dokładnie jednej stawki w 02_partner_contracts: sprawdź daty valid_from i valid_to';

CREATE SCHEMA IF NOT EXISTS `ab-test-sandbox.affiliate_syntetyczny` OPTIONS (location = 'US');

DROP TABLE IF EXISTS `ab-test-sandbox.affiliate_syntetyczny.05_settlement`;

CREATE TABLE `ab-test-sandbox.affiliate_syntetyczny.05_settlement`
AS
SELECT
  a.order_id,
  a.order_date,
  a.partner_id,
  a.method,
  a.currency,
  a.is_new_customer,
  a.commission_base,
  IF(a.is_new_customer, k.rate_new, k.rate_returning) AS rate, -- stawka z umowy obowiązującej w dniu zamówienia
  a.commission_base * IF(a.is_new_customer, k.rate_new, k.rate_returning) AS commission -- bez zaokrąglenia; zaokrąglasz dopiero sumę do faktury
FROM `ab-test-sandbox.affiliate_syntetyczny.04_order_attribution` a
JOIN `ab-test-sandbox.affiliate_syntetyczny.02_partner_contracts` k
  ON k.partner_id = a.partner_id
 AND a.order_date BETWEEN k.valid_from AND IFNULL(k.valid_to, DATE '9999-12-31')
WHERE a.order_date BETWEEN period_start AND period_end
  AND a.method = 'cookie_last_click';

SELECT * FROM `ab-test-sandbox.affiliate_syntetyczny.05_settlement` ORDER BY partner_id, order_date;

/*
Struktura tabeli 05_settlement (kolejność kolumn jak w BigQuery), przykładowe wiersze:

order_id      order_date  partner_id     method             currency  is_new_customer  commission_base  rate  commission
STRING        DATE        STRING         STRING             STRING    BOOLEAN          NUMERIC          NUMERIC  NUMERIC
EXAMPLE-1002  2026-09-03  partner_b      cookie_last_click  PLN       false            80               0.04  3.2
EXAMPLE-1013  2026-09-14  retargeting_a  cookie_last_click  PLN       false            315              0.05  15.75
*/
