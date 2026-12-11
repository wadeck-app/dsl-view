import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { BulkActionsToolbar } from './BulkActionsToolbar.js';

// A count that changes with every click must not move the controls beside it: its digits all have the same width.
describe('selection count', () => {
	it('uses fixed-width digits in the floating bar and the inline bar', () => {
		const floating = render(<BulkActionsToolbar floating selectedCount={16} onClearSelection={vi.fn()} />);
		expect(screen.getByText('16 selected')).toHaveClass('tabular-nums');
		floating.unmount();
		render(<BulkActionsToolbar selectedCount={16} onClearSelection={vi.fn()} />);
		expect(screen.getByText('16 items selected')).toHaveClass('tabular-nums');
	});
});
