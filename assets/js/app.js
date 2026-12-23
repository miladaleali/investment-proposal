(() => {
  'use strict';

  const { PLANS, calculatePlan, coverageAtQuarter } = window.KaissaCalc;

  const PLAN_CLASSES = ['cell--free', 'cell--risky20', 'cell--risky30'];
  const SERIES_COLORS = ['#000000', '#a57a2a', '#a23b2a'];
  const SERIES_SHAPES = ['square', 'diamond', 'triangle'];
  const LEGEND_MARK_CLASSES = ['legend-mark--square', 'legend-mark--diamond', 'legend-mark--triangle'];
  const SHORT_PLAN_NAMES = ['فری‌ریسک', 'ریسکی ۲۰٪', 'ریسکی ۳۰٪'];
  const QUARTERS = [1, 2, 3, 4];
  const QUARTER_LABELS = ['ماه ۳', 'ماه ۶', 'ماه ۹', 'ماه ۱۲'];
  const FIELD_ORDER = ['principal', 'installment', 'fx', 'commissionFree', 'commission20', 'commission30'];
  const COMMISSION_KEYS = ['commissionFree', 'commission20', 'commission30'];

  const form = document.getElementById('investment-form');
  const board = document.getElementById('board');
  const chartCanvas = document.getElementById('growth-chart');
  const summaryPrincipal = document.getElementById('summary-principal');
  const summaryInstallment = document.getElementById('summary-installment');

  const fields = {
    principal: document.getElementById('principal'),
    installment: document.getElementById('installment'),
    fx: document.getElementById('fx'),
    commissionFree: document.getElementById('commission-free'),
    commission20: document.getElementById('commission-20'),
    commission30: document.getElementById('commission-30'),
    growth: document.getElementById('fx-growth'),
  };

  const messages = {
    principal: document.getElementById('principal-msg'),
    installment: document.getElementById('installment-msg'),
    fx: document.getElementById('fx-msg'),
    commissionFree: document.getElementById('commission-free-msg'),
    commission20: document.getElementById('commission-20-msg'),
    commission30: document.getElementById('commission-30-msg'),
    growth: document.getElementById('fx-growth-msg'),
  };

  const state = {
    currency: { principal: 'usd', installment: 'usd' },
    touched: new Set(),
    submitted: false,
  };

  const faMoneyFormat = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });
  const faPercentFormat = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  const inputDecimalFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const inputIntegerFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

  const faAmount = (value, unit) => `${faMoneyFormat.format(value)}\u00a0${unit}`;
  const faPercent = (value) => `${faPercentFormat.format(value)}٪`;

  function normalizeDigits(value) {
    return String(value)
      .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
      .replace(/٫/g, '.')
      .replace(/[٬،,\s]/g, '');
  }

  function parseNumber(value) {
    const clean = normalizeDigits(value);
    if (!/^\d+(\.\d+)?$/.test(clean)) return NaN;
    return Number(clean);
  }

  function toUsd(amount, currency, fx) {
    return currency === 'toman' ? amount / fx : amount;
  }

  function readState() {
    const principalAmount = parseNumber(fields.principal.value);
    const installmentRaw = normalizeDigits(fields.installment.value);
    const installmentAmount = installmentRaw === '' ? 0 : parseNumber(fields.installment.value);
    const fx = parseNumber(fields.fx.value);
    const growthPercent = parseNumber(fields.growth.value);
    const commissions = {
      commissionFree: parseNumber(fields.commissionFree.value),
      commission20: parseNumber(fields.commission20.value),
      commission30: parseNumber(fields.commission30.value),
    };

    const errors = {};

    if (!(principalAmount > 0)) {
      errors.principal = 'مبلغ سرمایه‌گذاری را به‌صورت عددی بزرگ‌تر از صفر وارد کنید.';
    }

    if (installmentRaw !== '' && !(installmentAmount >= 0)) {
      errors.installment = 'مبلغ قسط را به‌صورت عددی معتبر وارد کنید.';
    }

    if (!(fx > 0)) {
      errors.fx = 'نرخ دلار باید عددی بزرگ‌تر از صفر باشد.';
    }

    COMMISSION_KEYS.forEach((key) => {
      const value = commissions[key];
      if (!(value >= 0 && value <= 100)) {
        errors[key] = 'درصد کمیسیون را عددی بین ۰ تا ۱۰۰ وارد کنید.';
      }
    });

    const growthError = growthPercent >= 0 && growthPercent <= 100
      ? ''
      : 'نرخ رشد ماهانه را عددی بین ۰ تا ۱۰۰ وارد کنید.';

    const coreValid = !errors.principal && !errors.fx && !COMMISSION_KEYS.some((key) => errors[key]);

    const principalUsd = fx > 0 && Number.isFinite(principalAmount)
      ? toUsd(principalAmount, state.currency.principal, fx)
      : NaN;

    const installmentUsd = fx > 0 && Number.isFinite(installmentAmount)
      ? toUsd(installmentAmount, state.currency.installment, fx)
      : NaN;

    return {
      principalAmount,
      installmentAmount,
      installmentRaw,
      fx,
      growthPercent,
      growthError,
      commissions,
      errors,
      coreValid,
      installmentValid: !errors.installment,
      principalUsd,
      installmentUsd,
    };
  }

  function setMessage(key, text, isError) {
    const element = messages[key];
    element.textContent = text;
    element.classList.toggle('is-error', Boolean(isError));
    element.hidden = !text;

    if (isError) {
      fields[key].setAttribute('aria-invalid', 'true');
    } else {
      fields[key].removeAttribute('aria-invalid');
    }
  }

  function canShowError(key) {
    return state.submitted || state.touched.has(key);
  }

  function formatEquivalent(amount, currency, fx) {
    if (currency === 'usd') {
      return `معادل ${faAmount(amount * fx, 'تومان')}`;
    }
    return `معادل ${faAmount(amount / fx, 'دلار')}`;
  }

  function updateMessages(data) {
    const { principalAmount, installmentAmount, installmentRaw, fx, errors, growthPercent, growthError } = data;

    if (errors.principal) {
      setMessage(
        'principal',
        canShowError('principal') ? errors.principal : 'مبلغ سرمایه‌گذاری را به دلار یا تومان وارد کنید.',
        canShowError('principal'),
      );
    } else if (fx > 0) {
      setMessage('principal', formatEquivalent(principalAmount, state.currency.principal, fx), false);
    } else {
      setMessage('principal', 'برای نمایش معادل، نرخ دلار را وارد کنید.', false);
    }

    if (errors.installment) {
      setMessage(
        'installment',
        canShowError('installment') ? errors.installment : 'مبلغ قسط را به دلار یا تومان وارد کنید.',
        canShowError('installment'),
      );
    } else if (installmentRaw === '' || installmentAmount === 0) {
      setMessage('installment', 'قسطی ثبت نشده؛ پوشش قسط محاسبه نمی‌شود.', false);
    } else if (fx > 0) {
      setMessage('installment', formatEquivalent(installmentAmount, state.currency.installment, fx), false);
    } else {
      setMessage('installment', 'برای نمایش معادل، نرخ دلار را وارد کنید.', false);
    }

    if (errors.fx && canShowError('fx')) {
      setMessage('fx', errors.fx, true);
    } else {
      setMessage('fx', 'مبنای تبدیل تومان و دلار', false);
    }

    COMMISSION_KEYS.forEach((key) => {
      if (errors[key] && canShowError(key)) {
        setMessage(key, errors[key], true);
      } else {
        setMessage(key, '', false);
      }
    });

    if (growthError) {
      setMessage(
        'growth',
        canShowError('growth') ? growthError : 'نرخ رشد مرکب ماهانه را به‌صورت درصد وارد کنید.',
        canShowError('growth'),
      );
    } else {
      const annualGrowth = (Math.pow(1 + growthPercent / 100, 12) - 1) * 100;
      setMessage('growth', `معادل رشد مرکب سالانه: ${faPercent(annualGrowth)}`, false);
    }
  }

  function updateSummary(data) {
    const { principalUsd, installmentUsd, installmentAmount, errors } = data;

    summaryPrincipal.textContent = Number.isFinite(principalUsd) && principalUsd > 0
      ? faAmount(principalUsd, 'دلار')
      : '—';

    if (errors.installment) {
      summaryInstallment.textContent = '—';
    } else if (installmentAmount > 0) {
      summaryInstallment.textContent = Number.isFinite(installmentUsd)
        ? faAmount(installmentUsd, 'دلار')
        : '—';
    } else {
      summaryInstallment.textContent = 'بدون قسط';
    }
  }

  function placeholderCell(text = 'ورودی‌ها را کامل کنید') {
    return `<span class="value-main">—</span><span class="value-sub">${text}</span>`;
  }

  function updateBoard(data) {
    const { coreValid, principalUsd, installmentUsd, commissions, installmentValid } = data;

    const results = PLANS.map((plan) => {
      const commissionPct = commissions[plan.commissionKey];

      if (!coreValid) {
        return { plan, commissionPct, coveragePct: null };
      }

      return {
        plan,
        commissionPct,
        ...calculatePlan(plan, { principalUsd, installmentUsd, commissionPct }),
      };
    });

    const investmentCell = coreValid && Number.isFinite(principalUsd)
      ? `<span class="value-main">${faAmount(principalUsd, 'دلار')}</span>`
      : placeholderCell();

    const coverageCell = (result) => {
      if (!coreValid) return placeholderCell();
      if (!installmentValid) return placeholderCell('مبلغ قسط معتبر نیست');
      if (!(installmentUsd > 0)) {
        return '<span class="value-main">—</span><span class="value-sub">قسطی ثبت نشده است</span>';
      }

      const width = Math.max(0, Math.min(100, result.coveragePct));
      const quarterlyCommission = result.quarterlyGross - result.quarterlyNet;
      const grossPct = (result.quarterlyGross / principalUsd) * 100;

      return `<span class="value-main">${faPercent(result.coveragePct)}</span>
        <span class="meter" aria-hidden="true"><span class="meter__fill" style="width: ${width.toFixed(1)}%"></span></span>
        <span class="value-sub">
          <span class="sub-line">سود ناخالص: <b>${faAmount(result.quarterlyGross, 'دلار')}</b> (${faPercent(grossPct)})</span>
          <span class="sub-line">کمیسیون: <b>${faAmount(quarterlyCommission, 'دلار')}</b> (${faPercent(result.commissionPct)})</span>
          <span class="sub-line">سود خالص: <b>${faAmount(result.quarterlyNet, 'دلار')}</b></span>
          <span class="sub-line">قسط: <b>${faAmount(installmentUsd, 'دلار')}</b></span>
        </span>`;
    };

    const profitCell = (result) => {
      if (!coreValid) return placeholderCell();

      return `<div class="profit-pair">
          <div class="profit-item"><span class="profit-label">ناخالص</span><strong class="profit-value">${faAmount(result.annualGross, 'دلار')}</strong></div>
          <div class="profit-item"><span class="profit-label">خالص</span><strong class="profit-value">${faAmount(result.annualNet, 'دلار')}</strong></div>
        </div>
        <span class="value-sub"><span class="sub-line">کمیسیون ${faPercent(result.commissionPct)}: <b>${faAmount(result.annualCommission, 'دلار')}</b></span></span>`;
    };

    const collateralCell = (plan) => `<span class="value-main">${faPercent(plan.collateralPct)}</span>
      <span class="value-sub"><span class="sub-line">مبنای محاسبه: اصل سرمایه</span></span>`;

    const contractCell = (plan) => `<a class="download-link" href="${plan.contractHref}" target="_blank" rel="noopener" download>دریافت PDF <span aria-hidden="true">↓</span></a>
      <span class="value-sub">${plan.contractNote}</span>`;

    const row = (index, title, sub, cells) => `
      <div class="board-row" role="row">
        <div class="row-label" role="rowheader">
          <span class="row-index">${index}</span>
          <span class="row-title">${title}</span>
          <span class="row-sub">${sub}</span>
        </div>
        ${cells.map((cell, i) => `<div class="cell ${PLAN_CLASSES[i]}" role="cell">${cell}</div>`).join('')}
      </div>`;

    const head = `
      <div class="board-row board-row--head" role="row">
        <div class="row-label head-label" role="columnheader">
          <span class="row-index">کایسا</span>
          <span class="row-title">مقایسهٔ طرح‌ها</span>
          <span class="row-sub">چشم‌انداز ۱۲ ماهه</span>
        </div>
        ${PLANS.map((plan, i) => `
          <div class="cell ${PLAN_CLASSES[i]} plan-head" role="columnheader">
            <span class="plan-index">${plan.index}</span>
            <h3 class="plan-name">${plan.name}</h3>
            <p class="plan-rate">${plan.rateLabel}</p>
          </div>`).join('')}
      </div>`;

    board.innerHTML = [
      head,
      row('۰۱', 'مبلغ سرمایه‌گذاری', 'معادل دلار', [investmentCell, investmentCell, investmentCell]),
      row('۰۲', 'پوشش قسط هر ۳ ماه', 'سود خالص (پس از کسر کمیسیون) ÷ مبلغ قسط', results.map(coverageCell)),
      row('۰۳', 'سود ساخته‌شده', 'ناخالص و خالص — سالانه', results.map(profitCell)),
      row('۰۴', 'وثیقه', 'درصدی از اصل سرمایه', PLANS.map(collateralCell)),
      row('۰۵', 'پیش‌نویس قرارداد', 'فایل PDF', PLANS.map(contractCell)),
    ].join('');

    return results;
  }

  let chartState = { valid: false, message: '', series: [] };
  let chartGeometry = null;
  let chartSvg = null;
  let chartTooltip = null;
  let chartCrosshair = null;
  let activeQuarter = null;
  let lastChartWidth = 0;

  function buildChartState(data, results) {
    if (!data.coreValid) {
      return { valid: false, message: 'برای مشاهدهٔ نمودار، ورودی‌های بخش سرمایه‌گذاری را کامل کنید.', series: [] };
    }
    if (!data.installmentValid) {
      return { valid: false, message: 'مبلغ قسط هر ۳ ماه را به‌صورت معتبر وارد کنید.', series: [] };
    }
    if (!(data.installmentUsd > 0)) {
      return { valid: false, message: 'برای محاسبهٔ پوشش قسط، مبلغ قسط هر ۳ ماه را وارد کنید.', series: [] };
    }
    if (data.growthError) {
      return { valid: false, message: 'برای رسم نمودار، نرخ رشد ماهانهٔ دلار را عددی بین ۰ تا ۱۰۰ وارد کنید.', series: [] };
    }

    const series = PLANS.map((plan, index) => ({
      id: plan.id,
      name: plan.name,
      color: SERIES_COLORS[index],
      shape: SERIES_SHAPES[index],
      values: QUARTERS.map((quarter) => coverageAtQuarter(results[index].coveragePct, data.growthPercent, quarter)),
    }));

    return { valid: true, message: '', series, growthPercent: data.growthPercent };
  }

  function niceStep(rough) {
    if (!(rough > 0)) return 1;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rough)));
    const fraction = rough / magnitude;
    const niceFraction = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 2.5 ? 2.5 : fraction <= 5 ? 5 : 10;
    return niceFraction * magnitude;
  }

  function markerSvg(shape, x, y, color) {
    const xText = x.toFixed(1);
    const yText = y.toFixed(1);
    const stroke = 'stroke="#f9f9f9" stroke-width="1.6"';

    if (shape === 'diamond') {
      return `<polygon points="${xText},${(y - 6.2).toFixed(1)} ${(x + 6.2).toFixed(1)},${yText} ${xText},${(y + 6.2).toFixed(1)} ${(x - 6.2).toFixed(1)},${yText}" fill="${color}" ${stroke}/>`;
    }
    if (shape === 'triangle') {
      return `<polygon points="${xText},${(y - 6.4).toFixed(1)} ${(x + 6.2).toFixed(1)},${(y + 5).toFixed(1)} ${(x - 6.2).toFixed(1)},${(y + 5).toFixed(1)}" fill="${color}" ${stroke}/>`;
    }
    return `<rect x="${(x - 4.6).toFixed(1)}" y="${(y - 4.6).toFixed(1)}" width="9.2" height="9.2" fill="${color}" ${stroke}/>`;
  }

  function desktopChartHeight() {
    if (window.innerHeight < 700) return 160;
    if (window.innerHeight < 760) return 190;
    if (window.innerHeight < 860) return 220;
    if (window.innerHeight < 1000) return 250;
    return 280;
  }

  function drawChart() {
    if (!chartCanvas) return;

    if (!chartState.valid) {
      chartCanvas.innerHTML = `<div class="chart-empty">${chartState.message}</div>`;
      lastChartWidth = 0;
      chartGeometry = null;
      chartSvg = null;
      chartTooltip = null;
      chartCrosshair = null;
      activeQuarter = null;
      return;
    }

    const width = Math.round(chartCanvas.clientWidth);
    if (width < 10) return;
    lastChartWidth = width;

    const narrow = width < 560;
    const height = window.innerWidth > 980 ? desktopChartHeight() : (narrow ? 290 : 330);
    const series = chartState.series;
    const maxRaw = Math.max(...series.flatMap((item) => item.values));
    const maxValue = Math.max(100, maxRaw);
    const step = niceStep(maxValue / 4);
    const yMax = Math.ceil(maxValue / step - 1e-9) * step;
    const tickCount = Math.round(yMax / step);
    const ticks = Array.from({ length: tickCount + 1 }, (_, index) => index * step);
    const tickLabels = ticks.map((tick) => faPercent(tick));
    const maxTickLength = Math.max(...tickLabels.map((label) => label.length));
    const padLeft = Math.min(112, Math.max(narrow ? 44 : 52, maxTickLength * (narrow ? 6.8 : 7.3) + 14));
    const padRight = narrow ? 20 : 24;
    const padTop = narrow ? 18 : 22;
    const padBottom = narrow ? 32 : 36;
    const plotLeft = padLeft;
    const plotRight = width - padRight;
    const plotTop = padTop;
    const plotBottom = height - padBottom;
    const plotWidth = plotRight - plotLeft;
    const plotHeight = plotBottom - plotTop;
    const xOf = (index) => plotLeft + (index / (QUARTERS.length - 1)) * plotWidth;
    const yOf = (value) => plotBottom - (Math.min(value, yMax) / yMax) * plotHeight;

    const grid = ticks.map((tick, index) => {
      const y = yOf(tick);
      const line = index === 0
        ? ''
        : `<line x1="${plotLeft}" y1="${y.toFixed(1)}" x2="${plotRight}" y2="${y.toFixed(1)}" stroke="rgba(0,0,0,.11)" stroke-width="1"/>`;
      const label = `<text x="${(plotLeft - 8).toFixed(1)}" y="${(y + 3.8).toFixed(1)}" text-anchor="end" font-size="${narrow ? 11 : 12}" fill="rgba(0,0,0,.62)">${tickLabels[index]}</text>`;
      return line + label;
    }).join('');

    const axes = `
      <line x1="${plotLeft}" y1="${plotTop}" x2="${plotLeft}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>
      <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`;

    const hundredY = yOf(100);
    const hundredLine = `<line x1="${plotLeft}" y1="${hundredY.toFixed(1)}" x2="${plotRight}" y2="${hundredY.toFixed(1)}" stroke="#000" stroke-opacity=".4" stroke-width="1" stroke-dasharray="4 5"/>`;

    const xLabels = QUARTER_LABELS.map((label, index) => `
      <text x="${xOf(index).toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="middle" direction="rtl" font-size="${narrow ? 11 : 12}" fill="rgba(0,0,0,.66)">${label}</text>`).join('');

    const lines = series.map((item) => {
      const points = item.values.map((value, index) => `${xOf(index).toFixed(1)},${yOf(value).toFixed(1)}`).join(' ');
      return `<polyline points="${points}" fill="none" stroke="${item.color}" stroke-width="${narrow ? 2.4 : 2.8}" stroke-linejoin="miter" stroke-linecap="butt"/>`;
    }).join('');

    const points = series.map((item) => item.values.map((value, index) => {
      const x = xOf(index);
      const y = yOf(value);
      const label = `${item.name} — ${QUARTER_LABELS[index]}: ${faPercent(value)}`;
      return `<g class="chart-point" data-quarter="${index}" tabindex="0" role="img" aria-label="${label}">${markerSvg(item.shape, x, y, item.color)}</g>`;
    }).join('')).join('');

    const crosshair = '<line class="chart-crosshair" x1="0" y1="0" x2="0" y2="0" stroke="rgba(0,0,0,.35)" stroke-width="1" stroke-dasharray="3 4"/>';

    const tableHead = QUARTER_LABELS.map((label) => `<th scope="col"><span dir="rtl">${label}</span></th>`).join('');
    const tableRows = series.map((item, index) => `
      <tr>
        <th scope="row"><span class="legend-mark ${LEGEND_MARK_CLASSES[index]}" aria-hidden="true"></span><span dir="rtl">${SHORT_PLAN_NAMES[index]}</span></th>
        ${item.values.map((value) => `<td>${faPercent(value)}</td>`).join('')}
      </tr>`).join('');
    const table = `<div class="chart-table-wrap">
      <table class="chart-table">
        <caption class="visually-hidden">سهم پوشش قسط سه طرح در پایان چهار دورهٔ سه‌ماهه</caption>
        <thead><tr><th scope="col">طرح</th>${tableHead}</tr></thead>
        <tbody>${tableRows}</tbody>
      </table>
    </div>`;

    chartCanvas.innerHTML = `<svg class="chart-svg" role="group" aria-label="نمودار پوشش قسط سه طرح در پایان چهار دورهٔ سه‌ماهه با رشد ماهانهٔ ${faPercent(chartState.growthPercent)} دلار" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      ${grid}
      ${axes}
      ${hundredLine}
      ${lines}
      ${crosshair}
      ${points}
      ${xLabels}
    </svg>${table}<div class="chart-tooltip" aria-hidden="true" hidden></div>`;

    chartSvg = chartCanvas.querySelector('svg.chart-svg');
    chartTooltip = chartCanvas.querySelector('.chart-tooltip');
    chartCrosshair = chartCanvas.querySelector('.chart-crosshair');
    activeQuarter = null;
    chartGeometry = {
      width,
      plotTop,
      plotBottom,
      xs: QUARTERS.map((_, index) => xOf(index)),
      series,
    };
  }

  function showChartTooltip(quarter) {
    if (!chartSvg || !chartTooltip || !chartGeometry) return;
    if (activeQuarter === quarter && !chartTooltip.hidden) return;

    activeQuarter = quarter;
    const rows = chartGeometry.series.map((item, index) => `
      <li>
        <span class="chart-tooltip__plan"><span class="legend-mark ${LEGEND_MARK_CLASSES[index]}" aria-hidden="true"></span>${SHORT_PLAN_NAMES[index]}</span>
        <strong>${faPercent(item.values[quarter])}</strong>
      </li>`).join('');

    chartTooltip.innerHTML = `<p class="chart-tooltip__title">پایان ${QUARTER_LABELS[quarter]}</p><ul class="chart-tooltip__list">${rows}</ul>`;
    chartTooltip.hidden = false;

    const svgRect = chartSvg.getBoundingClientRect();
    const canvasRect = chartCanvas.getBoundingClientRect();
    const x = (svgRect.left - canvasRect.left) + chartGeometry.xs[quarter];
    const tooltipWidth = chartTooltip.offsetWidth;
    const preferredLeft = x > canvasRect.width / 2
      ? x - tooltipWidth - 14
      : x + 14;
    const left = Math.min(Math.max(preferredLeft, 4), Math.max(4, canvasRect.width - tooltipWidth - 4));
    chartTooltip.style.left = `${left}px`;
    chartTooltip.style.top = `${(svgRect.top - canvasRect.top) + 8}px`;

    chartSvg.classList.add('is-hovering');
    if (chartCrosshair) {
      const cx = chartGeometry.xs[quarter];
      chartCrosshair.setAttribute('x1', cx);
      chartCrosshair.setAttribute('x2', cx);
      chartCrosshair.setAttribute('y1', chartGeometry.plotTop);
      chartCrosshair.setAttribute('y2', chartGeometry.plotBottom);
    }
    chartSvg.querySelectorAll('.chart-point').forEach((point) => {
      point.classList.toggle('is-active', Number(point.dataset.quarter) === quarter);
    });
  }

  function hideChartTooltip() {
    activeQuarter = null;
    if (chartSvg) chartSvg.classList.remove('is-hovering');
    if (chartTooltip) chartTooltip.hidden = true;
  }

  function handleChartPointer(event) {
    if (!chartSvg || !chartGeometry) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('svg.chart-svg')) {
      hideChartTooltip();
      return;
    }

    const rect = chartSvg.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (y < -4 || y > rect.height + 4) {
      hideChartTooltip();
      return;
    }

    let nearest = 0;
    let nearestDistance = Infinity;
    chartGeometry.xs.forEach((cx, index) => {
      const distance = Math.abs(cx - x);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });
    showChartTooltip(nearest);
  }

  function updateChart(data, results) {
    chartState = buildChartState(data, results);
    drawChart();
  }

  function render() {
    const data = readState();
    updateMessages(data);
    updateSummary(data);
    const results = updateBoard(data);
    updateChart(data, results);
  }

  function syncCurrencyButtons() {
    document.querySelectorAll('.currency-btn').forEach((button) => {
      const active = state.currency[button.dataset.field] === button.dataset.currency;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  Object.keys(fields).forEach((key) => {
    const input = fields[key];

    input.addEventListener('input', render);

    input.addEventListener('blur', () => {
      state.touched.add(key);
      const parsed = parseNumber(input.value);
      if (Number.isFinite(parsed)) {
        input.value = (key === 'fx' ? inputIntegerFormat : inputDecimalFormat).format(parsed);
      }
      render();
    });
  });

  document.querySelectorAll('.currency-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const { field, currency } = button.dataset;
      if (!field || !currency || state.currency[field] === currency) return;

      state.currency[field] = currency;
      syncCurrencyButtons();
      render();
    });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    state.submitted = true;
    const data = readState();
    render();

    const firstError = FIELD_ORDER.find((key) => data.errors[key]);
    if (firstError) {
      fields[firstError].focus();
      return;
    }

    document.getElementById('comparison').scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  });

  function formatAllInputs() {
    Object.keys(fields).forEach((key) => {
      const input = fields[key];
      const parsed = parseNumber(input.value);
      if (Number.isFinite(parsed)) {
        input.value = (key === 'fx' ? inputIntegerFormat : inputDecimalFormat).format(parsed);
      }
    });
  }

  if (chartCanvas) {
    chartCanvas.addEventListener('pointermove', handleChartPointer);
    chartCanvas.addEventListener('pointerdown', handleChartPointer);
    chartCanvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') hideChartTooltip();
    });
    chartCanvas.addEventListener('focusin', (event) => {
      const point = event.target instanceof Element ? event.target.closest('.chart-point') : null;
      if (point) showChartTooltip(Number(point.dataset.quarter));
    });
    chartCanvas.addEventListener('focusout', (event) => {
      const next = event.relatedTarget;
      if (!(next instanceof Element) || !next.closest('.chart-point')) hideChartTooltip();
    });
    document.addEventListener('pointerdown', (event) => {
      if (!(event.target instanceof Node) || !chartCanvas.contains(event.target)) hideChartTooltip();
    });
  }

  let resizeFrame = null;
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = null;
      if (chartState.valid) drawChart();
    });
  });

  if (chartCanvas && 'ResizeObserver' in window) {
    const observer = new ResizeObserver(() => {
      if (Math.round(chartCanvas.clientWidth) !== lastChartWidth) drawChart();
    });
    observer.observe(chartCanvas);
  } else {
    window.addEventListener('resize', drawChart);
  }

  syncCurrencyButtons();
  formatAllInputs();
  render();
})();
