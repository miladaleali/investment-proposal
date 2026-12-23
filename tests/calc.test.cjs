const test = require('node:test');
const assert = require('node:assert/strict');
const { PLANS, calculatePlan, coverageAtQuarter } = require('../assets/js/calc.js');

const plans = Object.fromEntries(PLANS.map((plan) => [plan.id, plan]));

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} should be close to ${expected}`);
}

test('default plans produce the advertised annual profits and coverage', () => {
  const free = calculatePlan(plans.free, { principalUsd: 10000, installmentUsd: 1000, commissionPct: 0 });
  close(free.quarterlyGross, 1000);
  close(free.annualGross, 4000);
  close(free.annualNet, 4000);
  close(free.coveragePct, 100);

  const risky20 = calculatePlan(plans.risky20, { principalUsd: 10000, installmentUsd: 1000, commissionPct: 20 });
  close(risky20.annualGross, 5400);
  close(risky20.annualCommission, 1080);
  close(risky20.annualNet, 4320);
  close(risky20.coveragePct, 108);

  const risky30 = calculatePlan(plans.risky30, { principalUsd: 10000, installmentUsd: 1000, commissionPct: 25 });
  close(risky30.annualGross, 6720);
  close(risky30.annualCommission, 1680);
  close(risky30.annualNet, 5040);
  close(risky30.coveragePct, 126);
});

test('commission is applied to profit and coverage uses net quarterly profit', () => {
  const metrics = calculatePlan(plans.risky20, { principalUsd: 1000, installmentUsd: 100, commissionPct: 10 });
  close(metrics.annualGross, 540);
  close(metrics.annualCommission, 54);
  close(metrics.annualNet, 486);
  close(metrics.coveragePct, 121.5);
});

test('coverage is null when there is no installment', () => {
  const metrics = calculatePlan(plans.free, { principalUsd: 1000, installmentUsd: 0, commissionPct: 0 });
  assert.equal(metrics.coveragePct, null);
});

test('future coverage compounds with the monthly dollar growth rate', () => {
  close(coverageAtQuarter(99, 0, 4), 99);
  close(coverageAtQuarter(99, 3, 1), 99 * Math.pow(1.03, 3));
  close(coverageAtQuarter(126, 3, 4), 126 * Math.pow(1.03, 12));
  close(coverageAtQuarter(100, 100, 1), 800);
});
