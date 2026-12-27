import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';

import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

beforeEach(() => {
	resetReportedMessages();
});
afterEach(() => {
	vi.restoreAllMocks();
});

const RESERVE = 'pb-[var(--dsl-bottom-reserve,0px)]';

describe.each([
	['VerticalStack', VerticalStack],
	['HorizontalStack', HorizontalStack],
] as const)('%s paddingBottom reserve', (name, Stack) => {
	it('pads the bottom with the CSS variable --dsl-bottom-reserve, 0px without it', () => {
		render(<Stack paddingBottom={'reserve' as never} data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s')).toHaveClass(RESERVE);
	});

	it('keeps the other sides of padding', () => {
		render(<Stack padding="md" paddingBottom={'reserve' as never} data-testid="s"><span>a</span></Stack>);
		expect(screen.getByTestId('s')).toHaveClass('px-3', 'pt-3', RESERVE);
		expect(screen.getByTestId('s').className).not.toMatch(/\bp-3\b|\bpy-|\bpb-[234]\b/);
	});

	it('is reported and ignored on padding, paddingX, paddingY and paddingTop', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Stack padding={'reserve' as never} paddingX={'reserve' as never} paddingY={'reserve' as never} paddingTop={'reserve' as never} data-testid="s"><span>a</span></Stack>);
		const element = screen.getByTestId('s');
		expect(element.className).not.toContain('reserve');
		expect(element.className).not.toMatch(/\bp[xytb]?-/);
		const text = warn.mock.calls.map(call => String(call[0])).join('\n');
		for (const prop of ['padding', 'paddingX', 'paddingY', 'paddingTop']) {
			expect(text).toContain(`${name}] ${prop} "reserve"`);
		}
		expect(text).toContain('paddingBottom');
	});
});
