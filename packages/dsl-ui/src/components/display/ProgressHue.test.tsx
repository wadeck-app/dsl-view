import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { hueVariables } from '@dsl-ui/utils/colors/hueColors.js';
import { Progress } from './feedback/Progress.js';

const fillOf = (el: Element) => (el as HTMLElement).style.getPropertyValue('--hue-fill');
const indicator = (container: HTMLElement) => container.querySelector('[role="progressbar"] > div') as HTMLElement;
const segments = (container: HTMLElement) => Array.from(container.querySelectorAll('[data-progress-segment]'));
const spyError = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);

describe('Progress hue', () => {
	it('paints the filled part with the colour of the hue instead of the variant', () => {
		const { container } = render(<Progress value={40} hue={200} />);
		expect(fillOf(indicator(container))).toBe(hueVariables(200)['--hue-fill']);
		expect(indicator(container)).toHaveClass('bg-[var(--hue-fill)]');
		expect(indicator(container)).not.toHaveClass('bg-[var(--color-primary-solid)]');
	});

	it('without hue nothing changes: the variant class, no custom property', () => {
		const { container } = render(<Progress value={40} variant="success" />);
		expect(indicator(container)).toHaveClass('bg-success');
		expect(fillOf(indicator(container))).toBe('');
	});

	it('hue and variant together: the hue wins and it is reported', () => {
		const error = spyError();
		const { container } = render(<Progress value={40} hue={90} variant="danger" />);
		expect(fillOf(indicator(container))).toBe(hueVariables(90)['--hue-fill']);
		expect(indicator(container)).not.toHaveClass('bg-danger');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] has both hue and variant'));
	});

	it('hue 0 is a hue (not "no hue")', () => {
		const { container } = render(<Progress value={40} hue={0} />);
		expect(fillOf(indicator(container))).toBe(hueVariables(0)['--hue-fill']);
	});

	it('an odd hue is reported and the bar keeps its variant', () => {
		const error = spyError();
		const { container } = render(<Progress value={40} hue={'red' as unknown as number} variant="success" />);
		expect(indicator(container)).toHaveClass('bg-success');
		expect(fillOf(indicator(container))).toBe('');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] hue'));
	});

	it('an out-of-range hue wraps modulo 360 and is reported', () => {
		const error = spyError();
		const { container } = render(<Progress value={40} hue={-30} />);
		expect(fillOf(indicator(container))).toBe(hueVariables(330)['--hue-fill']);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('wrapped'));
	});

	it('hue keeps the span (from) geometry', () => {
		const { container } = render(<Progress from={20} value={60} hue={10} />);
		expect(indicator(container).style.marginLeft).toBe('20%');
		expect(indicator(container).style.width).toBe('40%');
	});

	it('each segment may carry its own hue; the others keep their variant', () => {
		const { container } = render(<Progress segments={[{ value: 20, hue: 10 }, { value: 30, hue: 250 }, { value: 10, variant: 'danger' }]} />);
		const parts = segments(container);
		expect(fillOf(parts[0]!)).toBe(hueVariables(10)['--hue-fill']);
		expect(fillOf(parts[1]!)).toBe(hueVariables(250)['--hue-fill']);
		expect(fillOf(parts[2]!)).toBe('');
		expect(parts[2]).toHaveClass('bg-danger');
		expect((parts[0] as HTMLElement).style.width).toBe('20%');
	});

	it('a segment with hue and variant: the hue wins and it is reported', () => {
		const error = spyError();
		const { container } = render(<Progress segments={[{ value: 20, hue: 10, variant: 'success' }]} />);
		expect(fillOf(segments(container)[0]!)).toBe(hueVariables(10)['--hue-fill']);
		expect(segments(container)[0]).not.toHaveClass('bg-success');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] a segment has both hue and variant'));
	});

	it('an odd segment hue is reported and that segment keeps its variant', () => {
		const error = spyError();
		const { container } = render(<Progress segments={[{ value: 20, hue: NaN, variant: 'success' }]} />);
		expect(segments(container)[0]).toHaveClass('bg-success');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] hue'));
	});

	it('a top-level hue with segments is reported and not applied to them', () => {
		const error = spyError();
		const { container } = render(<Progress hue={10} segments={[{ value: 20 }]} />);
		expect(fillOf(segments(container)[0]!)).toBe('');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Progress] hue is not used with segments'));
	});
});
