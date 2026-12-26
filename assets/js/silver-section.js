(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    return;
  }
  root.KaissaSilverSection = api;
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
  const IRAN_PREMIUM = 0.056;
  const CURRENT_USD_OZ = 41.85;
  const SCALE = { min: 38, max: 84, ticks: [40, 50, 60, 70, 80] };

  const SCENARIOS = [
    { id: 'up', label: 'صعودی', change: 'خوش‌بین‌ها: UBS ۶۵ · هرائوس ۷۵', usd: [65, 75], tone: 'up' },
    { id: 'base', label: 'پایه / اجماع', change: 'بیشتر بانک‌ها: ۵۰ تا ۶۵', usd: [50, 65], tone: 'base' },
    { id: 'down', label: 'نزولی / کف', change: 'TD: کف ۴۰ · Metals Focus: حول ۵۰', usd: [40, 50], tone: 'down' },
  ];

  const faInt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  const faOne = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const faTwo = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const faDigits = (value) => String(value).replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

  function tomanPerGramThousand(usdOz) {
    return (usdOz / GRAMS_PER_TROY_OUNCE) * FX_TOMAN * (1 + IRAN_PREMIUM) / 1000;
  }

  function scalePct(value) {
    return ((value - SCALE.min) / (SCALE.max - SCALE.min)) * 100;
  }

  function scenarioRows() {
    return SCENARIOS.map((scenario) => ({
      ...scenario,
      toman: scenario.usd.map(tomanPerGramThousand),
      fromPct: scalePct(scenario.usd[0]),
      toPct: scalePct(scenario.usd[1]),
    }));
  }

  function firstFinite(values) {
    return values.find((value) => typeof value === 'number' && Number.isFinite(value));
  }

  function indexed(values) {
    const base = firstFinite(values);
    return values.map((value) => (
      typeof value === 'number' && Number.isFinite(value) ? (value / base) * 100 : null
    ));
  }

  function buildIndexSeries(silverData, usdHistory) {
    return [
      { name: 'نقرهٔ ۹۹۹ ایران', color: '#000000', values: indexed(silverData.iranAvg) },
      { name: 'نقرهٔ جهانی (دلار/اونس)', color: '#4f6678', values: indexed(silverData.globalAvgOz) },
      { name: 'دلار آزاد', color: '#a23b2a', values: indexed(usdHistory.map((item) => item.avgRate)) },
    ];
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
      return `<li class="scenario-chart__row">
        <div class="scenario-chart__line">
          <span class="scenario-chart__name">
            <span class="scenario-chart__swatch scenario-chart__swatch--${row.tone}" aria-hidden="true"></span>
            <span>${row.label}</span>
            <small>${row.change}</small>
          </span>
          <span class="scenario-chart__values">
            <span class="scenario-chart__usd">${usdRange} دلار/اونس</span>
            <span>${tomanRange} هزار تومان/گرم</span>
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
          <span class="scenario-chart__now-label" style="left: clamp(60px, ${nowPct}%, calc(100% - 60px))">قیمت فعلی: ${faTwo.format(CURRENT_USD_OZ)} دلار</span>
        </div>
      </div>
      <ol class="scenario-chart__rows" aria-label="بازه‌های تخمینی قیمت نقره در سناریوهای ۲۰۲۷">${rows}</ol>
      <div class="scenario-chart__axis" dir="ltr" aria-hidden="true">${tickLabels}</div>
    </div>`;
  }

  function initIndexChart() {
    const canvas = document.getElementById('silver-index-chart');
    const charts = window.KaissaReportCharts;
    const data = window.KaissaSilverReportData;
    const usdHistory = Array.isArray(window.KaissaUsdHistory) ? window.KaissaUsdHistory : [];
    if (!canvas || !charts || !data || usdHistory.length !== data.months.length) return;

    const series = buildIndexSeries(data, usdHistory);
    charts.createLineChart(canvas, {
      series,
      xTicks: [0, 12, 24, 36, 48],
      xTickLabel: (index) => faDigits(data.months[index].j.slice(0, 4)),
      yTickFormat: (value) => faInt.format(value),
      height: ({ narrow }) => {
        if (window.innerHeight <= 820) return narrow ? 200 : 215;
        if (window.innerHeight <= 850) return narrow ? 225 : 245;
        return narrow ? 240 : 250;
      },
      area: false,
      ariaLabel: 'نمودار رشد تجمعی نقرهٔ ۹۹۹ ایران، نقرهٔ جهانی و دلار آزاد از دی ۱۴۰۰ تا آذر ۱۴۰۵ با پایهٔ ۱۰۰',
      tooltipTitle: (index) => `${data.months[index].fa} — شاخص رشد (پایه ۱۰۰)`,
      tooltipRows: (index) => series.map((item) => {
        const value = item.values[index];
        const valueText = value === null ? 'بدون داده' : `${faTwo.format(value / 100)}×`;
        return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:${item.color}" aria-hidden="true"></span>${item.name}</span><strong>${valueText}</strong></li>`;
      }).join(''),
    });
  }

  function init() {
    initIndexChart();
    const container = document.getElementById('silver-scenarios');
    if (container) container.innerHTML = renderScenarioChart();
  }

  return {
    FX_TOMAN,
    CURRENT_USD_OZ,
    SCALE,
    SCENARIOS,
    tomanPerGramThousand,
    scalePct,
    scenarioRows,
    buildIndexSeries,
    renderScenarioChart,
    init,
  };
});
