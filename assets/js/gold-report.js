(function () {
  'use strict';

  const data = window.KaissaGoldReportData;
  if (!data) return;

  const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  const faDigits = (value) => String(value).replace(/[0-9]/g, (digit) => FA_DIGITS[Number(digit)]);
  const faInt = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
  const faTwo = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtInt = (value) => faInt.format(value);
  const fmtPct = (value) => `${faTwo.format(value)}٪`;
  const fmtSignedPct = (value) => `${value > 0 ? '+' : value < 0 ? '−' : ''}${faTwo.format(Math.abs(value))}٪`;
  const fmtMult = (value) => `${faTwo.format(value)}×`;

  function escapeHtml(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value).replace(/[&<>"']/g, (char) => entities[char]);
  }

  function niceStep(rough) {
    if (!(rough > 0)) return 1;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
    const fraction = rough / magnitude;
    const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
    return niceFraction * magnitude;
  }

  function createLineChart(canvas, config) {
    if (!canvas) return;

    const series = config.series;
    const count = series[0].values.length;
    let svg = null;
    let tooltip = null;
    let geometry = null;
    let markers = [];
    let activeIndex = null;
    let lastWidth = 0;

    function draw() {
      const width = Math.round(canvas.clientWidth);
      if (width < 10) return;
      lastWidth = width;

      const narrow = width < 560;
      const height = config.height ? config.height({ width, narrow }) : (narrow ? 300 : 380);
      const allValues = series.flatMap((item) => item.values);
      let dataMin = Math.min(...allValues);
      let dataMax = Math.max(...allValues);
      if (config.domain) {
        dataMin = config.domain[0];
        dataMax = config.domain[1];
      } else {
        dataMin = Math.min(0, dataMin);
        dataMax = Math.max(0, dataMax);
      }

      const tickTarget = narrow ? 4 : 5;
      const step = niceStep((dataMax - dataMin) / tickTarget);
      const yMin = Math.floor(dataMin / step + 1e-9) * step;
      const yMax = Math.ceil(dataMax / step - 1e-9) * step;
      const tickCount = Math.round((yMax - yMin) / step);
      const ticks = Array.from({ length: tickCount + 1 }, (_, index) => yMin + index * step);
      const tickLabels = ticks.map(config.yTickFormat);
      const maxTickLength = Math.max(...tickLabels.map((label) => label.length));
      const padLeft = Math.min(narrow ? 78 : 96, Math.max(narrow ? 38 : 46, maxTickLength * (narrow ? 6.2 : 7) + 14));
      const padRight = narrow ? 14 : 18;
      const padTop = narrow ? 16 : 18;
      const padBottom = narrow ? 32 : 36;
      const plotLeft = padLeft;
      const plotRight = width - padRight;
      const plotTop = padTop;
      const plotBottom = height - padBottom;
      const plotWidth = plotRight - plotLeft;
      const plotHeight = plotBottom - plotTop;
      const xOf = (index) => plotLeft + (index / (count - 1)) * plotWidth;
      const yOf = (value) => plotBottom - ((value - yMin) / (yMax - yMin)) * plotHeight;

      const grid = ticks.map((tick, index) => {
        const y = yOf(tick);
        const isZero = Math.abs(tick) < 1e-9 && yMin < 0 && yMax > 0;
        const line = index === 0 && !isZero
          ? ''
          : `<line x1="${plotLeft}" y1="${y.toFixed(1)}" x2="${plotRight}" y2="${y.toFixed(1)}" stroke="rgba(0,0,0,${isZero ? 0.38 : 0.11})" stroke-width="1"/>`;
        const label = `<text x="${(plotLeft - 8).toFixed(1)}" y="${(y + 3.8).toFixed(1)}" text-anchor="end" font-size="${narrow ? 10.5 : 11.5}" fill="rgba(0,0,0,.62)">${tickLabels[index]}</text>`;
        return line + label;
      }).join('');

      const xTicks = config.xTicks.filter((index) => index >= 0 && index < count);
      const verticalGrid = xTicks.slice(1).map((index) => `
        <line x1="${xOf(index).toFixed(1)}" y1="${plotTop}" x2="${xOf(index).toFixed(1)}" y2="${plotBottom}" stroke="rgba(0,0,0,.06)" stroke-width="1"/>`).join('');
      const xLabels = xTicks.map((index) => {
        const anchor = index === 0 ? 'start' : (index === count - 1 ? 'end' : 'middle');
        return `<text x="${xOf(index).toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="${anchor}" font-size="${narrow ? 10.5 : 11.5}" fill="rgba(0,0,0,.66)">${config.xTickLabel(index)}</text>`;
      }).join('');

      const axes = `
        <line x1="${plotLeft}" y1="${plotTop}" x2="${plotLeft}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>
        <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`;

      const areaMarkup = config.area
        ? `<polygon points="${plotLeft},${plotBottom} ${series[0].values.map((value, index) => `${xOf(index).toFixed(1)},${yOf(value).toFixed(1)}`).join(' ')} ${plotRight},${plotBottom}" fill="rgba(0,0,0,.055)"/>`
        : '';

      const lines = series.map((item) => {
        const points = item.values.map((value, index) => `${xOf(index).toFixed(1)},${yOf(value).toFixed(1)}`).join(' ');
        return `<polyline points="${points}" fill="none" stroke="${item.color}" stroke-width="${narrow ? 2.1 : 2.5}" stroke-linejoin="miter" stroke-linecap="butt"/>`;
      }).join('');

      const markersMarkup = series.map((item) => `<circle class="lc-marker" cx="0" cy="0" r="${narrow ? 4.2 : 4.8}" fill="${item.color}" stroke="#f9f9f9" stroke-width="1.6" opacity="0"/>`).join('');
      const crosshair = '<line class="chart-crosshair" x1="0" y1="0" x2="0" y2="0" stroke="rgba(0,0,0,.35)" stroke-width="1" stroke-dasharray="3 4"/>';

      canvas.innerHTML = `<svg class="chart-svg" tabindex="0" role="img" aria-label="${escapeHtml(config.ariaLabel)}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        ${grid}
        ${verticalGrid}
        ${areaMarkup}
        ${axes}
        ${lines}
        ${crosshair}
        ${markersMarkup}
        ${xLabels}
      </svg><div class="chart-tooltip" aria-hidden="true" hidden></div>`;

      svg = canvas.querySelector('svg.chart-svg');
      tooltip = canvas.querySelector('.chart-tooltip');
      markers = Array.from(canvas.querySelectorAll('.lc-marker'));
      activeIndex = null;
      geometry = {
        width,
        plotTop,
        plotBottom,
        xs: Array.from({ length: count }, (_, index) => xOf(index)),
        ys: series.map((item) => item.values.map((value) => yOf(value))),
        crosshair: canvas.querySelector('.chart-crosshair'),
      };
    }

    function showTooltip(index) {
      if (!svg || !tooltip || !geometry) return;
      if (activeIndex === index && !tooltip.hidden) return;

      activeIndex = index;
      tooltip.innerHTML = `<p class="chart-tooltip__title">${config.tooltipTitle(index)}</p><ul class="chart-tooltip__list">${config.tooltipRows(index)}</ul>`;
      tooltip.hidden = false;

      const svgRect = svg.getBoundingClientRect();
      const canvasRect = canvas.getBoundingClientRect();
      const x = (svgRect.left - canvasRect.left) + geometry.xs[index];
      const tooltipWidth = tooltip.offsetWidth;
      const preferredLeft = x > canvasRect.width / 2
        ? x - tooltipWidth - 14
        : x + 14;
      const left = Math.min(Math.max(preferredLeft, 4), Math.max(4, canvasRect.width - tooltipWidth - 4));
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${(svgRect.top - canvasRect.top) + 8}px`;

      svg.classList.add('is-hovering');
      if (geometry.crosshair) {
        const cx = geometry.xs[index].toFixed(1);
        geometry.crosshair.setAttribute('x1', cx);
        geometry.crosshair.setAttribute('x2', cx);
        geometry.crosshair.setAttribute('y1', geometry.plotTop);
        geometry.crosshair.setAttribute('y2', geometry.plotBottom);
      }
      markers.forEach((marker, seriesIndex) => {
        marker.setAttribute('cx', geometry.xs[index].toFixed(1));
        marker.setAttribute('cy', geometry.ys[seriesIndex][index].toFixed(1));
        marker.style.opacity = '1';
      });
    }

    function hideTooltip() {
      activeIndex = null;
      if (svg) svg.classList.remove('is-hovering');
      if (tooltip) tooltip.hidden = true;
      markers.forEach((marker) => {
        marker.style.opacity = '0';
      });
    }

    function indexAt(clientX) {
      const rect = svg.getBoundingClientRect();
      const scale = geometry.width / (rect.width || 1);
      const x = (clientX - rect.left) * scale;
      let nearest = 0;
      let nearestDistance = Infinity;
      geometry.xs.forEach((cx, index) => {
        const distance = Math.abs(cx - x);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearest = index;
        }
      });
      return nearest;
    }

    function handlePointer(event) {
      if (!svg || !geometry) return;
      if (!(event.target instanceof Element) || !svg.contains(event.target)) {
        hideTooltip();
        return;
      }
      showTooltip(indexAt(event.clientX));
    }

    canvas.addEventListener('pointermove', handlePointer);
    canvas.addEventListener('pointerdown', handlePointer);
    canvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') hideTooltip();
    });
    canvas.addEventListener('keydown', (event) => {
      if (!geometry) return;
      const max = count - 1;
      let next;
      if (event.key === 'Escape') {
        hideTooltip();
        return;
      }
      if (event.key === 'ArrowLeft') {
        next = activeIndex === null ? max : Math.max(0, activeIndex - 1);
      } else if (event.key === 'ArrowRight') {
        next = activeIndex === null ? 0 : Math.min(max, activeIndex + 1);
      } else if (event.key === 'Home') {
        next = 0;
      } else if (event.key === 'End') {
        next = max;
      } else {
        return;
      }
      event.preventDefault();
      showTooltip(next);
    });
    canvas.addEventListener('focusin', (event) => {
      if (event.target === svg && activeIndex === null) showTooltip(count - 1);
    });
    canvas.addEventListener('focusout', (event) => {
      const next = event.relatedTarget;
      if (!(next instanceof Element) || next !== svg) hideTooltip();
    });
    document.addEventListener('pointerdown', (event) => {
      if (!(event.target instanceof Node) || !canvas.contains(event.target)) hideTooltip();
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

  function createForecastChart(canvas, rows) {
    if (!canvas) return;

    const min = 3900;
    const max = 5400;
    let lastWidth = 0;

    function draw() {
      const width = Math.round(canvas.clientWidth);
      if (width < 10) return;
      lastWidth = width;

      const narrow = width < 620;
      const ticks = narrow ? [4000, 4500, 5000] : [4000, 4250, 4500, 4750, 5000, 5250];
      const rowH = narrow ? 42 : 38;
      const padTop = narrow ? 24 : 28;
      const padBottom = narrow ? 26 : 30;
      const padLeft = narrow ? 14 : 22;
      const padRight = narrow ? 146 : 200;
      const plotLeft = padLeft;
      const plotRight = width - padRight;
      const plotTop = padTop;
      const plotBottom = plotTop + rows.length * rowH;
      const height = plotBottom + padBottom;
      const plotWidth = plotRight - plotLeft;
      const xOf = (value) => plotLeft + ((value - min) / (max - min)) * plotWidth;

      const grid = ticks.map((tick) => {
        const x = xOf(tick);
        return `<line x1="${x.toFixed(1)}" y1="${plotTop}" x2="${x.toFixed(1)}" y2="${plotBottom}" stroke="rgba(0,0,0,${tick === 4500 ? 0.22 : 0.08})" stroke-width="1"/>
          <text x="${x.toFixed(1)}" y="${(plotBottom + 17).toFixed(1)}" text-anchor="middle" font-size="${narrow ? 9.5 : 10.5}" fill="rgba(0,0,0,.62)">${fmtInt(tick)}</text>`;
      }).join('');

      const rowsMarkup = rows.map((row, index) => {
        const y = plotTop + index * rowH + rowH / 2;
        const baseline = `<line x1="${plotLeft}" y1="${y.toFixed(1)}" x2="${plotRight}" y2="${y.toFixed(1)}" stroke="rgba(0,0,0,.12)" stroke-width="1"/>`;
        const range = row.range
          ? `<line x1="${xOf(row.range[0]).toFixed(1)}" y1="${y.toFixed(1)}" x2="${xOf(row.range[1]).toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(0,0,0,.26)" stroke-width="6"/>`
          : '';
        const avg = row.avg != null
          ? `<rect x="${(xOf(row.avg) - 4.5).toFixed(1)}" y="${(y - 4.5).toFixed(1)}" width="9" height="9" fill="#000000" stroke="#f9f9f9" stroke-width="1.2"/>`
          : '';
        const target = row.target != null
          ? `<polygon points="${xOf(row.target).toFixed(1)},${(y - 6).toFixed(1)} ${(xOf(row.target) + 6).toFixed(1)},${y.toFixed(1)} ${xOf(row.target).toFixed(1)},${(y + 6).toFixed(1)} ${(xOf(row.target) - 6).toFixed(1)},${y.toFixed(1)}" fill="#a23b2a" stroke="#f9f9f9" stroke-width="1.2"/>`
          : '';
        const parts = [];
        if (row.avg != null) parts.push(`${row.avgLabel || 'میانگین'} ${fmtInt(row.avg)}`);
        if (row.target != null) parts.push(`${row.targetLabel || 'هدف'} ${fmtInt(row.target)}`);
        if (row.range) parts.push(`بازه ${fmtInt(row.range[0])}–${fmtInt(row.range[1])}`);
        const labelX = width - (narrow ? 6 : 10);
        const label = `<text x="${labelX}" y="${(y - 1.5).toFixed(1)}" text-anchor="end" font-size="${narrow ? 10 : 11}" font-weight="700" fill="#000000">${escapeHtml(row.name)}</text>
          <text x="${labelX}" y="${(y + 11).toFixed(1)}" text-anchor="end" font-size="${narrow ? 8.6 : 9.4}" fill="rgba(0,0,0,.62)">${escapeHtml(parts.join(' · '))}</text>`;
        return baseline + range + avg + target + label;
      }).join('');

      const axes = `<line x1="${plotLeft}" y1="${plotTop}" x2="${plotLeft}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>
        <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`;

      canvas.innerHTML = `<svg class="chart-svg" role="img" aria-label="${escapeHtml('نمودار پیش‌بینی بانک‌ها برای قیمت طلا در ۲۰۲۷؛ مربع میانگین سال، لوزی هدف پایان یا فصل و خط بازهٔ HSBC')}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
        ${grid}
        ${axes}
        ${rowsMarkup}
      </svg>`;
    }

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
  const yearTickLabel = (index) => faDigits(data.months[index].j.slice(0, 4));

  createLineChart(document.getElementById('gold-chart'), {
    series: [{ name: 'میانگین ماه', color: '#000000', values: data.iran.map((value) => value / 1e6) }],
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtInt(value),
    height: ({ narrow }) => (narrow ? 300 : 390),
    area: true,
    ariaLabel: 'نمودار میانگین ماهانهٔ قیمت طلای ۱۸ عیار ایران از دی ۱۴۰۰ تا آذر ۱۴۰۵؛ واحد میلیون تومان بر گرم',
    tooltipTitle: (index) => `${data.months[index].fa} — میلیون تومان/گرم`,
    tooltipRows: (index) => {
      const change = index === 0 ? null : ((data.iran[index] / data.iran[index - 1]) - 1) * 100;
      const changeRow = change === null
        ? ''
        : `<li><span class="chart-tooltip__plan">نسبت به ماه قبل</span><strong>${change >= 0 ? 'رشد' : 'افت'} ${fmtPct(Math.abs(change))}</strong></li>`;
      return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:#000000" aria-hidden="true"></span>میانگین ماه</span><strong>${fmtInt(data.iran[index])} تومان</strong></li>
        <li><span class="chart-tooltip__plan"><span class="series-chip series-chip--hollow" aria-hidden="true"></span>پایان ماه</span><strong>${fmtInt(data.iranEnd[index])} تومان</strong></li>
        <li><span class="chart-tooltip__plan">بیشینهٔ داخل‌روز</span><strong>${fmtInt(data.iranHigh[index])} تومان</strong></li>
        <li><span class="chart-tooltip__plan">کمینهٔ داخل‌روز</span><strong>${fmtInt(data.iranLow[index])} تومان</strong></li>${changeRow}`;
    },
  });

  const indexed = (values) => values.map((value) => (value / values[0]) * 100);
  const indexSeries = [
    { name: 'طلای ۱۸ عیار ایران', color: '#000000', values: indexed(data.iran) },
    { name: 'طلای جهانی (دلار/گرم)', color: '#a57a2a', values: indexed(data.globalUsdG) },
    { name: 'دلار آزاد', color: '#a23b2a', values: indexed(data.usd) },
  ];

  createLineChart(document.getElementById('index-chart'), {
    series: indexSeries,
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtInt(value),
    height: ({ narrow }) => {
      if (window.innerHeight <= 820) return narrow ? 200 : 215;
      if (window.innerHeight <= 850) return narrow ? 225 : 245;
      return narrow ? 240 : 250;
    },
    ariaLabel: 'نمودار رشد تجمعی طلای ۱۸ عیار ایران، طلای جهانی و دلار آزاد از دی ۱۴۰۰ تا آذر ۱۴۰۵ با پایهٔ ۱۰۰',
    tooltipTitle: (index) => `${data.months[index].fa} — شاخص رشد (پایه ۱۰۰)`,
    tooltipRows: (index) => indexSeries.map((item) => `
      <li>
        <span class="chart-tooltip__plan"><span class="series-chip" style="background:${item.color}" aria-hidden="true"></span>${item.name}</span>
        <strong dir="ltr">${fmtMult(item.values[index] / 100)}</strong>
      </li>`).join(''),
  });

  createLineChart(document.getElementById('premium-chart'), {
    series: [{ name: 'حباب', color: '#a23b2a', values: data.premium }],
    xTicks: yearTickIndexes,
    xTickLabel: yearTickLabel,
    yTickFormat: (value) => fmtSignedPct(value),
    height: ({ narrow }) => (narrow ? 280 : 330),
    ariaLabel: 'نمودار درصد حباب یا تخفیف قیمت طلای ۱۸ عیار ایران نسبت به برابری وارداتی در ۶۰ ماه',
    tooltipTitle: (index) => `${data.months[index].fa} — حباب نسبت به برابری وارداتی`,
    tooltipRows: (index) => {
      const premium = data.premium[index];
      const direction = premium >= 0 ? 'حباب' : 'تخفیف';
      return `<li><span class="chart-tooltip__plan"><span class="series-chip" style="background:#a23b2a" aria-hidden="true"></span>${direction}</span><strong dir="ltr">${fmtSignedPct(premium)}</strong></li>
        <li><span class="chart-tooltip__plan">طلای ۱۸ عیار ایران</span><strong>${fmtInt(data.iran[index])} تومان</strong></li>
        <li><span class="chart-tooltip__plan">برابری وارداتی</span><strong>${fmtInt(data.parity[index])} تومان</strong></li>`;
    },
  });

  createForecastChart(document.getElementById('forecast-chart'), [
    { name: 'UBS', avg: 4600, target: 5000 },
    { name: 'Société Générale', avg: 4625, target: 5000 },
    { name: 'TD Securities', target: 5000, targetLabel: 'میانگین Q4' },
    { name: 'Morgan Stanley', avg: 4375, target: 5250 },
    { name: 'HSBC', avg: 4825, range: [4300, 5300] },
    { name: 'Goldman Sachs', target: 4650 },
    { name: 'Bank of America', avg: 4438 },
    { name: 'Citi', avg: 4275 },
    { name: 'World Bank', avg: 4250 },
    { name: 'ING', avg: 4200 },
    { name: 'J.P. Morgan', avg: 4100 },
    { name: 'Commerzbank', target: 4100 },
    { name: 'نظرسنجی رویترز', avg: 4650, avgLabel: 'میانه' },
  ]);
})();
