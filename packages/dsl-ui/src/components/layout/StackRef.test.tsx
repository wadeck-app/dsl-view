import { createRef } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HorizontalStack } from './stacks/HorizontalStack.js';
import { VerticalStack } from './stacks/VerticalStack.js';

// Code that measures a stack (a width observer, a scroll lookup) needs its element.
describe('stack elementRef', () => {
	it('HorizontalStack gives its root element', () => {
		const ref = createRef<HTMLElement>();
		const { container } = render(<HorizontalStack elementRef={ref}><span>a</span></HorizontalStack>);
		expect(ref.current).toBe(container.firstElementChild);
	});

	it('VerticalStack gives its root element, a ul included', () => {
		const ref = createRef<HTMLElement>();
		render(<VerticalStack as="ul" elementRef={ref}><li>a</li></VerticalStack>);
		expect(ref.current?.tagName).toBe('UL');
	});

	it('works with a callback ref and with the itemSizes and columns layouts', () => {
		const seen: Array<HTMLElement | null> = [];
		render(<HorizontalStack elementRef={(el) => { seen.push(el); }} itemSizes={['auto']}><span>a</span></HorizontalStack>);
		render(<HorizontalStack elementRef={(el) => { seen.push(el); }} columns={[{ min: 1, max: 1, unit: 'fr' }]}><span>a</span></HorizontalStack>);
		expect(seen.filter(Boolean)).toHaveLength(2);
	});
});
