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
│               reason  ostatni_klik_partnera               │
│                                                           │
│  runScenario(S02) ──► test/harness.js                     │
│                      odpala 01-library.html,              │
│                      02-capture-touchpoint.html,          │
│                      03-decide-winner.html                │
│                                                           │
│  otrzymane:   cookie  partner_a|partner_b                 │
│               winner  partner_b                           │
│               reason  ostatni_klik_partnera               │
└───────────────────────────────────────────────────────────┘
      │  deepEqual: trzy pola naraz
      ├── takie same ──► ✅ S02: … → partner_b, ostatni_klik_partnera
      └── różne      ──► ❌ diff z każdym polem, które się nie zgadza
      │
      ▼
po scenariuszach: buildCsv() w pamięci  vs  simulation.csv z repo
      ├── identyczne ──► ✅
      └── różne      ──► ❌ „CSV nieaktualny: odpal `npm run simulate`”
*/
