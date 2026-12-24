const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { usdHistorySummary } = require('../assets/js/calc.js');
const history = require('../assets/js/usd-history-data.js');

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} should be close to ${expected}`);
}

test('embedded USD history mirrors the source CSV', () => {
  const csvPath = path.join(__dirname, '..', 'usd_free_market_monthly_5y.csv');
  const [headerLine, ...lines] = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const header = headerLine.split(',');
  const monthIndex = header.indexOf('jalali_month');
  const avgIndex = header.indexOf('avg_rate_toman');
  const endIndex = header.indexOf('end_of_month_rate_toman');

  const fromCsv = lines.map((line) => {
    const columns = line.split(',');
    return {
      month: columns[monthIndex],
      avgRate: Number(columns[avgIndex]),
      endRate: Number(columns[endIndex]),
    };
  });

  assert.equal(history.length, 60);
  assert.deepEqual(history, fromCsv);
  assert.equal(history[0].month, '1400-10');
  assert.equal(history.at(-1).month, '1405-09');
});

test('USD history summary reports compound growth over the five-year window', () => {
  const summary = usdHistorySummary(history);
  assert.ok(summary);

  close(summary.first, 27525);
  close(summary.last, 290090);
  close(summary.totalGrowthPct, 953.9146230699364);
  close(summary.multiple, 10.539146230699364);
  close(summary.periods.monthlyPct, 4.072427648061461);
  close(summary.periods.quarterlyPct, 12.72157693826681);
  close(summary.periods.semiannualPct, 27.061539074496068);
  close(summary.periods.annualPct, 61.446347119796904);
});

test('USD history summary reports compound growth over the two-year window', () => {
  const summary = usdHistorySummary(history.slice(-24));
  assert.ok(summary);

  close(summary.first, 81020);
  close(summary.last, 290090);
  close(summary.totalGrowthPct, 258.04739570476426);
  close(summary.multiple, 3.5804739570476425);
  close(summary.periods.monthlyPct, 5.702283712050504);
  close(summary.periods.quarterlyPct, 18.100873890393785);
  close(summary.periods.semiannualPct, 39.47816413674696);
  close(summary.periods.annualPct, 94.54158270957329);
});

test('USD history summary rejects incomplete data', () => {
  assert.equal(usdHistorySummary([]), null);
  assert.equal(usdHistorySummary([{ endRate: 100 }]), null);
  assert.equal(usdHistorySummary([{ endRate: 0 }, { endRate: 100 }]), null);
});
