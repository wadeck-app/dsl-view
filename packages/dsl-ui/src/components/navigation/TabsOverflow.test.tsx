import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Tabs } from './Tabs.js';

const tabs = ['Summary', 'Error', 'Inputs', 'Outputs', 'Links'].map(label => ({ key: label, label, children: <p>{label} panel</p> }));

// jsdom has no layout: a strip 300px wide holding five tabs of 100px each, laid out left to right.
function layOut(strip: HTMLElement) {
	Object.defineProperty(strip, 'clientWidth', { configurable: true, value: 300 });
	screen.getAllByRole('tab').forEach((tab, index) => {
		Object.defineProperty(tab, 'offsetLeft', { configurable: true, value: index * 100 });
		Object.defineProperty(tab, 'offsetWidth', { configurable: true, value: 100 });
	});
}

// A strip wider than its container scrolls inside itself: the last tab is reachable and the page around it never moves sideways. The focus ring is drawn inside the tab, the strip's overflow would clip it outside.
describe('Tabs strip overflow', () => {
	afterEach(() => vi.restoreAllMocks());

	it('the strip scrolls sideways by itself and its tabs keep their width', () => {
		render(<Tabs tabs={tabs} />);
		expect(screen.getByRole('tablist')).toHaveClass('min-w-0', 'overflow-x-auto');
		for (const tab of screen.getAllByRole('tab')) {
			expect(tab).toHaveClass('shrink-0', 'focus-visible:ring-inset');
		}
	});

	it('choosing a tab that is out of view scrolls the strip to it, and only the strip', () => {
		const into = vi.fn();
		Element.prototype.scrollIntoView = into;
		const { rerender } = render(<Tabs tabs={tabs} value="Summary" />);
		const strip = screen.getByRole('tablist');
		layOut(strip);
		expect(strip.scrollLeft).toBe(0);
		rerender(<Tabs tabs={tabs} value="Links" />);
		// The last tab ends at 500 in a strip showing 300: the strip starts at 200.
		expect(strip.scrollLeft).toBe(200);
		rerender(<Tabs tabs={tabs} value="Summary" />);
		expect(strip.scrollLeft).toBe(0);
		expect(into).not.toHaveBeenCalled();
	});

	it('a tab already in view does not move the strip', () => {
		const { rerender } = render(<Tabs tabs={tabs} value="Summary" />);
		const strip = screen.getByRole('tablist');
		layOut(strip);
		rerender(<Tabs tabs={tabs} value="Inputs" />);
		expect(strip.scrollLeft).toBe(0);
	});

	it('focusing a tab with the keyboard brings it into the strip', () => {
		render(<Tabs tabs={tabs} />);
		const strip = screen.getByRole('tablist');
		layOut(strip);
		fireEvent.focus(screen.getByRole('tab', { name: 'Links' }));
		expect(strip.scrollLeft).toBe(200);
	});
});
