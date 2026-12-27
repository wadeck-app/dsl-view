import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Icon } from './icons/Icon.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Icon invisible', () => {
	it('keeps the box of the icon and hides it: the check column of a menu where only the chosen item shows its mark', () => {
		const visible = render(<Icon name="check" size="md" />);
		const visibleSvg = visible.container.querySelector('svg') as SVGElement;
		const hidden = render(<Icon name="check" size="md" invisible />);
		const wrapper = hidden.container.firstElementChild as HTMLElement;
		expect(wrapper.className).toContain('invisible');
		expect(wrapper.className).toContain('inline-flex');
		const hiddenSvg = wrapper.querySelector('svg') as SVGElement;
		expect(hiddenSvg.getAttribute('class')).toBe(visibleSvg.getAttribute('class'));
	});

	it('is hidden from assistive technology and has no role', () => {
		const { container } = render(<Icon name="check" invisible />);
		expect((container.firstElementChild as HTMLElement).getAttribute('aria-hidden')).toBe('true');
		expect(screen.queryByRole('img')).toBeNull();
	});

	it('reports a label given with invisible and does not expose it', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		render(<Icon name="check" label="Done" invisible />);
		expect(screen.queryByRole('img')).toBeNull();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('invisible'));
	});

	it('draws nothing visible different when invisible is false', () => {
		const { container } = render(<Icon name="check" invisible={false} />);
		expect(container.firstElementChild?.tagName.toLowerCase()).toBe('svg');
	});
});
