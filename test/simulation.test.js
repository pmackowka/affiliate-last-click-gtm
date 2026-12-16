const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { runScenario } = require('./harness');
const scenarios = require('../simulation/scenarios');
const { buildCsv, OUTPUT } = require('../simulation/simulate');

for (const s of scenarios) {
  test(`${s.id}: ${s.name}`, () => {
    const { cookie, aff } = runScenario(s);
    assert.equal(cookie, s.cookie);
    assert.equal(aff.winner, s.winner);
    assert.equal(aff.reason, s.reason);
  });
}

test('simulation.csv jest aktualny względem skryptów, configu i scenariuszy', () => {
  assert.equal(fs.readFileSync(OUTPUT, 'utf8'), buildCsv(), 'CSV nieaktualny: odpal `npm run simulate`');
});
