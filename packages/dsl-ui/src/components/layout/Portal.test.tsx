import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Portal } from './Portal.js';

describe('Portal', () => {
	it('draws its children inside the given container, not where it stands', () => {
		const container = document.createElement('div');
		document.body.appendChild(container);
		const { container: here } = render(<Portal container={container}><p>moved</p></Portal>);
		expect(container).toContainElement(screen.getByText('moved'));
		expect(here).not.toContainElement(screen.getByText('moved'));
		container.remove();
	});

	it('draws nothing while the container does not exist yet (its slot is not mounted)', () => {
		render(<Portal container={null}><p>moved</p></Portal>);
		expect(screen.queryByText('moved')).toBeNull();
	});

	it('removes the children from the container when it unmounts', () => {
		const container = document.createElement('div');
		document.body.appendChild(container);
		const { unmount } = render(<Portal container={container}><p>moved</p></Portal>);
		unmount();
		expect(container.textContent).toBe('');
		container.remove();
	});
});
