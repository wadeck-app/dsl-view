import { warnUnknownChoice } from '@dsl-ui/utils/warnUnknownChoice.js';

// Inner space of a stack, from the spacing scale of the other layout components (sm 8px, md 12px, lg 16px). Full class names: Tailwind reads source text.
// @formatter:off
const ALL = { sm: 'p-2', md: 'p-3', lg: 'p-4' } as const;
const X = { sm: 'px-2', md: 'px-3', lg: 'px-4' } as const;
const Y = { sm: 'py-2', md: 'py-3', lg: 'py-4' } as const;
// @formatter:on

export type StackPaddingStep = keyof typeof ALL;

export interface StackPaddingProps {
	padding?: StackPaddingStep;
	paddingX?: StackPaddingStep;
	paddingY?: StackPaddingStep;
}

/** The padding classes of a stack: `padding` all around, `paddingX` and `paddingY` for one axis (an axis wins over `padding`). An unknown step is reported and skipped. */
export function stackPaddingClasses(component: string, { padding, paddingX, paddingY }: StackPaddingProps): string[] {
	warnUnknownChoice(component, 'padding', padding, ALL);
	warnUnknownChoice(component, 'paddingX', paddingX, X);
	warnUnknownChoice(component, 'paddingY', paddingY, Y);
	const classes: string[] = [];
	const has = (map: Record<string, string>, key: unknown): key is string => typeof key === 'string' && Object.prototype.hasOwnProperty.call(map, key);
	if (has(ALL, padding) && !has(X, paddingX) && !has(Y, paddingY)) {
		classes.push(ALL[padding as StackPaddingStep]);
	} else {
		const base = has(ALL, padding) ? (padding as StackPaddingStep) : undefined;
		const x = has(X, paddingX) ? (paddingX as StackPaddingStep) : base;
		const y = has(Y, paddingY) ? (paddingY as StackPaddingStep) : base;
		if (x) classes.push(X[x]);
		if (y) classes.push(Y[y]);
	}
	return classes;
}
