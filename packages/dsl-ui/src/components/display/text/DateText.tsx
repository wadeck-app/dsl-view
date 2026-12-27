import React from 'react';

import { useDateFormat } from '@dsl-ui/dates/DateFormatContext.js';
import type { DatePart, DateStyle } from '@dsl-ui/dates/dateFormatter.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';
import { TEXT_TONE_CLASSES } from '@dsl-ui/utils/colors/toneClasses.js';
import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { Tooltip } from '@dsl-ui/components/overlay/Tooltip.js';

export interface DateTextProps {
	/** The moment to show: a Date, epoch milliseconds, or ISO 8601 text. Empty or missing renders nothing. */
	value: Date | string | number;
	/** `short` 24/10/2026, 18:38 | `medium` (default) 24 Oct 2026, 18:38:05 | `long` Saturday 24 October 2026 at 18:38:05 UTC (en-GB, 24h). */
	dateStyle?: DateStyle;
	/** `datetime` (default), or only the `date` or the `time`. */
	part?: DatePart;
	/** Shows "5 minutes ago" / "in 2 hours" instead of the date, computed once per render (use `RelativeDate` for a label that keeps updating). */
	relative?: boolean;
	/** Shows the thousandths of the second after the seconds (a log clock): 18:38:05.123. Not with `relative`. */
	milliseconds?: boolean;
	/** Colour of the text, with the names of `Text`. Unset: the surrounding text decides. */
	tone?: 'default' | 'muted' | 'danger' | 'success' | 'warning' | 'info';
	/** Size of the text, with the names of `Text`. Unset: the size of the surrounding text. */
	size?: 'xs' | 'sm' | 'base' | 'lg';
}

// Full class names: Tailwind reads source text.
const SIZE_CLASSES: Readonly<Record<NonNullable<DateTextProps['size']>, string>> = { xs: 'text-xs', sm: 'text-sm', base: 'text-base', lg: 'text-lg' };

// The clock with its thousandths (the language and zone of the settings), after the date when the part has one.
function withMilliseconds(formatter: ReturnType<typeof useDateFormat>, moment: Date, style: DateStyle, part: DatePart): string {
	const clock = formatter.intl({ hour: '2-digit', minute: '2-digit', second: '2-digit', fractionalSecondDigits: 3 }).format(moment);
	return part === 'time' ? clock : `${formatter.format(moment, style, 'date')}, ${clock}`;
}

const STYLES: Readonly<Record<DateStyle, DateStyle>> = { short: 'short', medium: 'medium', long: 'long' };
const PARTS: Readonly<Record<DatePart, DatePart>> = { datetime: 'datetime', date: 'date', time: 'time' };

/**
 * A date or time as plain text, written the way the user's date settings say (language, clock, time zone: see
 * `DateFormatProvider`). The exact instant (ISO 8601 with offset and zone) is the tooltip. No colour and no weight: the
 * surrounding text decides how it looks. A value that is not a date is shown as it came (the formatter warns once).
 *
 * @registryCategory atomic
 * @registryTags date time text
 */
export function DateText({ value, dateStyle, part, relative, milliseconds, tone, size }: DateTextProps) {
	const formatter = useDateFormat();
	if (value === undefined || value === null || value === '') {
		return null;
	}
	if (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) {
		reportAuthoringMistake(`[DateText] value must be a Date, epoch milliseconds or an ISO 8601 text, got ${Array.isArray(value) ? 'an array' : typeof value}; nothing is shown.`);
		return null;
	}
	const style = classFor('DateText', 'dateStyle', dateStyle, STYLES, 'medium') as DateStyle;
	const shownPart = classFor('DateText', 'part', part, PARTS, 'datetime') as DatePart;
	const moment = value instanceof Date ? value : new Date(value);
	if (relative === true && milliseconds === true) {
		reportAuthoringMistake('[DateText] milliseconds has no effect with relative: "5 minutes ago" has no fraction of a second.');
	}
	const text = relative === true ? formatter.relative(value) : milliseconds === true && !Number.isNaN(moment.getTime()) ? withMilliseconds(formatter, moment, style, shownPart) : formatter.format(value, style, shownPart);
	const look = [tone === undefined ? '' : classFor('DateText', 'tone', tone, TEXT_TONE_CLASSES, 'default'), size === undefined ? '' : classFor('DateText', 'size', size, SIZE_CLASSES, 'xs')].filter(Boolean).join(' ') || undefined;
	// Not a date: shown as it came, with nothing to say about an instant.
	if (Number.isNaN(moment.getTime())) {
		return <span className={look}>{text}</span>;
	}
	return (
		<Tooltip content={formatter.exact(value)}>
			<time dateTime={moment.toISOString()} className={look}>{text}</time>
		</Tooltip>
	);
}
