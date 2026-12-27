import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DateText } from './text/DateText.js';

const AT = Date.UTC(2026, 9, 24, 18, 38, 5, 123);

describe('DateText tone, size and milliseconds', () => {
	it('tone and size dress the time element like a Text', () => {
		const { container } = render(<DateText value={AT} tone="muted" size="xs" />);
		const time = container.querySelector('time') as HTMLElement;
		expect(time).toHaveClass('text-muted', 'text-xs');
	});

	it('without tone and size it adds no colour or size (the surrounding text decides)', () => {
		const { container } = render(<DateText value={AT} />);
		const time = container.querySelector('time') as HTMLElement;
		expect(time.className).not.toMatch(/text-/);
	});

	it('milliseconds shows the fraction of the second after the seconds', () => {
		const { container } = render(<DateText value={AT} part="time" milliseconds />);
		expect(container.querySelector('time')?.textContent).toMatch(/\d{2}:\d{2}:\d{2}[.,]123$/);
	});

	it('milliseconds with the date and time keeps the date before the clock', () => {
		const { container } = render(<DateText value={AT} milliseconds />);
		expect(container.querySelector('time')?.textContent).toMatch(/2026.*\d{2}:\d{2}:\d{2}[.,]123$/);
	});

	it('the exact instant stays the tooltip and the datetime attribute', () => {
		render(<DateText value={AT} milliseconds />);
		expect(document.querySelector('time')).toHaveAttribute('datetime', '2026-10-24T18:38:05.123Z');
	});
});
