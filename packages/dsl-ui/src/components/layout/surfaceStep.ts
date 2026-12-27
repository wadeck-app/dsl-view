import { useEffect } from 'react';

import { reportAuthoringMistakeByKey } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

/** The custom property theme.css reads for the depth of one surface level (`--color-surface-N` is the surface darkened by N of these steps). */
export const SURFACE_STEP_VARIABLE = '--surface-step';

/** What the theme uses when no host sets the step, in percent. */
export const DEFAULT_SURFACE_STEP = 8;

/**
 * The largest step for which the text stays readable on every level. Level 4 is four steps deep: past 10% the content text on it falls under 4.5:1 in the light theme and
 * the muted text under 4.5:1 from level 3 (`surfaceLevels.test.ts` computes both).
 */
export const READABLE_SURFACE_STEP = 10;

/** The largest step the setting accepts (the user asked for up to 24%). Between READABLE_SURFACE_STEP and this the step is applied and reported once: the tokens do not flip the ink. */
export const MAX_SURFACE_STEP = 24;

/** The step in percent kept inside 0..MAX_SURFACE_STEP. A value that is not a finite number is reported and replaced by the default, one outside the range is reported and capped, one past READABLE_SURFACE_STEP is applied and reported once. */
export function clampSurfaceStep(percent: number): number {
	if (typeof percent !== 'number' || !Number.isFinite(percent)) {
		reportAuthoringMistakeByKey('surfaceStep.invalid', () => `surface step must be a finite number of percent, received ${JSON.stringify(percent) ?? String(percent)}; using ${DEFAULT_SURFACE_STEP}.`);
		return DEFAULT_SURFACE_STEP;
	}
	if (percent < 0 || percent > MAX_SURFACE_STEP) {
		reportAuthoringMistakeByKey('surfaceStep.range', () => `surface step ${percent}% is outside 0..${MAX_SURFACE_STEP}%; using ${Math.min(MAX_SURFACE_STEP, Math.max(0, percent))}%.`);
		return Math.min(MAX_SURFACE_STEP, Math.max(0, percent));
	}
	if (percent > READABLE_SURFACE_STEP) {
		reportAuthoringMistakeByKey('surfaceStep.readable', () => `surface step ${percent}% is applied, but past ${READABLE_SURFACE_STEP}% the text on the deepest levels may fall under 4.5:1 (the ink does not flip).`);
	}
	return percent;
}

/** The custom property of the step as a style object, for a `ThemeScope` `tokens` or a `style` prop. Pure. */
export function surfaceStepVariables(percent: number): Record<typeof SURFACE_STEP_VARIABLE, string> {
	return { [SURFACE_STEP_VARIABLE]: `${clampSurfaceStep(percent)}%` };
}

/**
 * Sets the surface step of the WHOLE document (portals included) while mounted; `undefined` keeps the theme's default (8%). This is the user setting of the Theme popup:
 * the host reads it from its persisted preferences and passes it here. Sets one inline custom property on <html> and removes it on cleanup.
 */
export function useRootSurfaceStep(percent: number | undefined): void {
	useEffect(() => {
		if (percent === undefined) {
			return;
		}
		const root = document.documentElement;
		root.style.setProperty(SURFACE_STEP_VARIABLE, `${clampSurfaceStep(percent)}%`);
		return () => {
			root.style.removeProperty(SURFACE_STEP_VARIABLE);
		};
	}, [percent]);
}
