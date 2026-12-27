# display/charts

Chart family, heat grid, Gantt, treemap and sparkline.

- `Chart.tsx`: bar/line chart of rows (`series`, theme palette colours).
- `ChartFrame.tsx`: shared hover/focus column and tooltip frame of one chart.
- `ChartParts.tsx`: re-exports the `_Chart*` parts under one public path.
- `Gantt.tsx`: bars on a shared time axis, one row per `rowKey`.
- `HeatGrid.tsx`: grid of cells colored by value (`rowKey`, `columnKey`, `valueKey`).
- `SparklineView.tsx`: interactive sparkline (points, gaps, tooltip lines).
- `Treemap.tsx`: boxes sized by `valueKey`, labelled by `labelKey`.
- `_ChartAxisText.tsx`: private: axis text.
- `_ChartHitArea.tsx`: private: pointer hit area.
- `_ChartHoverBand.tsx`: private: hover band.
- `_ChartLegend.tsx`: private: legend.
- `_ChartSvg.tsx`: private: svg root.
- `_ChartSwatch.tsx`: private: colour swatch.
- `_ChartTip.tsx`: private: tooltip.
- `_ChartYGrid.tsx`: private: y grid.
- `_chartStates.ts`: private: chart card and empty states.
- `chartFormat.ts`: chart palette.
- `sparkline.ts`: sparkline geometry.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
