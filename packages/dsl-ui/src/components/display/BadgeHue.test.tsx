import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { hueVariables } from '@dsl-ui/utils/colors/hueColors.js';
import { Badge } from './labels/Badge.js';

const spyError = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);
const root = (container: HTMLElement) => container.firstChild as HTMLElement;

describe('Badge numeric hue', () => {
	it('draws the tint, border and ink from the hue', () => {
		const { container } = render(<Badge label="Step 3" hue={140} />);
		const badge = root(container);
		const vars = hueVariables(140);
		expect(badge.style.getPropertyValue('--hue-tint')).toBe(vars['--hue-tint']);
		expect(badge.style.getPropertyValue('--hue-ink')).toBe(vars['--hue-ink']);
		expect(badge.style.getPropertyValue('--hue-fill')).toBe(vars['--hue-fill']);
		expect(badge).toHaveClass('bg-[var(--hue-tint)]', 'text-[var(--hue-ink)]', 'border', 'border-[var(--hue-fill)]');
		expect(badge).not.toHaveClass('border-dashed');
	});

	it('dashed gives a dashed border', () => {
		const { container } = render(<Badge label="Step 3" hue={140} dashed />);
		expect(root(container)).toHaveClass('border-dashed');
	});

	it('dashed without a numeric hue is reported and ignored', () => {
		const error = spyError();
		const { container } = render(<Badge label="x" dashed />);
		expect(root(container)).not.toHaveClass('border-dashed');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Badge] "x" has dashed without a numeric hue'));
	});

	it('hue 0 is a hue', () => {
		const { container } = render(<Badge label="x" hue={0} />);
		expect(root(container)).toHaveClass('bg-[var(--hue-tint)]');
	});

	it('hue and variant together: the hue wins and it is reported', () => {
		const error = spyError();
		const { container } = render(<Badge label="x" hue={10} variant="danger" />);
		expect(root(container)).toHaveClass('bg-[var(--hue-tint)]');
		expect(root(container)).not.toHaveClass('bg-danger');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[Badge] "x" has both hue and variant'));
	});

	it('an out-of-range hue wraps and is reported; a text that is not a named hue is reported and ignored', () => {
		const error = spyError();
		const { container } = render(<Badge label="x" hue={400} />);
		expect(root(container).style.getPropertyValue('--hue-fill')).toBe(hueVariables(40)['--hue-fill']);
		expect(error).toHaveBeenCalledWith(expect.stringContaining('wrapped'));
		const second = render(<Badge label="y" hue={NaN as unknown as number} variant="success" />);
		expect(root(second.container)).toHaveClass('bg-success');
		expect(root(second.container).style.getPropertyValue('--hue-fill')).toBe('');
	});

	it('the named hues keep working, with no custom property', () => {
		const { container } = render(<Badge label="x" hue="purple" />);
		expect(root(container)).toHaveClass('bg-hue-purple-bg', 'text-hue-purple');
		expect(root(container).style.getPropertyValue('--hue-fill')).toBe('');
	});

	it('stays removable: the cross still calls onRemove and the border is kept', () => {
		const onRemove = vi.fn();
		const { container } = render(<Badge label="x" hue={10} onRemove={onRemove} />);
		fireEvent.click(screen.getByRole('button', { name: 'Remove x' }));
		expect(onRemove).toHaveBeenCalledTimes(1);
		expect(root(container)).toHaveClass('border-[var(--hue-fill)]');
	});
});
