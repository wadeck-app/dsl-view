import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { resetReportedMessages } from '@dsl-ui/components/dev/reportOnce.js';
import { Badge } from './Badge.js';

/*
 * What a badge carries beyond a status: an identity colour (`hue`, a kind such as the host of a session, not good/bad), an icon,
 * a size for tight rows, an accessible name and data attributes for a host that finds the badge again.
 */
describe('Badge identity', () => {
	it('paints a hue with its tint and ink tokens, over the variant colours', () => {
		const { container } = render(<Badge label="Background" hue="purple" />);
		expect(container.firstChild).toHaveClass('bg-hue-purple-bg', 'text-hue-purple');
		expect(container.firstChild).not.toHaveClass('bg-surface');
	});

	it('draws the icon named by the node before the label, hidden from assistive technology', () => {
		const { container } = render(<Badge label="Web" icon="check" />);
		expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
		expect(screen.getByText('Web')).toBeInTheDocument();
	});

	it('reports an unknown icon name once', () => {
		resetReportedMessages();
		const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
		render(<Badge label="Web" icon="no-such-icon" />);
		expect(error.mock.calls.some(call => String(call[0]).includes('unknown icon "no-such-icon"'))).toBe(true);
		error.mockRestore();
	});

	it('has an xs size smaller than sm', () => {
		const xs = render(<Badge label="1" size="xs" />).container.firstChild as HTMLElement;
		expect(xs.className).toContain('text-2xs');
		expect(xs.className).not.toContain('px-2 ');
	});

	it('takes a number as its label', () => {
		render(<Badge label={12} />);
		expect(screen.getByText('12')).toBeInTheDocument();
	});

	it('takes an accessible name that replaces the visible text', () => {
		render(<Badge label="3" ariaLabel="3 unread notices" />);
		expect(screen.getByLabelText('3 unread notices')).toHaveTextContent('3');
	});

	it('writes the data entries as data attributes', () => {
		const { container } = render(<Badge label="x" data={{ kind: 'host', 'row-id': 4 }} />);
		expect(container.firstChild).toHaveAttribute('data-kind', 'host');
		expect(container.firstChild).toHaveAttribute('data-row-id', '4');
	});
});
