import { reportAuthoringMistake } from '@wadeck-app/dsl-ui';
import { useEffect } from 'react';

import { computeMeterGeometry, type MeterTone } from './targetMeterModel.ts';

/**
 * A bar with a tick at a goal or a limit, filled up to a value.
 *
 * Why this is a fork (and not a business component): it draws, so it needs markup and style, which a business component may never hold
 * (rule `dsl-renderer/no-styling-in-business`). It lives in `src/dsl-forks/`, the only place those are allowed (`fork-contract`).
 * Dependency direction: `UsageBoard` (business) imports this; this file never imports a business component, it only receives numbers.
 *
 * @fork
 * @upstream BulletMeter
 * @lacks a bar with a tick at a target or a limit and a fill that changes colour with its tone; Progress has no marker for a goal
 * @considered Progress, Chart
 */
export function TargetMeter({ value, max, target, tone, ariaLabel, valueText }: TargetMeterProps) {
	const geometry = computeMeterGeometry({ value, max, target, tone });
	const problemsKey = geometry.problems.join(' | ');
	// Authoring mistakes (a wrong prop in a view or a caller) are reported once, in development, by dsl-ui's own reporter: same channel as
	// every dsl-ui component, so the message appears next to theirs. One effect per distinct problem set, not one per render.
	useEffect(() => {
		if (problemsKey !== '') {
			reportAuthoringMistake(`[TargetMeter "${ariaLabel}"] ${problemsKey}`);
		}
	}, [problemsKey, ariaLabel]);
	return (
		// role="meter" is the ARIA role of a bar that shows a value in a known range (it is not a native control, so `fork-native-controls` is satisfied).
		// valueText says the value in words: colour and tick position are never the only signal.
		<div
			role="meter"
			aria-label={ariaLabel}
			aria-valuemin={0}
			aria-valuemax={typeof max === 'number' ? max : 0}
			aria-valuenow={typeof value === 'number' && Number.isFinite(value) ? value : 0}
			aria-valuetext={valueText}
			// Inline style with theme tokens (`var(--color-*)`): the shell only ships the classes dsl-ui compiled, so a utility class written here
			// would not exist at run time. Tokens (not hex) follow light/dark and every ThemeScope; no `dark:` variant (it ignores a nested scope).
			style={{ position: 'relative', width: '100%', height: '0.75rem' }}
		>
			<div style={{ position: 'absolute', inset: 0, overflow: 'hidden', borderRadius: '9999px', background: 'var(--color-muted-bg)', boxShadow: '0 0 0 1px var(--color-progress-track)' }}>
				<div style={{ width: `${geometry.fillPercent}%`, height: '100%', background: TONE_FILL[geometry.tone], transition: 'width 300ms' }} />
			</div>
			{geometry.targetPercent !== undefined && (
				// The tick pokes out above and below the track so it stays visible when the fill reaches it.
				<div style={{ position: 'absolute', left: `${geometry.targetPercent}%`, top: '-0.25rem', bottom: '-0.25rem', width: '2px', transform: 'translateX(-1px)', borderRadius: '1px', background: 'var(--color-content)' }} />
			)}
		</div>
	);
}

export interface TargetMeterProps {
	/** The filled part, 0 to `max`. */
	value: number;
	/** The full scale, above 0. */
	max: number;
	/** Where the tick is drawn, 0 to `max`. Omit for a plain bar (then use Progress). */
	target?: number;
	/** Fill colour: default, success, warning or danger. */
	tone?: MeterTone;
	/** The accessible name of the meter. Required: a bar with no name is not announced as anything. */
	ariaLabel: string;
	/** The value in words ("12 of 20 GB, target 16"), read by a screen reader. */
	valueText?: string;
}

const TONE_FILL: Record<MeterTone, string> = {
	default: 'var(--color-primary-solid)',
	success: 'var(--color-success)',
	warning: 'var(--color-warning)',
	danger: 'var(--color-danger)',
};
