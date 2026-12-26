const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const housing = require('../assets/js/housing-data.js');
const gold = require('../assets/js/gold-report-data.js');
const usdHistory = require('../assets/js/usd-history-data.js');
const section = require('../assets/js/housing-section.js');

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

function close(actual, expected, tolerance) {
  assert.ok(Math.abs(actual - expected) < tolerance, `${actual} should be close to ${expected}`);
}

test('embedded housing data mirrors the BAMBO CSV for the five-year window', () => {
  const source = rows('bambo_tehran_dollar_price_trend.csv').filter((row) => row.period >= '1400-10');
  assert.equal(source.length, 60);
  assert.equal(housing.months.length, 60);
  assert.equal(housing.tomanPerM2.length, 60);

  source.forEach((row, index) => {
    assert.equal(housing.months[index].j, row.period);
    assert.equal(housing.months[index].fa, row.label);
    assert.equal(housing.tomanPerM2[index], Number(row.rial_price_per_m2));
  });
});

test('housing values are computed from project USD and 18k gold monthly series', () => {
  const series = section.buildHousingSeries(housing, gold, usdHistory);
  assert.ok(series);
  assert.equal(series.toman.length, 60);

  close(series.usd[0], 1160.02, 0.01);
  close(series.usd.at(-1), 1106.44, 0.01);
  close(series.gold[0], 26.3729, 0.01);
  close(series.gold.at(-1), 12.5052, 0.01);

  const faultyRateIndex = series.months.findIndex((month) => month.j === '1401-04');
  close(series.usd[faultyRateIndex], 41704899 / 31575, 0.01);

  assert.equal(series.usd.filter(Number.isFinite).length, 60);
  assert.equal(series.gold.filter(Number.isFinite).length, 60);
});

test('housing chart series and headline multiples match the computed five-year change', () => {
  const series = section.buildHousingSeries(housing, gold, usdHistory);
  const chart = section.buildChartSeries(series);

  assert.equal(chart.length, 3);
  close(chart[0].values.at(-1) / 100, 9.7157, 0.001);
  close(chart[1].values.at(-1) / 100, 0.9538, 0.001);
  close(chart[2].values.at(-1) / 100, 0.4742, 0.001);

  const maxUsdIndex = series.usd.indexOf(Math.max(...series.usd));
  const minGoldIndex = series.gold.indexOf(Math.min(...series.gold));
  assert.equal(series.months[maxUsdIndex].j, '1402-03');
  assert.equal(series.months[minGoldIndex].j, '1404-11');
  close(series.usd[maxUsdIndex], 1565.2, 0.01);
  close(series.gold[minGoldIndex], 5.8976, 0.01);
});

test('housing series rejects misaligned inputs', () => {
  assert.equal(section.buildHousingSeries(housing, gold, usdHistory.slice(0, 59)), null);
  assert.equal(section.buildHousingSeries(housing, { months: gold.months, iran: gold.iran.slice(1) }, usdHistory), null);
});
