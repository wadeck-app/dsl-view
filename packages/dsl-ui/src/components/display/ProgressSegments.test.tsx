import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Progress } from './feedback/Progress.js';

// A bar that splits one total into several outcomes (running, failed, waiting, done): one stacked bar, in segments, with the words read aloud.
describe('Progress segments', () => {
	const segments = [
		{ value: 2, variant: 'default' as const, label: '2 running' },
		{ value: 1, variant: 'danger' as const, label: '1 failed' },
		{ value: 5, variant: 'success' as const, label: '5 done' },
	];

	it('draws one block per segment, each as wide as its share of max', () => {
		const { container } = render(<Progress segments={segments} max={10} />);
		const blocks = Array.from(container.querySelectorAll('[data-progress-segment]')) as HTMLElement[];
		expect(blocks.map((block) => block.style.width)).toEqual(['20%', '10%', '50%']);
		expect(blocks[1]).toHaveClass('bg-danger');
		expect(blocks[2]).toHaveClass('bg-success');
	});

	it('reads the segment labels as the value of the bar', () => {
		render(<Progress segments={segments} max={10} />);
		expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', '2 running, 1 failed, 5 done');
		expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '8');
	});

	it('supports the warning and muted variants', () => {
		const { container } = render(<Progress segments={[{ value: 1, variant: 'warning' }, { value: 1, variant: 'muted' }]} max={4} />);
		const blocks = Array.from(container.querySelectorAll('[data-progress-segment]'));
		expect(blocks[0]).toHaveClass('bg-warning');
		expect(blocks[1]).toHaveClass('bg-muted');
	});

	it('caps the segments at the max: a total over max does not overflow the track', () => {
		const { container } = render(<Progress segments={[{ value: 8 }, { value: 8 }]} max={10} />);
		const widths = Array.from(container.querySelectorAll('[data-progress-segment]')).map((block) => (block as HTMLElement).style.width);
		expect(widths).toEqual(['80%', '20%']);
	});

	it('ignores a negative or non numeric segment and reports it', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<Progress segments={[{ value: -3 }, { value: Number.NaN }, { value: 2 }]} max={4} />);
		const widths = Array.from(container.querySelectorAll('[data-progress-segment]')).map((block) => (block as HTMLElement).style.width);
		expect(widths).toEqual(['50%']);
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});

	it('segments and value together are reported, segments win', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<Progress value={9} segments={[{ value: 1 }]} max={10} />);
		expect(container.querySelectorAll('[data-progress-segment]')).toHaveLength(1);
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});

	it('without value and without segments the bar is empty and the mistake reported', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Progress />);
		expect(screen.getByRole('progressbar')).toBeInTheDocument();
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});

	it('the one-value bar is unchanged', () => {
		const { container } = render(<Progress value={30} />);
		expect(container.querySelector('[data-progress-segment]')).toBeNull();
		expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '30');
	});
});
