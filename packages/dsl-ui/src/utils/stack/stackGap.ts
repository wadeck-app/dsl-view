import { warnUnknownChoice } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

// One gap per axis, with the values of `gap` (`gap-3`...): a wrapping row with wide columns and tight rows. Full class names: Tailwind reads source text.
// @formatter:off
const X = {
	'gap-0': 'gap-x-0', 'gap-0.5': 'gap-x-0.5', 'gap-1': 'gap-x-1', 'gap-1.5': 'gap-x-1.5', 'gap-2': 'gap-x-2', 'gap-2.5': 'gap-x-2.5', 'gap-3': 'gap-x-3', 'gap-4': 'gap-x-4',
	'gap-5': 'gap-x-5', 'gap-6': 'gap-x-6', 'gap-7': 'gap-x-7', 'gap-8': 'gap-x-8', 'gap-9': 'gap-x-9', 'gap-10': 'gap-x-10', 'gap-12': 'gap-x-12', 'gap-16': 'gap-x-16',
} as const;
const Y = {
	'gap-0': 'gap-y-0', 'gap-0.5': 'gap-y-0.5', 'gap-1': 'gap-y-1', 'gap-1.5': 'gap-y-1.5', 'gap-2': 'gap-y-2', 'gap-2.5': 'gap-y-2.5', 'gap-3': 'gap-y-3', 'gap-4': 'gap-y-4',
	'gap-5': 'gap-y-5', 'gap-6': 'gap-y-6', 'gap-7': 'gap-y-7', 'gap-8': 'gap-y-8', 'gap-9': 'gap-y-9', 'gap-10': 'gap-y-10', 'gap-12': 'gap-y-12', 'gap-16': 'gap-y-16',
} as const;
// @formatter:on

export type StackGapStep = keyof typeof X;

export interface StackGapAxisProps {
	gapX?: StackGapStep;
	gapY?: StackGapStep;
}

const has = (map: Record<string, string>, key: unknown): key is string => typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);

/** The classes of the per-axis gaps, which override the matching axis of `gap`. An unknown value is reported and skipped. */
export function stackGapAxisClasses(component: string, { gapX, gapY }: StackGapAxisProps): string[] {
	warnUnknownChoice(component, 'gapX', gapX, X);
	warnUnknownChoice(component, 'gapY', gapY, Y);
	return [has(X, gapX) ? X[gapX as StackGapStep] : '', has(Y, gapY) ? Y[gapY as StackGapStep] : ''].filter(Boolean);
}
