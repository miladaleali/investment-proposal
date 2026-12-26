(() => {
  'use strict';

  const { PLANS, calculatePlan, coverageAtQuarter, usdHistorySummary } = window.KaissaCalc;
  const USD_HISTORY = Array.isArray(window.KaissaUsdHistory) ? window.KaissaUsdHistory : [];

  const PLAN_CLASSES = ['cell--free', 'cell--risky20', 'cell--risky30'];
  const SERIES_COLORS = ['#000000', '#a57a2a', '#a23b2a'];
  const SERIES_SHAPES = ['square', 'diamond', 'triangle'];
  const LEGEND_MARK_CLASSES = ['legend-mark--square', 'legend-mark--diamond', 'legend-mark--triangle'];
  const SHORT_PLAN_NAMES = ['فری‌ریسک', 'ریسکی ۲۰٪', 'ریسکی ۳۰٪'];
  const QUARTERS = [1, 2, 3, 4];
  const QUARTER_LABELS = ['ماه ۳', 'ماه ۶', 'ماه ۹', 'ماه ۱۲'];
  const FIELD_ORDER = ['principal', 'installment', 'fx', 'commissionFree', 'commission20', 'commission30'];
  const COMMISSION_KEYS = ['commissionFree', 'commission20', 'commission30'];
  const INQUIRY_PEOPLE = [
    { name: 'سعید صفری', nationalId: '۰۳۱۱۰۲۷۹۳۸' },
    { name: 'رضا صفری', nationalId: '۰۴۵۲۸۰۶۱۸۶' },
  ];

  const form = document.getElementById('investment-form');
  const board = document.getElementById('board');
  const chartCanvas = document.getElementById('growth-chart');
  const historyCanvas = document.getElementById('history-chart');
  const summaryInstallment = document.getElementById('summary-installment');
  const inputsSection = document.getElementById('inputs');
  const inputsFold = document.getElementById('inputs-fold');
  const principalSliders = [
    { input: document.getElementById('principal-slider'), output: document.getElementById('principal-slider-value') },
    { input: document.getElementById('principal-slider-growth'), output: document.getElementById('principal-slider-value-growth') },
  ].filter((slider) => slider.input && slider.output);
  const fxGrowthValue = document.getElementById('fx-growth-value');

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
  let coverageDetailsOpen = false;
  let inquiryDetailsOpen = false;

  const faMoneyFormat = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });
  const faPercentFormat = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 });
  const faPercentOneFormat = new Intl.NumberFormat('fa-IR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const inputDecimalFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  const inputIntegerFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

  const faAmount = (value, unit) => `${faMoneyFormat.format(value)}\u00a0${unit}`;
  const faPercent = (value) => `${faPercentFormat.format(value)}٪`;
  const faPercentOne = (value) => `${faPercentOneFormat.format(value)}٪`;

  const JALALI_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];

  function toPersianDigits(value) {
    return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
  }

  function formatJalaliMonth(value) {
    const [year, month] = String(value).split('-').map(Number);
    return `${JALALI_MONTHS[month - 1]} ${toPersianDigits(year)}`;
  }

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

    const growthError = growthPercent >= 0 && growthPercent <= 20
      ? ''
      : 'نرخ رشد ماهانه را عددی بین ۰ تا ۲۰ وارد کنید.';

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
        canShowError('growth') ? growthError : 'نرخ رشد مرکب ماهانه را بین ۰ تا ۲۰ درصد تنظیم کنید.',
        canShowError('growth'),
      );
    } else {
      const annualGrowth = (Math.pow(1 + growthPercent / 100, 12) - 1) * 100;
      setMessage('growth', `معادل رشد مرکب سالانه: ${faPercent(annualGrowth)}`, false);
    }
  }

  function updateSummary(data) {
    const { installmentUsd, installmentAmount, errors } = data;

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

  function updatePrincipalSlider(data) {
    if (!principalSliders.length) return;

    const usd = data.principalUsd;
    const valid = Number.isFinite(usd) && usd > 0;

    principalSliders.forEach(({ input, output }) => {
      if (!valid) {
        output.textContent = '—';
        input.removeAttribute('aria-valuetext');
        return;
      }

      const min = Number(input.min);
      const max = Number(input.max);
      const clamped = Math.min(max, Math.max(min, usd));
      input.value = String(clamped);
      input.style.setProperty('--range-progress', `${(((clamped - min) / (max - min)) * 100).toFixed(2)}%`);
      output.textContent = faAmount(usd, 'دلار');
      input.setAttribute('aria-valuetext', faAmount(usd, 'دلار'));
    });
  }

  function updateGrowthSlider(data) {
    const slider = fields.growth;
    if (!slider || slider.type !== 'range') return;

    const min = Number(slider.min);
    const max = Number(slider.max);
    const value = data.growthPercent;

    if (!Number.isFinite(value)) {
      if (fxGrowthValue) fxGrowthValue.textContent = '—';
      slider.removeAttribute('aria-valuetext');
      return;
    }

    const clamped = Math.min(max, Math.max(min, value));
    slider.style.setProperty('--range-progress', `${(((clamped - min) / (max - min)) * 100).toFixed(2)}%`);
    const label = faPercent(value);
    if (fxGrowthValue) fxGrowthValue.textContent = label;
    slider.setAttribute('aria-valuetext', label);
  }

  function applyPrincipalFromSlider(slider) {
    if (!slider) return;

    const usd = parseNumber(slider.value);
    if (!(usd > 0)) return;

    const fx = parseNumber(fields.fx.value);
    if (state.currency.principal === 'toman' && fx > 0) {
      fields.principal.value = inputDecimalFormat.format(usd * fx);
    } else {
      if (state.currency.principal === 'toman') {
        state.currency.principal = 'usd';
        syncCurrencyButtons();
      }
      fields.principal.value = inputDecimalFormat.format(usd);
    }

    render();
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

    const hasCoverageDetails = coreValid && installmentValid && installmentUsd > 0;

    const coverageMetric = (result, index) => {
      let content;
      if (!coreValid) {
        content = placeholderCell();
      } else if (!installmentValid) {
        content = placeholderCell('مبلغ قسط معتبر نیست');
      } else if (!(installmentUsd > 0)) {
        content = '<span class="value-main">—</span><span class="value-sub">قسطی ثبت نشده است</span>';
      } else {
        const width = Math.max(0, Math.min(100, result.coveragePct));
        content = `<span class="value-main">${faPercent(result.coveragePct)}</span>
          <span class="meter" aria-hidden="true"><span class="meter__fill" style="width: ${width.toFixed(1)}%"></span></span>`;
      }

      return `<div class="cell coverage-metric ${PLAN_CLASSES[index]}" role="cell">${content}</div>`;
    };

    const coverageDetail = (result, index) => {
      const quarterlyCommission = result.quarterlyGross - result.quarterlyNet;
      const grossPct = (result.quarterlyGross / principalUsd) * 100;

      return `<div class="cell coverage-detail ${PLAN_CLASSES[index]}" role="cell">
        <span class="value-sub">
          <span class="sub-line">سود ناخالص: <b>${faAmount(result.quarterlyGross, 'دلار')}</b> (${faPercent(grossPct)})</span>
          <span class="sub-line">کمیسیون: <b>${faAmount(quarterlyCommission, 'دلار')}</b> (${faPercent(result.commissionPct)})</span>
          <span class="sub-line">سود خالص: <b>${faAmount(result.quarterlyNet, 'دلار')}</b></span>
          <span class="sub-line">قسط: <b>${faAmount(installmentUsd, 'دلار')}</b></span>
        </span>
      </div>`;
    };

    const coverageToggle = hasCoverageDetails ? `
      <div class="coverage-detail-band${coverageDetailsOpen ? ' is-open' : ''}" id="coverage-details-band" aria-hidden="${!coverageDetailsOpen}">
        <div class="coverage-detail-band__inner">
          <div class="coverage-details__grid">${results.map(coverageDetail).join('')}</div>
        </div>
      </div>
      <div class="coverage-toggle-row">
        <button type="button" class="coverage-chevron" aria-expanded="${coverageDetailsOpen}" aria-controls="coverage-details-band" aria-label="${coverageDetailsOpen ? 'بستن جزئیات پوشش قسط' : 'نمایش جزئیات پوشش قسط'}">
          <svg class="coverage-chevron__icon" viewBox="0 0 12 8" width="12" height="8" aria-hidden="true" focusable="false">
            <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="miter"/>
          </svg>
        </button>
      </div>` : '';

    const coverageRow = `
      <div class="board-row board-row--coverage" role="row">
        <div class="row-label" role="rowheader">
          <span class="row-index">۰۱</span>
          <span class="row-title">پوشش قسط هر ۳ ماه</span>
          <span class="row-sub">سود خالص (پس از کسر کمیسیون) ÷ مبلغ قسط</span>
        </div>
        <div class="coverage-panel" role="none">
          <div class="coverage-metrics">${results.map(coverageMetric).join('')}</div>
          ${coverageToggle}
        </div>
      </div>`;

    const profitCell = (result) => {
      if (!coreValid) return placeholderCell();

      return `<div class="profit-pair">
          <div class="profit-item"><span class="profit-label">ناخالص</span><strong class="profit-value">${faAmount(result.annualGross, 'دلار')}</strong></div>
          <div class="profit-item"><span class="profit-label">خالص</span><strong class="profit-value">${faAmount(result.annualNet, 'دلار')}</strong></div>
        </div>`;
    };

    const collateralCell = (plan) => `<span class="value-main">${faPercent(plan.collateralPct)}</span>`;

    const contractCell = (plan) => `<a class="download-link" href="${plan.contractHref}" target="_blank" rel="noopener" download>دریافت PDF <span aria-hidden="true">↓</span></a>`;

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

    const inquiryBand = `
      <div class="inquiry-detail-band${inquiryDetailsOpen ? ' is-open' : ''}" id="inquiry-details-band" aria-hidden="${!inquiryDetailsOpen}">
        <div class="inquiry-detail-band__inner">
          <dl class="inquiry-list">
            ${INQUIRY_PEOPLE.map((person) => `
              <div class="inquiry-item">
                <dt>${person.name}</dt>
                <dd dir="ltr">${person.nationalId}</dd>
              </div>`).join('')}
          </dl>
        </div>
      </div>`;

    const collateralBlock = `
      <div class="collateral-block">
        <div class="board-row board-row--collateral" role="row">
          <div class="row-label" role="rowheader">
            <span class="row-index">۰۳</span>
            <span class="row-title">وثیقه</span>
            <span class="row-sub row-subline">
              <span>درصدی از اصل سرمایه</span>
              <button type="button" class="inquiry-trigger" aria-expanded="${inquiryDetailsOpen}" aria-controls="inquiry-details-band" aria-label="${inquiryDetailsOpen ? 'بستن کد ملی جهت استعلام' : 'نمایش کد ملی جهت استعلام'}">
                <span class="inquiry-trigger__text">کد ملی جهت استعلام</span>
                <svg class="inquiry-trigger__icon" viewBox="0 0 12 8" width="10" height="7" aria-hidden="true" focusable="false">
                  <path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square" stroke-linejoin="miter"/>
                </svg>
              </button>
            </span>
          </div>
          <div class="collateral-panel" role="none">
            ${inquiryBand}
            <div class="collateral-metrics">
              ${PLANS.map((plan, i) => `<div class="cell collateral-metric ${PLAN_CLASSES[i]}" role="cell">${collateralCell(plan)}</div>`).join('')}
            </div>
          </div>
        </div>
      </div>`;

    board.innerHTML = [
      head,
      coverageRow,
      row('۰۲', 'سود ساخته‌شده', 'ناخالص و خالص — سالانه', results.map(profitCell)),
      collateralBlock,
      row('۰۴', 'پیش‌نویس قرارداد', 'فایل PDF', PLANS.map(contractCell)),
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
      return { valid: false, message: 'برای رسم نمودار، نرخ رشد ماهانهٔ دلار را عددی بین ۰ تا ۲۰ وارد کنید.', series: [] };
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

  let historyGeometry = null;
  let historySvg = null;
  let historyTooltip = null;
  let historyCrosshair = null;
  let historyMarker = null;
  let activeHistoryIndex = null;
  let lastHistoryWidth = 0;
  let historyRangeYears = 5;
  let historyRenderedValues = null;
  let historySettleTimers = [];

  const HISTORY_FLIP_GAP_MS = 180;
  const HISTORY_FLIP_MS = 1000; // Keep in sync with .flip-cell animation duration.

  function historyRowsForRange() {
    return USD_HISTORY.slice(-historyRangeYears * 12);
  }

  function clearHistorySettleTimers() {
    historySettleTimers.forEach((timer) => window.clearTimeout(timer));
    historySettleTimers = [];
  }

  function flipCellHtml(oldDigit, newDigit, index) {
    const delay = index * HISTORY_FLIP_GAP_MS;
    return `<span class="flip-cell is-flipping" style="--flip-delay: ${delay}ms">
      <span class="flip-face flip-face--old" aria-hidden="true">${oldDigit}</span>
      <span class="flip-face flip-face--new">${newDigit}</span>
    </span>`;
  }

  function flipNumberHtml(value, oldValue = null) {
    const text = String(value);
    if (!oldValue) return `<span class="flip-value" dir="ltr">${text}</span>`;

    const oldText = String(oldValue);
    const isDigit = (char) => /[۰-۹]/.test(char);
    const structure = (input) => input.replace(/[۰-۹]/g, '#');

    if (structure(oldText) === structure(text)) {
      const oldDigits = Array.from(oldText).filter(isDigit);
      let digitIndex = 0;
      const inner = Array.from(text, (char) => {
        if (isDigit(char)) {
          const index = digitIndex;
          digitIndex += 1;
          return flipCellHtml(oldDigits[index], char, index);
        }
        return `<span class="flip-sep">${char}</span>`;
      }).join('');
      return `<span class="flip-value" dir="ltr" data-flip-max="${digitIndex - 1}" data-final="${text}">${inner}</span>`;
    }

    const parse = (input) => {
      const hasPercent = input.endsWith('٪');
      const body = hasPercent ? input.slice(0, -1) : input;
      const parts = body.split('٫');
      return { int: Array.from(parts[0]), frac: Array.from(parts[1] || ''), percent: hasPercent };
    };
    const oldParts = parse(oldText);
    const newParts = parse(text);
    const onlyDigits = (chars) => chars.every(isDigit);

    if (!onlyDigits(oldParts.int) || !onlyDigits(oldParts.frac) || !onlyDigits(newParts.int) || !onlyDigits(newParts.frac)) {
      return `<span class="flip-value" dir="ltr">${text}</span>`;
    }

    const maxInt = Math.max(oldParts.int.length, newParts.int.length);
    const maxFrac = Math.max(oldParts.frac.length, newParts.frac.length);
    const oldInt = Array(maxInt - oldParts.int.length).fill('').concat(oldParts.int);
    const newInt = Array(maxInt - newParts.int.length).fill('').concat(newParts.int);
    const oldFrac = oldParts.frac.concat(Array(maxFrac - oldParts.frac.length).fill(''));
    const newFrac = newParts.frac.concat(Array(maxFrac - newParts.frac.length).fill(''));

    let digitIndex = 0;
    const inner = [];
    for (let index = 0; index < maxInt; index += 1) {
      inner.push(flipCellHtml(oldInt[index], newInt[index], digitIndex));
      digitIndex += 1;
    }
    if (maxFrac > 0) {
      inner.push('<span class="flip-sep">٫</span>');
      for (let index = 0; index < maxFrac; index += 1) {
        inner.push(flipCellHtml(oldFrac[index], newFrac[index], digitIndex));
        digitIndex += 1;
      }
    }
    if (oldParts.percent || newParts.percent) {
      inner.push('<span class="flip-sep">٪</span>');
    }

    return `<span class="flip-value" dir="ltr" data-flip-max="${digitIndex - 1}" data-final="${text}">${inner.join('')}</span>`;
  }

  function scheduleHistorySettles() {
    document.querySelectorAll('.history-panel .flip-value[data-flip-max]').forEach((flip) => {
      const maxIndex = Number(flip.dataset.flipMax);
      const delay = maxIndex * HISTORY_FLIP_GAP_MS + HISTORY_FLIP_MS + 60;
      const timer = window.setTimeout(() => {
        if (flip.isConnected) flip.textContent = flip.dataset.final;
      }, delay);
      historySettleTimers.push(timer);
    });
  }

  function historyRangeCopy() {
    const isFiveYears = historyRangeYears === 5;
    return {
      kicker: isFiveYears ? 'خلاصهٔ پنج سال' : 'خلاصهٔ دو سال',
      totalLabel: isFiveYears ? 'رشد پنج‌ساله' : 'رشد دو‌ساله',
    };
  }

  function renderHistorySummary(animate = false) {
    const rows = historyRowsForRange();
    const summary = usdHistorySummary(rows);
    if (!summary) return;

    const kicker = document.getElementById('history-panel-kicker');
    const latestLabel = document.getElementById('history-latest-label');
    const latestRate = document.getElementById('history-latest-rate');
    const totalLabel = document.getElementById('history-total-label');
    const totalGrowth = document.getElementById('history-total-growth');
    const totalMultiple = document.getElementById('history-total-multiple');
    const methodNote = document.getElementById('history-method-note');
    const grid = document.getElementById('history-growth-grid');
    if (!latestLabel || !latestRate || !totalLabel || !totalGrowth || !totalMultiple || !methodNote || !grid) return;

    const copy = historyRangeCopy();
    if (kicker) kicker.textContent = copy.kicker;
    totalLabel.textContent = copy.totalLabel;

    const canAnimate = animate
      && Boolean(historyRenderedValues)
      && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const previous = canAnimate ? historyRenderedValues : null;
    clearHistorySettleTimers();

    const periods = [
      ['ماهانه', summary.periods.monthlyPct],
      ['سه‌ماهه', summary.periods.quarterlyPct],
      ['شش‌ماهه', summary.periods.semiannualPct],
      ['سالانه', summary.periods.annualPct],
    ];
    const nextValues = {
      latest: faMoneyFormat.format(summary.last),
      growth: faPercentOne(summary.totalGrowthPct),
      multiple: faPercentFormat.format(summary.multiple),
      periods: periods.map(([, pct]) => faPercent(pct)),
    };
    historyRenderedValues = nextValues;

    const latestMonth = formatJalaliMonth(rows[rows.length - 1].month);
    latestLabel.textContent = `نرخ پایان ${latestMonth}`;
    latestRate.innerHTML = `${flipNumberHtml(nextValues.latest, previous?.latest)} <small>تومان</small>`;
    totalGrowth.innerHTML = flipNumberHtml(nextValues.growth, previous?.growth);
    totalMultiple.innerHTML = flipNumberHtml(nextValues.multiple, previous?.multiple);
    methodNote.textContent = `مبنا: نرخ پایان ماه دلار آزاد؛ رشد مرکب معادل بر پایهٔ ${toPersianDigits(rows.length - 1)} بازهٔ ماهانه از ${formatJalaliMonth(rows[0].month)} تا ${latestMonth}.`;

    grid.innerHTML = periods.map(([label, pct], index) => {
      const barWidth = Math.min(100, (pct / summary.periods.annualPct) * 100);
      return `<div class="history-growth__item">
        <dt>${label}</dt>
        <dd>${flipNumberHtml(nextValues.periods[index], previous?.periods[index])}</dd>
        <span class="history-growth__bar" aria-hidden="true"><span style="width: ${barWidth.toFixed(1)}%"></span></span>
      </div>`;
    }).join('');

    if (previous) scheduleHistorySettles();
  }

  function setHistoryRange(years) {
    if (![2, 5].includes(years) || years === historyRangeYears) return;
    historyRangeYears = years;
    document.querySelectorAll('.history-range__btn').forEach((button) => {
      const active = Number(button.dataset.historyRange) === years;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    renderHistorySummary(true);
  }

  function historyChartHeight(width) {
    if (window.innerWidth > 980) {
      if (window.innerHeight < 700) return 240;
      if (window.innerHeight < 760) return 270;
      if (window.innerHeight < 860) return 300;
      if (window.innerHeight < 1000) return 330;
      return 370;
    }
    return width < 560 ? 290 : 330;
  }

  function drawHistoryChart() {
    if (!historyCanvas) return;

    const rows = USD_HISTORY;
    if (rows.length < 2) {
      historyCanvas.innerHTML = '<div class="chart-empty">دادهٔ تاریخی در دسترس نیست.</div>';
      lastHistoryWidth = 0;
      historyGeometry = null;
      historySvg = null;
      historyTooltip = null;
      historyCrosshair = null;
      historyMarker = null;
      activeHistoryIndex = null;
      return;
    }

    const width = Math.round(historyCanvas.clientWidth);
    if (width < 10) return;
    lastHistoryWidth = width;

    const narrow = width < 560;
    const height = historyChartHeight(width);
    const months = rows.map((row) => row.month);
    const rates = rows.map((row) => row.endRate);
    const changes = rates.map((rate, index) => (index === 0 ? null : ((rate / rates[index - 1]) - 1) * 100));
    const lastIndex = months.length - 1;
    const maxRate = Math.max(...rates);
    const tickTarget = height < 240 ? 4 : (narrow ? 5 : 6);
    const step = niceStep(maxRate / tickTarget);
    const yMax = Math.ceil(maxRate / step - 1e-9) * step;
    const tickCount = Math.round(yMax / step);
    const ticks = Array.from({ length: tickCount + 1 }, (_, index) => index * step);
    const tickLabels = ticks.map((tick) => faMoneyFormat.format(tick));
    const maxTickLength = Math.max(...tickLabels.map((label) => label.length));
    const padLeft = Math.min(narrow ? 84 : 102, Math.max(narrow ? 44 : 52, maxTickLength * (narrow ? 6.4 : 7.2) + 12));
    const padRight = narrow ? 16 : 20;
    const padTop = narrow ? 18 : 20;
    const padBottom = narrow ? 30 : 34;
    const plotLeft = padLeft;
    const plotRight = width - padRight;
    const plotTop = padTop;
    const plotBottom = height - padBottom;
    const plotWidth = plotRight - plotLeft;
    const plotHeight = plotBottom - plotTop;
    const xOf = (index) => plotLeft + (index / lastIndex) * plotWidth;
    const yOf = (value) => plotBottom - (value / yMax) * plotHeight;

    const grid = ticks.map((tick, index) => {
      const y = yOf(tick);
      const line = index === 0
        ? ''
        : `<line x1="${plotLeft}" y1="${y.toFixed(1)}" x2="${plotRight}" y2="${y.toFixed(1)}" stroke="rgba(0,0,0,.11)" stroke-width="1"/>`;
      const label = `<text x="${(plotLeft - 8).toFixed(1)}" y="${(y + 3.8).toFixed(1)}" text-anchor="end" font-size="${narrow ? 10.5 : 11.5}" fill="rgba(0,0,0,.62)">${tickLabels[index]}</text>`;
      return line + label;
    }).join('');

    const yearTicks = [0, 12, 24, 36, 48, lastIndex]
      .filter((index, position, all) => index <= lastIndex && all.indexOf(index) === position);

    const verticalGrid = yearTicks.slice(1, -1).map((index) => `
      <line x1="${xOf(index).toFixed(1)}" y1="${plotTop}" x2="${xOf(index).toFixed(1)}" y2="${plotBottom}" stroke="rgba(0,0,0,.06)" stroke-width="1"/>`).join('');

    const points = rates.map((rate, index) => `${xOf(index).toFixed(1)},${yOf(rate).toFixed(1)}`).join(' ');

    const area = `<polygon points="${plotLeft},${plotBottom} ${points} ${plotRight},${plotBottom}" fill="rgba(0,0,0,.055)"/>`;
    const line = `<polyline points="${points}" fill="none" stroke="#000000" stroke-width="${narrow ? 2.2 : 2.6}" stroke-linejoin="miter" stroke-linecap="butt"/>`;

    const axes = `
      <line x1="${plotLeft}" y1="${plotTop}" x2="${plotLeft}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>
      <line x1="${plotLeft}" y1="${plotBottom}" x2="${plotRight}" y2="${plotBottom}" stroke="rgba(0,0,0,.45)" stroke-width="1"/>`;

    const xLabels = yearTicks.map((index) => {
      const anchor = index === 0 ? 'start' : index === lastIndex ? 'end' : 'middle';
      return `<text x="${xOf(index).toFixed(1)}" y="${(height - 10).toFixed(1)}" text-anchor="${anchor}" direction="rtl" font-size="${narrow ? 10.5 : 11.5}" fill="rgba(0,0,0,.66)">${toPersianDigits(months[index].slice(0, 4))}</text>`;
    }).join('');

    const crosshair = '<line class="chart-crosshair history-crosshair" x1="0" y1="0" x2="0" y2="0" stroke="rgba(0,0,0,.35)" stroke-width="1" stroke-dasharray="3 4"/>';
    const marker = '<rect class="history-marker" x="-20" y="-20" width="10" height="10" fill="#000000" stroke="#f9f9f9" stroke-width="1.8"/>';

    historyCanvas.innerHTML = `<svg class="chart-svg history-svg" tabindex="0" role="img" aria-label="نمودار نرخ دلار آزاد از ${formatJalaliMonth(months[0])} تا ${formatJalaliMonth(months[lastIndex])}؛ نرخ پایانی ${faAmount(rates[lastIndex], 'تومان')}" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <title>روند نرخ دلار آزاد در پنج سال گذشته</title>
      ${grid}
      ${verticalGrid}
      ${area}
      ${axes}
      ${line}
      ${crosshair}
      ${marker}
      ${xLabels}
    </svg><div class="chart-tooltip history-tooltip" aria-hidden="true" hidden></div>`;

    historySvg = historyCanvas.querySelector('svg.history-svg');
    historyTooltip = historyCanvas.querySelector('.history-tooltip');
    historyCrosshair = historyCanvas.querySelector('.history-crosshair');
    historyMarker = historyCanvas.querySelector('.history-marker');
    activeHistoryIndex = null;
    historyGeometry = {
      xs: rates.map((_, index) => xOf(index)),
      ys: rates.map((rate) => yOf(rate)),
      plotTop,
      plotBottom,
      months,
      rates,
      changes,
    };
  }

  function showHistoryTooltip(index) {
    if (!historySvg || !historyTooltip || !historyGeometry) return;
    if (activeHistoryIndex === index && !historyTooltip.hidden) return;

    activeHistoryIndex = index;
    const change = historyGeometry.changes[index];
    const changeRow = index === 0
      ? ''
      : `<li><span class="chart-tooltip__plan">نسبت به ماه قبل</span><strong>${change >= 0 ? 'رشد' : 'افت'} ${faPercent(Math.abs(change))}</strong></li>`;

    historyTooltip.innerHTML = `<p class="chart-tooltip__title">${formatJalaliMonth(historyGeometry.months[index])}</p>
      <ul class="chart-tooltip__list">
        <li><span class="chart-tooltip__plan"><span class="legend-mark legend-mark--square" aria-hidden="true"></span>نرخ پایان ماه</span><strong>${faAmount(historyGeometry.rates[index], 'تومان')}</strong></li>
        ${changeRow}
      </ul>`;
    historyTooltip.hidden = false;

    const svgRect = historySvg.getBoundingClientRect();
    const canvasRect = historyCanvas.getBoundingClientRect();
    const x = (svgRect.left - canvasRect.left) + historyGeometry.xs[index];
    const tooltipWidth = historyTooltip.offsetWidth;
    const preferredLeft = x > canvasRect.width / 2
      ? x - tooltipWidth - 14
      : x + 14;
    const left = Math.min(Math.max(preferredLeft, 4), Math.max(4, canvasRect.width - tooltipWidth - 4));
    historyTooltip.style.left = `${left}px`;
    historyTooltip.style.top = `${(svgRect.top - canvasRect.top) + 8}px`;

    historySvg.classList.add('is-hovering');
    if (historyCrosshair) {
      const cx = historyGeometry.xs[index];
      historyCrosshair.setAttribute('x1', cx);
      historyCrosshair.setAttribute('x2', cx);
      historyCrosshair.setAttribute('y1', historyGeometry.plotTop);
      historyCrosshair.setAttribute('y2', historyGeometry.plotBottom);
    }
    if (historyMarker) {
      historyMarker.setAttribute('x', (historyGeometry.xs[index] - 5).toFixed(1));
      historyMarker.setAttribute('y', (historyGeometry.ys[index] - 5).toFixed(1));
    }
  }

  function hideHistoryTooltip() {
    activeHistoryIndex = null;
    if (historySvg) historySvg.classList.remove('is-hovering');
    if (historyTooltip) historyTooltip.hidden = true;
  }

  function handleHistoryPointer(event) {
    if (!historySvg || !historyGeometry) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('svg.history-svg')) {
      hideHistoryTooltip();
      return;
    }

    const rect = historySvg.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    if (y < -4 || y > rect.height + 4) {
      hideHistoryTooltip();
      return;
    }

    let nearest = 0;
    let nearestDistance = Infinity;
    historyGeometry.xs.forEach((cx, index) => {
      const distance = Math.abs(cx - x);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = index;
      }
    });
    showHistoryTooltip(nearest);
  }

  function handleHistoryKeydown(event) {
    if (!historyGeometry) return;
    const max = historyGeometry.months.length - 1;
    let next;

    if (event.key === 'Escape') {
      hideHistoryTooltip();
      return;
    }
    if (event.key === 'ArrowLeft') {
      next = activeHistoryIndex === null ? max : Math.max(0, activeHistoryIndex - 1);
    } else if (event.key === 'ArrowRight') {
      next = activeHistoryIndex === null ? 0 : Math.min(max, activeHistoryIndex + 1);
    } else if (event.key === 'Home') {
      next = 0;
    } else if (event.key === 'End') {
      next = max;
    } else {
      return;
    }

    event.preventDefault();
    showHistoryTooltip(next);
  }

  function updateChart(data, results) {
    chartState = buildChartState(data, results);
    drawChart();
  }

  function render() {
    const data = readState();
    updateMessages(data);
    updateGrowthSlider(data);
    updateSummary(data);
    updatePrincipalSlider(data);
    const results = updateBoard(data);
    updateChart(data, results);
  }

  function syncInputsFold() {
    if (!inputsFold || !inputsSection) return;
    const open = inputsFold.open;
    inputsSection.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('has-folded-inputs', !open);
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
      if (input.type !== 'range') {
        const parsed = parseNumber(input.value);
        if (Number.isFinite(parsed)) {
          input.value = (key === 'fx' ? inputIntegerFormat : inputDecimalFormat).format(parsed);
        }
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
      if (input.type === 'range') return;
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

  if (historyCanvas) {
    historyCanvas.addEventListener('pointermove', handleHistoryPointer);
    historyCanvas.addEventListener('pointerdown', handleHistoryPointer);
    historyCanvas.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') hideHistoryTooltip();
    });
    historyCanvas.addEventListener('keydown', handleHistoryKeydown);
    historyCanvas.addEventListener('focusin', (event) => {
      if (event.target instanceof Element && event.target.closest('svg.history-svg') && activeHistoryIndex === null) {
        showHistoryTooltip(USD_HISTORY.length - 1);
      }
    });
    historyCanvas.addEventListener('focusout', (event) => {
      const next = event.relatedTarget;
      if (!(next instanceof Element) || !next.closest('svg.history-svg')) hideHistoryTooltip();
    });
    document.addEventListener('pointerdown', (event) => {
      if (!(event.target instanceof Node) || !historyCanvas.contains(event.target)) hideHistoryTooltip();
    });
  }

  let resizeFrame = null;
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = null;
      if (chartState.valid) drawChart();
      drawHistoryChart();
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

  if (historyCanvas && 'ResizeObserver' in window) {
    const historyObserver = new ResizeObserver(() => {
      if (Math.round(historyCanvas.clientWidth) !== lastHistoryWidth) drawHistoryChart();
    });
    historyObserver.observe(historyCanvas);
  }

  document.querySelectorAll('.history-range__btn').forEach((button) => {
    button.addEventListener('click', () => setHistoryRange(Number(button.dataset.historyRange)));
  });

  document.querySelectorAll('.chart-note-toggle').forEach((toggle) => {
    toggle.addEventListener('click', () => {
      const band = document.getElementById(toggle.getAttribute('aria-controls') || '');
      if (!band) return;
      const nextOpen = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(nextOpen));
      band.classList.toggle('is-open', nextOpen);
      band.setAttribute('aria-hidden', String(!nextOpen));
    });
  });

  principalSliders.forEach(({ input }) => {
    input.addEventListener('input', () => applyPrincipalFromSlider(input));
  });

  if (board) {
    board.addEventListener('click', (event) => {
      if (!(event.target instanceof Element)) return;

      const inquiryToggle = event.target.closest('.inquiry-trigger');
      if (inquiryToggle) {
        const band = document.getElementById(inquiryToggle.getAttribute('aria-controls') || '');
        if (!band) return;

        inquiryDetailsOpen = !inquiryDetailsOpen;
        inquiryToggle.setAttribute('aria-expanded', String(inquiryDetailsOpen));
        inquiryToggle.setAttribute('aria-label', inquiryDetailsOpen ? 'بستن کد ملی جهت استعلام' : 'نمایش کد ملی جهت استعلام');
        band.classList.toggle('is-open', inquiryDetailsOpen);
        band.setAttribute('aria-hidden', String(!inquiryDetailsOpen));
        return;
      }

      const toggle = event.target.closest('.coverage-chevron');
      if (!toggle) return;
      const band = document.getElementById(toggle.getAttribute('aria-controls') || '');
      if (!band) return;

      coverageDetailsOpen = !coverageDetailsOpen;
      toggle.setAttribute('aria-expanded', String(coverageDetailsOpen));
      toggle.setAttribute('aria-label', coverageDetailsOpen ? 'بستن جزئیات پوشش قسط' : 'نمایش جزئیات پوشش قسط');
      band.classList.toggle('is-open', coverageDetailsOpen);
      band.setAttribute('aria-hidden', String(!coverageDetailsOpen));
    });
  }

  if (inputsFold) {
    inputsFold.addEventListener('toggle', syncInputsFold);
    inputsFold.open = window.matchMedia('(min-width: 981px)').matches;
    syncInputsFold();
  }

  document.querySelectorAll('a[href="#inputs"]').forEach((link) => {
    link.addEventListener('click', () => {
      if (inputsFold && !inputsFold.open) {
        inputsFold.open = true;
        syncInputsFold();
      }
    });
  });

  renderHistorySummary();
  drawHistoryChart();
  syncCurrencyButtons();
  formatAllInputs();
  render();
})();
