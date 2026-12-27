import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';
import { classFor } from '@dsl-ui/utils/diagnostics/warnUnknownChoice.js';

// The look of a text control, shared by FieldText and FieldTextarea so the two cannot drift. Full class names: Tailwind reads source text.
//   field   - the bordered, filled control with a primary ring on focus (the default)
//   bare    - no border, no fill, no ring: the field sits inside a surface the page draws (a chat composer row)
//   inherit - no border, no fill, no ring either, and no text style of its own: the size, weight and colour of the parent, so the control reads as its text
//             (rename in place, with `hideLabel`). Only a focus-visible ring marks it for the keyboard.
// @formatter:off
export const FIELD_LOOK_CLASS = {
	field: 'rounded border border-border bg-surface text-content px-3 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary',
	bare: 'min-w-0 bg-transparent text-content px-1 placeholder:text-muted focus:outline-none',
	inherit: 'min-w-0 border-0 bg-transparent p-0 text-inherit [font:inherit] placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary-solid)]',
} as const;
// `invalid` in the `field` look: the danger border replaces the normal one, also while focused. The looks with no border only carry aria-invalid.
export const FIELD_LOOK_INVALID_CLASS = {
	...FIELD_LOOK_CLASS,
	field: 'rounded border border-danger bg-surface text-content px-3 focus:border-danger focus:outline-none focus:ring-1 focus:ring-danger',
} as const;
// @formatter:on

export type FieldLook = keyof typeof FIELD_LOOK_CLASS;

/**
 * The look to draw. `look` is checked against the vocabulary (an unknown one is reported and `field` is used). `bare` is the older spelling of `look="bare"`
 * (FieldTextarea only): alone it means that look; with a `look` that says something else, the two disagree, it is reported and `look` wins.
 */
export function resolveFieldLook(component: string, look: unknown, bare?: unknown): FieldLook {
	let picked: FieldLook | undefined;
	if (look !== undefined && look !== null) {
		// Reports an unknown value once, naming the allowed ones.
		classFor(component, 'look', look, FIELD_LOOK_CLASS, 'field');
		picked = typeof look === 'string' && Object.prototype.hasOwnProperty.call(FIELD_LOOK_CLASS, look) ? (look as FieldLook) : 'field';
	}
	// TODO(2027-01-19): remove `bare` (FieldTextarea prop, this parameter, the two messages, its tests and the inventory and consumer-reference mentions) once every page writes `look: bare`.
	if (bare === true) {
		reportAuthoringMistake(`[${component}] bare is deprecated, use look: bare. The prop is removed after 2027-01-19.`);
		if (picked !== undefined && picked !== 'bare') {
			reportAuthoringMistake(`[${component}] bare and look="${picked}" disagree: bare is the older spelling of look="bare". look wins; drop bare.`);
			return picked;
		}
		return 'bare';
	}
	return picked ?? 'field';
}
