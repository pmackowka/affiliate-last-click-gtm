// Po co: Ten plik przepuszcza każdy scenariusz z `simulation/scenarios.js` przez tagi GTM i sprawdza trzy rzeczy: ścieżkę w cookie, zwycięzcę i powód.
// Jeden scenariusz to jeden test, a w jego nazwie widzisz oczekiwanego zwycięzcę i powód.
// Ostatni test pilnuje, że `simulation.csv` w repo jest aktualny.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { runScenario } = require('./harness');
const scenarios = require('../simulation/scenarios');
const { buildCsv, OUTPUT } = require('../simulation/simulate');

for (const s of scenarios) {
  test(`${s.id}: ${s.name} → ${s.winner}, ${s.reason}`, () => {
    const { cookie, aff } = runScenario(s);
    assert.deepEqual({ cookie, winner: aff.winner, reason: aff.reason }, { cookie: s.cookie, winner: s.winner, reason: s.reason });
  });
}

test('simulation.csv jest aktualny względem skryptów, configu i scenariuszy', () => {
  assert.equal(fs.readFileSync(OUTPUT, 'utf8'), buildCsv(), 'CSV nieaktualny: odpal `npm run simulate`');
});

/*
TERMINAL: npm test
      │
      ▼
test/simulation.test.js
      │  bierze po kolei 36 scenariuszy z simulation/scenarios.js
      ▼
┌─ przykład: S02 ───────────────────────────────────────────┐
│  oczekiwane:  cookie  partner_a|partner_b                 │
│               winner  partner_b                           │
│               reason  partner_last_click                  │
│                                                           │
│  runScenario(S02) ──► test/harness.js ──► tagi 01, 02, 03 │
│                                                           │
│  otrzymane:   cookie  partner_a|partner_b                 │
│               winner  partner_b                           │
│               reason  partner_last_click                  │
└───────────────────────────────────────────────────────────┘
      │  deepEqual: trzy pola naraz
      ├── takie same ──► ✅ S02: … → partner_b, partner_last_click
      └── różne      ──► ❌ diff z każdym polem, które się nie zgadza
      │
      ▼
po scenariuszach: buildCsv() w pamięci  vs  simulation.csv z repo
      ├── identyczne ──► ✅
      └── różne      ──► ❌ „CSV nieaktualny: odpal `npm run simulate`”
*/
