// @formatter:off
/** The look of every chart tooltip (SparklineView, TimeSeriesChart, ChartTip): one card, so the three cannot drift apart. The caller adds its padding and position. */
export const TOOLTIP_CARD = 'pointer-events-none rounded-md border border-border bg-surface px-2 text-xs text-content shadow-md';
/** A tooltip that floats over the page at viewport coordinates, in a portal so no ancestor clips it. z-[9999] as the other floating layers of dsl-ui. */
export const FLOATING_TOOLTIP = `fixed z-[9999] max-w-xs ${TOOLTIP_CARD}`;
// @formatter:on

/** The nearest themed ancestor, so a portal is painted in the palette of the scope it belongs to; the body otherwise. */
export function portalHost(el: Element | null): Element {
	return el?.closest('[data-theme-scope]') ?? document.body;
}
