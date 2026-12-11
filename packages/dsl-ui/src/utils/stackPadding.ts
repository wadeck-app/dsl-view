import { warnUnknownChoice } from '@dsl-ui/utils/warnUnknownChoice.js';

// Inner space of a stack, from the spacing scale of the other layout components (sm 8px, md 12px, lg 16px). Full class names: Tailwind reads source text.
// @formatter:off
const ALL = { sm: 'p-2', md: 'p-3', lg: 'p-4' } as const;
const X = { sm: 'px-2', md: 'px-3', lg: 'px-4' } as const;
const Y = { sm: 'py-2', md: 'py-3', lg: 'py-4' } as const;
const TOP = { sm: 'pt-2', md: 'pt-3', lg: 'pt-4' } as const;
const BOTTOM = { sm: 'pb-2', md: 'pb-3', lg: 'pb-4' } as const;
// @formatter:on

export type StackPaddingStep = keyof typeof ALL;

export interface StackPaddingProps {
	padding?: StackPaddingStep;
	paddingX?: StackPaddingStep;
	paddingY?: StackPaddingStep;
	paddingTop?: StackPaddingStep;
	paddingBottom?: StackPaddingStep;
}

/** The padding classes of a stack: `padding` all around, `paddingX` and `paddingY` for one axis (an axis wins over `padding`), `paddingTop` and `paddingBottom` for one side (a side wins over `paddingY` and `padding` for that side). An unknown step is reported and skipped. */
export function stackPaddingClasses(component: string, { padding, paddingX, paddingY, paddingTop, paddingBottom }: StackPaddingProps): string[] {
	warnUnknownChoice(component, 'padding', padding, ALL);
	warnUnknownChoice(component, 'paddingX', paddingX, X);
	warnUnknownChoice(component, 'paddingY', paddingY, Y);
	warnUnknownChoice(component, 'paddingTop', paddingTop, TOP);
	warnUnknownChoice(component, 'paddingBottom', paddingBottom, BOTTOM);
	const classes: string[] = [];
	const has = (map: Record<string, string>, key: unknown): key is string => typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);
	if (has(ALL, padding) && !has(X, paddingX) && !has(Y, paddingY) && !has(TOP, paddingTop) && !has(BOTTOM, paddingBottom)) {
		classes.push(ALL[padding as StackPaddingStep]);
	} else {
		const base = has(ALL, padding) ? (padding as StackPaddingStep) : undefined;
		const x = has(X, paddingX) ? (paddingX as StackPaddingStep) : base;
		const y = has(Y, paddingY) ? (paddingY as StackPaddingStep) : base;
		const top = has(TOP, paddingTop) ? (paddingTop as StackPaddingStep) : y;
		const bottom = has(BOTTOM, paddingBottom) ? (paddingBottom as StackPaddingStep) : y;
		if (x) classes.push(X[x]);
		// Both sides at the same step stay one `py-` class.
		if (top && top === bottom) classes.push(Y[top]);
		else {
			if (top) classes.push(TOP[top]);
			if (bottom) classes.push(BOTTOM[bottom]);
		}
	}
	return classes;
}
