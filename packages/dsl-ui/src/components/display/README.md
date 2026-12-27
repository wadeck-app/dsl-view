# display

Read-only display components: text, badges, notices, charts, images, code and log viewers, timelines. Component files live at these paths because consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/display/<File>.js`, so files here are never moved or renamed.

- `AlertCard.tsx`: dismissible severity card (`variant`, `title`) with icon, edge and screen-reader word.
- `Badge.tsx`: small pill (`label`, `variant`, numeric `hue`); owns the shared variant-name union.
- `Banner.tsx`: full-width message strip (`variant`); exports the tone icons.
- `BoxGlyph.tsx`: box-and-whisker glyph of a distribution (p10 to p90, middle half).
- `Chart.tsx`: bar/line chart of rows (`series`, theme palette colours).
- `ChartFrame.tsx`: shared hover/focus column and tooltip frame of one chart.
- `ChartParts.tsx`: re-exports the `_Chart*` parts under one public path.
- `CodeBlock.tsx`: verbatim text block (`text`, `wrap`, `copyable`).
- `DateText.tsx`: formatted date (`value`, `format` short/medium/long) with tooltip.
- `FigureRow.tsx`: big figure with trend mark, tooltip and sparkline of recent values.
- `Gantt.tsx`: bars on a shared time axis, one row per `rowKey`.
- `HeatGrid.tsx`: grid of cells colored by value (`rowKey`, `columnKey`, `valueKey`).
- `HighlightedText.tsx`: text with every occurrence of `query` marked; exports the match finder.
- `Icon.tsx`, `Avatar.tsx`: icon by `name` (`size` xs/sm/md); round image (`src`, `alt`) with `fallback` text.
- `Image.tsx`, `ImageGallery.tsx`: image (`src`, required `alt`) with failed-load fallback; thumbnails opening an enlarged dialog.
- `InfoTip.tsx`: info button whose card shows an explanation (`label`, `content`).
- `InitialsTile.tsx`: square tile with the initials of a name.
- `JsonViewer.tsx`: formatted JSON (`maxHeight`, `wrap`).
- `KeyValueList.tsx`: label/value rows; `value` text or a component.
- `LogPane.tsx`: scrolling log lines with search highlight and `scrollToLine`.
- `Markdown.tsx`, `MarkdownCodeBlock.tsx`: markdown (`source`, `maxHeight`, raw HTML as text); its fenced code block with clean copy text.
- `Notice.tsx`, `NoticeRow.tsx`: inline notice (`label`, `variant`); notice with an action button (`onClick`, code only).
- `PageHeader.tsx`: page title with icon, subtitle and trailing actions.
- `Progress.tsx`, `Spinner.tsx`, `FetchSpinner.tsx`: progress bar (optionally split into outcomes); spinner (`size`, `label`); spinner shown while `loading`.
- `RelativeDate.tsx`: "5 minutes ago" style date, "now" under 45 seconds.
- `SparklineView.tsx`: interactive sparkline (points, gaps, tooltip lines).
- `Tag.tsx`: colored tag (`color`, numeric `hue` 0 to 360).
- `Text.tsx`, `Skeleton.tsx`: inline text run with optional children; shimmering loading placeholder.
- `ThresholdValue.tsx`: value colored by thresholds, formatted through `format`.
- `TimeBrush.tsx`: overview strip to pick and sync a time window (`syncGroup`).
- `TimeSeriesChart.tsx`: time-series chart (series, bars, gaps, zoom/pan, `syncGroup`).
- `Treemap.tsx`: boxes sized by `valueKey`, labelled by `labelKey`.
- `VerticalTimeline.tsx`: steps with a status (done, skipped, unrecorded...).
- `_AlertCard*.tsx`: private header and close button of `AlertCard`.
- `_Chart*.tsx`: private chart parts (axis text, hit area, hover band, legend, svg, swatch, tip, y grid).
- `_FloatingTip.tsx`, `_tooltipCard.ts`, `_chartStates.ts`: private tooltip portal, tooltip card look, chart card and empty states.
- `_Image*.tsx`, `_HighlightMark.tsx`, `_TrendMark.tsx`, `_truncateText.ts`: private parts of Image, HighlightedText, FigureRow and `maxChars` validation.
- `_PageHeader*.tsx`: private layouts of `PageHeader` (in place, trail row, trail placement).
- `_TimeBrushView.tsx`, `_TimeSeries*.tsx`: private views of TimeBrush and TimeSeriesChart (bars, invalid, legend, tooltip).
- `chartFormat.ts`, `timeSeries*.ts`, `sparkline.ts`: chart palette, time-series format/math/prop checks/a11y/sync, sparkline geometry.
- `iconByName.tsx`, `renderIconProp.tsx`: icon name vocabulary and the `icon` prop renderer.
- `initials.ts`, `inlineCode.tsx`, `linkifyLine.tsx`: initials of a name, backtick-to-code, safe http(s) links in a line.
- `index.ts`: package barrel of this folder.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
