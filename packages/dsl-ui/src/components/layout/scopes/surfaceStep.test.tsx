import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
import { clampSurfaceStep, DEFAULT_SURFACE_STEP, MAX_SURFACE_STEP, READABLE_SURFACE_STEP, surfaceStepVariables, useRootSurfaceStep } from './surfaceStep.js';

beforeEach(() => {
	resetReportedMessages();
	document.documentElement.style.removeProperty('--surface-step');
});

function reports(run: () => void): string[] {
	const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
	run();
	const messages = [...error.mock.calls, ...warn.mock.calls].map(call => String(call[0]));
	error.mockRestore();
	warn.mockRestore();
	return messages;
}

describe('clampSurfaceStep', () => {
	it('keeps a step inside 0..max as it is, bounds included', () => {
		expect([0, 4, 8, READABLE_SURFACE_STEP].map(clampSurfaceStep)).toStrictEqual([0, 4, 8, READABLE_SURFACE_STEP]);
	});
	it('caps a step above the maximum and floors a negative one, and says so', () => {
		const messages = reports(() => {
			expect(clampSurfaceStep(40)).toBe(MAX_SURFACE_STEP);
			expect(clampSurfaceStep(-3)).toBe(0);
		});
		expect(messages.some(m => m.includes('outside 0..24%'))).toBe(true);
	});
	// The range goes up to 24 (the user setting), but only 0..10 keeps the text readable on every level: past it the value is applied and reported once.
	it('applies a step between 10 and 24 as it is and warns that the text on the deepest levels may fall under 4.5:1', () => {
		const messages = reports(() => {
			expect(clampSurfaceStep(16)).toBe(16);
			expect(clampSurfaceStep(MAX_SURFACE_STEP)).toBe(MAX_SURFACE_STEP);
		});
		expect(messages.some(m => m.includes('past 10%') && m.includes('4.5:1'))).toBe(true);
	});
	it('does not warn up to the readable step', () => {
		expect(reports(() => clampSurfaceStep(READABLE_SURFACE_STEP))).toStrictEqual([]);
	});
	it('replaces a value that is not a finite number by the default and says so', () => {
		const messages = reports(() => {
			expect(clampSurfaceStep(Number.NaN)).toBe(DEFAULT_SURFACE_STEP);
			expect(clampSurfaceStep('8' as never)).toBe(DEFAULT_SURFACE_STEP);
		});
		expect(messages.some(m => m.includes('must be a finite number of percent'))).toBe(true);
	});
});

describe('surfaceStepVariables', () => {
	it('is one custom property in percent', () => {
		expect(surfaceStepVariables(6)).toStrictEqual({ '--surface-step': '6%' });
	});
});

describe('useRootSurfaceStep', () => {
	it('sets the step on <html> while mounted and removes it on cleanup', () => {
		const { unmount } = renderHook(() => useRootSurfaceStep(6));
		expect(document.documentElement.style.getPropertyValue('--surface-step')).toBe('6%');
		unmount();
		expect(document.documentElement.style.getPropertyValue('--surface-step')).toBe('');
	});
	it('follows a change of the step', () => {
		const { rerender } = renderHook(({ step }: { step: number }) => useRootSurfaceStep(step), { initialProps: { step: 4 } });
		rerender({ step: 9 });
		expect(document.documentElement.style.getPropertyValue('--surface-step')).toBe('9%');
	});
	it('leaves the theme default alone for undefined', () => {
		renderHook(() => useRootSurfaceStep(undefined));
		expect(document.documentElement.style.getPropertyValue('--surface-step')).toBe('');
	});
	it('caps a step above the maximum', () => {
		reports(() => renderHook(() => useRootSurfaceStep(40)));
		expect(document.documentElement.style.getPropertyValue('--surface-step')).toBe('24%');
	});
});
