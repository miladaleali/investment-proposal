(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    return;
  }
  root.KaissaHousingSection = api;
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

  const COLORS = {
    toman: '#000000',
    usd: '#4f6678',
    gold: '#a57a2a',
  };

  const faInt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  const faOne = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const faDigits = (value) => String(value).replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

  function indexed(values) {
    const base = values[0];
    return values.map((value) => (value / base) * 100);
  }

  function buildHousingSeries(housingData, goldData, usdHistory) {
    if (!housingData || !goldData || !Array.isArray(usdHistory)) return null;
    const months = housingData.months;
    const prices = housingData.tomanPerM2;
    if (!Array.isArray(months) || !Array.isArray(prices) || months.length !== prices.length) return null;
    if (!Array.isArray(goldData.months) || !Array.isArray(goldData.iran)) return null;
    if (goldData.months.length !== months.length || goldData.iran.length !== months.length) return null;
    if (usdHistory.length !== months.length) return null;

    const series = { months, toman: [], usd: [], gold: [] };
    for (let index = 0; index < months.length; index += 1) {
      if (months[index].j !== usdHistory[index].month || months[index].j !== goldData.months[index].j) return null;
      const toman = prices[index];
      const usdRate = usdHistory[index].avgRate;
      const goldPrice = goldData.iran[index];
      if (!(toman > 0) || !(usdRate > 0) || !(goldPrice > 0)) return null;
      series.toman.push(toman);
      series.usd.push(toman / usdRate);
      series.gold.push(toman / goldPrice);
    }
    return series;
  }

  function buildChartSeries(series) {
    return [
      { name: 'قیمت تومانی (تومان/متر مربع)', color: COLORS.toman, values: indexed(series.toman) },
      { name: 'ارزش دلاری (دلار/متر مربع)', color: COLORS.usd, values: indexed(series.usd) },
      { name: 'ارزش طلایی (گرم طلای ۱۸ عیار/متر مربع)', color: COLORS.gold, values: indexed(series.gold) },
    ];
  }

  function tooltipRows(series, index) {
    return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:${COLORS.toman}" aria-hidden="true"></span>قیمت تومانی</span><strong>${faInt.format(series.toman[index])} تومان</strong></li>
      <li><span class="chart-tooltip__plan"><span class="series-chip" style="background:${COLORS.usd}" aria-hidden="true"></span>ارزش دلاری</span><strong>${faInt.format(series.usd[index])} دلار</strong></li>
      <li><span class="chart-tooltip__plan"><span class="series-chip" style="background:${COLORS.gold}" aria-hidden="true"></span>ارزش طلایی</span><strong>${faOne.format(series.gold[index])} گرم</strong></li>`;
  }

  function init() {
    const canvas = document.getElementById('housing-chart');
    const charts = window.KaissaReportCharts;
    const housingData = window.KaissaHousingData;
    const goldData = window.KaissaGoldReportData;
    const usdHistory = window.KaissaUsdHistory;
    if (!canvas || !charts || !housingData || !goldData || !usdHistory) return;

    const series = buildHousingSeries(housingData, goldData, usdHistory);
    if (!series) return;

    charts.createLineChart(canvas, {
      series: buildChartSeries(series),
      xTicks: [0, 12, 24, 36, 48],
      xTickLabel: (index) => faDigits(series.months[index].j.slice(0, 4)),
      yTickFormat: (value) => faInt.format(value),
      height: ({ narrow }) => {
        if (window.innerHeight <= 700) return narrow ? 190 : 200;
        if (window.innerHeight <= 820) return narrow ? 220 : 240;
        if (window.innerHeight <= 900) return narrow ? 255 : 310;
        return narrow ? 280 : 360;
      },
      area: false,
      scale: 'log',
      ariaLabel: 'نمودار رشد تجمعی ارزش هر متر مربع خانه در تهران به تومان، دلار و گرم طلای ۱۸ عیار از دی ۱۴۰۰ تا آذر ۱۴۰۵ با پایهٔ ۱۰۰ و محور عمودی لگاریتمی',
      tooltipTitle: (index) => `${series.months[index].fa} — ارزش هر متر مربع خانه در تهران`,
      tooltipRows: (index) => tooltipRows(series, index),
    });
  }

  return {
    COLORS,
    indexed,
    buildHousingSeries,
    buildChartSeries,
    tooltipRows,
    init,
  };
});
