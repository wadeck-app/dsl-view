// A button waiting for a request used to flash (an instant request toggled its look twice in a frame) and, with its spinner or its
// "Saving..." label, changed width. The animation now shows only after a short delay, stays long enough to be read, keeps the look of
// the button, and each style leaves the button its size at rest.
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { Button } from './_Button.js';
import { LOADING_MIN_VISIBLE_MS, LOADING_SHOW_DELAY_MS, LOADING_STYLES } from './buttonLoading.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const button = () => screen.getByRole('button');
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('loading animation timing', () => {
	it('is off for a request that ends before the delay: no flash', () => {
		const { rerender } = render(<Button loading loadingStyle="dots">Save</Button>);
		advance(LOADING_SHOW_DELAY_MS - 10);
		expect(button()).not.toHaveAttribute('data-loading');
		rerender(<Button loadingStyle="dots">Save</Button>);
		advance(1000);
		expect(button()).not.toHaveAttribute('data-loading');
	});

	it('appears after the delay and stays at least the minimum once shown', () => {
		const { rerender } = render(<Button loading loadingStyle="dots">Save</Button>);
		advance(LOADING_SHOW_DELAY_MS + 1);
		expect(button()).toHaveAttribute('data-loading', 'dots');
		rerender(<Button loadingStyle="dots">Save</Button>);
		advance(LOADING_MIN_VISIBLE_MS - 50);
		expect(button()).toHaveAttribute('data-loading', 'dots');
		advance(100);
		expect(button()).not.toHaveAttribute('data-loading');
	});

	it('is busy and not clickable at once, even before the animation shows', () => {
		render(<Button loading>Save</Button>);
		expect(button()).toBeDisabled();
		expect(button()).toHaveAttribute('aria-busy', 'true');
	});
});

describe('the look while waiting', () => {
	it('keeps the colour of the variant: the muted "off" fill is for a button that is off', () => {
		render(<Button variant="primary" loading>Save</Button>);
		expect(button().className).not.toMatch(/disabled:bg-muted-bg|disabled:text-muted|disabled:opacity/);
		expect(button().className).toContain('bg-[var(--color-primary-solid)]');
	});

	it('an explicitly off button keeps its off look, loading or not', () => {
		render(<Button variant="primary" disabled loading>Save</Button>);
		expect(button().className).toContain('disabled:bg-muted-bg');
	});
});

describe.each(LOADING_STYLES.filter(style => style !== 'spinner'))('style %s', style => {
	it('keeps the label in the flow and adds nothing around the button', () => {
		render(<Button loading loadingStyle={style}>Save</Button>);
		advance(LOADING_SHOW_DELAY_MS + 1);
		expect(button()).toHaveAttribute('data-loading', style);
		expect(button()).toHaveTextContent('Save');
		// No icon of the wait is announced or in the flow: an svg (the ring) lives only inside an aria-hidden layer.
		for (const svg of Array.from(button().querySelectorAll('svg'))) {
			expect(svg.closest('[aria-hidden="true"]')).not.toBeNull();
		}
		// Nothing animated takes room in the flow: layers are absolutely placed.
		for (const layer of Array.from(button().querySelectorAll('[aria-hidden="true"]'))) {
			expect(layer.className).toContain('absolute');
		}
	});

	it('gives the button its own size back as soon as it stops', () => {
		const { rerender } = render(<Button loading loadingStyle={style}>Save</Button>);
		advance(LOADING_SHOW_DELAY_MS + 1);
		rerender(<Button loadingStyle={style}>Save</Button>);
		advance(LOADING_MIN_VISIBLE_MS + 1);
		expect(button().querySelector('[aria-hidden="true"]')).toBeNull();
		expect(button()).not.toBeDisabled();
	});
});

describe('spinner (default)', () => {
	it('shows the arc after the delay', () => {
		render(<Button loading>Save</Button>);
		expect(button().querySelector('svg')).toBeNull();
		advance(LOADING_SHOW_DELAY_MS + 1);
		expect(button().querySelector('svg')).not.toBeNull();
	});
});

describe('fill', () => {
	it('is a tint that grows from the left edge and never completes by itself', () => {
		render(<Button loading loadingStyle="fill">Save</Button>);
		advance(LOADING_SHOW_DELAY_MS + 1);
		const layer = button().querySelector('[data-loading-fill]')!;
		expect(layer.className).toContain('origin-left');
		expect(layer.className).toContain('animate-dsl-fill');
		expect(layer.className).toContain('motion-reduce:hidden');
	});
});

describe('ring', () => {
	it('fades the label out and shows one aria-hidden ring at the centre', () => {
		render(<Button loading loadingStyle="ring">Save</Button>);
		advance(LOADING_SHOW_DELAY_MS + 1);
		expect(button().querySelectorAll('svg')).toHaveLength(1);
		expect(button().querySelector('svg')!.closest('[aria-hidden="true"]')!.className).toContain('justify-center');
		expect(screen.getByText('Save').className).toContain('animate-dsl-fade-out');
	});
});

// The three registered buttons restate the union in their own file (the schema generator reads each file alone), so the lists are compared here.
describe('the registered buttons list every loading style', () => {
	it.each(['ActionButton.tsx', '../form/ButtonSave.tsx', '../form/ButtonSubmit.tsx'])('%s', file => {
		const source = readFileSync(resolve(__dirname, file), 'utf8');
		const union = /loadingStyle\?: ([^;]+);/.exec(source)![1]!.split('|').map(part => part.trim().replace(/'/g, ''));
		expect(union).toStrictEqual([...LOADING_STYLES]);
	});
});
