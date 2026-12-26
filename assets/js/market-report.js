(function () {
  'use strict';

  const charts = window.KaissaReportCharts;
  if (!charts) return;

  const createLineChart = charts.createLineChart;
  const data = window.KaissaMarketReportData;
  if (!data) return;

  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const faDigits = (value) => String(value).replace(/[0-9]/g, (digit) => FA_DIGITS[Number(digit)]);
  const faInt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  const faOne = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const faTwo = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });

  const fmtInt = (value) => faInt.format(value);
  const fmtPrice = (value) => (Number.isInteger(value) ? faInt.format(value) : faOne.format(value));
  const fmtPct = (value) => `${faTwo.format(value)}٪`;

  function escapeHtml(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value).replace(/[&<>"']/g, (char) => entities[char]);
  }

  function createDepreciationChart(canvas, rows) {
    if (!canvas) return;

    let svg = null;
    let tooltip = null;
    let activePoint = null;
    let lastWidth = 0;

    function draw() {
      const width = Math.round(canvas.clientWidth);
      if (width < 10) return;
      lastWidth = width;

      const narrow = width < 560;
      const rowH = narrow ? 46 : 54;
      const padTop = narrow ? 16 : 18;
      const padBottom = narrow ? 30 : 34;
      const padLeft = narrow ? 26 : 36;
      const padRight = narrow ? 122 : 172;
      const plotLeft = padLeft;
      const plotRight = width - padRight;
      const plotTop = padTop;
      const plotBottom = padTop + rows.length * rowH;
      const height = plotBottom + padBottom;
      const plotWidth = plotRight - plotLeft;
      const xMax = 5;
      const xOf = (pct) => plotLeft + (Math.min(pct, xMax) / xMax) * plotWidth;
      const ticks = [0, 1, 2, 3, 4, 5];

      const grid = ticks.map((tick) => {
        const x = xOf(tick);
        const line = tick === 0
          ? ''
          : `<line x1="${x.toFixed(1)}" y1="${plotTop}" x2="${x.toFixed(1)}" y2="${plotBottom}" stroke="rgba(0,0,0,.10)" stroke-width="1"/>`;
        const label = `<text x="${x.toFixed(1)}" y="${(plotBottom + 17).toFixed(1)}" text-anchor="middle" font-size="${narrow ? 10 : 11}" fill="rgba(0,0,0,.62)">${faDigits(tick)}٪</text>`;
        return line + label;
      }).join('');

      const rowMarkup = rows.map((row, rowIndex) => {
        const rowY = plotTop + rowIndex * rowH + rowH / 2;
        const baseline = `<line x1="${plotLeft}" y1="${rowY.toFixed(1)}" x2="${plotRight}" y2="${rowY.toFixed(1)}" stroke="rgba(0,0,0,.14)" stroke-width="1"/>`;
        const offsets = [-6, 6, 0];
        const dots = row.models.map((model, modelIndex) => {
          const yOffset = row.models.length > 1 ? offsets[modelIndex % offsets.length] : 0;
          const cx = xOf(model.pct);
          const cy = rowY + yOffset;
          const label = `${model.name} — افت ${fmtPct(model.pct)}`;
          return `<g class="dep-point" tabindex="0" role="img" aria-label="${escapeHtml(label)}" data-row="${rowIndex}" data-model="${modelIndex}">
            <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${narrow ? 9 : 10}" fill="transparent"/>
            <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${narrow ? 4.2 : 5}" fill="${row.color}" stroke="#f9f9f9" stroke-width="1.4"/>
          </g>`;
        }).join('');
        const medianX = xOf(row.median);
        const median = `<line x1="${medianX.toFixed(1)}" y1="${(rowY - 10).toFixed(1)}" x2="${medianX.toFixed(1)}" y2="${(rowY + 10).toFixed(1)}" stroke="#000000" stroke-width="2.2"/>`;
        const labelX = width - (narrow ? 8 : 12);
        const label = `<text x="${labelX}" y="${(rowY - 1).toFixed(1)}" text-anchor="end" font-size="${narrow ? 10 : 11.5}" font-weight="700" fill="#000000">${row.short}</text>
          <text x="${labelX}" y="${(rowY + 12).toFixed(1)}" text-anchor="end" font-size="${narrow ? 9 : 10}" fill="rgba(0,0,0,.62)">میانه ${fmtPct(row.median)}</text>`;
        return baseline + median + dots + label;
      }).join('');

      const axes = `
        <line x1="${plotLeft}" y1="${plotTop}" x2="${plotLeft}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>
        <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`;

      canvas.innerHTML = `<svg class="chart-svg dep-svg" tabindex="0" role="img" aria-label="${escapeHtml('نمودار افت قیمت ۲۵ مدل خودرو با ۱٬۰۰۰ کیلومتر کارکرد به تفکیک کلاس؛ هر نقطه یک مدل و خط سیاه میانهٔ کلاس است')}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        ${grid}
        ${axes}
        ${rowMarkup}
      </svg><div class="chart-tooltip" aria-hidden="true" hidden></div>`;

      svg = canvas.querySelector('svg.dep-svg');
      tooltip = canvas.querySelector('.chart-tooltip');
      activePoint = null;
    }

    function pointParts(point) {
      const row = rows[Number(point.dataset.row)];
      const model = row.models[Number(point.dataset.model)];
      return { row, model };
    }

    function showPoint(point) {
      if (!tooltip || !point) return;
      if (activePoint === point && !tooltip.hidden) return;
      activePoint = point;
      const { row, model } = pointParts(point);
      tooltip.innerHTML = `<p class="chart-tooltip__title">${escapeHtml(model.name)}</p>
        <ul class="chart-tooltip__list">
          <li><span class="chart-tooltip__plan"><span class="series-chip" style="background:${row.color}" aria-hidden="true"></span>افت قیمت</span><strong>${fmtPct(model.pct)}</strong></li>
          <li><span class="chart-tooltip__plan">افت به تومان</span><strong>${fmtInt(model.loss)} میلیون تومان</strong></li>
        </ul>`;
      tooltip.hidden = false;

      const canvasRect = canvas.getBoundingClientRect();
      const pointRect = point.getBoundingClientRect();
      const dotX = pointRect.left - canvasRect.left + pointRect.width / 2;
      const dotY = pointRect.top - canvasRect.top + pointRect.height / 2;
      const tooltipWidth = tooltip.offsetWidth;
      const tooltipHeight = tooltip.offsetHeight;
      const left = Math.min(Math.max(dotX - tooltipWidth / 2, 4), Math.max(4, canvasRect.width - tooltipWidth - 4));
      const top = Math.max(4, dotY - tooltipHeight - 10);
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    }

    function hidePoint() {
      activePoint = null;
      if (tooltip) tooltip.hidden = true;
    }

    function pointFromEvent(event) {
      return event.target instanceof Element ? event.target.closest('.dep-point') : null;
    }

    canvas.addEventListener('pointermove', (event) => {
      const point = pointFromEvent(event);
      if (point) showPoint(point);
      else hidePoint();
    });
    canvas.addEventListener('pointerdown', (event) => {
      const point = pointFromEvent(event);
      if (point) showPoint(point);
    });
    canvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') hidePoint();
    });
    canvas.addEventListener('focusin', (event) => {
      const point = pointFromEvent(event);
      if (point) showPoint(point);
    });
    canvas.addEventListener('focusout', (event) => {
      const next = event.relatedTarget;
      if (!(next instanceof Element) || !next.closest('.dep-point')) hidePoint();
    });
    canvas.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') hidePoint();
    });
    document.addEventListener('pointerdown', (event) => {
      if (!(event.target instanceof Node) || !canvas.contains(event.target)) hidePoint();
    });

    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        if (Math.round(canvas.clientWidth) !== lastWidth) draw();
      });
      observer.observe(canvas);
    } else {
      window.addEventListener('resize', () => {
        if (Math.round(canvas.clientWidth) !== lastWidth) draw();
      });
    }

    draw();
  }

  const yearTickIndexes = [0, 12, 24, 36, 48];
  const yearTickLabel = (index) => faDigits(data.months[index].g.slice(0, 4));

  createLineChart(document.getElementById('price-chart'), {
    series: data.priceSeries.map((item) => ({ name: item.short, color: item.color, values: item.values })),
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtInt(value),
    height: ({ narrow }) => (narrow ? 300 : 390),
    area: false,
    estimated: data.estimated,
    ariaLabel: 'نمودار میانهٔ قیمت مرجع بازار خودرو در ۶۰ ماه از ژانویه ۲۰۲۲ تا دسامبر ۲۰۲۶ برای چهار کلاس؛ واحد میلیون تومان',
    tooltipTitle: (index) => `${data.months[index].fa}${data.estimated[index] ? ' · برآوردی' : ''} — میلیون تومان`,
    tooltipRows: (index) => data.priceSeries.map((item) => `
      <li>
        <span class="chart-tooltip__plan"><span class="series-chip" style="background:${item.color}" aria-hidden="true"></span>${item.short}</span>
        <strong>${fmtPrice(item.values[index])}</strong>
      </li>`).join(''),
  });

  createLineChart(document.getElementById('usd-chart'), {
    series: [{ name: 'میانگین ماه', color: '#000000', values: data.usd.avg }],
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtInt(value / 10000),
    height: ({ narrow }) => (narrow ? 280 : 340),
    area: true,
    estimated: null,
    ariaLabel: 'نمودار میانگین ماهانهٔ نرخ دلار آزاد در ۶۰ ماه از ژانویه ۲۰۲۲ تا دسامبر ۲۰۲۶؛ واحد هزار تومان',
    tooltipTitle: (index) => `${data.months[index].fa} — هزار تومان`,
    tooltipRows: (index) => {
      const avg = data.usd.avg[index];
      const change = index === 0 ? null : ((avg / data.usd.avg[index - 1]) - 1) * 100;
      const changeRow = change === null
        ? ''
        : `<li><span class="chart-tooltip__plan">نسبت به ماه قبل</span><strong>${change >= 0 ? 'رشد' : 'افت'} ${fmtPct(Math.abs(change))}</strong></li>`;
      return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:#000000" aria-hidden="true"></span>میانگین ماه</span><strong>${fmtInt(avg / 10)} تومان</strong></li>
        <li><span class="chart-tooltip__plan"><span class="series-chip series-chip--hollow" aria-hidden="true"></span>پایان ماه</span><strong>${fmtInt(data.usd.end[index] / 10)} تومان</strong></li>${changeRow}`;
    },
  });

  createDepreciationChart(document.getElementById('dep-chart'), data.depreciation);
})();
