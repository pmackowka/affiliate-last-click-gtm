const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const scriptOf = (file) => read(file).match(/<script>([\s\S]*?)<\/script>/)[1]
  .replaceAll('{{AFF 00 - config}}', '__config')
  .replaceAll('{{DLV - ecommerce.transaction_id}}', '__orderId');

const configSource = `__config = (${read('gtm/00-variable-config.js')})();`;
const library = scriptOf('gtm/01-library.html');
const capture = scriptOf('gtm/02-capture-touchpoint.html');
const decide = scriptOf('gtm/03-decide-winner.html');

const DAY_MS = 86400 * 1000;
const START_MS = Date.UTC(2026, 8, 1);
const ORDER_ID = 'EXAMPLE-1001';

function createJar() {
  const cookies = new Map();
  return {
    read(nowMs) {
      return [...cookies].filter(([, c]) => c.expires > nowMs).map(([name, c]) => `${name}=${c.value}`).join('; ');
    },
    write(text, nowMs) {
      const [pair] = text.split(';');
      const name = pair.slice(0, pair.indexOf('='));
      const maxAge = Number(text.match(/Max-Age=(\d+)/)[1]);
      if (maxAge === 0) cookies.delete(name);
      else cookies.set(name, { value: pair.slice(name.length + 1), expires: nowMs + maxAge * 1000 });
    },
  };
}

function loadPage(jar, step) {
  const nowMs = START_MS + step.day * DAY_MS;
  const context = vm.createContext({
    __orderId: ORDER_ID,
    Date: function () { return { getTime: () => nowMs }; },
    location: { protocol: 'https:', pathname: step.purchase ? '/dziekujemy' : '/', search: step.search || '' },
    document: {
      referrer: '',
      get cookie() { return jar.read(nowMs); },
      set cookie(text) { jar.write(text, nowMs); },
    },
  });
  context.window = context;
  for (const code of [configSource, library, capture]) vm.runInContext(code, context);
  if (!step.purchase) return null;
  vm.runInContext(decide, context);
  return context.dataLayer.find((e) => e.event === 'aff_decision').aff;
}

function scenariosFor(id, partner) {
  const click = { day: 0, label: `dzień 0: klik ${id}`, search: `?utm_source=${partner.sources[0]}` };
  const buy = (day) => ({ day, label: `dzień ${day}: zakup`, purchase: true });
  const days = partner.windowDays;
  return [
    { scenario: 'klik partnera i zakup', steps: [click, buy(1)] },
    {
      scenario: 'zakup dzień po oknie atrybucji',
      steps: [click, { day: days - 1, label: `dzień ${days - 1}: powrót bez parametrów` }, buy(days + 1)],
    },
    {
      scenario: 'po partnerze klik w Google Ads',
      steps: [click, { day: 1, label: 'dzień 1: klik Google Ads', search: '?gclid=test123' }, buy(2)],
    },
  ];
}

function loadPartners() {
  const context = vm.createContext({});
  vm.runInContext(configSource, context);
  return context.__config.partners;
}

function buildRows() {
  return Object.entries(loadPartners()).flatMap(([id, partner]) =>
    scenariosFor(id, partner).map(({ scenario, steps }) => {
      const jar = createJar();
      const aff = steps.map((step) => loadPage(jar, step)).pop();
      return {
        partner: id,
        scenario,
        journey: steps.map((s) => s.label).join(' → '),
        aff_order_id: aff.order_id,
        aff_winner: aff.winner,
        aff_reason: aff.reason,
        aff_touch: aff.touch,
        aff_path: aff.path,
      };
    }));
}

function toCsv(rows) {
  const cell = (value) => (/[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
  const columns = Object.keys(rows[0]);
  return [columns, ...rows.map((row) => columns.map((c) => cell(row[c])))].map((r) => r.join(',')).join('\n') + '\n';
}

if (require.main === module) {
  const rows = buildRows();
  fs.writeFileSync(path.join(__dirname, 'simulation.csv'), toCsv(rows));
  console.table(rows.map(({ partner, scenario, aff_winner, aff_reason, aff_path }) => ({ partner, scenario, aff_winner, aff_reason, aff_path })));
  console.log(`Zapisano ${rows.length} wierszy → simulation/simulation.csv`);
}

module.exports = { buildRows };
