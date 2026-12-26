const test = require('node:test');
const assert = require('node:assert/strict');
require('../assets/js/report-charts.js');

const { logTicks } = globalThis.KaissaReportCharts;

test('log ticks follow 1-2-5 steps inside the plotted domain', () => {
  assert.deepEqual(logTicks(30, 1100, 5), [50, 100, 200, 500, 1000]);
  assert.deepEqual(logTicks(16.7, 720, 5), [20, 50, 100, 200, 500]);
});

test('log ticks thin dense ranges and reject invalid domains', () => {
  const ticks = logTicks(1, 1000000, 4);
  assert.ok(ticks.length >= 2 && ticks.length <= 5);
  assert.ok(ticks.every((value, index) => index === 0 || value > ticks[index - 1]));
  assert.deepEqual(logTicks(0, 100, 5), []);
  assert.deepEqual(logTicks(100, 10, 5), []);
});
