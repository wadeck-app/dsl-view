import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { hueVariables } from '@dsl-ui/utils/hueColors.js';
import { VerticalStack } from './VerticalStack.js';

const spyError = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);
const root = (container: HTMLElement) => container.firstChild as HTMLElement;

describe('VerticalStack ruleHue', () => {
	it('draws a 2px left rule in the colour of the hue, next to indent', () => {
		const { container } = render(<VerticalStack indent={4} ruleHue={200}>x</VerticalStack>);
		expect(root(container)).toHaveClass('ml-4', 'border-l-2', 'border-[var(--hue-fill)]');
		expect(root(container).style.getPropertyValue('--hue-fill')).toBe(hueVariables(200)['--hue-fill']);
	});

	it('ruleHue 0 is a hue', () => {
		const { container } = render(<VerticalStack indent={2} ruleHue={0}>x</VerticalStack>);
		expect(root(container)).toHaveClass('border-l-2');
	});

	it('without ruleHue nothing changes', () => {
		const { container } = render(<VerticalStack indent={4}>x</VerticalStack>);
		expect(root(container)).not.toHaveClass('border-l-2');
		expect(root(container).getAttribute('style')).toBeNull();
	});

	it('without indent the rule sits on the stack own edge (a row of a list)', () => {
		const { container } = render(<VerticalStack ruleHue={200}>x</VerticalStack>);
		expect(root(container)).toHaveClass('border-l-2', 'border-[var(--hue-fill)]');
		expect(root(container)).not.toHaveClass('ml-4');
		expect(root(container).style.getPropertyValue('--hue-fill')).toBe(hueVariables(200)['--hue-fill']);
	});

	it('an odd ruleHue is reported and ignored', () => {
		const error = spyError();
		const { container } = render(<VerticalStack indent={4} ruleHue={'blue' as unknown as number}>x</VerticalStack>);
		expect(root(container)).not.toHaveClass('border-l-2');
		expect(error).toHaveBeenCalledWith(expect.stringContaining('[VerticalStack] hue'));
	});
});
