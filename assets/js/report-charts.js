(function (root) {
  'use strict';

  function isFiniteValue(value) {
    return typeof value === 'number' && Number.isFinite(value);
  }

  function escapeHtml(value) {
    const entities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(value).replace(/[&<>"']/g, (char) => entities[char]);
  }

  function segmentsOf(values) {
    const segments = [];
    let current = [];
    values.forEach((value, index) => {
      if (isFiniteValue(value)) {
        current.push([index, value]);
      } else if (current.length) {
        segments.push(current);
        current = [];
      }
    });
    if (current.length) segments.push(current);
    return segments;
  }

  function niceStep(rough) {
    if (!(rough > 0)) return 1;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
    const fraction = rough / magnitude;
    const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
    return niceFraction * magnitude;
  }

  function logTicks(minValue, maxValue, target = 5) {
    if (!(minValue > 0) || !(maxValue >= minValue)) return [];
    const candidates = [];
    const startExp = Math.floor(Math.log10(minValue)) - 1;
    const endExp = Math.ceil(Math.log10(maxValue)) + 1;
    for (let exp = startExp; exp <= endExp; exp += 1) {
      [1, 2, 5].forEach((multiplier) => {
        const value = Number((multiplier * Math.pow(10, exp)).toPrecision(12));
        if (value >= minValue && value <= maxValue) candidates.push(value);
      });
    }
    if (candidates.length <= target + 1) return candidates;
    const picked = [];
    const last = candidates.length - 1;
    for (let index = 0; index < target; index += 1) {
      const candidate = candidates[Math.round((index * last) / Math.max(1, target - 1))];
      if (!picked.includes(candidate)) picked.push(candidate);
    }
    return picked;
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
      const allValues = series.flatMap((item) => item.values).filter(isFiniteValue);
      const logScale = config.scale === 'log' && allValues.length > 0 && allValues.every((value) => value > 0);
      const tickTarget = narrow ? 4 : 5;
      let yMin;
      let yMax;
      let ticks;
      let scaleValue = (value) => value;

      if (logScale) {
        const dataMin = Math.min(...allValues);
        const dataMax = Math.max(...allValues);
        const logMin = Math.log10(dataMin) - 0.05;
        const logMax = Math.log10(dataMax) + 0.05;
        yMin = logMin;
        yMax = logMax;
        scaleValue = (value) => Math.log10(value);
        ticks = logTicks(Math.pow(10, logMin), Math.pow(10, logMax), 5);
      } else {
        const maxValue = Math.max(...allValues);
        const minValue = Math.min(0, ...allValues);
        const step = niceStep((maxValue - minValue) / tickTarget);
        yMax = Math.ceil(maxValue / step - 1e-9) * step;
        yMin = minValue < 0 ? Math.floor(minValue / step + 1e-9) * step : 0;
        const tickCount = Math.round((yMax - yMin) / step);
        ticks = Array.from({ length: tickCount + 1 }, (_, index) => Number((yMin + index * step).toPrecision(12)));
      }

      const tickLabels = ticks.map(config.yTickFormat);
      const maxTickLength = Math.max(...tickLabels.map((label) => String(label).length));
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
      const yOf = (value) => plotBottom - ((scaleValue(value) - yMin) / (yMax - yMin)) * plotHeight;

      const grid = ticks.map((tick, index) => {
        const y = yOf(tick);
        const line = !logScale && index === 0
          ? ''
          : `<line x1="${plotLeft}" y1="${y.toFixed(1)}" x2="${plotRight}" y2="${y.toFixed(1)}" stroke="rgba(0,0,0,.11)" stroke-width="1"/>`;
        const label = `<text x="${(plotLeft - 8).toFixed(1)}" y="${(y + 3.8).toFixed(1)}" text-anchor="end" font-size="${narrow ? 10.5 : 11.5}" fill="rgba(0,0,0,.62)">${tickLabels[index]}</text>`;
        return line + label;
      }).join('') + (yMin < 0
        ? `<line x1="${plotLeft}" y1="${yOf(0).toFixed(1)}" x2="${plotRight}" y2="${yOf(0).toFixed(1)}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`
        : '');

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

      const baselineY = logScale ? 0 : yOf(yMin < 0 ? 0 : yMin);
      const areaMarkup = config.area && !logScale
        ? segmentsOf(series[0].values).map((segment) => {
            const points = segment.map(([index, value]) => `${xOf(index).toFixed(1)},${yOf(value).toFixed(1)}`).join(' ');
            const startX = xOf(segment[0][0]).toFixed(1);
            const endX = xOf(segment[segment.length - 1][0]).toFixed(1);
            return `<polygon points="${startX},${baselineY.toFixed(1)} ${points} ${endX},${baselineY.toFixed(1)}" fill="rgba(0,0,0,.055)"/>`;
          }).join('')
        : '';

      const lines = series.map((item) => segmentsOf(item.values).map((segment) => {
        const points = segment.map(([index, value]) => `${xOf(index).toFixed(1)},${yOf(value).toFixed(1)}`).join(' ');
        if (segment.length === 1) {
          const [index, value] = segment[0];
          return `<circle cx="${xOf(index).toFixed(1)}" cy="${yOf(value).toFixed(1)}" r="${narrow ? 2.2 : 2.6}" fill="${item.color}"/>`;
        }
        return `<polyline points="${points}" fill="none" stroke="${item.color}" stroke-width="${narrow ? 2.1 : 2.5}" stroke-linejoin="miter" stroke-linecap="butt"/>`;
      }).join('')).join('');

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
        ys: series.map((item) => item.values.map((value) => (isFiniteValue(value) ? yOf(value) : null))),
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
        const cy = geometry.ys[seriesIndex][index];
        if (cy === null) {
          marker.style.opacity = '0';
          return;
        }
        marker.setAttribute('cx', geometry.xs[index].toFixed(1));
        marker.setAttribute('cy', cy.toFixed(1));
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

  root.KaissaReportCharts = { createLineChart: createLineChart, logTicks: logTicks };
})(typeof self !== 'undefined' ? self : globalThis);
