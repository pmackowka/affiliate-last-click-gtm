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

function loadConfig() {
  return new Function(`return (${read('gtm/00-variable-config.js')})`)()();
}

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

function loadPage(jar, page, purchase) {
  const nowMs = START_MS + page.day * DAY_MS;
  const context = vm.createContext({
    __orderId: ORDER_ID,
    Date: function () { return { getTime: () => nowMs }; },
    location: { protocol: 'https:', pathname: page.pathname || '/', search: page.search || '' },
    document: {
      referrer: page.referrer || '',
      get cookie() { return jar.read(nowMs); },
      set cookie(text) { jar.write(text, nowMs); },
    },
  });
  context.window = context;
  for (const code of [configSource, library, capture]) vm.runInContext(code, context);
  if (!purchase) return null;
  vm.runInContext(decide, context);
  return context.dataLayer.find((e) => e.event === 'aff_decision').aff;
}

function runScenario(scenario) {
  const jar = createJar();
  for (const step of scenario.steps) loadPage(jar, step, false);
  const thankYou = { day: scenario.buyDay, pathname: '/dziekujemy' };
  let aff = loadPage(jar, thankYou, true);
  if (scenario.buyTwice) aff = loadPage(jar, thankYou, true);
  const stored = jar.read(START_MS + scenario.buyDay * DAY_MS).match(/_aff_path=([^;]*)/);
  return { cookie: stored ? stored[1].replace(/~[0-9a-z]+/g, '') : '', aff };
}

module.exports = { loadConfig, runScenario };
