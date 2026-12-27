# display

Read-only display: text, labels, feedback, charts, time series, images, icons and page headers.

- `charts/`: Chart family, heat grid, Gantt, treemap and sparkline.
- `feedback/`: Alerts, banners, notices, progress, skeletons, spinners and tips.
- `header/`: PageHeader and its in-place and trail parts.
- `icons/`: Icon, the icon name vocabulary and icon prop rendering.
- `images/`: Image, gallery with lightbox, avatar and initials.
- `labels/`: Badge, Tag, glyphs, threshold values, figure rows and the vertical timeline.
- `text/`: Text, markdown, code, JSON, logs, dates and key-value lists.
- `timeseries/`: Time series chart, brush and their math, format and sync helpers.
- `index.ts`: package barrel of this folder.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`). A move changes the published `dist/components/display/...` path: consumers regenerate their entries on the next dsl-ui bump (import from the package root in hand-written code).
