import { render, screen } from '@testing-library/react';
import { Rocket } from 'lucide-react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '../dev/reportOnce.js';
import { TopRibbon } from './TopRibbon.js';

beforeEach(() => resetReportedMessages());

describe('TopRibbon', () => {
	it('hangs centred from the top edge with rounded bottom corners', () => {
		render(<TopRibbon label="Cron" />);
		const classes = screen.getByText('Cron').closest('[data-top-ribbon]')!.className.split(' ');
		for (const c of ['absolute', 'top-0', 'left-1/2', '-translate-x-1/2', 'rounded-b', 'text-xs']) {
			expect(classes).toContain(c);
		}
	});

	it('is 16px high: one pinned 16px line and no vertical padding, so a container with pt-4 is not overlapped', () => {
		render(<TopRibbon label="Cron" />);
		const classes = screen.getByText('Cron').closest('[data-top-ribbon]')!.className.split(' ');
		expect(classes).toContain('h-4');
		expect(classes).toContain('leading-4');
	});

	it('shows the label, a native title and a decorative icon (component or name)', () => {
		const { container, rerender } = render(<TopRibbon label="Cron" title="Scheduled job" icon={Rocket} />);
		const ribbon = container.querySelector('[data-top-ribbon]')!;
		expect(ribbon.getAttribute('title')).toBe('Scheduled job');
		expect(ribbon.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
		rerender(<TopRibbon label="Cron" icon="rocket" />);
		expect(container.querySelector('[data-top-ribbon] svg')).not.toBeNull();
	});

	it('takes its colours from variant, default neutral, and lets className add host colour tokens', () => {
		const { container, rerender } = render(<TopRibbon label="A" variant="danger" />);
		expect(container.querySelector('[data-top-ribbon]')!.className).toContain('bg-danger-bg');
		rerender(<TopRibbon label="A" />);
		expect(container.querySelector('[data-top-ribbon]')!.className).toContain('bg-muted-bg');
		rerender(<TopRibbon label="A" className="bg-tag-cron-bg text-tag-cron" />);
		expect(container.querySelector('[data-top-ribbon]')!.className).toContain('bg-tag-cron-bg text-tag-cron');
	});

	it('reports an unknown variant once and falls back to neutral', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		const { container } = render(<TopRibbon label="A" variant={'purple' as never} />);
		expect(container.querySelector('[data-top-ribbon]')!.className).toContain('bg-muted-bg');
		expect([...error.mock.calls, ...warn.mock.calls].some(call => String(call[0]).includes('purple'))).toBe(true);
		error.mockRestore();
		warn.mockRestore();
	});

	it('reports an unknown icon name and shows no icon', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<TopRibbon label="A" icon={'nope' as never} />);
		expect(container.querySelector('svg')).toBeNull();
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});
});

describe('TopRibbon odd icon values', () => {
	it('shows no icon and reports once for a value that is neither a name nor a component', () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		const { container } = render(<TopRibbon label="A" icon={{} as never} />);
		expect(container.querySelector('svg')).toBeNull();
		expect(error.mock.calls.some(call => String(call[0]).includes('icon expects'))).toBe(true);
		error.mockRestore();
	});
});
