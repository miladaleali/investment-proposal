(function () {
  'use strict';

  const charts = window.KaissaReportCharts;
  const data = window.KaissaSilverReportData;
  const usdHistory = window.KaissaUsdHistory;
  if (!charts || !data || !usdHistory) return;

  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const faDigits = (value) => String(value).replace(/[0-9]/g, (digit) => FA_DIGITS[Number(digit)]);
  const faInt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  const faOne = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const faTwo = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });

  const fmtInt = (value) => faInt.format(value);
  const fmtOne = (value) => faOne.format(value);
  const fmtTwo = (value) => faTwo.format(value);
  const fmtSigned = (value, digits) => {
    const abs = digits === 0 ? faInt.format(Math.abs(value)) : faOne.format(Math.abs(value));
    const sign = value > 0 ? '+' : (value < 0 ? '−' : '');
    return `${sign}${abs}`;
  };
  const fmtPct = (value) => `${fmtSigned(value, 1)}٪`;
  const fmtTickPct = (value) => `${fmtSigned(value, 0)}٪`;
  const ltr = (value) => `<span dir="ltr">${value}</span>`;

  const yearTickIndexes = [0, 12, 24, 36, 48];
  const yearTickLabel = (index) => faDigits(data.months[index].j.slice(0, 4));
  const usdValues = usdHistory.map((item) => item.avgRate);

  charts.createLineChart(document.getElementById('silver-iran-chart'), {
    series: [{ name: 'نقرهٔ ایران', color: '#000000', values: data.iranAvg }],
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtInt(value / 1000),
    height: ({ narrow }) => (narrow ? 280 : 380),
    area: true,
    ariaLabel: 'نمودار میانگین ماهانهٔ قیمت نقرهٔ ۹۹۹ ایران در ۶۰ ماه از دی ۱۴۰۰ تا آذر ۱۴۰۵؛ واحد هزار تومان بر گرم',
    tooltipTitle: (index) => `${data.months[index].fa}${data.iranAvg[index] === null ? ' — بدون داده' : ''}`,
    tooltipRows: (index) => {
      if (data.iranAvg[index] === null) {
        return '<li><span class="chart-tooltip__plan">قیمت نقرهٔ ایران</span><strong>در دسترس نیست</strong></li>';
      }
      return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:#000000" aria-hidden="true"></span>میانگین ماه</span><strong>${fmtInt(data.iranAvg[index])} تومان/گرم</strong></li>
        <li><span class="chart-tooltip__plan"><span class="series-chip series-chip--hollow" aria-hidden="true"></span>پایان ماه</span><strong>${fmtInt(data.iranEnd[index])} تومان/گرم</strong></li>
        <li><span class="chart-tooltip__plan">بیشینهٔ داخل‌روز</span><strong>${fmtInt(data.iranHigh[index])} تومان/گرم</strong></li>
        <li><span class="chart-tooltip__plan">کمینهٔ داخل‌روز</span><strong>${fmtInt(data.iranLow[index])} تومان/گرم</strong></li>
        <li><span class="chart-tooltip__plan">پریمیوم داخلی</span><strong>${ltr(fmtPct(data.premium[index]))}</strong></li>`;
    },
  });

  charts.createLineChart(document.getElementById('silver-global-chart'), {
    series: [{ name: 'نقرهٔ جهانی', color: '#4f6678', values: data.globalAvgOz }],
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtInt(value),
    height: ({ narrow }) => (narrow ? 240 : 300),
    area: true,
    ariaLabel: 'نمودار میانگین ماهانهٔ قیمت جهانی نقره در ۶۰ ماه از دی ۱۴۰۰ تا آذر ۱۴۰۵؛ واحد دلار بر اونس',
    tooltipTitle: (index) => `${data.months[index].fa} — دلار/اونس`,
    tooltipRows: (index) => `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:#4f6678" aria-hidden="true"></span>میانگین ماه</span><strong>${fmtTwo(data.globalAvgOz[index])} دلار/اونس</strong></li>
      <li><span class="chart-tooltip__plan"><span class="series-chip series-chip--hollow" aria-hidden="true"></span>پایان ماه</span><strong>${fmtTwo(data.globalEndOz[index])} دلار/اونس</strong></li>
      <li><span class="chart-tooltip__plan">بیشینهٔ داخل‌روز</span><strong>${fmtTwo(data.globalHighOz[index])} دلار/اونس</strong></li>
      <li><span class="chart-tooltip__plan">کمینهٔ داخل‌روز</span><strong>${fmtTwo(data.globalLowOz[index])} دلار/اونس</strong></li>
      <li><span class="chart-tooltip__plan">معادل هر گرم</span><strong>${fmtTwo(data.globalAvgGram[index])} دلار/گرم</strong></li>`,
  });

  charts.createLineChart(document.getElementById('silver-usd-chart'), {
    series: [{ name: 'دلار آزاد', color: '#a57a2a', values: usdValues }],
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtInt(value / 1000),
    height: ({ narrow }) => (narrow ? 240 : 300),
    area: true,
    ariaLabel: 'نمودار میانگین ماهانهٔ نرخ دلار آزاد در ۶۰ ماه از دی ۱۴۰۰ تا آذر ۱۴۰۵؛ واحد هزار تومان',
    tooltipTitle: (index) => `${data.months[index].fa} — تومان`,
    tooltipRows: (index) => {
      const avg = usdValues[index];
      const change = index === 0 ? null : ((avg / usdValues[index - 1]) - 1) * 100;
      const changeRow = change === null
        ? ''
        : `<li><span class="chart-tooltip__plan">نسبت به ماه قبل</span><strong>${change >= 0 ? 'رشد' : 'افت'} ${ltr(fmtPct(Math.abs(change)))}</strong></li>`;
      return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:#a57a2a" aria-hidden="true"></span>میانگین ماه</span><strong>${fmtInt(avg)} تومان</strong></li>
        <li><span class="chart-tooltip__plan"><span class="series-chip series-chip--hollow" aria-hidden="true"></span>پایان ماه</span><strong>${fmtInt(usdHistory[index].endRate)} تومان</strong></li>${changeRow}`;
    },
  });

  charts.createLineChart(document.getElementById('silver-premium-chart'), {
    series: [{ name: 'پریمیوم داخلی', color: '#a23b2a', values: data.premium }],
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: fmtTickPct,
    height: ({ narrow }) => (narrow ? 260 : 300),
    area: false,
    ariaLabel: 'نمودار پریمیوم ماهانهٔ نقرهٔ ایران نسبت به برابری وارداتی در ۶۰ ماه از دی ۱۴۰۰ تا آذر ۱۴۰۵؛ واحد درصد',
    tooltipTitle: (index) => `${data.months[index].fa}${data.premium[index] === null ? ' — بدون داده' : ''}`,
    tooltipRows: (index) => {
      if (data.premium[index] === null) {
        return '<li><span class="chart-tooltip__plan">پریمیوم داخلی</span><strong>در دسترس نیست</strong></li>';
      }
      const parity = data.globalAvgGram[index] * usdValues[index];
      return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:#a23b2a" aria-hidden="true"></span>پریمیوم داخلی</span><strong>${ltr(fmtPct(data.premium[index]))}</strong></li>
        <li><span class="chart-tooltip__plan">قیمت ایران</span><strong>${fmtInt(data.iranAvg[index])} تومان/گرم</strong></li>
        <li><span class="chart-tooltip__plan">برابری وارداتی</span><strong>${fmtInt(Math.round(parity))} تومان/گرم</strong></li>`;
    },
  });

  charts.createLineChart(document.getElementById('silver-ratio-chart'), {
    series: [{ name: 'نسبت طلا به نقره', color: '#000000', values: data.goldSilverRatio }],
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtInt(value),
    height: ({ narrow }) => (narrow ? 240 : 300),
    area: false,
    ariaLabel: 'نمودار نسبت ماهانهٔ طلا به نقره در ۶۰ ماه از دی ۱۴۰۰ تا آذر ۱۴۰۵',
    tooltipTitle: (index) => `${data.months[index].fa} — نسبت طلا به نقره`,
    tooltipRows: (index) => `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:#000000" aria-hidden="true"></span>نسبت طلا/نقره</span><strong>${fmtOne(data.goldSilverRatio[index])}</strong></li>`,
  });
})();
