import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

// Written out in full, Tailwind reads source text. The element stays in the layout, in the DOM and in the tab order: only its opacity changes.
// It shows when the pointer is over, or the focus is inside, the nearest ancestor marked `group`, and when the focus is inside the element itself.
const REVEAL = 'opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-within:opacity-100';

/** Marks an element as the area whose hover or focus reveals its `reveal` descendants. */
const GROUP = 'group';

function isOnOff(component: string, prop: string, value: unknown): boolean {
	if (value === true) {
		return true;
	}
	if (value !== undefined && value !== null && value !== false) {
		reportAuthoringMistake(`[${component}] ${prop} must be true or false; got ${JSON.stringify(value)}, ignored.`);
	}
	return false;
}

/**
 * The classes of the hover-reveal pair: `group` makes the stack the area, `reveal` hides it until the area is hovered or holds the focus (a row of
 * action buttons under a card). Only the boolean `true` switches either on; any other value is reported and ignored.
 */
export function stackRevealClasses(component: string, { group, reveal }: { group: unknown; reveal: unknown }): string[] {
	const classes: string[] = [];
	if (isOnOff(component, 'group', group)) {
		classes.push(GROUP);
	}
	if (isOnOff(component, 'reveal', reveal)) {
		classes.push(REVEAL);
	}
	return classes;
}
