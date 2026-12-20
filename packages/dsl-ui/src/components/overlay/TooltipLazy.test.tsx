import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';

// Counts how many times the positioning part (Radix Popover) is mounted, the only trace it leaves while the card is closed.
const radix = vi.hoisted(() => ({ roots: 0 }));
vi.mock('@radix-ui/react-popover', async () => {
	const actual = await vi.importActual<typeof import('@radix-ui/react-popover')>('@radix-ui/react-popover');
	const Root = (props: React.ComponentProps<typeof actual.Root>) => {
		React.useEffect(() => {
			radix.roots += 1;
		}, []);
		return React.createElement(actual.Root, props);
	};
	return { ...actual, Root };
});

import { Tooltip } from './Tooltip.js';

describe('Tooltip is lazy', () => {
	it('mounts nothing of the positioning part for a tooltip nobody hovered or focused, and keeps its description', () => {
		radix.roots = 0;
		render(
			<Tooltip content="Why it is off">
				<button>Push</button>
			</Tooltip>
		);
		expect(radix.roots).toBe(0);
		expect(screen.getByRole('button', { name: 'Push' })).toHaveAccessibleDescription('Why it is off');
		expect(screen.queryByTestId('tooltip-card')).not.toBeInTheDocument();
	});

	it('mounts it on the first hover and keeps the same wrapper element (no remount under the pointer)', async () => {
		radix.roots = 0;
		render(
			<Tooltip content="Hover text" delay={0}>
				<button>Push</button>
			</Tooltip>
		);
		const wrapper = screen.getByRole('button', { name: 'Push' }).parentElement!;
		fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });
		expect(await screen.findByTestId('tooltip-card')).toHaveTextContent('Hover text');
		expect(radix.roots).toBe(1);
		expect(screen.getByRole('button', { name: 'Push' }).parentElement).toBe(wrapper);
		expect(wrapper.isConnected).toBe(true);
	});

	it('mounts it on the first keyboard focus and shows the card at once', async () => {
		radix.roots = 0;
		render(
			<Tooltip content="Focus text">
				<button>Push</button>
			</Tooltip>
		);
		const button = screen.getByRole('button', { name: 'Push' });
		act(() => button.focus());
		expect(await screen.findByTestId('tooltip-card')).toHaveTextContent('Focus text');
		expect(radix.roots).toBe(1);
	});

	it('a touch alone does not mount it', () => {
		// jsdom has no PointerEvent: without one, pointerType is lost.
		class FakePointerEvent extends MouseEvent {
			readonly pointerType: string;
			constructor(type: string, init: PointerEventInit = {}) {
				super(type, init);
				this.pointerType = init.pointerType ?? '';
			}
		}
		vi.stubGlobal('PointerEvent', FakePointerEvent);
		radix.roots = 0;
		render(
			<Tooltip content="Touch">
				<button>Push</button>
			</Tooltip>
		);
		fireEvent.pointerEnter(screen.getByRole('button', { name: 'Push' }).parentElement!, { pointerType: 'touch' });
		expect(radix.roots).toBe(0);
	});
});
