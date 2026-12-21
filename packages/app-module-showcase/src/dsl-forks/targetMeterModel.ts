// Pure model of TargetMeter: the numbers behind the drawing, and what is wrong with the input. No React here, so node:test covers it
// without a DOM (a fork is judged by its story, its logic by this file).

export type MeterTone = 'default' | 'success' | 'warning' | 'danger';

export const METER_TONES: readonly MeterTone[] = ['default', 'success', 'warning', 'danger'];

export interface MeterInput {
	value: unknown;
	max: unknown;
	target?: unknown;
	tone?: unknown;
}

export interface MeterGeometry {
	/** Width of the fill, 0 to 100. */
	fillPercent: number;
	/** Position of the target tick, 0 to 100, or undefined when there is none to draw. */
	targetPercent: number | undefined;
	tone: MeterTone;
	/** One sentence per thing wrong with the input. Empty when the input is fine. */
	problems: string[];
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * Odd input degrades to an EMPTY meter (never a guess such as "treat a bad max as 100") and says why, with the prop to fix.
 * Rule enforced: "odd input degrades with one reported warning" (guiding-principles, no silent fallbacks).
 */
export function computeMeterGeometry(input: MeterInput): MeterGeometry {
	const problems: string[] = [];
	let tone: MeterTone = 'default';
	if (input.tone !== undefined) {
		if (METER_TONES.includes(input.tone as MeterTone)) {
			tone = input.tone as MeterTone;
		} else {
			problems.push(`tone "${String(input.tone)}" is not one of ${METER_TONES.join(', ')}: drawn as default.`);
		}
	}
	if (!isFiniteNumber(input.max) || input.max <= 0) {
		problems.push(`max must be a number above 0, got ${JSON.stringify(input.max)}: the meter is drawn empty.`);
		return { fillPercent: 0, targetPercent: undefined, tone, problems };
	}
	const max = input.max;
	let fillPercent = 0;
	if (!isFiniteNumber(input.value)) {
		problems.push(`value must be a number, got ${JSON.stringify(input.value)}: the meter is drawn empty.`);
	} else if (input.value < 0 || input.value > max) {
		problems.push(`value ${input.value} is outside 0..${max}: it is clamped. Clamp it in the caller if going over is normal (and say it in words).`);
		fillPercent = (Math.min(Math.max(input.value, 0), max) / max) * 100;
	} else {
		fillPercent = (input.value / max) * 100;
	}
	let targetPercent: number | undefined;
	if (input.target !== undefined) {
		if (isFiniteNumber(input.target) && input.target >= 0 && input.target <= max) {
			targetPercent = (input.target / max) * 100;
		} else {
			problems.push(`target ${JSON.stringify(input.target)} is not a number within 0..${max}: no tick is drawn.`);
		}
	}
	return { fillPercent, targetPercent, tone, problems };
}
