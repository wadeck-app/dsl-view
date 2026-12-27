// violations-suppress: ts/no-barrel-index published package barrel - intentional
// violations-suppress-start: ts/no-export-star published package barrel uses export* intentionally
export * from './components/controls/index.js';
export * from './components/dev/index.js';
export * from './components/display/index.js';
export * from './components/form/index.js';
export * from './components/layout/index.js';
export * from './components/navigation/index.js';
export * from './components/overlay/index.js';
export * from './components/table/index.js';

export * from './dates/index.js';
// Development-only reports (silent in production), for a module component that wants to report an authoring mistake the way dsl-ui does.
export { reportAuthoringMistake, reportAuthoringError } from './utils/diagnostics/devDiagnostics.js';
export { RouterContext } from './RouterContext.js';
export { HOST_CONTEXTS } from './hostContexts.js';
export type { HostContext } from './hostContexts.js';
export { UrlParamContext, useUrlParam, useOptionalUrlParam } from './context/UrlParamContext.js';
export type { UrlParamService } from './context/UrlParamContext.js';
export { opticalOffset, useOpticalCenter } from './hooks/useOpticalCenter.js';
export { useTickingClock } from './hooks/useTickingClock.js';
export { usePollTick } from './hooks/usePollTick.js';
export { useFillContentArea } from './hooks/useFillContentArea.js';
export { useElementWidth } from './hooks/useElementWidth.js';
export type { UseElementWidthOptions } from './hooks/useElementWidth.js';
export { useDocumentTitle } from './hooks/useDocumentTitle.js';
export { isStuck, useIsStuck } from './hooks/useIsStuck.js';
export type { SentinelEntry } from './hooks/useIsStuck.js';
export type { UseTickingClockOptions } from './hooks/useTickingClock.js';
export type { UsePollTickOptions } from './hooks/usePollTick.js';
export { formatDurationText, formatOverrunText, formatRemainingText, UNKNOWN_TEXT } from './utils/format/etaText.js';
export { stripAnsi } from './utils/format/stripAnsi.js';
export { describeOffset, formatCompactDuration, formatElapsed, formatPreciseDuration } from './utils/format/durationText.js';
export type { MomentInput, OffsetWords } from './utils/format/durationText.js';
export type { InkMetrics } from './hooks/useOpticalCenter.js';
export { useTheme } from './context/useTheme.js';
export { ThemeContext } from './context/ThemeContext.js';
export type { ThemeMode } from './context/ThemeContext.js';
