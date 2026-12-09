import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Section } from './Section.js';

afterEach(() => {
	vi.restoreAllMocks();
});

describe('Section level', () => {
	it('is a level 2 heading by default', () => {
		render(<Section title="Rules"><p>content</p></Section>);
		expect(screen.getByRole('heading', { level: 2, name: 'Rules' })).toBeInTheDocument();
	});

	it('level 2 is the same h2', () => {
		render(<Section title="Rules" level={2}><p>content</p></Section>);
		expect(screen.getByRole('heading', { level: 2, name: 'Rules' })).toBeInTheDocument();
	});

	it('level 3 renders an h3 and no h2', () => {
		render(<Section title="Rules" level={3}><p>content</p></Section>);
		expect(screen.getByRole('heading', { level: 3, name: 'Rules' })).toBeInTheDocument();
		expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
	});

	it('a level 3 section is still a region named by its heading', () => {
		render(<Section title="Rules" level={3}><p>content</p></Section>);
		const region = screen.getByRole('region', { name: 'Rules' });
		expect(region).toContainElement(screen.getByRole('heading', { level: 3 }));
		expect(region.getAttribute('aria-labelledby')).toBe(screen.getByRole('heading', { level: 3 }).id);
	});

	it('the region name of a level 3 section includes the count, as for level 2', () => {
		render(<Section title="Rules" level={3} count={3}><p>content</p></Section>);
		expect(screen.getByRole('region', { name: 'Rules, 3' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { level: 3, name: 'Rules, 3' })).toBeInTheDocument();
	});

	it('a nested level 3 section is a region of its own, inside the level 2 one', () => {
		render(
			<Section title="Settings">
				<Section title="Rules" level={3}><p>content</p></Section>
			</Section>
		);
		const outer = screen.getByRole('region', { name: 'Settings' });
		const inner = screen.getByRole('region', { name: 'Rules' });
		expect(outer).toContainElement(inner);
	});

	it('looks the same at both levels: only the element changes', () => {
		const { container: two } = render(<Section title="Rules" icon="list" count={3} actions={<button>Add</button>}><p>c</p></Section>);
		const { container: three } = render(<Section title="Rules" icon="list" count={3} level={3} actions={<button>Add</button>}><p>c</p></Section>);
		const h2 = two.querySelector('h2')!;
		const h3 = three.querySelector('h3')!;
		expect(h3.className).toBe(h2.className);
	});

	it('keeps icon, count and actions at level 3', () => {
		render(<Section title="Rules" level={3} icon="list" actions={<button>Add</button>}><p>content</p></Section>);
		const heading = screen.getByRole('heading', { level: 3 });
		expect(heading.parentElement!.querySelector('svg')).not.toBeNull();
		expect(heading.parentElement).toContainElement(screen.getByRole('button', { name: 'Add' }));
	});

	it('an unknown level is reported with the allowed values and the section stays a level 2', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Section title="Rules" level={4 as never}><p>content</p></Section>);
		expect(screen.getByRole('heading', { level: 2, name: 'Rules' })).toBeInTheDocument();
		const message = String(warn.mock.calls[0]![0]);
		expect(message).toContain('[Section] unknown level "4"');
		expect(message).toContain('Allowed values: 2, 3.');
	});

	it('a level written as text is not accepted silently', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Section title="Rules" level={'3' as never}><p>content</p></Section>);
		expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it('null is no value: level 2, nothing said', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Section title="Rules" level={null as never}><p>content</p></Section>);
		expect(screen.getByRole('heading', { level: 2 })).toBeInTheDocument();
		expect(warn).not.toHaveBeenCalled();
	});

	it('a level without a title draws no heading and says nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Section level={3}><p>content</p></Section>);
		expect(screen.queryByRole('heading')).toBeNull();
		expect(warn).not.toHaveBeenCalled();
	});
});

describe('Section hint', () => {
	it('shows one quiet muted line under the title', () => {
		render(<Section title="Rules" hint="What each rule checks"><p>content</p></Section>);
		const hint = screen.getByText('What each rule checks');
		expect(hint).toHaveClass('text-muted');
		const heading = screen.getByRole('heading', { name: 'Rules' });
		expect(heading.compareDocumentPosition(hint) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(heading.contains(hint)).toBe(false);
	});

	it('is the accessible description of the heading', () => {
		render(<Section title="Rules" hint="What each rule checks"><p>content</p></Section>);
		expect(screen.getByRole('heading', { name: 'Rules' })).toHaveAccessibleDescription('What each rule checks');
	});

	it('does not change the name of the region or of the heading', () => {
		render(<Section title="Rules" count={3} hint="What each rule checks"><p>content</p></Section>);
		expect(screen.getByRole('region', { name: 'Rules, 3' })).toBeInTheDocument();
		expect(screen.getByRole('heading', { name: 'Rules, 3' })).toBeInTheDocument();
	});

	it('works at level 3', () => {
		render(<Section title="Rules" level={3} hint="What each rule checks"><p>content</p></Section>);
		expect(screen.getByRole('heading', { level: 3, name: 'Rules' })).toHaveAccessibleDescription('What each rule checks');
		expect(screen.getByRole('region', { name: 'Rules' })).toBeInTheDocument();
	});

	it('two sections keep their own hint', () => {
		render(<><Section title="A" hint="about a"><p>a</p></Section><Section title="B" hint="about b"><p>b</p></Section></>);
		expect(screen.getByRole('heading', { name: 'A' })).toHaveAccessibleDescription('about a');
		expect(screen.getByRole('heading', { name: 'B' })).toHaveAccessibleDescription('about b');
	});

	it('sits under the title, before the actions row ends: icon and actions stay in the title row', () => {
		render(<Section title="Rules" icon="list" actions={<button>Add</button>} hint="What each rule checks"><p>content</p></Section>);
		const heading = screen.getByRole('heading', { name: 'Rules' });
		const hint = screen.getByText('What each rule checks');
		const add = screen.getByRole('button', { name: 'Add' });
		expect(heading.parentElement).toBe(hint.parentElement);
		expect(heading.parentElement).not.toContainElement(add);
		expect(screen.getByRole('region', { name: 'Rules' })).toContainElement(add);
	});

	it('without a hint nothing is added: no description, no extra element', () => {
		render(<Section title="Rules"><p>content</p></Section>);
		const heading = screen.getByRole('heading', { name: 'Rules' });
		expect(heading).not.toHaveAttribute('aria-describedby');
		expect(heading.parentElement!.tagName).toBe('SECTION');
	});

	it('an empty hint is no hint and says nothing', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Section title="Rules" hint=""><p>content</p></Section>);
		expect(screen.getByRole('heading', { name: 'Rules' })).not.toHaveAttribute('aria-describedby');
		expect(warn).not.toHaveBeenCalled();
	});

	it('without a title it is not shown and says so', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Section hint="orphan"><p>content</p></Section>);
		expect(screen.queryByText('orphan')).toBeNull();
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Section] hint needs a title'));
	});

	it('a hint that is not a text is reported and not shown', () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		render(<Section title="Rules" hint={{ a: 1 } as never}><p>content</p></Section>);
		expect(screen.getByRole('heading', { name: 'Rules' })).not.toHaveAttribute('aria-describedby');
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('[Section] hint expects a text'));
	});
});
