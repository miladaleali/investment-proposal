const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const marketData = require('../assets/js/market-report-data.js');
const goldData = require('../assets/js/gold-report-data.js');
const sectionData = require('../assets/js/car-section-data.js');
const summary = require('../iran_auto_market_2026/data/summary_stats.json');
const section = require('../assets/js/car-section.js');

const CLASS_IDS = ['economic', 'domestic_mid', 'montage_suv', 'imported'];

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

test('embedded car class prices and estimated masks mirror the source CSV', () => {
  const csv = rows('iran_auto_market_2026/data/monthly_class_prices.csv');
  CLASS_IDS.forEach((id, seriesIndex) => {
    const classRows = csv.filter((row) => row.class_code === id);
    assert.equal(classRows.length, 60);
    const series = marketData.priceSeries[seriesIndex];
    assert.equal(series.id, id);
    const estimated = sectionData.estimated[id];
    assert.equal(estimated.length, 60);

    classRows.forEach((row, monthIndex) => {
      assert.ok(Math.abs(series.values[monthIndex] - Number(row.median_price_million_toman)) <= 0.001);
      assert.equal(estimated[monthIndex], /interpol|estimat/i.test(row.status));
    });
  });

  assert.equal(sectionData.estimated.economic.filter(Boolean).length, 8);
  assert.equal(sectionData.estimated.domestic_mid.filter(Boolean).length, 8);
  assert.equal(sectionData.estimated.montage_suv.filter(Boolean).length, 8);
  assert.equal(sectionData.estimated.imported.filter(Boolean).length, 17);
});

test('car USD and gold values are computed from report USD and project 18k gold series', () => {
  const classes = section.buildCarClasses(marketData, goldData, sectionData);
  assert.ok(classes);
  assert.deepEqual(classes.map((car) => car.id), CLASS_IDS);

  const economic = classes[0];
  assert.equal(economic.tomanMillion.length, 60);
  close(economic.usd[0], 6930, 1);
  close(economic.usd.at(-1), 6756, 1);
  close(economic.gold[0], 154.94, 0.01);
  close(economic.gold.at(-1), 76.59, 0.01);

  const imported = classes[3];
  close(imported.usd[0], 71346, 2);
  close(imported.usd.at(-1), 43087, 1);
  close(imported.gold[0], 1595.0, 0.1);
  close(imported.gold.at(-1), 488.49, 0.01);

  for (const car of classes) {
    assert.equal(car.usd.filter(Number.isFinite).length, 60);
    assert.equal(car.gold.filter(Number.isFinite).length, 60);
  }
});

test('car class multiples match the auto-report summary stats and chart series', () => {
  const classes = section.buildCarClasses(marketData, goldData, sectionData);
  for (const car of classes) {
    const stats = summary.classes[car.id];
    close((car.multiples.toman - 1) * 100, stats.total_return_pct, 0.5);
    close((car.multiples.usd - 1) * 100, stats.usd_return_pct, 0.2);

    const chart = section.buildChartSeries(car);
    assert.equal(chart.length, 3);
    chart.forEach((line) => {
      assert.equal(line.values.length, 60);
      close(line.values[0], 100, 1e-9);
      close(line.values.at(-1) / 100, line.name === 'قیمت تومانی'
        ? car.multiples.toman
        : line.name === 'ارزش دلاری'
          ? car.multiples.usd
          : car.multiples.gold, 0.001);
    });
  }
});

test('car classes keep the report class order and reject misaligned series', () => {
  assert.equal(section.buildCarClasses(marketData, goldData, sectionData).length, CLASS_IDS.length);
  assert.equal(section.buildCarClasses(marketData, { months: goldData.months, iran: goldData.iran.slice(1) }, sectionData), null);
  assert.equal(section.buildCarClasses({ ...marketData, usd: { avg: marketData.usd.avg.slice(1) } }, goldData, sectionData), null);
});
