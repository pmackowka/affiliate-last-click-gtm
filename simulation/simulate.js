const fs = require('node:fs');
const path = require('node:path');
const { runScenario } = require('../test/harness');
const scenarios = require('./scenarios');

const OUTPUT = path.join(__dirname, 'simulation.csv');

function simulate(scenario) {
  const { aff } = runScenario(scenario);
  const journey = scenario.steps.map((s) => `dzień ${s.day}: ${s.label}`);
  journey.push(`dzień ${scenario.buyDay}: ${scenario.buyTwice ? 'zakup, potem ten sam zakup drugi raz' : 'zakup'}`);
  return {
    scenario_id: scenario.id,
    scenario: scenario.name,
    journey: journey.join(' → '),
    aff_order_id: aff.order_id,
    aff_winner: aff.winner,
    aff_reason: aff.reason,
    aff_touch: aff.touch,
    aff_path: aff.path,
  };
}

function csvCell(value) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function buildCsv() {
  const rows = scenarios.map(simulate);
  const columns = Object.keys(rows[0]);
  return [columns, ...rows.map((row) => columns.map((c) => csvCell(row[c])))].map((r) => r.join(',')).join('\n') + '\n';
}

if (require.main === module) {
  fs.writeFileSync(OUTPUT, buildCsv());
  console.log(`Zapisano ${scenarios.length} wierszy → simulation/simulation.csv`);
}

module.exports = { buildCsv, simulate, OUTPUT };
