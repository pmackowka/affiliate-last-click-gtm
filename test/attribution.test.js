const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const library = readFileSync(path.join(__dirname, '..', 'gtm', '01-library.html'), 'utf8');
const loaded = { exports: {} };
new Function('module', library.match(/<script>([\s\S]*?)<\/script>/)[1])(loaded);
const api = loaded.exports;
const { loadConfig } = require('./harness');

const cfg = loadConfig();
const T0 = 1800000000;
const DAY = 86400;

test('utm_source ma pierwszeństwo przed gclid', () => {
  const t = api.classifyLanding({ search: '?gclid=1&utm_source=partner_b', referrer: '' }, cfg);
  assert.deepEqual(t, { token: 'partner_b', kind: 'utm' });
});

test('wejście z własnej domeny i subdomeny nie jest źródłem', () => {
  assert.equal(api.classifyLanding({ search: '', referrer: 'https://example-shop.pl/koszyk' }, cfg), null);
  assert.equal(api.classifyLanding({ search: '', referrer: 'https://m.example-shop.pl/' }, cfg), null);
});

test('link wewnętrzny z utm_source albo gclid nie jest nowym źródłem', () => {
  assert.equal(api.classifyLanding({ search: '?utm_source=partner_b', referrer: 'https://example-shop.pl/oferta' }, cfg), null);
  assert.equal(api.classifyLanding({ search: '?gclid=1', referrer: 'https://m.example-shop.pl/' }, cfg), null);
  assert.deepEqual(api.classifyLanding({ search: '?utm_source=partner_b', referrer: 'https://partner-b.example/' }, cfg),
    { token: 'partner_b', kind: 'utm' });
});

test('wartość z ; , i spacjami nie psuje ciasteczka', () => {
  assert.equal(api.sanitizeToken('Partner A; evil=1, x'), 'partner-a-evil-1-x');
  assert.equal(api.sanitizeToken('x'.repeat(100)).length, 32);
});

test('ciasteczko nie rośnie bez limitu', () => {
  let p = [];
  for (let i = 0; i < 50; i++) p = api.appendTouch(p, `site-${i}.example`, T0 + i * 60, cfg);
  assert.equal(p.length, cfg.maxTouchpoints);
  assert.ok(api.serializePath(p).length < 500);
});

test('naprzemienne wejścia z wyszukiwarek nie wypychają partnera ze ścieżki', () => {
  let p = api.appendTouch([], 'partner_a', T0, cfg);
  for (let i = 1; i <= 20; i++) p = api.appendTouch(p, i % 2 ? 'organic.google' : 'organic.bing', T0 + i * 60, cfg);
  assert.deepEqual(p.map((tp) => tp.t), ['partner_a', 'organic.bing']);
  assert.equal(api.decideWinner(p, T0 + DAY, cfg).winner, 'partner_a');
});

test('wejścia starsze niż czas życia ciasteczka wypadają przy dopisaniu', () => {
  let p = api.appendTouch([], 'partner_a', T0, cfg);
  p = api.appendTouch(p, 'partner_b', T0 + (cfg.cookieMaxAgeDays + 1) * DAY, cfg);
  assert.deepEqual(p.map((tp) => tp.t), ['partner_b']);
});

test('strony z noCapturePaths nie zapisują wejścia, nawet z utm_source', () => {
  assert.equal(api.classifyLanding({ pathname: '/checkout/platnosc', search: '?utm_source=partner_b', referrer: '' }, cfg), null);
  assert.deepEqual(api.classifyLanding({ pathname: '/checkout-guide', search: '?utm_source=partner_b', referrer: '' }, cfg),
    { token: 'partner_b', kind: 'utm' });
});

test('consentUpdateState czyta ostatnią komendę update i pomija default', () => {
  const cmd = (...a) => a; // gtag pushuje obiekt arguments — tablica ma ten sam kształt
  assert.equal(api.consentUpdateState([cmd('consent', 'default', { ad_storage: 'denied' })], 'ad_storage'), '');
  assert.equal(api.consentUpdateState([
    cmd('consent', 'default', { ad_storage: 'denied' }),
    { event: 'gtm.js' },
    cmd('consent', 'update', { ad_storage: 'granted' }),
    cmd('consent', 'update', { analytics_storage: 'granted' }),
    cmd('consent', 'update', { ad_storage: 'denied' })
  ], 'ad_storage'), 'denied');
  assert.equal(api.consentUpdateState(undefined, 'ad_storage'), '');
});

test('prunePath odświeża ścieżkę bez dopisywania i usuwa wejścia starsze niż czas życia', () => {
  const p = api.appendTouch([], 'partner_a', T0, cfg);
  assert.deepEqual(api.prunePath(p, T0 + 5 * DAY, cfg), p);
  assert.deepEqual(api.prunePath(p, T0 + (cfg.cookieMaxAgeDays + 1) * DAY, cfg), []);
});

test('uszkodzone ciasteczko nie wywraca parsera', () => {
  assert.deepEqual(api.parsePath('partner_a~|~zz|;;|partner_b~1a2b3c'), [{ t: 'partner_b', ts: parseInt('1a2b3c', 36) }]);
});

test('writeCookie ustawia SameSite, Secure i opcjonalną domenę', () => {
  const doc = { cookie: '' };
  api.writeCookie(doc, '_aff_path', 'partner_a~x', 30, { cookieDomain: '.example-shop.pl' }, true);
  assert.equal(doc.cookie, '_aff_path=partner_a~x; Max-Age=2592000; Path=/; SameSite=Lax; Domain=.example-shop.pl; Secure');
  assert.equal(api.readCookie({ cookie: 'a=1; _aff_path=partner_a~x; b=2' }, '_aff_path'), 'partner_a~x');
});

test('clearPathOnPurchase działa per partner', () => {
  const html = readFileSync(path.join(__dirname, '..', 'gtm', '03-decide-winner.html'), 'utf8');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace('{{AFF 00 - config}}', 'partnerCfg')
    .replace('{{DLV - ecommerce.transaction_id}}', '"EXAMPLE-1"');
  for (const clear of [false, true]) {
    const writes = [];
    const now = Math.floor(Date.now() / 1000);
    const doc = {
      get cookie() { return '_aff_path=partner_a~' + now.toString(36); },
      set cookie(value) { writes.push(value); }
    };
    const partnerCfg = loadConfig();
    partnerCfg.partners.partner_a.clearPathOnPurchase = clear;
    partnerCfg.partners.partner_b.clearPathOnPurchase = !clear;
    new Function('window', 'document', 'location', 'partnerCfg', script)(
      { affAttribution: api }, doc, { protocol: 'https:' }, partnerCfg);
    assert.equal(writes.some((w) => w.startsWith('_aff_path=; Max-Age=0')), clear);
  }
});

test('powrót z appleid.apple.com nie jest nowym źródłem, wygrywa partner', () => {
  const path = api.appendTouch([], 'partner_a', T0, cfg);
  assert.equal(api.classifyLanding({ search: '', referrer: 'https://appleid.apple.com/' }, cfg), null);
  assert.deepEqual(api.decideWinner(path, T0 + 600, cfg), { winner: 'partner_a', reason: 'ostatni_klik_partnera', touch: 'partner_a' });
});

test('same wejścia z wyszukiwarek nie dają zwycięzcy', () => {
  let path = api.appendTouch([], 'organic.google', T0, cfg);
  path = api.appendTouch(path, 'organic.bing', T0 + DAY, cfg);
  assert.deepEqual(api.decideWinner(path, T0 + 2 * DAY, cfg), { winner: null, reason: 'tylko_wyszukiwarki', touch: '' });
});

test('pathLabel mieści się w 100 znakach i zachowuje ostatnie wejście', () => {
  const path = ['a', 'b', 'c', 'd'].map((c) => ({ t: c.repeat(32), ts: T0 }));
  assert.equal(api.pathLabel(path), ['b', 'c', 'd'].map((c) => c.repeat(32)).join('>'));
});

test('writeCookie sam znajduje domenę główną, a kasuje na wszystkich poziomach', () => {
  const writes = [];
  let jar = '';
  const doc = {
    location: { hostname: 'www.example-shop.com.pl' },
    get cookie() { return jar; },
    set cookie(value) {
      writes.push(value);
      if (/Domain=com\.pl$/.test(value)) return; // przeglądarka odrzuca cookie na sufiksie publicznym
      jar = /Max-Age=0/.test(value) ? '' : value.split(';')[0];
    },
  };
  api.writeCookie(doc, '_aff_path', 'partner_a~x', 30, {}, false);
  assert.equal(writes.at(-1), '_aff_path=partner_a~x; Max-Age=2592000; Path=/; SameSite=Lax; Domain=example-shop.com.pl');

  writes.length = 0;
  api.writeCookie(doc, '_aff_path', '', 0, {}, false);
  const base = '_aff_path=; Max-Age=0; Path=/; SameSite=Lax';
  assert.deepEqual(writes, [base, base + '; Domain=com.pl', base + '; Domain=example-shop.com.pl', base + '; Domain=www.example-shop.com.pl']);
});

function browser(search) {
  const jar = new Map();
  const context = vm.createContext({
    location: { protocol: 'https:', pathname: '/', search: search || '' },
    dataLayer: [],
    document: {
      referrer: '',
      get cookie() { return [...jar].map(([name, value]) => `${name}=${value}`).join('; '); },
      set cookie(text) {
        const [pair] = text.split(';');
        const name = pair.slice(0, pair.indexOf('='));
        if (/Max-Age=0/.test(text)) jar.delete(name);
        else jar.set(name, pair.slice(name.length + 1));
      },
    },
  });
  context.window = context;
  const run = (file) => vm.runInContext(readFileSync(path.join(__dirname, '..', file), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]
    .replaceAll('{{AFF 00 - config}}', '__config').replaceAll('{{DLV - ecommerce.transaction_id}}', '__orderId'), context);
  vm.runInContext(`__config = (${readFileSync(path.join(__dirname, '..', 'gtm', '00-variable-config.js'), 'utf8')})();`, context);
  run('gtm/01-library.html');
  const consent = (state) => context.dataLayer.push(['consent', 'update', { ad_storage: state }]);
  return { jar, context, run, consent };
}

test('tag 05 kasuje cookie po wycofaniu zgody, a po ponownej zgodzie ich nie rusza', () => {
  for (const [updates, kept] of [[['denied'], false], [['denied', 'granted'], true], [[], true]]) {
    const b = browser();
    b.jar.set('_aff_path', 'partner_a~x');
    b.jar.set('_aff_tx', 'example-1001');
    updates.forEach(b.consent);
    b.run('gtm/05-consent-revoke.html');
    assert.deepEqual([...b.jar.keys()], kept ? ['_aff_path', '_aff_tx'] : []);
  }
});

test('tag 02 zapisuje wejście ponownie, gdy po wycofaniu zgody klient zgodzi się na tej samej stronie', () => {
  const b = browser('?utm_source=partner_a');
  b.run('gtm/02-capture-touchpoint.html');
  assert.ok(b.jar.has('_aff_path'));
  b.consent('denied');
  b.run('gtm/05-consent-revoke.html');
  assert.equal(b.jar.has('_aff_path'), false);
  b.consent('granted');
  b.run('gtm/02-capture-touchpoint.html');
  assert.match(b.jar.get('_aff_path'), /^partner_a~/);
});

test('po zakupie z clearPathOnPurchase tag 02 nie odtwarza ścieżki z adresu tej samej strony', () => {
  const b = browser('?utm_source=retargeting_a');
  b.run('gtm/02-capture-touchpoint.html');
  b.context.__orderId = 'EXAMPLE-1';
  b.run('gtm/03-decide-winner.html');
  assert.equal(b.context.dataLayer.at(-1).aff.winner, 'retargeting_a');
  assert.equal(b.jar.has('_aff_path'), false);
  b.run('gtm/02-capture-touchpoint.html'); // kolejny event zgody na tej samej stronie
  assert.equal(b.jar.has('_aff_path'), false);
});

test('tag 03 odróżnia zamówienia o długich ID różniących się końcówką', () => {
  const b = browser();
  b.jar.set('_aff_path', 'partner_a~' + Math.floor(Date.now() / 1000).toString(36));
  const reasons = ['EXAMPLE-SHOP-ONLINE-ORDER-2026-12-0001', 'EXAMPLE-SHOP-ONLINE-ORDER-2026-12-0002', 'EXAMPLE-SHOP-ONLINE-ORDER-2026-12-0002'].map((id) => {
    b.context.__orderId = id;
    b.run('gtm/03-decide-winner.html');
    return b.context.dataLayer.at(-1).aff.reason;
  });
  assert.deepEqual(reasons, ['ostatni_klik_partnera', 'ostatni_klik_partnera', 'duplikat_zamowienia']);
});

test('tag 03 rozpoznaje duplikat także starszego zamówienia, nie tylko ostatniego', () => {
  const b = browser();
  b.jar.set('_aff_path', 'partner_a~' + Math.floor(Date.now() / 1000).toString(36));
  const reasons = ['EXAMPLE-1', 'EXAMPLE-2', 'EXAMPLE-1', 'EXAMPLE-2'].map((id) => {
    b.context.__orderId = id;
    b.run('gtm/03-decide-winner.html');
    return b.context.dataLayer.at(-1).aff.reason;
  });
  assert.deepEqual(reasons, ['ostatni_klik_partnera', 'ostatni_klik_partnera', 'duplikat_zamowienia', 'duplikat_zamowienia']);
});

test('tag 03 pamięta tylko 5 ostatnich zamówień', () => {
  const b = browser();
  for (let i = 1; i <= 6; i++) {
    b.context.__orderId = `EXAMPLE-${i}`;
    b.run('gtm/03-decide-winner.html');
  }
  assert.equal(b.jar.get('_aff_tx').split('|').length, 5);
  assert.ok(!b.jar.get('_aff_tx').includes('example-1|'));
});

/*
TERMINAL: npm test
      │
      ▼
test/attribution.test.js
      │  wyciąga <script> z gtm/01-library.html  ──►  api (funkcje biblioteki)
      │  wczytuje gtm/00-variable-config.js      ──►  cfg (partnerzy, okna, hosty)
      ▼
┌─ przykład: powrót z logowania Apple ──────────────────────┐
│  1. appendTouch([], 'partner_a', T0)                      │
│        ──► ścieżka: partner_a                             │
│  2. classifyLanding(referrer: appleid.apple.com)          │
│        ──► null, bo host jest w passThroughHosts          │
│  3. decideWinner(ścieżka, T0 + 10 minut)                  │
│        ──► winner: partner_a                              │
│            reason: ostatni_klik_partnera                  │
└───────────────────────────────────────────────────────────┘
      │
      ├── wynik taki jak w assert ──► ✅ test zielony
      └── inny                    ──► ❌ test czerwony, CI czerwone
*/
