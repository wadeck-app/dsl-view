// A button waiting for a request used to flash (an instant request toggled its look twice in a frame) and, with its spinner or its
// "Saving..." label, changed width. The animation now shows only after a short delay, stays long enough to be read, keeps the look of
// the button, and each style leaves the button its size at rest.
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { Button } from './_Button.js';
import { LOADING_MIN_VISIBLE_MS, LOADING_STYLES } from './buttonLoading.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const button = () => screen.getByRole('button');
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('loading animation timing', () => {
	it('starts on the very render that is loading: nothing to wait for after a click', () => {
		render(<Button loading loadingStyle="dots">Save</Button>);
		expect(button()).toHaveAttribute('data-loading', 'dots');
	});

	it('an instant request still shows the animation for the minimum, then it goes', () => {
		const { rerender } = render(<Button loading loadingStyle="dots">Save</Button>);
		rerender(<Button loadingStyle="dots">Save</Button>);
		advance(LOADING_MIN_VISIBLE_MS - 50);
		expect(button()).toHaveAttribute('data-loading', 'dots');
		advance(100);
		expect(button()).not.toHaveAttribute('data-loading');
	});

	it('stays at least the minimum once shown', () => {
		const { rerender } = render(<Button loading loadingStyle="dots">Save</Button>);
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

// The four floating / label-level styles added after the first eight: they must be registered, not just implemented.
const NEW_STYLES = ['sparkle', 'shimmer', 'glow', 'stripes'] as const;

describe('the new loading styles are registered', () => {
	it.each(NEW_STYLES)('%s', style => {
		expect(LOADING_STYLES as readonly string[]).toContain(style);
	});
});

const VARIANTS = ['primary', 'secondary', 'ghost', 'danger'] as const;
// Any utility that can change the box of the button: spacing, size, gap, border width.
const BOX_TOKEN = /^(-?[mp][trblxyse]?-|w-|h-|min-|max-|size-|gap-|border(-[xytrbl])?(-\d+)?$|space-)/;

describe.each(LOADING_STYLES.filter(style => style !== 'spinner' && style !== 'none'))('style %s', style => {
	it.each(VARIANTS)('leaves the box of a %s button untouched and the busy state visible', variant => {
		const rest = render(<Button variant={variant} loadingStyle={style}>Save</Button>);
		const restTokens = button().className.split(' ');
		rest.unmount();
		render(<Button variant={variant} loading loadingStyle={style}>Save</Button>);
		const loadingTokens = button().className.split(' ');
		// Nothing that could resize the button is added...
		expect(loadingTokens.filter(token => !restTokens.includes(token) && BOX_TOKEN.test(token))).toStrictEqual([]);
		// ...and the only token that goes away is a disabled look (a waiting button keeps its colour).
		// (and the pointer cursor, which the progress cursor replaces)
		expect(restTokens.filter(token => !loadingTokens.includes(token) && !token.startsWith('disabled:') && token !== 'cursor-pointer')).toStrictEqual([]);
		expect(button()).toHaveAttribute('data-loading', style);
		expect(button()).toHaveAttribute('aria-busy', 'true');
		// Reduced motion has an answer for this style (a calm static cue), and the markup only uses tokens / currentColor.
		expect(button().outerHTML).toContain('motion-reduce:');
		expect(button().outerHTML).not.toMatch(/dark:|#[0-9a-fA-F]{3,8}\b|(?:bg|text|border|ring|shadow)-(?:red|blue|green|yellow|orange|purple|pink|gray|slate|zinc|white|black)\b/);
	});

	it('has every layer aria-hidden, pointer-events-none and absolutely placed', () => {
		render(<Button loading loadingStyle={style}>Save</Button>);
		// A direct child of the button is either the label wrapper (the one thing in the flow) or a layer.
		const children = Array.from(button().children).filter(child => child.textContent !== 'Save');
		for (const layer of children) {
			expect(layer.getAttribute('aria-hidden')).toBe('true');
			expect(layer.className).toContain('absolute');
			expect(layer.className).toContain('pointer-events-none');
		}
	});

	it('keeps the label in the flow and adds nothing around the button', () => {
		render(<Button loading loadingStyle={style}>Save</Button>);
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
		rerender(<Button loadingStyle={style}>Save</Button>);
		advance(LOADING_MIN_VISIBLE_MS + 1);
		expect(button().querySelector('[aria-hidden="true"]')).toBeNull();
		expect(button()).not.toBeDisabled();
	});
});

describe('spinner', () => {
	it('shows the arc at once', () => {
		render(<Button loading loadingStyle="spinner">Save</Button>);
		expect(button().querySelector('svg')).not.toBeNull();
	});

	it('takes no room: the arc is placed over the label, which stays in the flow unseen', () => {
		render(<Button loading loadingStyle="spinner">Save</Button>);
		const arc = button().querySelector('svg')!;
		expect(arc.getAttribute('class')).toContain('absolute');
		expect(button()).toHaveClass('relative');
		expect(screen.getByText('Save').className).toContain('opacity-0');
	});
});

describe('fill', () => {
	it('is a tint that grows from the left edge and never completes by itself', () => {
		render(<Button loading loadingStyle="fill">Save</Button>);
		const layer = button().querySelector('[data-loading-fill]')!;
		expect(layer.className).toContain('origin-left');
		expect(layer.className).toContain('animate-dsl-fill');
		expect(layer.className).toContain('motion-reduce:hidden');
	});
});

describe('ring', () => {
	it('fades the label out and shows one aria-hidden ring at the centre', () => {
		render(<Button loading loadingStyle="ring">Save</Button>);
		expect(button().querySelectorAll('svg')).toHaveLength(1);
		expect(button().querySelector('svg')!.closest('[aria-hidden="true"]')!.className).toContain('justify-center');
		expect(screen.getByText('Save').className).toContain('animate-dsl-fade-out');
	});
});

describe('sparkle', () => {
	it('floats 5 to 7 aria-hidden particles that are all out of the flow', () => {
		render(<Button loading loadingStyle="sparkle">Save</Button>);
		const particles = Array.from(button().querySelectorAll('[data-sparkle]'));
		expect(particles.length).toBeGreaterThanOrEqual(5);
		expect(particles.length).toBeLessThanOrEqual(7);
		for (const particle of particles) {
			expect(particle.className).toContain('absolute');
			expect(particle.className).toContain('animate-dsl-sparkle');
			expect(particle.className).toContain('motion-reduce:animate-none');
		}
		// Staggered: no two particles start together, and they do not all rise from the same x.
		expect(new Set(particles.map(p => (p as HTMLElement).style.animationDelay)).size).toBe(particles.length);
		expect(new Set(particles.map(p => (p as HTMLElement).style.left)).size).toBe(particles.length);
		// They must be able to leave the box: the button does not clip.
		expect(button().className).not.toContain('overflow-hidden');
	});
});

describe('shimmer', () => {
	it('moves a highlight inside the label only: no layer at all, the label is clipped to text', () => {
		render(<Button loading loadingStyle="shimmer">Save</Button>);
		expect(button().querySelector('[aria-hidden="true"]')).toBeNull();
		const label = screen.getByText('Save');
		expect(label.className).toContain('bg-clip-text');
		expect(label.className).toContain('animate-dsl-shimmer');
		// Reduced motion: the text is plain again (calm, a little dimmed), not left transparent.
		expect(label.className).toContain('motion-reduce:animate-none');
		expect(label.className).toContain('motion-reduce:[-webkit-text-fill-color:currentColor]');
	});
});

describe('glow', () => {
	it('is a halo layer that sits on the button box and spreads outside it, without clipping', () => {
		render(<Button loading loadingStyle="glow">Save</Button>);
		const layer = button().querySelector('[aria-hidden="true"]')!;
		expect(layer.className).toContain('animate-dsl-glow');
		expect(layer.className).toContain('motion-reduce:animate-none');
		expect(layer.className).toContain('inset-0');
		expect(button().className).not.toContain('overflow-hidden');
		// The static halo of reduced motion is in the base style, so it shows when the animation is off.
		expect((layer as HTMLElement).style.boxShadow).not.toBe('');
	});
});

describe('stripes', () => {
	it('moves low-contrast diagonal stripes clipped to the button shape', () => {
		render(<Button loading loadingStyle="stripes">Save</Button>);
		const layer = button().querySelector('[aria-hidden="true"]') as HTMLElement;
		expect(button().className).toContain('overflow-hidden');
		expect(layer.className).toContain('animate-dsl-stripes');
		expect(layer.className).toContain('motion-reduce:animate-none');
		expect(layer.style.backgroundImage).toContain('linear-gradient');
		expect(layer.style.backgroundImage).toContain('currentColor');
	});
});

describe('cursor while waiting', () => {
	it('keeps the cursor the button has at rest while it waits: no progress cursor, no forbidden one', () => {
		render(<Button loading>Save</Button>);
		expect(button()).toHaveClass('cursor-pointer', 'disabled:cursor-pointer');
		expect(button().className).not.toContain('cursor-not-allowed');
		expect(button().className).not.toContain('cursor-progress');
	});

	it('keeps the forbidden cursor for a button that is off', () => {
		render(<Button disabled>Save</Button>);
		expect(button().className).toContain('cursor-not-allowed');
		expect(button()).not.toHaveClass('cursor-progress');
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
