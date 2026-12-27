import { reportOnce } from '@dsl-ui/components/dev/reportOnce.js';

/**
 * Validates a `maxChars` prop: a positive whole number is returned, `undefined` means "no limit", anything else is
 * reported once (naming the component) and means "no limit" too, so the whole text is shown.
 */
export function maxCharsOf(maxChars: unknown, component: string): number | undefined {
	if (maxChars === undefined) {
		return undefined;
	}
	if (typeof maxChars === 'number' && Number.isInteger(maxChars) && maxChars > 0) {
		return maxChars;
	}
	reportOnce(`[${component}] \`maxChars\` must be a positive whole number, got ${JSON.stringify(maxChars)}: the whole text is shown.`, console.error);
	return undefined;
}

// Never between the two halves of a surrogate pair (an emoji cut in two shows as a replacement character).
function cutAt(source: string, limit: number): number {
	const code = source.charCodeAt(limit - 1);
	return code >= 0xd800 && code <= 0xdbff ? limit - 1 : limit;
}

export interface TruncatedText {
	/** The text to show: the first `limit` characters unless expanded or short enough. */
	shown: string;
	/** Number of characters left out of `shown`. */
	hidden: number;
	/** True when the full text is longer than the limit, whether or not it is expanded (the toggle is needed). */
	overflows: boolean;
}

/** Cuts `full` to `limit` characters (when set and not expanded). */
export function truncateText(full: string, limit: number | undefined, expanded: boolean): TruncatedText {
	const overflows = limit !== undefined && full.length > limit;
	const shown = overflows && !expanded ? full.slice(0, cutAt(full, limit)) : full;
	return { shown, hidden: full.length - shown.length, overflows };
}
