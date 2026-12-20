import { describe, expect, it } from 'vitest';

import { findForkMarkup } from './forkMarkup.js';

const kinds = (source: string) => findForkMarkup('Fork.tsx', source).map((finding) => finding.kind);

describe('findForkMarkup: native controls and native titles', () => {
	it.each(['input', 'select', 'textarea', 'button', 'table', 'dialog'])('reports <%s> and names the dsl-ui component to use', (tag) => {
		const findings = findForkMarkup('Fork.tsx', `export const A = () => <${tag} className="rounded border px-2" />;`);
		const control = findings.find((finding) => finding.kind === 'native-control');
		expect(control?.line).toBe(1);
		expect(control?.message).toContain(`<${tag}>`);
	});

	it('reports title= on an element but not title= on a component (a prop of its own)', () => {
		expect(kinds(`export const A = () => <span title="x" className="rounded border bg-surface">y</span>;`)).toContain('native-title');
		expect(kinds(`export const A = () => <Section title="x" />;`)).not.toContain('native-title');
	});

	it('accepts elements dsl-ui does not stand in for (a, img, ul, dl, label, form)', () => {
		const source = `export const A = () => <dl className="rounded border bg-surface p-2"><dt>a</dt><dd>b</dd></dl>;`;
		expect(kinds(source)).toEqual([]);
	});
});

describe('findForkMarkup: a fork that draws nothing', () => {
	it('reports a fork whose divs only lay out dsl-ui components', () => {
		const source = `export const A = () => (\n\t<div className="flex items-center gap-2 px-3">\n\t\t<Badge label="x" />\n\t\t<span className="min-w-0 flex-1"><Text text="y" /></span>\n\t</div>\n);`;
		const findings = findForkMarkup('Fork.tsx', source);
		expect(findings).toHaveLength(1);
		expect(findings[0]!.kind).toBe('layout-only');
		expect(findings[0]!.line).toBe(2);
		expect(findings[0]!.message).toContain('VerticalStack and HorizontalStack');
	});

	it('also reports a wrapper with no class at all around components', () => {
		expect(kinds(`export const A = () => <div><Text text="y" /></div>;`)).toEqual(['layout-only']);
	});

	it('accepts a fork that draws: a colour, a border, a radius, a shadow or a font on one element', () => {
		for (const classes of ['rounded border border-border bg-surface p-2', 'text-muted text-xs', 'shadow-md', 'font-mono', 'bg-primary']) {
			expect(kinds(`export const A = () => <div className="${classes}"><Text text="y" /></div>;`), classes).toEqual([]);
		}
	});

	it('a class it cannot read counts as drawing (a variable, a condition)', () => {
		expect(kinds('export const A = ({ c }: { c: string }) => <div className={c}><Text text="y" /></div>;')).toEqual([]);
		expect(kinds('export const A = ({ on }: { on: boolean }) => <div className={on ? "flex" : "grid"}><Text text="y" /></div>;')).toEqual([]);
	});

	it('does not judge a fork with no component inside (the element is the drawing)', () => {
		expect(kinds(`export const A = () => <div className="flex gap-2" />;`)).toEqual([]);
	});

	it('keeps variants out of the way: md:flex-row is layout, hover:bg-primary draws', () => {
		expect(kinds(`export const A = () => <div className="flex md:flex-row"><Text text="y" /></div>;`)).toEqual(['layout-only']);
		expect(kinds(`export const A = () => <div className="flex hover:bg-primary"><Text text="y" /></div>;`)).toEqual([]);
	});
});

describe('findForkMarkup: a heading written through a variable tag', () => {
	const wrap = (declaration: string) => `${declaration}\nexport const A = () => <div className="flex gap-2"><Tag>Title</Tag><Text text="y" /></div>;`;

	it.each([
		["const Tag = 'h2';"],
		["const Tag = 'h1' as const;"],
		["const Tag = level === 1 ? 'h1' : 'h2';"],
		["const Tag = level === 1 ? 'h1' : level === 2 ? 'h2' : 'h3';"],
	])('counts <Tag> bound to a heading literal (%s) as a drawing element', (declaration) => {
		expect(kinds(wrap(declaration))).toEqual([]);
	});

	it('also finds the binding inside the component', () => {
		const source = `export const A = ({ level }: { level: number }) => {\n\tconst Tag = level === 1 ? 'h1' : 'h2';\n\treturn <div className="flex"><Tag>T</Tag><Text text="y" /></div>;\n};`;
		expect(kinds(source)).toEqual([]);
	});

	it('still counts <Tag> as a component when it is not bound to a heading literal', () => {
		for (const declaration of ["const Tag = 'div';", "const Tag = level === 1 ? 'h1' : 'div';", "const Tag = Badge;", 'const Tag = props.tag;', "const Tag = 'h7';"]) {
			expect(kinds(wrap(declaration)), declaration).toEqual(['layout-only']);
		}
	});

	it('does not count an unbound <Tag> as a heading', () => {
		expect(kinds(wrap('// no binding'))).toEqual(['layout-only']);
	});
});
