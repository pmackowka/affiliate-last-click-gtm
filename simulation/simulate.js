// Po co: Ten plik przepuszcza wszystkie scenariusze przez harness i zapisuje wynik do `simulation/simulation.csv`, po jednym wierszu na scenariusz.
// W wierszu jest droga klienta i to, co tag wysłałby do GA4: zwycięzca, powód i ścieżka.
// Odpalasz go przez `npm run simulate`, a `npm test` używa tej samej funkcji, żeby sprawdzić, czy CSV jest aktualny.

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
  for (const row of scenarios.map(simulate)) console.log(`${row.scenario_id}  ${row.aff_winner.padEnd(13)}  ${row.aff_reason.padEnd(22)}  ${row.scenario}`);
  console.log(`Zapisano ${scenarios.length} wierszy → simulation/simulation.csv`);
}

module.exports = { buildCsv, simulate, OUTPUT };

/*
TERMINAL: npm run simulate
      │
      ▼
simulation/scenarios.js
  każdy scenariusz po kolei, na przykład S02:
  „dzień 0: klik partner_a, dzień 2: klik partner_b, dzień 2: zakup”
      │
      ▼
┌─ simulation/simulate.js ────────────────────────────────┐
│  1. runScenario(S02)  ──►  test/harness.js              │
│                            odpala tagi 01, 02, 03       │
│                                                         │
│  2. odbiera decyzję   ◄──  winner: partner_b            │
│                            reason: partner_last_click   │
│                            path:   partner_a>partner_b  │
│                                                         │
│  3. simulate()        ──►  wiersz: droga klienta        │
│                            + decyzja                    │
│                                                         │
│  4. buildCsv()        ──►  nagłówek + wszystkie wiersze │
└─────────────────────────────────────────────────────────┘
      │
      ├── npm run simulate  ──►  nadpisuje simulation.csv
      │                          i wypisuje wyniki w terminalu:
      │                          S02  partner_b  partner_last_click
      │
      └── npm test          ──►  niczego nie zapisuje, porównuje
                                 buildCsv() z plikiem na dysku,
                                 różnica = ❌ test czerwony
*/
