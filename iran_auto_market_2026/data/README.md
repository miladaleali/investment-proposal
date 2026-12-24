# Iran car-market dataset — 2022-01 to 2026-12

Snapshot date: **2026-12-24** (Persian date: 3 Dey 1405). All money values are in **Iranian toman** unless a column explicitly says rial or USD.

## Files

- `monthly_class_prices.csv` — long panel, 5 classes × 60 months. Columns include the observed/calibrated/interpolated status, source snapshot timestamp, exact archive URL, raw median before source calibration, number of listings, IQR and quality flags.
- `monthly_class_prices_wide.csv` — same values in one row per month, easier for charting.
- `monthly_changes.csv` — month-over-month and year-over-year changes for each class.
- `class_prices_usd.csv` — class median price converted at the monthly average free-market USD rate (TGJU).
- `fx_usd_monthly.csv` — monthly average and last daily free-market USD/rial rate (TGJU).
- `macro_annual.csv` — annual World Bank CPI for Iran and annual average USD/rial (TGJU).
- `depreciation_1000km.csv` — 25 model-level valuation pairs: same model/trim/year at 0 km vs 1,000 km on 2026-12-24 (Hamrah Mechanic valuation tool).
- `depreciation_summary.csv` — class-level and overall summary of the 1,000-km depreciation sample.
- `production_imports.csv` — production and import observations used in the supply section; each row carries `source_id`.
- `event_timeline.csv` — dated facts and clearly separated analytical claims, with source IDs.
- `fixed_model_examples.csv` — fixed nameplate examples (Feb 2022 vs Dec 2026) to show model-composition effects in class medians.
- `monthly_snapshots_used.csv` — the exact Wayback/current snapshot selected for each month and source.
- `sources.json` — bibliographic registry with canonical IDs `S01`–`S29`.
- `summary_stats.json` — computed class statistics, USD comparison, CPI reference, correlations and source-overlap ratios.
- `car_market.sqlite` — all tabular files plus `sources` as SQLite tables.

## Main methodology in one paragraph

For each Gregorian month from Jan 2022 to Dec 2026, the report takes the latest usable reference-price snapshot from Hamrah Mechanic (`carprice`) or, when Hamrah is unavailable, the archived Bama price list. The monthly class value is the **median** of listed trims in that class (not a transaction-price average). Hamrah snapshots are treated as the reference source. Bama observations used for missing months are calibrated to Hamrah using class-specific ratios measured in seven overlapping months. Imported and luxury classes are not calibrated from Bama outside 2022 / are not used for long-run claims because their source ratios and samples are unstable. Eight of sixty months (2023-09, 2025-05, 2025-09, 2025-11, 2026-01, 2026-03, 2026-10, 2026-11) are log-linearly interpolated and explicitly flagged. No interpolation is hidden.

## Caveats

- A class median is **not a constant-quality index**: models, trims and model years enter and leave the list. The `fixed_model_examples.csv` file shows that same-nameplate growth is usually lower than the class-median growth for domestic mid-size and montage classes.
- The Dec 2026 observation is a point observation around 2026-12-24, not a full-month average.
- Imported-car class medians are especially sensitive to composition (Chinese imports increased over the period). Treat USD and imported-class returns as descriptive, not as a fixed-basket return.
- The 1,000-km depreciation is a valuation-model estimate under a no-price-change assumption; it is not an executed transaction discount and ignores taxes, fees, bid-ask spreads and waiting time.
- War/blockade conditions in 2026 are fluid; all news facts are date-stamped and all interpretive statements are marked as `analysis` in `event_timeline.csv`.
