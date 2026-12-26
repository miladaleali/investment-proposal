const test = require('node:test');
const assert = require('node:assert/strict');
const data = require('../assets/js/silver-report-data.js');
const usdHistory = require('../assets/js/usd-history-data.js');
const silver = require('../assets/js/silver-section.js');

function close(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} should be close to ${expected}`);
}

test('silver cumulative index matches the report multiples and keeps data gaps', () => {
  const series = silver.buildIndexSeries(data, usdHistory);
  const byName = Object.fromEntries(series.map((item) => [item.name, item.values]));

  const iran = byName['نقرهٔ ۹۹۹ ایران'];
  const global = byName['نقرهٔ جهانی (دلار/اونس)'];
  const usd = byName['دلار آزاد'];

  close(iran.at(-1) / 100, 20.82, 0.01);
  close(global.at(-1) / 100, 1.89, 0.01);
  close(usd.at(-1) / 100, 10.19, 0.01);
  assert.equal(iran.filter((value) => value === null).length, 2);
  assert.equal(global.filter((value) => value === null).length, 0);
});

test('silver 2027 scenarios map to report ranges and Iran-market toman equivalents', () => {
  const rows = Object.fromEntries(silver.scenarioRows().map((row) => [row.id, row]));

  assert.deepEqual(rows.up.usd, [65, 75]);
  assert.deepEqual(rows.base.usd, [50, 65]);
  assert.deepEqual(rows.down.usd, [40, 50]);

  close(rows.down.toman[0], 392.8, 0.6);
  close(rows.base.toman[0], 491.0, 0.6);
  close(rows.base.toman[1], 638.3, 0.6);
  close(rows.up.toman[1], 736.4, 0.6);
  close(silver.tomanPerGramThousand(silver.CURRENT_USD_OZ), 410.9, 0.6);

  for (const row of Object.values(rows)) {
    assert.ok(row.fromPct >= 0 && row.toPct <= 100);
    assert.ok(row.fromPct < row.toPct);
  }
  const now = silver.scalePct(silver.CURRENT_USD_OZ);
  assert.ok(now > rows.down.fromPct && now < rows.down.toPct);
  assert.ok(now < rows.base.fromPct);
});
