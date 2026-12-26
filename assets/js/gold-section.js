(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    return;
  }
  root.KaissaGoldSection = api;
  if (typeof document !== 'undefined') {
    const start = () => api.init();
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start);
    } else {
      start();
    }
  }
})(typeof self !== 'undefined' ? self : globalThis, function () {
  'use strict';

  const FX_TOMAN = 289216;
  const GRAMS_PER_TROY_OUNCE = 31.1034768;
  const FINE_GOLD_18K = 0.75;
  const CURRENT_USD_OZ = 3681;
  const SCALE = { min: 2800, max: 5200, ticks: [3000, 3500, 4000, 4500, 5000] };

  const SCENARIOS = [
    { id: 'bull', label: 'صعودی', change: '<span class="ltr-num" dir="ltr">+۱۰٪</span> تا <span class="ltr-num" dir="ltr">+۲۰٪</span>', usd: [4049, 4417], tone: 'up' },
    { id: 'base', label: 'پایه', change: '<span class="ltr-num" dir="ltr">±۵٪</span> حول قیمت فعلی', usd: [3500, 3870], tone: 'base' },
    { id: 'down', label: 'نزولی', change: '<span class="ltr-num" dir="ltr">−۱۰٪</span> تا <span class="ltr-num" dir="ltr">−۱۵٪</span>', usd: [3129, 3314], tone: 'down' },
    { id: 'banks', label: 'اجماع بانک‌ها', change: 'مرجع: هدف پایان ۲۰۲۷', usd: [4500, 5000], tone: 'ref', reference: true },
  ];

  const faInt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  const faOne = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  function tomanPerGramMillion(usdOz) {
    return (usdOz * FINE_GOLD_18K / GRAMS_PER_TROY_OUNCE) * FX_TOMAN / 1e6;
  }

  function scalePct(value) {
    return ((value - SCALE.min) / (SCALE.max - SCALE.min)) * 100;
  }

  function scenarioRows() {
    return SCENARIOS.map((scenario) => ({
      ...scenario,
      toman: scenario.usd.map(tomanPerGramMillion),
      fromPct: scalePct(scenario.usd[0]),
      toPct: scalePct(scenario.usd[1]),
    }));
  }

  function renderScenarioChart() {
    const nowPct = scalePct(CURRENT_USD_OZ).toFixed(2);
    const gridlines = SCALE.ticks
      .map((tick) => `<span class="scenario-chart__gridline" style="left:${scalePct(tick).toFixed(2)}%" aria-hidden="true"></span>`)
      .join('');
    const tickLabels = SCALE.ticks
      .map((tick) => `<span class="scenario-chart__tick" style="left:${scalePct(tick).toFixed(2)}%">${faInt.format(tick)}</span>`)
      .join('');
    const rows = scenarioRows().map((row) => {
      const left = row.fromPct.toFixed(2);
      const width = (row.toPct - row.fromPct).toFixed(2);
      const usdRange = `${faInt.format(row.usd[0])}–${faInt.format(row.usd[1])}`;
      const tomanRange = `${faOne.format(row.toman[0])}–${faOne.format(row.toman[1])}`;
      return `<li class="scenario-chart__row${row.reference ? ' scenario-chart__row--ref' : ''}">
        <div class="scenario-chart__line">
          <span class="scenario-chart__name">
            <span class="scenario-chart__swatch scenario-chart__swatch--${row.tone}" aria-hidden="true"></span>
            <span>${row.label}</span>
            <small>${row.change}</small>
          </span>
          <span class="scenario-chart__values">
            <span class="scenario-chart__usd">${usdRange} دلار/اونس</span>
            <span>${tomanRange} میلیون تومان/گرم</span>
          </span>
        </div>
        <div class="scenario-chart__track" dir="ltr" aria-hidden="true">
          ${gridlines}
          <span class="scenario-chart__band scenario-chart__band--${row.tone}" style="left:${left}%;width:${width}%"></span>
          <span class="scenario-chart__now" style="left:${nowPct}%"></span>
        </div>
      </li>`;
    }).join('');

    return `<div class="scenario-chart">
      <div class="scenario-chart__now-row" aria-hidden="true">
        <div class="scenario-chart__now-track" dir="ltr">
          <span class="scenario-chart__now-label" style="left: clamp(60px, ${nowPct}%, calc(100% - 60px))">قیمت فعلی: ${faInt.format(CURRENT_USD_OZ)} دلار</span>
        </div>
      </div>
      <ol class="scenario-chart__rows" aria-label="بازه‌های تخمینی قیمت طلا در سناریوهای WGC برای ۲۰۲۷">${rows}</ol>
      <div class="scenario-chart__axis" dir="ltr" aria-hidden="true">${tickLabels}</div>
    </div>`;
  }

  function init() {
    const container = document.getElementById('gold-scenarios');
    if (container) container.innerHTML = renderScenarioChart();
  }

  return {
    FX_TOMAN,
    CURRENT_USD_OZ,
    SCALE,
    SCENARIOS,
    tomanPerGramMillion,
    scalePct,
    scenarioRows,
    renderScenarioChart,
    init,
  };
});
