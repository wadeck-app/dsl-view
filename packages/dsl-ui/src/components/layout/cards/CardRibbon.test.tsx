// A ribbon hangs from the top edge of a Card. The card owns it (flat props, drawn in its own 16px positioned row), so there is nothing to place
// and nothing to check about a container: it cannot be misplaced, and the page compiler checks each prop.
import { act, fireEvent, render, screen } from '@testing-library/react';
import { Rocket } from 'lucide-react';
import type { ComponentProps } from 'react';
import { beforeEach, describe, expect, expectTypeOf, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
import type { BadgeVariant } from '@dsl-ui/components/display/labels/Badge.js';
import { ribbonColourClasses } from './_CardRibbon.js';
import { Card } from './Card.js';

// The element is not focusable (plain text): the card opens after a pointer rest, as for a sighted mouse user.
function pointerRest(element: Element): HTMLElement {
	vi.useFakeTimers();
	try {
		fireEvent.pointerEnter(element);
		act(() => {
			vi.advanceTimersByTime(400);
		});
	} finally {
		vi.useRealTimers();
	}
	return screen.getByTestId('tooltip-card');
}


beforeEach(() => resetReportedMessages());

// Odd values on purpose (a YAML page can send anything): the props arrive untyped.
function ribbonOf(props: Record<string, unknown>) {
	const { container } = render(
		<Card {...(props as Record<string, never>)}>
			<p>Nightly import</p>
		</Card>
	);
	return { container, ribbon: container.querySelector('[data-top-ribbon]') as HTMLElement | null };
}

describe('Card ribbon', () => {
	it('draws the label in a 16px positioned row above the content, inside the card', () => {
		const { container, ribbon } = ribbonOf({ ribbonLabel: 'Cron' });
		expect(ribbon?.textContent).toBe('Cron');
		const row = ribbon!.parentElement as HTMLElement;
		expect(row.className.split(' ')).toEqual(expect.arrayContaining(['relative', 'h-4', 'shrink-0']));
		expect(container.firstElementChild!.contains(row)).toBe(true);
		expect(row.compareDocumentPosition(screen.getByText('Nightly import')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
	});

	it('hangs centred from the top edge, 16px high with a pinned line', () => {
		const classes = ribbonOf({ ribbonLabel: 'Cron' }).ribbon!.className.split(' ');
		for (const c of ['absolute', 'top-0', 'left-1/2', '-translate-x-1/2', 'rounded-b', 'text-xs', 'h-4', 'leading-4']) {
			expect(classes).toContain(c);
		}
	});

	it('adds no row without a ribbon', () => {
		const { container } = ribbonOf({});
		expect(container.querySelector('.h-4')).toBeNull();
	});

	it('shows a tooltip (no native title) and a decorative icon, given as a component or a name', () => {
		const withComponent = ribbonOf({ ribbonLabel: 'Cron', ribbonTitle: 'Scheduled job', ribbonIcon: Rocket });
		expect(withComponent.ribbon!.getAttribute('title')).toBeNull();
		expect(pointerRest(screen.getByText('Cron'))).toHaveTextContent('Scheduled job');
		expect(screen.getByRole('tooltip')).toHaveTextContent('Scheduled job');
		expect(withComponent.ribbon!.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
		expect(ribbonOf({ ribbonLabel: 'Cron', ribbonIcon: 'rocket' }).ribbon!.querySelector('svg')).not.toBeNull();
	});

	it('takes its colours from ribbonVariant (the Badge names), default neutral, and lets ribbonClassName add host colour tokens', () => {
		expect(ribbonOf({ ribbonLabel: 'A', ribbonVariant: 'danger' }).ribbon!.className).toContain('bg-danger-bg');
		expect(ribbonOf({ ribbonLabel: 'A' }).ribbon!.className).toContain('bg-muted-bg');
		expect(ribbonOf({ ribbonLabel: 'A', ribbonClassName: 'bg-tag-cron-bg text-tag-cron' }).ribbon!.className).toContain('bg-tag-cron-bg text-tag-cron');
	});

	it('a host background and text colour REPLACE the variant colours, they are not added after them (Tailwind order of the stylesheet decides, not the attribute)', () => {
		const classes = ribbonOf({ ribbonLabel: 'A', ribbonClassName: 'bg-tag-cron-bg text-tag-cron' }).ribbon!.className.split(' ');
		expect(classes).toEqual(expect.arrayContaining(['bg-tag-cron-bg', 'text-tag-cron']));
		expect(classes).not.toContain('bg-muted-bg');
		expect(classes).not.toContain('text-muted');
	});

	it('a host class that is not a colour keeps the variant colours', () => {
		const classes = ribbonOf({ ribbonLabel: 'A', ribbonVariant: 'danger', ribbonClassName: 'uppercase text-sm' }).ribbon!.className.split(' ');
		expect(classes).toEqual(expect.arrayContaining(['bg-danger-bg', 'text-danger-text', 'uppercase', 'text-sm']));
	});

	it('only the group the host repaints is replaced: a background alone keeps the text colour', () => {
		const classes = ribbonOf({ ribbonLabel: 'A', ribbonVariant: 'danger', ribbonClassName: 'bg-tag-cron-bg' }).ribbon!.className.split(' ');
		expect(classes).toContain('bg-tag-cron-bg');
		expect(classes).toContain('text-danger-text');
		expect(classes).not.toContain('bg-danger-bg');
	});

	it('ribbonColourClasses leaves the variant alone for no className, a state variant or a size', () => {
		const variant = 'bg-muted-bg text-muted';
		expect(ribbonColourClasses(variant, undefined)).toBe(variant);
		expect(ribbonColourClasses(variant, 'hover:bg-primary-light')).toBe(variant);
		expect(ribbonColourClasses(variant, 'text-xs')).toBe(variant);
		expect(ribbonColourClasses(variant, 'bg-x')).toBe('text-muted');
		expect(ribbonColourClasses(variant, 'text-x')).toBe('bg-muted-bg');
	});

	it('reports an unknown variant once and falls back to neutral', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		expect(ribbonOf({ ribbonLabel: 'A', ribbonVariant: 'purple' }).ribbon!.className).toContain('bg-muted-bg');
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('purple'))).toBe(true);
		error.mockRestore();
		warn.mockRestore();
	});

	it('shows no icon and reports for an unknown icon name or a value that is neither a name nor a component', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		expect(ribbonOf({ ribbonLabel: 'A', ribbonIcon: 'nope' }).ribbon!.querySelector('svg')).toBeNull();
		expect(ribbonOf({ ribbonLabel: 'A', ribbonIcon: {} }).ribbon!.querySelector('svg')).toBeNull();
		expect(error.mock.calls.some(call => String(call[0]).includes('icon expects'))).toBe(true);
		error.mockRestore();
	});

	it('shows nothing and reports for a label that is not a text, and for ribbon props given without a label', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		for (const odd of ['', '  ', 42, {}, []]) {
			expect(ribbonOf({ ribbonLabel: odd }).ribbon).toBeNull();
		}
		expect(error.mock.calls.some(call => String(call[0]).includes('ribbonLabel must be a non-empty text'))).toBe(true);
		resetReportedMessages();
		expect(ribbonOf({ ribbonVariant: 'danger' }).ribbon).toBeNull();
		expect(error.mock.calls.some(call => String(call[0]).includes('need a ribbonLabel'))).toBe(true);
		error.mockRestore();
	});
});

describe('Card ribbonVariant names', () => {
	it('are exactly the Badge variant names (written out in Card for the schema generator, kept in step here)', () => {
		expectTypeOf<NonNullable<ComponentProps<typeof Card>['ribbonVariant']>>().toEqualTypeOf<BadgeVariant>();
	});
});
