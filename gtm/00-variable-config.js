// Po co: jedyne miejsce ustawień mechanizmu: partnerzy, okna atrybucji, domena sklepu, adresy i hosty do pominięcia.
// Wartości są przykładowe, podmień domenę i listę partnerów na swoje.
// GTM → Zmienna typu „Niestandardowy kod JavaScript”, nazwa: `AFF 00 - config`.
function () {
  return {
    // ============================================================================================
    // 1. TO MODYFIKUJESZ: partnerzy, sklep, warunki z umów
    // ============================================================================================
    partners: {
      partner_a: { sources: ['partner_a'], windowDays: 30, clearPathOnPurchase: false },
      partner_b: { sources: ['partner_b'], windowDays: 30, clearPathOnPurchase: false },
      partner_c: { sources: ['partner_c'], windowDays: 14, clearPathOnPurchase: false },
      partner_d: { sources: ['partner_d', 'comparison-d.example'], windowDays: 7, clearPathOnPurchase: false }, // porównywarka bez UTM: łapiemy ją też po domenie odsyłającej
      retargeting_a: { sources: ['retargeting_a'], windowDays: 7, clearPathOnPurchase: true } // true: po wygranym zakupie kasujemy ścieżkę, kolejny zakup wymaga nowego kliknięcia; false: kolejny zakup w oknie też idzie do partnera
    },

    ownHosts: ['example-shop.pl'], // domeny sklepu (z subdomenami): przejście z nich to ruch wewnętrzny, nie nowe źródło

    cookieDomain: '', // puste = domena główna wykryje się sama i cookie widać na www, m., checkout.; wpisz '.example-shop.pl' tylko, gdy chcesz ją wymusić

    noCapturePaths: ['^/(koszyk|checkout|zamowienie|platnosc|payment)(/|$)', '^/dziekujemy(/|$)'],

    cookieMaxAgeDays: 30,

    // ============================================================================================
    // 1. KONIEC CZĘŚCI, KTÓRĄ MODYFIKUJESZ
    // ============================================================================================

    // ============================================================================================
    // 2. TEGO ZWYKLE NIE RUSZASZ: ustawienia mechanizmu
    // ============================================================================================
    cookieName: '_aff_path', // nazwa cookie ze ścieżką wejść, np. _aff_path=partner_a~tq4k2o|partner_b~tq6x1d (źródło~czas kliknięcia)
    txCookieName: '_aff_tx', // nazwa cookie z numerem ostatniego zamówienia, np. _aff_tx=example-1001 
    maxTouchpoints: 10,
    clickIds: {
      gclid: 'google-ads',
      gbraid: 'google-ads',
      wbraid: 'google-ads',
      msclkid: 'microsoft-ads'
    },

    passThroughHosts: [
      '(^|\\.)payu\\.com$', '(^|\\.)paypal\\.com$', '(^|\\.)przelewy24\\.pl$', '(^|\\.)tpay\\.com$',
      '(^|\\.)eblik\\.pl$', '(^|\\.)blik\\.com$', '(^|\\.)paypo\\.pl$', '(^|\\.)klarna\\.com$',
      '(^|\\.)stripe\\.com$', '(^|\\.)adyen\\.com$', '(^|\\.)autopay\\.(pl|eu)$', '(^|\\.)bm\\.pl$',
      '(^|\\.)dotpay\\.pl$', '(^|\\.)imoje\\.pl$', '(^|\\.)paynow\\.pl$',
      '(^|\\.)ipko\\.pl$', '(^|\\.)pekao24\\.pl$', '(^|\\.)aliorbank\\.pl$', '(^|\\.)mbank\\.pl$',
      '(^|\\.)santander\\.pl$', '(^|\\.)ingbank\\.pl$', '(^|\\.)bankmillennium\\.pl$',
      '(^|\\.)credit-agricole\\.pl$', '(^|\\.)inteligo\\.pl$', '(^|\\.)getinbank\\.pl$', '(^|\\.)velobank\\.pl$', '(^|\\.)bnpparibas\\.pl$',
      '^appleid\\.apple\\.com$',
      '^mail\\.google\\.com$', '^poczta\\.(onet|wp|interia|o2)\\.pl$', '^outlook\\.live\\.com$', '^outlook\\.(office\\.com|office365\\.com|cloud\\.microsoft)$',
      '^com\\.google\\.android\\.gm$', '^com\\.microsoft\\.office\\.outlook$'
    ],

    navigational: [
      { pattern: '(^|\\.)google\\.[a-z.]{2,6}$', token: 'organic.google' },
      { pattern: '^com\\.google\\.android\\.googlequicksearchbox$', token: 'organic.google' },
      { pattern: '(^|\\.)bing\\.com$', token: 'organic.bing' },
      { pattern: '(^|\\.)duckduckgo\\.com$', token: 'organic.duckduckgo' }
    ]
    // ============================================================================================
    // 2. KONIEC CZĘŚCI, KTÓREJ NIE RUSZASZ
    // ============================================================================================
  };
}
