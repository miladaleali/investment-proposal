(function () {
  'use strict';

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
      const maxValue = Math.max(...allValues);
      const tickTarget = narrow ? 4 : 5;
      const step = niceStep(maxValue / tickTarget);
      const yMax = Math.ceil(maxValue / step - 1e-9) * step;
      const tickCount = Math.round(yMax / step);
      const ticks = Array.from({ length: tickCount + 1 }, (_, index) => index * step);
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
      const yOf = (value) => plotBottom - (value / yMax) * plotHeight;

      const grid = ticks.map((tick, index) => {
        const y = yOf(tick);
        const line = index === 0
          ? ''
          : `<line x1="${plotLeft}" y1="${y.toFixed(1)}" x2="${plotRight}" y2="${y.toFixed(1)}" stroke="rgba(0,0,0,.11)" stroke-width="1"/>`;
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

      const estimatedTicks = config.estimated
        ? config.estimated.map((flag, index) => (flag
          ? `<line x1="${xOf(index).toFixed(1)}" y1="${(plotBottom + 1).toFixed(1)}" x2="${xOf(index).toFixed(1)}" y2="${(plotBottom + 6).toFixed(1)}" stroke="rgba(0,0,0,.55)" stroke-width="1"/>`
          : '')).join('')
        : '';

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
        ${estimatedTicks}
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
