import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

// Written out in full, Tailwind reads source text. `top-shell-bar` is `var(--app-shell-bar-height, 0px)` (tailwind-preset.js): under the AppShell bar,
// at the top of the page without one. z-10 is above the page content and below the bar (z-30) and every overlay (z-50).
const STICKY_SHELL_BAR = 'sticky top-shell-stack z-10';

/**
 * The classes that stick an element under the app shell bar, or `undefined` when `sticky` is off. Only the boolean `true` switches it on:
 * any other value that is not unset or `false` (a YAML string "yes") is reported and ignored, so it never half-applies.
 */
export function stickyShellBarClasses(component: string, sticky: unknown): string | undefined {
	if (sticky === true) {
		return STICKY_SHELL_BAR;
	}
	if (sticky !== undefined && sticky !== null && sticky !== false) {
		reportAuthoringMistake(`[${component}] sticky must be true or false; got ${JSON.stringify(sticky)}, ignored.`);
	}
	return undefined;
}
