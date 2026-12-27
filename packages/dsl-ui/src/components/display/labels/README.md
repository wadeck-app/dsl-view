# display/labels

Badge, Tag, glyphs, threshold values, figure rows and the vertical timeline.

- `Badge.tsx`: small pill (`label`, `variant`, numeric `hue`); owns the shared variant-name union.
- `BoxGlyph.tsx`: box-and-whisker glyph of a distribution (p10 to p90, middle half).
- `FigureRow.tsx`: big figure with trend mark, tooltip and sparkline of recent values.
- `Tag.tsx`: colored tag (`color`, numeric `hue` 0 to 360).
- `ThresholdValue.tsx`: value colored by thresholds, formatted through `format`.
- `VerticalTimeline.tsx`: steps with a status (done, skipped, unrecorded...).
- `_TrendMark.tsx`: private: trend mark of `FigureRow`.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
