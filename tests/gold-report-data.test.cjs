const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const data = require('../assets/js/gold-report-data.js');

function rows(file) {
  const [headerLine, ...lines] = fs.readFileSync(path.join(__dirname, '..', file), 'utf8')
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r?\n/);
  const header = headerLine.split(',');
  return lines.map((line) => {
    const columns = line.split(',');
    return Object.fromEntries(header.map((name, index) => [name, columns[index]]));
  });
}

test('embedded gold report data mirrors source CSVs', () => {
  const gold = rows('gold18_monthly_5y.csv');
  const usd = rows('usd_free_market_monthly_5y.csv');
  assert.equal(gold.length, 60);
  assert.equal(usd.length, 60);
  assert.equal(data.months.length, 60);

  gold.forEach((row, index) => {
    assert.equal(data.months[index].j, row.jalali_month);
    assert.equal(data.months[index].g, usd[index].gregorian_from.slice(0, 7));
    assert.ok(Math.abs(data.iran[index] - Number(row.iran_avg_toman_per_gram)) <= 0.5);
    assert.ok(Math.abs(data.iranEnd[index] - Number(row.iran_end_toman_per_gram)) <= 0.5);
    assert.ok(Math.abs(data.globalUsdG[index] - Number(row.global_avg_usd_per_gram_18k)) < 0.006);
    assert.ok(Math.abs(data.globalUsdOz[index] - Number(row.global_avg_usd_per_ounce)) < 0.006);
    assert.ok(Math.abs(data.usd[index] - Number(usd[index].avg_rate_toman)) <= 0.5);
    assert.ok(Math.abs(data.usdEnd[index] - Number(usd[index].end_of_month_rate_toman)) <= 0.5);

    const parity = Number(row.global_avg_usd_per_gram_18k) * Number(usd[index].avg_rate_toman);
    assert.ok(Math.abs(data.parity[index] - parity) <= 1);
    assert.ok(Math.abs(data.premium[index] - (Number(row.iran_avg_toman_per_gram) / parity - 1) * 100) <= 0.02);
  });
});

test('embedded gold data matches report headline multiples and bubble range', () => {
  assert.ok(Math.abs(data.iran.at(-1) / data.iran[0] - 20.49) < 0.01);
  assert.ok(Math.abs(data.usd.at(-1) / data.usd[0] - 10.19) < 0.01);
  assert.ok(Math.abs(data.globalUsdG.at(-1) / data.globalUsdG[0] - 2.03) < 0.01);

  const meanPremium = data.premium.reduce((sum, value) => sum + value, 0) / data.premium.length;
  assert.ok(Math.abs(meanPremium - 0.98) < 0.05);
  assert.ok(Math.abs(Math.min(...data.premium) - -2.83) < 0.01);
  assert.ok(Math.abs(Math.max(...data.premium) - 4.74) < 0.01);
});
