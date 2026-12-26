(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
    return;
  }
  root.KaissaCarSection = api;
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
  const RIAL_PER_TOMAN = 10;

  const faInt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  const faPrice = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  const faOne = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const faDigits = (value) => String(value).replace(/[0-9]/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

  function indexed(values) {
    const base = values[0];
    return values.map((value) => (value / base) * 100);
  }

  function buildCarClasses(marketData, goldData, sectionData) {
    if (!marketData || !goldData) return null;
    const months = marketData.months;
    const prices = marketData.priceSeries;
    const usdAvg = marketData.usd && marketData.usd.avg;
    if (!Array.isArray(months) || !Array.isArray(prices) || !Array.isArray(usdAvg)) return null;
    if (!Array.isArray(goldData.months) || !Array.isArray(goldData.iran)) return null;
    if (goldData.months.length !== months.length || goldData.iran.length !== months.length || usdAvg.length !== months.length) return null;

    for (let index = 0; index < months.length; index += 1) {
      if (months[index].fa !== goldData.months[index].fa) return null;
      if (!(usdAvg[index] > 0) || !(goldData.iran[index] > 0)) return null;
    }

    const estimatedMap = sectionData && sectionData.estimated ? sectionData.estimated : {};
    const cars = [];
    for (const item of prices) {
      if (!Array.isArray(item.values) || item.values.length !== months.length) return null;
      const estimated = Array.isArray(estimatedMap[item.id])
        ? estimatedMap[item.id]
        : new Array(months.length).fill(false);
      if (estimated.length !== months.length) return null;

      const usd = [];
      const gold = [];
      for (let index = 0; index < months.length; index += 1) {
        const toman = item.values[index] * 1e6;
        if (!(toman > 0)) return null;
        usd.push(toman / (usdAvg[index] / RIAL_PER_TOMAN));
        gold.push(toman / goldData.iran[index]);
      }

      cars.push({
        id: item.id,
        short: item.short,
        color: item.color,
        tomanMillion: item.values.slice(),
        usd,
        gold,
        estimated: estimated.slice(),
        multiples: {
          toman: item.values.at(-1) / item.values[0],
          usd: usd.at(-1) / usd[0],
          gold: gold.at(-1) / gold[0],
        },
      });
    }
    return cars.length ? cars : null;
  }

  function buildChartSeries(car) {
    return [
      { name: 'قیمت تومانی', color: COLORS.toman, values: indexed(car.tomanMillion) },
      { name: 'ارزش دلاری', color: COLORS.usd, values: indexed(car.usd) },
      { name: 'ارزش طلایی', color: COLORS.gold, values: indexed(car.gold) },
    ];
  }

  function tooltipRows(car, index) {
    return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:${COLORS.toman}" aria-hidden="true"></span>قیمت تومانی</span><strong>${faPrice.format(car.tomanMillion[index])} میلیون تومان</strong></li>
      <li><span class="chart-tooltip__plan"><span class="series-chip" style="background:${COLORS.usd}" aria-hidden="true"></span>ارزش دلاری</span><strong>${faInt.format(car.usd[index])} دلار</strong></li>
      <li><span class="chart-tooltip__plan"><span class="series-chip" style="background:${COLORS.gold}" aria-hidden="true"></span>ارزش طلایی</span><strong>${faOne.format(car.gold[index])} گرم</strong></li>`;
  }

  function carChartHeight({ narrow }) {
    if (window.innerWidth <= 980) {
      if (window.innerHeight <= 600) return narrow ? 175 : 195;
      if (window.innerHeight <= 720) return narrow ? 195 : 215;
      return narrow ? 225 : 245;
    }
    if (window.innerHeight <= 650) return narrow ? 155 : 160;
    if (window.innerHeight <= 820) return narrow ? 170 : 180;
    if (window.innerHeight <= 900) return narrow ? 190 : 195;
    return narrow ? 210 : 220;
  }

  function init() {
    const charts = window.KaissaReportCharts;
    const marketData = window.KaissaMarketReportData;
    const goldData = window.KaissaGoldReportData;
    const sectionData = window.KaissaCarSectionData;
    if (!charts || !marketData || !goldData) return;

    const cars = buildCarClasses(marketData, goldData, sectionData);
    if (!cars) return;

    for (const car of cars) {
      const canvas = document.getElementById(`car-chart-${car.id.replace(/_/g, '-')}`);
      if (!canvas) continue;
      charts.createLineChart(canvas, {
        series: buildChartSeries(car),
        xTicks: [0, 12, 24, 36, 48],
        xTickLabel: (index) => faDigits(goldData.months[index].j.slice(0, 4)),
        yTickFormat: (value) => faInt.format(value),
        height: carChartHeight,
        area: false,
        scale: 'log',
        estimated: car.estimated,
        ariaLabel: `نمودار رشد تجمعی قیمت تومانی، ارزش دلاری و ارزش طلایی ${car.short} از دی ۱۴۰۰ تا آذر ۱۴۰۵ با پایهٔ ۱۰۰ و محور عمودی لگاریتمی`,
        tooltipTitle: (index) => `${marketData.months[index].fa}${car.estimated[index] ? ' — برآوردی' : ''} — ${car.short}`,
        tooltipRows: (index) => tooltipRows(car, index),
      });
    }
  }

  return {
    COLORS,
    RIAL_PER_TOMAN,
    indexed,
    buildCarClasses,
    buildChartSeries,
    tooltipRows,
    carChartHeight,
    init,
  };
});
