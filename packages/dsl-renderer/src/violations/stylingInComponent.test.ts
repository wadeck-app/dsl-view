import { describe, expect, it } from 'vitest';

import { findStylingInComponent } from './stylingInComponent.js';

const find = (source: string) => findStylingInComponent('Example.tsx', source);

describe('findStylingInComponent', () => {
	it('accepts a component made of capitalized components only', () => {
		const findings = find(`
			import { Card, Text } from '@wadeck-app/dsl-ui';
			export function Panel({ title }: { title: string }) {
				return <Card><Text tone="muted">{title}</Text></Card>;
			}
		`);
		expect(findings).toEqual([]);
	});

	it('flags an intrinsic element, with its line', () => {
		const findings = find(`export function A() {\n\treturn <div>x</div>;\n}`);
		expect(findings).toHaveLength(1);
		expect(findings[0]).toMatchObject({ kind: 'intrinsic-element', line: 2 });
		expect(findings[0]!.message).toContain('<div>');
	});

	it('flags a self-closing intrinsic element', () => {
		expect(find(`export const A = () => <input />;`).map((f) => f.kind)).toEqual(['intrinsic-element']);
	});

	it('does not take a generic or a comparison for an element', () => {
		const findings = find(`
			import { useState } from 'react';
			export function A({ n }: { n: number }) {
				const [v] = useState<string>('');
				const m = new Map<string, number>();
				return <>{n <1 ? v : m.size}</>;
			}
		`);
		expect(findings).toEqual([]);
	});

	it('does not take a namespaced component (Foo.Bar) for an intrinsic element', () => {
		expect(find(`export const A = () => <Ns.Item />;`)).toEqual([]);
	});

	it.each(['className', 'class', 'style', 'css', 'sx', 'dangerouslySetInnerHTML'])('flags the attribute %s even on a capitalized component', (attr) => {
		const findings = find(`export const A = () => <Badge ${attr}={x} />;`);
		expect(findings.map((f) => f.kind)).toEqual(['style-attribute']);
		expect(findings[0]!.message).toContain(attr);
	});

	it('flags a stylesheet import', () => {
		expect(find(`import './panel.css';\nexport const A = 1;`).map((f) => f.kind)).toEqual(['styling-import']);
	});

	it.each(['clsx', 'classnames', 'tailwind-merge', 'class-variance-authority', 'lucide-react', 'framer-motion', 'styled-components', '@radix-ui/react-popover', '@emotion/react', 'react-dom'])(
		'flags an import of %s',
		(pkg) => {
			expect(find(`import x from '${pkg}';\nexport const A = 1;`).map((f) => f.kind)).toEqual(['styling-import']);
		},
	);

	it('accepts the packages a business component is meant to use', () => {
		const findings = find(`
			import React from 'react';
			import { Card } from '@wadeck-app/dsl-ui';
			import { useSource } from '@wadeck-app/dsl-renderer';
			import { other } from './other.js';
		`);
		expect(findings).toEqual([]);
	});

	it('flags createElement with a tag name', () => {
		expect(find(`import React from 'react';\nexport const A = () => React.createElement('div', null);`).map((f) => f.kind)).toEqual(['intrinsic-element']);
	});

	it('does not flag createElement of a component', () => {
		expect(find(`import React from 'react';\nexport const A = () => React.createElement(Card, null);`)).toEqual([]);
	});

	it('flags a string that is a run of utility classes, wherever it is', () => {
		const findings = find(`export const ROW = 'flex items-center gap-2 text-sm';`);
		expect(findings.map((f) => f.kind)).toEqual(['utility-classes']);
	});

	it('flags utility classes in a template literal', () => {
		expect(find('export const ROW = `flex items-center gap-2 ${x}`;').map((f) => f.kind)).toEqual(['utility-classes']);
	});

	it('does not take prose for utility classes', () => {
		const findings = find(`export const MESSAGE = 'The text in the border is not a gap to flex about';`);
		expect(findings).toEqual([]);
	});

	it('needs at least three utility tokens in one string', () => {
		expect(find(`export const A = 'flex items-center';`)).toEqual([]);
	});

	it('recognises variants and arbitrary values', () => {
		expect(find(`export const A = 'hover:bg-surface-2 md:w-[12rem] -mt-1';`).map((f) => f.kind)).toEqual(['utility-classes']);
	});
});
