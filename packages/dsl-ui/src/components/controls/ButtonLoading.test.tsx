// A button waiting for a request shows one effect: a lit ring just outside its border. It starts on the click render, stays long enough
// to be read, never changes the box of the button nor its label, and has a calm still answer to reduced motion.
import { act, render, screen } from '@testing-library/react';
import { Home } from 'lucide-react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { ActionButton } from './buttons/ActionButton.js';
import { Button } from './buttons/_Button.js';
import { DEFAULT_LOADING_STYLE, LOADING_MIN_VISIBLE_MS, LOADING_STYLES, comets } from './buttons/buttonLoading.js';
import { IconButton } from './buttons/IconButton.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const button = () => screen.getByRole('button');
const ring = () => button().querySelector<HTMLElement>('[data-loading-ring]');
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('the styles', () => {
	it('are orbit and none, and orbit is the default', () => {
		expect([...LOADING_STYLES]).toStrictEqual(['orbit', 'none']);
		expect(DEFAULT_LOADING_STYLE).toBe('orbit');
	});
});

describe('loading animation timing', () => {
	it('starts on the very render that is loading, without any style named: nothing to wait for after a click', () => {
		render(<Button loading>Save</Button>);
		expect(button()).toHaveAttribute('data-loading', 'orbit');
		expect(ring()).not.toBeNull();
	});

	it('an instant request still shows the ring for the minimum, then it goes', () => {
		const { rerender } = render(<Button loading>Save</Button>);
		rerender(<Button>Save</Button>);
		advance(LOADING_MIN_VISIBLE_MS - 50);
		expect(ring()).not.toBeNull();
		expect(button()).toHaveAttribute('data-loading', 'orbit');
		advance(100);
		expect(ring()).toBeNull();
		expect(button()).not.toHaveAttribute('data-loading');
	});

	it('is busy and not clickable at once', () => {
		render(<Button loading>Save</Button>);
		expect(button()).toBeDisabled();
		expect(button()).toHaveAttribute('aria-busy', 'true');
	});

	it('is back to a clickable button with no ring once it stops', () => {
		const { rerender } = render(<Button loading>Save</Button>);
		rerender(<Button>Save</Button>);
		advance(LOADING_MIN_VISIBLE_MS + 1);
		expect(button().querySelector('[aria-hidden="true"]')).toBeNull();
		expect(button()).not.toBeDisabled();
	});
});

describe('the ring', () => {
	it('is one aria-hidden, pointer-events-none, absolutely placed layer, 2px outside the border box', () => {
		render(<Button loading>Save</Button>);
		const layer = ring()!;
		expect(layer.parentElement).toBe(button());
		expect(layer.getAttribute('aria-hidden')).toBe('true');
		expect(layer).toHaveClass('absolute', 'pointer-events-none', '-inset-[2px]');
		// Every layer inside it is absolutely placed too: nothing takes room.
		for (const inner of Array.from(layer.querySelectorAll('span'))) {
			expect(inner).toHaveClass('absolute');
		}
		// The glow is a filter on the parent of the masked ring: a mask would cut it.
		expect(layer.style.filter).toContain('drop-shadow');
		expect((layer.firstElementChild as HTMLElement).style.padding).toBe('2px');
	});

	it('is never clipped: the button does not hide its overflow, and it is the positioning context of the ring', () => {
		render(<Button loading>Save</Button>);
		expect(button()).toHaveClass('relative');
		expect(button().className).not.toContain('overflow-hidden');
	});

	it('turns, and has a calm still answer to reduced motion', () => {
		render(<Button loading>Save</Button>);
		const turning = button().querySelector('.animate-dsl-ring-turn')!;
		expect(turning).toHaveClass('motion-reduce:hidden');
		const still = Array.from(ring()!.querySelectorAll<HTMLElement>('span')).find(el => el.classList.contains('motion-reduce:block'))!;
		expect(still).toHaveClass('hidden');
		expect(still.style.background).toContain('white');
	});

	it('shows two comets of the page ink and the accent, with the tokens of the theme (no hard-coded colour)', () => {
		render(<Button loading>Save</Button>);
		const gradient = button().querySelector<HTMLElement>('.animate-dsl-ring-turn')!.style.background;
		expect(gradient).toContain('conic-gradient');
		expect(gradient.match(/var\(--color-content\)/g)).toHaveLength(2);
		expect(gradient).toContain('var(--color-primary-solid)');
		// (the #000 of the mask only says "opaque"; it is never drawn)
		expect(button().outerHTML).not.toContain('dark:');
		expect(gradient).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
	});

	it('is not drawn on a stack-shaped button, which owns its own look', () => {
		render(<Button loading shape="stack">Pick</Button>);
		expect(ring()).toBeNull();
	});
});

describe('comets', () => {
	it('spreads `count` comets evenly: each one ends on its head at an equal share of the turn', () => {
		expect(comets(2, 14, 'HEAD')).toBe(
			'conic-gradient(from 0deg, transparent 0%, transparent 36%, var(--color-primary-solid) 47.2%, HEAD 50%, transparent 50.1%, transparent 86%, var(--color-primary-solid) 97.2%, HEAD 100%)',
		);
	});
});

describe('the box and the label', () => {
	// Any utility that can change the box of the button: spacing, size, gap, border width.
	const BOX_TOKEN = /^(-?[mp][trblxyse]?-|w-|h-|min-|max-|size-|gap-|border(-[xytrbl])?(-\d+)?$|space-)/;

	it.each(['primary', 'secondary', 'ghost', 'danger'] as const)('adds nothing that can resize a %s button and keeps its label as it is', variant => {
		const rest = render(<Button variant={variant}>Save</Button>);
		const restTokens = button().className.split(' ');
		rest.unmount();
		render(<Button variant={variant} loading>Save</Button>);
		const loadingTokens = button().className.split(' ');
		expect(loadingTokens.filter(token => !restTokens.includes(token) && BOX_TOKEN.test(token))).toStrictEqual([]);
		// The only tokens that go away are the disabled look and the pointer cursor (replaced by the one of a waiting button).
		expect(restTokens.filter(token => !loadingTokens.includes(token) && !token.startsWith('disabled:') && token !== 'cursor-pointer')).toStrictEqual([]);
		// The label is the very text node of the button, not wrapped, dimmed or swapped.
		expect(button().firstChild!.nodeType).toBe(Node.TEXT_NODE);
		expect(button().firstChild!.textContent).toBe('Save');
		expect(button().className).not.toMatch(/opacity-/);
	});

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

describe('none', () => {
	it('is busy and not clickable but draws nothing, adds no class and keeps the label: a wrapper draws its own', () => {
		const rest = render(<Button>Save</Button>);
		const restTokens = button().className.split(' ');
		rest.unmount();
		render(<Button loading loadingStyle="none">Save</Button>);
		expect(button()).toBeDisabled();
		expect(button()).toHaveAttribute('aria-busy', 'true');
		expect(button().querySelector('[aria-hidden="true"]')).toBeNull();
		expect(button()).not.toHaveClass('relative');
		expect(button().className.split(' ').filter(token => !restTokens.includes(token) && !token.startsWith('disabled:'))).toStrictEqual([]);
		expect(button()).toHaveTextContent('Save');
	});
});

describe('through the buttons built on Button', () => {
	it('IconButton with loading shows the ring and keeps its square size', () => {
		render(<IconButton icon={<Home />} aria-label="Home" size="icon-sm" loading />);
		expect(ring()).not.toBeNull();
		expect(button()).toBeDisabled();
		expect(button()).toHaveClass('h-[calc(var(--leading-xs,1rem)+0.625rem)]', 'w-[calc(var(--leading-xs,1rem)+0.625rem)]', 'p-0');
		// The icon stays the first thing in the flow.
		expect(button().firstElementChild!.tagName.toLowerCase()).toBe('svg');
	});

	it('ActionButton shows the ring while its action runs, and keeps its icon and label', () => {
		render(<ActionButton action="a" label="Push" icon="rocket" onAction={vi.fn()} actionPending={{ a: true }} />);
		expect(ring()).not.toBeNull();
		expect(button()).toHaveTextContent('Push');
		expect(button().querySelectorAll('svg')).toHaveLength(1);
	});

	it('ActionButton with none draws no ring while its action runs', () => {
		render(<ActionButton action="a" label="Push" onAction={vi.fn()} actionPending={{ a: true }} loadingStyle="none" />);
		expect(ring()).toBeNull();
		expect(button()).toBeDisabled();
	});
});

describe('cursor while waiting', () => {
	it('keeps the cursor the button has at rest while it waits: no forbidden one', () => {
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
	it.each(['buttons/ActionButton.tsx', '../form/actions/ButtonSave.tsx', '../form/actions/ButtonSubmit.tsx'])('%s', file => {
		const source = readFileSync(resolve(__dirname, file), 'utf8');
		const union = /loadingStyle\?: ([^;]+);/.exec(source)![1]!.split('|').map(part => part.trim().replace(/'/g, ''));
		expect(union).toStrictEqual([...LOADING_STYLES]);
	});
});
