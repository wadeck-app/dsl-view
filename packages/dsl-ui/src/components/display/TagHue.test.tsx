import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { hueVariables } from '@dsl-ui/utils/colors/hueColors.js';
import { Tag } from './labels/Tag.js';

const spyError = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);
const root = (container: HTMLElement) => container.firstChild as HTMLElement;

describe('Tag numeric hue', () => {
	it('draws the tint, border and ink from the hue and drops the palette', () => {
		const { container } = render(<Tag label="Step 3" hue={140} />);
		const tag = root(container);
		const vars = hueVariables(140);
		expect(tag.style.getPropertyValue('--hue-tint')).toBe(vars['--hue-tint']);
		expect(tag.style.getPropertyValue('--hue-ink')).toBe(vars['--hue-ink']);
		expect(tag.style.getPropertyValue('--hue-fill')).toBe(vars['--hue-fill']);
		expect(tag).toHaveClass('bg-[var(--hue-tint)]', 'text-[var(--hue-ink)]', 'border', 'border-[var(--hue-fill)]');
		expect(tag).not.toHaveClass('border-dashed', 'bg-muted-bg');
	});

	it('hue 0 is a hue', () => {
		const { container } = render(<Tag label="x" hue={0} />);
		expect(root(container)).toHaveClass('bg-[var(--hue-tint)]');
	});

	it('dashed gives a dashed border', () => {
		const { container } = render(<Tag label="Step 3" hue={140} dashed />);
		expect(root(container)).toHaveClass('border-dashed');
	});

	it('dashed without a numeric hue is reported and ignored', () => {
		const error = spyError();
		const { container } = render(<Tag label="x" dashed />);
		expect(root(container)).not.toHaveClass('border-dashed');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Tag] "x" has dashed without a numeric hue'));
	});

	it('hue and color together: the hue wins and it is reported', () => {
		const error = spyError();
		const { container } = render(<Tag label="x" hue={10} color="blue" />);
		expect(root(container)).toHaveClass('bg-[var(--hue-tint)]');
		expect(root(container)).not.toHaveClass('bg-blue-100');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Tag] "x" has both hue and color'));
	});

	it('without hue the named palette is drawn as before', () => {
		const { container } = render(<Tag label="x" color="green" />);
		expect(root(container)).toHaveClass('bg-green-100', 'text-green-800');
		expect(root(container).getAttribute('style')).toBeNull();
	});

	it('a hue that is not a number is reported and the palette is kept', () => {
		const error = spyError();
		const { container } = render(<Tag label="x" hue={'blue' as unknown as number} />);
		expect(root(container)).toHaveClass('bg-muted-bg');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Tag]'));
	});
});
