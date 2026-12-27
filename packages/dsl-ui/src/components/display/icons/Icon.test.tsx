import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as publicApi from '@dsl-ui/index.js';
import { Icon } from './Icon.js';
import { ICON_NAMES } from './iconByName.js';

afterEach(() => {
	vi.restoreAllMocks();
});

const svgOf = (container: HTMLElement) => container.querySelector('svg') as SVGElement;

describe('Icon', () => {
	it('is exported from the package entry, as the other components are', () => {
		expect(publicApi.Icon).toBe(Icon);
	});

	it('draws the named icon, decorative by default: hidden from assistive technology, no role', () => {
		const { container } = render(<Icon name="check" />);
		const svg = svgOf(container);
		expect(svg).toBeInTheDocument();
		expect(svg).toHaveAttribute('aria-hidden', 'true');
		expect(screen.queryByRole('img')).toBeNull();
	});

	it('every name of the shared vocabulary draws an svg', () => {
		for (const name of ICON_NAMES) {
			const { container, unmount } = render(<Icon name={name} />);
			expect(svgOf(container), name).toBeInTheDocument();
			unmount();
		}
	});

	it('uses the current text colour: it sets no colour of its own', () => {
		const { container } = render(<Icon name="check" />);
		const svg = svgOf(container);
		expect(svg).toHaveAttribute('stroke', 'currentColor');
		expect(svg.getAttribute('class')).not.toMatch(/text-/);
	});

	describe('size', () => {
		it.each([
			['xs', 'h-3 w-3'],
			['sm', 'h-3.5 w-3.5'],
			['md', 'h-4 w-4'],
		] as const)('%s is %s', (size, classes) => {
			const { container } = render(<Icon name="check" size={size} />);
			expect(svgOf(container)).toHaveClass(...classes.split(' '));
		});

		it('is sm by default, the size of the icons of a YAML button', () => {
			const { container } = render(<Icon name="check" />);
			expect(svgOf(container)).toHaveClass('h-3.5', 'w-3.5');
		});

		it('an unknown size is reported with the allowed values and falls back to sm', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			const { container } = render(<Icon name="check" size={'huge' as never} />);
			expect(svgOf(container)).toHaveClass('h-3.5', 'w-3.5');
			expect(svgOf(container).getAttribute('class')).not.toContain('undefined');
			const message = String(warn.mock.calls[0]![0]);
			expect(message).toContain('[Icon] unknown size "huge"');
			expect(message).toContain('Allowed values: xs, sm, md.');
		});
	});

	describe('label', () => {
		it('makes the icon an image with that name', () => {
			render(<Icon name="check" label="Done" />);
			const image = screen.getByRole('img', { name: 'Done' });
			expect(image).toBeInTheDocument();
			expect(image.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
		});

		it('an empty label is no label: the icon stays decorative', () => {
			const { container } = render(<Icon name="check" label="" />);
			expect(screen.queryByRole('img')).toBeNull();
			expect(svgOf(container)).toHaveAttribute('aria-hidden', 'true');
		});

		it('a label that is not a text is reported and the icon stays decorative', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<Icon name="check" label={{ a: 1 } as never} />);
			expect(screen.queryByRole('img')).toBeNull();
			expect(String(warn.mock.calls[0]![0])).toContain('[Icon] label expects a text');
		});

		it('the labelled icon keeps its size', () => {
			const { container } = render(<Icon name="check" size="md" label="Done" />);
			expect(svgOf(container)).toHaveClass('h-4', 'w-4');
		});
	});

	describe('unknown name', () => {
		it('is reported once, by the shared icon vocabulary, with the supported names, and nothing is drawn', () => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
			const { container, rerender } = render(<Icon name="no-such-icon" />);
			rerender(<Icon name="no-such-icon" />);
			expect(container).toBeEmptyDOMElement();
			expect(error).toHaveBeenCalledTimes(1);
			const message = String(error.mock.calls[0]![0]);
			expect(message).toContain('[Icon] unknown icon "no-such-icon"');
			expect(message).toContain(ICON_NAMES.join(', '));
		});

		it('a labelled icon with an unknown name draws nothing either: no image without a picture', () => {
			vi.spyOn(console, 'error').mockImplementation(() => undefined);
			const { container } = render(<Icon name="no-such-icon" label="Done" />);
			expect(container).toBeEmptyDOMElement();
		});

		it.each([undefined, null, '', 0, {}, []])('a missing or odd name (%j) draws nothing and says the name is needed', odd => {
			const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
			const { container } = render(<Icon name={odd as never} />);
			expect(container).toBeEmptyDOMElement();
			expect(String(error.mock.calls[0]![0])).toContain('[Icon] name');
		});
	});
});
