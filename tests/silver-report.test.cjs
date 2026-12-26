const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = require('../assets/js/silver-report-data.js');
const usdHistory = require('../assets/js/usd-history-data.js');

function close(actual, expected, tolerance = 0.01) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} should be close to ${expected}`);
}

test('embedded silver monthly data mirrors the source CSV', () => {
  const csvPath = path.join(__dirname, '..', 'silver_monthly_5y.csv');
  const [headerLine, ...lines] = fs.readFileSync(csvPath, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const header = headerLine.split(',');
  const indexOf = (name) => header.indexOf(name);
  const numberOrNull = (value) => (value === '' ? null : Number(value));

  const rows = lines.map((line) => {
    const columns = line.split(',');
    return {
      month: columns[indexOf('jalali_month')],
      iranAvg: numberOrNull(columns[indexOf('iran_avg_toman_per_gram')]),
      iranEnd: numberOrNull(columns[indexOf('iran_end_toman_per_gram')]),
      iranHigh: numberOrNull(columns[indexOf('iran_high_toman_per_gram')]),
      iranLow: numberOrNull(columns[indexOf('iran_low_toman_per_gram')]),
      globalAvgOz: numberOrNull(columns[indexOf('global_avg_usd_per_ounce')]),
      globalEndOz: numberOrNull(columns[indexOf('global_end_usd_per_ounce')]),
      globalAvgGram: numberOrNull(columns[indexOf('global_avg_usd_per_gram')]),
      globalHighGram: numberOrNull(columns[indexOf('global_high_usd_per_gram')]),
      globalLowGram: numberOrNull(columns[indexOf('global_low_usd_per_gram')]),
      globalHighOz: numberOrNull(columns[indexOf('global_high_usd_per_ounce')]),
      globalLowOz: numberOrNull(columns[indexOf('global_low_usd_per_ounce')]),
    };
  });

  assert.equal(data.months.length, 60);
  assert.deepEqual(data.months.map((item) => item.j), rows.map((row) => row.month));
  assert.equal(data.months[0].j, '1400-10');
  assert.equal(data.months.at(-1).j, '1405-09');
  assert.deepEqual(data.iranAvg, rows.map((row) => row.iranAvg));
  assert.deepEqual(data.iranEnd, rows.map((row) => row.iranEnd));
  assert.deepEqual(data.iranHigh, rows.map((row) => row.iranHigh));
  assert.deepEqual(data.iranLow, rows.map((row) => row.iranLow));
  assert.deepEqual(data.globalAvgOz, rows.map((row) => row.globalAvgOz));
  assert.deepEqual(data.globalEndOz, rows.map((row) => row.globalEndOz));
  assert.deepEqual(data.globalAvgGram, rows.map((row) => row.globalAvgGram));
  assert.deepEqual(data.globalHighGram, rows.map((row) => row.globalHighGram));
  assert.deepEqual(data.globalLowGram, rows.map((row) => row.globalLowGram));
  assert.deepEqual(data.globalHighOz, rows.map((row) => row.globalHighOz));
  assert.deepEqual(data.globalLowOz, rows.map((row) => row.globalLowOz));
  assert.equal(Math.max(...data.iranHigh.filter((value) => value !== null)), 780950);
  assert.equal(Math.max(...data.globalHighOz), 121.67);
});

test('silver premium and gold/silver ratio cover the monthly window', () => {
  const missing = data.iranAvg
    .map((value, index) => (value === null ? data.months[index].j : null))
    .filter(Boolean);
  assert.deepEqual(missing, ['1402-05', '1402-06']);
  assert.equal(data.premium.length, 60);
  assert.equal(data.goldSilverRatio.length, 60);
  assert.equal(data.months.length, usdHistory.length);

  data.iranAvg.forEach((value, index) => {
    assert.equal(data.premium[index] === null, value === null);
    assert.equal(data.iranEnd[index] === null, value === null);
  });

  const valid = data.premium.filter((value) => value !== null);
  assert.equal(valid.length, 58);
  close(valid.reduce((sum, value) => sum + value, 0) / valid.length, 7.57);
  close(Math.min(...valid), -4.16);
  close(Math.max(...valid), 30.25);

  const lastIndex = data.premium.length - 1;
  close(
    data.premium[lastIndex],
    (data.iranAvg[lastIndex] / (data.globalAvgGram[lastIndex] * usdHistory[lastIndex].avgRate) - 1) * 100,
  );

  const ratioIndex = data.months.findIndex((item) => item.j === '1403-12');
  close(data.goldSilverRatio[ratioIndex], 90.0, 0.05);
});
