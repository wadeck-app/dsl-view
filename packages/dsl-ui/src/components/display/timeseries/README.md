# display/timeseries

Time series chart, brush and their math, format and sync helpers.

- `TimeBrush.tsx`: overview strip to pick and sync a time window (`syncGroup`).
- `TimeSeriesChart.tsx`: time-series chart (series, bars, gaps, zoom/pan, `syncGroup`).
- `_TimeBrushView.tsx`: private: view of `TimeBrush`.
- `_TimeSeriesBars.tsx`: private: bars of `TimeSeriesChart`.
- `_TimeSeriesChartView.tsx`: private: view of `TimeSeriesChart`.
- `_TimeSeriesInvalid.tsx`: private: invalid-props state.
- `_TimeSeriesLegend.tsx`: private: legend.
- `_TimeSeriesTooltip.tsx`: private: tooltip.
- `timeSeriesA11y.ts`: time-series accessibility text.
- `timeSeriesFormat.ts`: time-series formatting.
- `timeSeriesMath.ts`: time-series math.
- `timeSeriesProps.ts`: time-series prop checks.
- `timeSeriesSync.ts`: time-window sync between charts.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
