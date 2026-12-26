const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../assets/js/gold-report-data.js');
const gold = require('../assets/js/gold-section.js');

function close(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} should be close to ${expected}`);
}

test('gold headline multiples match the embedded monthly series', () => {
  close(data.iran.at(-1) / data.iran[0], 20.49, 0.01);
  close(data.usd.at(-1) / data.usd[0], 10.19, 0.01);
  close(data.globalUsdG.at(-1) / data.globalUsdG[0], 2.03, 0.01);
});

test('WGC 2027 scenario ranges map to report estimates and toman equivalents', () => {
  const rows = Object.fromEntries(gold.scenarioRows().map((row) => [row.id, row]));

  assert.match(rows.bull.change, /dir="ltr">\+۱۰٪<\/span>/);
  assert.match(rows.bull.change, /dir="ltr">\+۲۰٪<\/span>/);
  assert.doesNotMatch(rows.bull.change, /\+۲۰٪\+/);
  assert.match(rows.base.change, /dir="ltr">±۵٪<\/span>/);
  assert.match(rows.down.change, /dir="ltr">−۱۰٪<\/span>/);
  assert.match(rows.down.change, /dir="ltr">−۱۵٪<\/span>/);

  assert.deepEqual(rows.bull.usd, [4049, 4417]);
  assert.deepEqual(rows.base.usd, [3500, 3870]);
  assert.deepEqual(rows.down.usd, [3129, 3314]);
  assert.deepEqual(rows.banks.usd, [4500, 5000]);

  close(rows.down.toman[0], 21.8, 0.06);
  close(rows.down.toman[1], 23.1, 0.06);
  close(rows.base.toman[0], 24.4, 0.06);
  close(rows.base.toman[1], 27.0, 0.06);
  close(rows.bull.toman[0], 28.2, 0.06);
  close(rows.bull.toman[1], 30.8, 0.06);
  close(rows.banks.toman[0], 31.4, 0.06);
  close(rows.banks.toman[1], 34.9, 0.06);

  for (const row of Object.values(rows)) {
    assert.ok(row.fromPct >= 0 && row.toPct <= 100);
    assert.ok(row.fromPct < row.toPct);
  }
  assert.ok(gold.scalePct(gold.CURRENT_USD_OZ) > rows.down.toPct);
  assert.ok(gold.scalePct(gold.CURRENT_USD_OZ) < rows.bull.fromPct);
});
