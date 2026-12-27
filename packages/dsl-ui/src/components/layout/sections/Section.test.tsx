import { render, screen } from '@testing-library/react';
import { useContext } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonContext } from '@dsl-ui/components/controls/buttons/buttonContext.js';
import { Section } from './Section.js';

describe('Section', () => {
	it('renders h2 title when provided', () => {
		render(
			<Section title="Settings">
				<p>content</p>
			</Section>
		);
		expect(screen.getByRole('heading', { level: 2, name: 'Settings' })).toBeInTheDocument();
	});

	it('omits title when not provided', () => {
		render(
			<Section>
				<p>content</p>
			</Section>
		);
		expect(screen.queryByRole('heading')).not.toBeInTheDocument();
	});

	it('a titled section is a region named by its title', () => {
		render(<Section title="Settings"><p>content</p></Section>);
		expect(screen.getByRole('region', { name: 'Settings' })).toContainElement(screen.getByText('content'));
	});

	it('an untitled section is not announced as a region', () => {
		render(<Section><p>content</p></Section>);
		expect(screen.queryByRole('region')).toBeNull();
	});

	it('two titled sections are named independently', () => {
		render(<><Section title="A"><p>a</p></Section><Section title="B"><p>b</p></Section></>);
		expect(screen.getByRole('region', { name: 'A' })).toHaveTextContent('a');
		expect(screen.getByRole('region', { name: 'B' })).toHaveTextContent('b');
	});

	it('an empty title string is treated as no title', () => {
		render(<Section title=""><p>content</p></Section>);
		expect(screen.queryByRole('heading')).toBeNull();
		expect(screen.queryByRole('region')).toBeNull();
	});

	it('renders children', () => {
		render(
			<Section>
				<p>child content</p>
			</Section>
		);
		expect(screen.getByText('child content')).toBeInTheDocument();
	});

	it('without the new props a title is the bare h2, no row around it', () => {
		render(<Section title="Settings"><p>content</p></Section>);
		const heading = screen.getByRole('heading', { level: 2 });
		expect(heading.parentElement!.tagName).toBe('SECTION');
		expect(heading.parentElement).not.toHaveAttribute('id');
	});

	describe('id', () => {
		it('is the anchor id of the section, so a page can link to it', () => {
			render(<Section id="rules" title="Rules"><p>content</p></Section>);
			expect(screen.getByRole('region', { name: 'Rules' })).toHaveAttribute('id', 'rules');
		});

		it('stays on an untitled section', () => {
			const { container } = render(<Section id="rules"><p>content</p></Section>);
			expect(container.querySelector('section')).toHaveAttribute('id', 'rules');
		});
	});

	describe('icon', () => {
		it('draws the named icon before the title, hidden from a screen reader', () => {
			render(<Section title="Rules" icon="list"><p>content</p></Section>);
			const heading = screen.getByRole('heading', { level: 2, name: 'Rules' });
			const svg = heading.parentElement!.querySelector('svg')!;
			expect(svg).toHaveAttribute('aria-hidden', 'true');
			expect(svg.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			expect(heading.querySelector('svg')).toBeNull();
		});

		it('does not change the accessible name of the section', () => {
			render(<Section title="Rules" icon="list"><p>content</p></Section>);
			expect(screen.getByRole('region', { name: 'Rules' })).toBeInTheDocument();
		});

		it('an unknown name shows no icon and says so', () => {
			const err = vi.spyOn(console, 'error').mockImplementation(() => undefined);
			const { container } = render(<Section title="Rules" icon={'no-such-icon' as never}><p>content</p></Section>);
			expect(container.querySelector('svg')).toBeNull();
			expect(err).toHaveBeenCalledWith(expect.stringContaining('no-such-icon'));
			err.mockRestore();
		});
	});

	describe('count', () => {
		it('shows the number quietly next to the title and reads "Rules, 3"', () => {
			render(<Section title="Rules" count={3}><p>content</p></Section>);
			expect(screen.getByRole('heading', { level: 2, name: 'Rules, 3' })).toBeInTheDocument();
			expect(screen.getByRole('region', { name: 'Rules, 3' })).toBeInTheDocument();
			expect(screen.getByText('3', { selector: '[aria-hidden="true"]' })).toHaveClass('text-muted');
		});

		it('shows a zero: it is a count, not an absence', () => {
			render(<Section title="Rules" count={0}><p>content</p></Section>);
			expect(screen.getByRole('heading', { name: 'Rules, 0' })).toBeInTheDocument();
		});

		it('accepts a string', () => {
			render(<Section title="Rules" count="12+"><p>content</p></Section>);
			expect(screen.getByRole('heading', { name: 'Rules, 12+' })).toBeInTheDocument();
		});

		it('an empty string shows nothing', () => {
			render(<Section title="Rules" count=""><p>content</p></Section>);
			expect(screen.getByRole('heading', { name: 'Rules' })).toBeInTheDocument();
		});

		it('without a title it is not shown and says so', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<Section count={7}><p>content</p></Section>);
			expect(screen.queryByText('7')).toBeNull();
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Section] count'));
			warn.mockRestore();
		});
	});

	describe('actions', () => {
		it('sit at the end of the title row, outside the heading', () => {
			render(<Section title="Rules" actions={<button>Add</button>}><p>content</p></Section>);
			const heading = screen.getByRole('heading', { level: 2, name: 'Rules' });
			const add = screen.getByRole('button', { name: 'Add' });
			expect(heading.contains(add)).toBe(false);
			expect(heading.parentElement).toContainElement(add);
			expect(heading.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
			expect(add.parentElement).toHaveClass('ml-auto');
		});

		it('do not change the name of the region', () => {
			render(<Section title="Rules" actions={<button>Add</button>}><p>content</p></Section>);
			expect(screen.getByRole('region', { name: 'Rules' })).toBeInTheDocument();
		});

		it('give the buttons the CardActions scale (small, locked)', () => {
			let seen: unknown;
			function Probe() {
				seen = useContext(ButtonContext);
				return null;
			}
			render(<Section title="Rules" actions={<Probe />}><p>content</p></Section>);
			expect(seen).toMatchObject({ size: 'sm', lockSize: true, owner: 'Section' });
		});

		it('without a title they are not shown and say so', () => {
			const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
			render(<Section actions={<button>Add</button>}><p>content</p></Section>);
			expect(screen.queryByRole('button')).toBeNull();
			expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Section] actions'));
			warn.mockRestore();
		});
	});
});
