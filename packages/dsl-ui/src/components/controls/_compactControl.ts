// @formatter:off
/** The box of a toolbar control (CompactSelect, CompactMultiSelect): one look, so the two cannot drift apart. */
export const COMPACT_CONTROL_BASE = 'appearance-none rounded border border-border bg-surface text-content pl-2 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
/** The chevron drawn inside the box (the native arrow is suppressed). */
export const COMPACT_CHEVRON_BASE = 'pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted';
/** sm is the toolbar scale shared with SearchBar sm, ChipButton and RefreshButton (22px); it is also the one that fits inside a chip. */
export const COMPACT_CONTROL_SIZES = {
	md: { select: 'pr-8 py-1 text-sm', chevron: 'right-2 h-3.5 w-3.5' },
	sm: { select: 'pr-6 py-0.5 text-xs leading-4', chevron: 'right-1.5 h-3 w-3' },
} as const;
// @formatter:on
