import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { hueVariables } from '@dsl-ui/utils/colors/hueColors.js';
import { VerticalStack } from './VerticalStack.js';

const spyError = () => vi.spyOn(console, 'error').mockImplementation(() => undefined);
const root = (container: HTMLElement) => container.firstChild as HTMLElement;

describe('VerticalStack ruleHue', () => {
	it('draws a 2px left rule in the colour of the hue, next to indent', () => {
		const { container } = render(<VerticalStack indent={4} ruleHue={200}>x</VerticalStack>);
		expect(root(container)).toHaveClass('ml-4', 'border-l-2', '!border-l-[color:var(--hue-fill)]');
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
		expect(root(container)).toHaveClass('border-l-2', '!border-l-[color:var(--hue-fill)]');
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

describe('VerticalStack ruleHue inside a divided parent', () => {
	// jsdom applies no stylesheet: the colour must be written important and for the left side only, so the divider colour of the parent cannot win on the rows after the first.
	it('every row keeps its own rule colour, whatever the divider says', () => {
		const { container } = render(
			<VerticalStack as="ol" divided>
				<VerticalStack as="li" ruleHue={10}>a</VerticalStack>
				<VerticalStack as="li" ruleHue={200}>b</VerticalStack>
			</VerticalStack>,
		);
		const rows = Array.from(root(container).children) as HTMLElement[];
		expect(rows).toHaveLength(2);
		for (const row of rows) {
			expect(row).toHaveClass('border-l-2', '!border-l-[color:var(--hue-fill)]');
		}
		expect(rows[0]!.style.getPropertyValue('--hue-fill')).not.toBe(rows[1]!.style.getPropertyValue('--hue-fill'));
	});
});
