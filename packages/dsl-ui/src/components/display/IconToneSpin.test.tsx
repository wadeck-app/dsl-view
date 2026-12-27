import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Icon } from './icons/Icon.js';
import { Text } from './text/Text.js';

// A status icon (running, done, failed) takes its colour from the same tone names as Text, and a running one turns: no module draws its own.
describe('Icon tone and spin', () => {
	it('has no colour class of its own without a tone (it keeps the text colour around it)', () => {
		const { container } = render(<Icon name="check" />);
		expect(container.querySelector('svg')?.getAttribute('class')).not.toMatch(/text-/);
	});

	it.each(['muted', 'danger', 'success', 'warning'] as const)('tone %s uses the colour class of the Text tone', tone => {
		const { container: iconBox } = render(<Icon name="check" tone={tone} />);
		const { container: textBox } = render(<Text text="x" tone={tone} />);
		const textClass = (textBox.firstElementChild as HTMLElement).className.split(' ').find(c => c.startsWith('text-') && c !== 'text-sm' && c !== 'text-xs') as string;
		expect(textClass).toBeTruthy();
		expect(iconBox.querySelector('svg')).toHaveClass(textClass);
	});

	it('spin turns the icon and stops under reduced motion', () => {
		const { container } = render(<Icon name="rotate-cw" spin />);
		const svg = container.querySelector('svg') as SVGElement;
		expect(svg).toHaveClass('animate-spin');
		expect(svg).toHaveClass('motion-reduce:animate-none');
	});

	it('without spin the icon does not turn', () => {
		const { container } = render(<Icon name="rotate-cw" />);
		expect(container.querySelector('svg')).not.toHaveClass('animate-spin');
	});

	it('an unknown tone is reported and the icon keeps the text colour', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<Icon name="check" tone={'pink' as never} />);
		expect(container.querySelector('svg')?.getAttribute('class')).not.toMatch(/text-/);
		expect(error.mock.calls.length + warn.mock.calls.length).toBeGreaterThan(0);
		error.mockRestore();
		warn.mockRestore();
	});
});
