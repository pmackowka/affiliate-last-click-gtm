// Po co: To lista historii klientów razem z odpowiedzią, jaka ma wyjść.
// Każda ma kroki (`steps`: którego dnia i skąd klient wszedł), dzień zakupu (`buyDay`) i oczekiwany wynik (`cookie`, `winner`, `reason`).
// Na przykład S06 czytasz tak: dzień 0 klik Partnera A, dzień 1 klik w Google Ads, zakup, nie wygrywa nikt, powód `non_partner_last_click`.

const partner = (name) => ({ label: `klik ${name}`, search: `?utm_source=${name}&utm_medium=affiliate`, referrer: `https://${name}.example/offer` });
const google = { label: 'Google organic', search: '', referrer: 'https://www.google.pl/' };
const direct = { label: 'wejście bezpośrednie', search: '', referrer: '' };

const { loadConfig } = require('../test/harness');

const journeys = [
  {
    id: 'S01',
    name: 'Partner A → zakup',
    steps: [{ day: 0, ...partner('partner_a') }],
    buyDay: 0,
    cookie: 'partner_a',
    winner: 'partner_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S02',
    name: 'Partner A → Partner B → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 2, ...partner('partner_b') }],
    buyDay: 2,
    cookie: 'partner_a|partner_b',
    winner: 'partner_b',
    reason: 'partner_last_click'
  },
  {
    id: 'S03',
    name: 'Partner A → Google organic (nazwa sklepu) → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 1, ...google }],
    buyDay: 1,
    cookie: 'partner_a|organic.google',
    winner: 'partner_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S04',
    name: 'Partner A → Google → Google → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 1, ...google }, { day: 3, ...google }],
    buyDay: 3,
    cookie: 'partner_a|organic.google',
    winner: 'partner_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S05',
    name: 'Partner B → bramka płatności (powrót z PayU) → zakup',
    steps: [{ day: 0, ...partner('partner_b') }, { day: 0, label: 'powrót z PayU', search: '', referrer: 'https://secure.payu.com/pay/' }],
    buyDay: 0,
    cookie: 'partner_b',
    winner: 'partner_b',
    reason: 'partner_last_click'
  },
  {
    id: 'S06',
    name: 'Partner A → Google Ads (gclid) → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 1, label: 'klik Google Ads', search: '?gclid=abc123', referrer: 'https://www.google.pl/' }],
    buyDay: 1,
    cookie: 'partner_a|google-ads',
    winner: 'none',
    reason: 'non_partner_last_click'
  },
  {
    id: 'S07',
    name: 'Partner C → newsletter → zakup',
    steps: [{ day: 0, ...partner('partner_c') }, { day: 4, label: 'newsletter', search: '?utm_source=newsletter&utm_medium=email', referrer: '' }],
    buyDay: 4,
    cookie: 'partner_c|newsletter',
    winner: 'none',
    reason: 'non_partner_last_click'
  },
  {
    id: 'S08',
    name: 'Retargeting A (klik w reklamę) → zakup',
    steps: [{ day: 0, label: 'klik Retargeting A', search: '?utm_source=retargeting_a&utm_medium=display', referrer: '' }],
    buyDay: 0,
    cookie: 'retargeting_a',
    winner: 'retargeting_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S09',
    name: 'Partner A → Retargeting B (klik) → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 2, label: 'klik Retargeting B', search: '?utm_source=retargeting_b&utm_medium=display', referrer: '' }],
    buyDay: 2,
    cookie: 'partner_a|retargeting_b',
    winner: 'none',
    reason: 'non_partner_last_click'
  },
  {
    id: 'S10',
    name: 'Partner D → po 10 dniach wejście bezpośrednie → zakup (okno 7 dni)',
    steps: [{ day: 0, ...partner('partner_d') }, { day: 10, ...direct }],
    buyDay: 10,
    cookie: 'partner_d',
    winner: 'none',
    reason: 'partner_window_expired'
  },
  {
    id: 'S11',
    name: 'Partner A → wejście bezpośrednie (wpisany adres) → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 5, ...direct }],
    buyDay: 5,
    cookie: 'partner_a',
    winner: 'partner_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S12',
    name: 'Partner B → link w poczcie webowej (Gmail) → zakup',
    steps: [{ day: 0, ...partner('partner_b') }, { day: 1, label: 'link z Gmaila', search: '', referrer: 'https://mail.google.com/' }],
    buyDay: 1,
    cookie: 'partner_b',
    winner: 'partner_b',
    reason: 'partner_last_click'
  },
  {
    id: 'S13',
    name: 'Partner A → artykuł na blogu (referral) → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 2, label: 'artykuł na blogu', search: '', referrer: 'https://some-blog.example/ranking-butow' }],
    buyDay: 2,
    cookie: 'partner_a|some-blog.example',
    winner: 'none',
    reason: 'non_partner_last_click'
  },
  {
    id: 'S14',
    name: 'Porównywarka bez UTM (rozpoznana po referrerze) → zakup',
    steps: [{ day: 0, label: 'porównywarka bez UTM', search: '', referrer: 'https://www.comparison-d.example/produkt/123' }],
    buyDay: 0,
    cookie: 'comparison-d.example',
    winner: 'partner_d',
    reason: 'partner_last_click'
  },
  {
    id: 'S15',
    name: 'Partner A → Google Ads → ponownie Partner A → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 1, label: 'klik Google Ads', search: '?gclid=xyz', referrer: '' }, { day: 3, ...partner('partner_a') }],
    buyDay: 3,
    cookie: 'partner_a|google-ads|partner_a',
    winner: 'partner_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S16',
    name: 'Partner A → 3DS banku spoza listy (powrót na stronę podziękowania) → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 0, label: 'powrót z 3DS banku', pathname: '/dziekujemy', search: '', referrer: 'https://acs.bank-3ds.example/auth' }],
    buyDay: 0,
    cookie: 'partner_a',
    winner: 'partner_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S17',
    name: 'Partner B → link w aplikacji Gmail na Androidzie → zakup',
    steps: [{ day: 0, ...partner('partner_b') }, { day: 1, label: 'link z aplikacji Gmail', search: '', referrer: 'android-app://com.google.android.gm/' }],
    buyDay: 1,
    cookie: 'partner_b',
    winner: 'partner_b',
    reason: 'partner_last_click'
  },
  {
    id: 'S18',
    name: 'Partner A → aplikacja Google na Androidzie (nazwa sklepu) → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 2, label: 'aplikacja Google', search: '', referrer: 'android-app://com.google.android.googlequicksearchbox/' }],
    buyDay: 2,
    cookie: 'partner_a|organic.google',
    winner: 'partner_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S19',
    name: 'Partner A → koszyk otwarty z linku Partnera B → zakup',
    steps: [{ day: 0, ...partner('partner_a') }, { day: 1, ...partner('partner_b'), label: 'klik partner_b prosto do koszyka', pathname: '/checkout' }],
    buyDay: 1,
    cookie: 'partner_a',
    winner: 'partner_a',
    reason: 'partner_last_click'
  },
  {
    id: 'S20',
    name: 'Zakup bez żadnego zapisanego wejścia',
    steps: [],
    buyDay: 0,
    cookie: '',
    winner: 'none',
    reason: 'no_touchpoints'
  },
  {
    id: 'S21',
    name: 'Partner A → zakup → ten sam zakup zgłoszony drugi raz',
    steps: [{ day: 0, ...partner('partner_a') }],
    buyDay: 0,
    buyTwice: true,
    cookie: 'partner_a',
    winner: 'none',
    reason: 'duplicate_transaction'
  }
];

function partnerScenarios(id, { sources, windowDays }) {
  const click = { day: 0, label: `klik ${id}`, search: `?utm_source=${sources[0]}` };
  return [
    { name: `${id}: klik partnera i zakup`, steps: [click], buyDay: 1, cookie: sources[0], winner: id, reason: 'partner_last_click' },
    {
      name: `${id}: zakup dzień po oknie atrybucji`,
      steps: [click, { ...direct, day: windowDays - 1 }],
      buyDay: windowDays + 1, cookie: sources[0], winner: 'none', reason: 'partner_window_expired'
    },
    {
      name: `${id}: po partnerze klik w Google Ads`,
      steps: [click, { day: 1, label: 'klik Google Ads', search: '?gclid=test123' }],
      buyDay: 2, cookie: `${sources[0]}|google-ads`, winner: 'none', reason: 'non_partner_last_click'
    }
  ];
}

const perPartner = Object.entries(loadConfig().partners)
  .flatMap(([id, partner]) => partnerScenarios(id, partner))
  .map((scenario, i) => ({ id: `S${journeys.length + i + 1}`, ...scenario }));

module.exports = [...journeys, ...perPartner];
