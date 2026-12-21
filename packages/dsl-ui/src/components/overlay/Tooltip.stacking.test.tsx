import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Tooltip } from './Tooltip.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Tooltip card stacking', () => {
	// The A/B dock sits at z-[9999] ("above every overlay") and its fold chevron sticks out above it: a card opened by a button of the dock, with a
	// z-index below the dock, was drawn UNDER the chevron (second line of a wrapped hint cut). A hover card is the topmost layer by nature.
	it('the open card is above the A/B dock (z-[9999])', () => {
		render(
			<Tooltip content="A hint">
				<button>Agent</button>
			</Tooltip>,
		);
		fireEvent.pointerEnter(screen.getByRole('button', { name: 'Agent' }).parentElement as HTMLElement);
		act(() => void vi.advanceTimersByTime(400));
		const card = screen.getByTestId('tooltip-card');
		expect(card.className).toContain('z-[10000]');
		expect(card.className).not.toContain('z-50');
	});
});
