import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Progress } from './feedback/Progress.js';

// A bar that covers a span of the total (a step that ran from 20 to 60 of a 100 s run): `from` is where the filled part starts, `value` where it ends.
describe('Progress from', () => {
	const indicator = (container: HTMLElement) => container.querySelector('[role="progressbar"] > div') as HTMLElement;

	it('starts the filled part at from and ends it at value', () => {
		const { container } = render(<Progress from={20} value={60} max={100} />);
		expect(indicator(container).style.marginLeft).toBe('20%');
		expect(indicator(container).style.width).toBe('40%');
	});

	it('without from the bar fills from the start, as before', () => {
		const { container } = render(<Progress value={60} max={100} />);
		expect(indicator(container).style.marginLeft).toBe('');
		expect(indicator(container).style.width).toBe('60%');
	});

	it('reads the span aloud when no valueLabel is given', () => {
		const { getByRole } = render(<Progress from={20} value={60} max={100} />);
		expect(getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'from 20 to 60 of 100');
	});

	it('a from at or after value is reported and draws an empty bar', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<Progress from={70} value={60} max={100} />);
		expect(indicator(container).style.width).toBe('0%');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] from'));
		error.mockRestore();
	});

	it('a negative or non numeric from is reported and ignored', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<Progress from={-5} value={60} max={100} />);
		expect(indicator(container).style.width).toBe('60%');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] from'));
		error.mockRestore();
	});

	it('from with segments is reported and ignored', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Progress from={10} segments={[{ value: 2 }]} max={10} />);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] from'));
		error.mockRestore();
	});
});
