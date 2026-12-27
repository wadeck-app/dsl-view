# display/text

Text, markdown, code, JSON, logs, dates and key-value lists.

- `CodeBlock.tsx`: verbatim text block (`text`, `wrap`, `copyable`).
- `DateText.tsx`: formatted date (`value`, `format` short/medium/long) with tooltip.
- `HighlightedText.tsx`: text with every occurrence of `query` marked; exports the match finder.
- `JsonViewer.tsx`: formatted JSON (`maxHeight`, `wrap`).
- `KeyValueList.tsx`: label/value rows; `value` text or a component.
- `LogPane.tsx`: scrolling log lines with search highlight and `scrollToLine`.
- `Markdown.tsx`: markdown (`source`, `maxHeight`, raw HTML as text).
- `MarkdownCodeBlock.tsx`: fenced code block of `Markdown` with clean copy text.
- `RelativeDate.tsx`: "5 minutes ago" style date, "now" under 45 seconds.
- `Text.tsx`: inline text run with optional children.
- `_HighlightMark.tsx`: private: the mark drawn by `HighlightedText`.
- `_truncateText.ts`: private: `maxChars` validation.
- `inlineCode.tsx`: backtick-to-code.
- `linkifyLine.tsx`: safe http(s) links in a line.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
