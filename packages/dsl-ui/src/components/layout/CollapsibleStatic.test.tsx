import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Collapsible } from './sections/Collapsible.js';

// A list of rows where some have details and some do not: the ones without keep the room of the chevron so the titles line up, and are not buttons.
describe('Collapsible expandable=false', () => {
	it('shows the header as plain content, not as a button', () => {
		render(
			<Collapsible title="Started" expandable={false}>
				details
			</Collapsible>,
		);
		expect(screen.getByText('Started')).toBeVisible();
		expect(screen.queryByRole('button')).not.toBeInTheDocument();
	});

	it('does not render the content, whatever defaultOpen says', () => {
		render(
			<Collapsible title="Started" expandable={false} defaultOpen>
				details
			</Collapsible>,
		);
		expect(screen.queryByText('details')).not.toBeInTheDocument();
	});

	it('keeps the room of the chevron, hidden from assistive technology, so the title lines up with the expandable rows', () => {
		const { container } = render(
			<Collapsible title="Started" expandable={false}>
				details
			</Collapsible>,
		);
		const spacer = container.querySelector('[data-collapsible-spacer]');
		expect(spacer).not.toBeNull();
		expect(spacer).toHaveAttribute('aria-hidden', 'true');
		expect(spacer).toHaveClass('h-4', 'w-4');
	});

	it('takes a header node like the expandable row', () => {
		render(<Collapsible header={<span>icon and name</span>} expandable={false}>details</Collapsible>);
		expect(screen.getByText('icon and name')).toBeVisible();
	});

	it('by default the row is still the button it was', () => {
		render(<Collapsible title="Started">details</Collapsible>);
		expect(screen.getByRole('button', { name: 'Started' })).toHaveAttribute('aria-expanded', 'false');
	});
});
