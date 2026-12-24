(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.KaissaCalc = factory();
  }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const PLANS = [
    {
      id: 'free',
      index: '۰۱',
      name: 'طرح فری‌ریسک',
      rateLabel: 'سود ماهانه ۳.۳٪ — بدون ریسک',
      monthlyRate: 0.1 / 3, // 10% per quarter, shown as 3.3% monthly
      commissionKey: 'commissionFree',
      collateralPct: 140,
      contractHref: 'assets/contracts/free-risk.pdf',
      contractNote: 'پیش‌نویس قرارداد فری‌ریسک',
    },
    {
      id: 'risky20',
      index: '۰۲',
      name: 'طرح ریسکی ۲۰٪',
      rateLabel: 'میانگین سود ماهانه ۴.۵٪ — ریسک ۲۰٪',
      monthlyRate: 0.045,
      commissionKey: 'commission20',
      collateralPct: 80,
      contractHref: 'assets/contracts/risky.pdf',
      contractNote: 'پیش‌نویس قرارداد طرح‌های ریسکی',
    },
    {
      id: 'risky30',
      index: '۰۳',
      name: 'طرح ریسکی ۳۰٪',
      rateLabel: 'میانگین سود ماهانه ۵.۶٪ — ریسک ۳۰٪',
      monthlyRate: 0.056,
      commissionKey: 'commission30',
      collateralPct: 70,
      contractHref: 'assets/contracts/risky.pdf',
      contractNote: 'پیش‌نویس قرارداد طرح‌های ریسکی',
    },
  ];

  function calculatePlan(plan, { principalUsd, installmentUsd, commissionPct }) {
    const monthlyGross = principalUsd * plan.monthlyRate;
    const quarterlyGross = monthlyGross * 3;
    const annualGross = monthlyGross * 12;
    const factor = 1 - commissionPct / 100;
    const quarterlyNet = quarterlyGross * factor;
    const annualNet = annualGross * factor;
    const annualCommission = annualGross - annualNet;
    const coveragePct = installmentUsd > 0 ? (quarterlyNet / installmentUsd) * 100 : null;

    return {
      monthlyGross,
      quarterlyGross,
      annualGross,
      quarterlyNet,
      annualNet,
      annualCommission,
      coveragePct,
    };
  }

  function coverageAtQuarter(baseCoveragePct, monthlyGrowthPct, quarter) {
    return baseCoveragePct * Math.pow(1 + monthlyGrowthPct / 100, quarter * 3);
  }

  function usdHistorySummary(rows, rateKey = 'endRate') {
    if (!Array.isArray(rows) || rows.length < 2) return null;

    const rates = rows.map((row) => Number(row[rateKey]));
    if (rates.some((rate) => !(rate > 0))) return null;

    const first = rates[0];
    const last = rates[rates.length - 1];
    const monthly = Math.pow(last / first, 1 / (rates.length - 1)) - 1;

    return {
      first,
      last,
      totalGrowthPct: (last / first - 1) * 100,
      multiple: last / first,
      periods: {
        monthlyPct: monthly * 100,
        quarterlyPct: (Math.pow(1 + monthly, 3) - 1) * 100,
        semiannualPct: (Math.pow(1 + monthly, 6) - 1) * 100,
        annualPct: (Math.pow(1 + monthly, 12) - 1) * 100,
      },
    };
  }

  return { PLANS, calculatePlan, coverageAtQuarter, usdHistorySummary };
});
