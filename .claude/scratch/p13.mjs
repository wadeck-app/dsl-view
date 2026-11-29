import fs from 'node:fs';

const base = 'C:/Workspace_Tooling/dsl-view/packages/dsl-ui/src/components/';

function edit(file, pairs) {
	const path = base + file;
	let s = fs.readFileSync(path, 'utf8');
	for (const [a, b] of pairs) {
		if (!s.includes(a)) {
			console.error('MISSING ' + file + ': ' + a.slice(0, 60));
			process.exit(1);
		}
		s = s.replace(a, b);
	}
	fs.writeFileSync(path, s);
}

edit('layout/Collapsible.tsx', [
	["import React from 'react';", "import React from 'react';\n\nimport { reportAuthoringMistake } from '@dsl-ui/utils/devDiagnostics.js';"],
	[
		'    title: string;\n    defaultOpen?: boolean;',
		"    /** The row's text. Give `title` or `header`. */\n    title?: string;\n    /**\n     * The row's content when it is more than a text: an icon, a name and chips side by side. It fills the whole toggle row\n     * (the chevron stays at the end) and replaces `title`.\n     * @slot tag:atomic, tag:composite\n     */\n    header?: React.ReactNode;\n    defaultOpen?: boolean;\n    /** Controls the open state from the page (with `onOpenChange`). Without it the row keeps its own state, starting at `defaultOpen`. */\n    open?: boolean;\n    onOpenChange?: (open: boolean) => void;",
	],
	[
		'export function Collapsible({ title, defaultOpen = false, children }: CollapsibleProps) {\n    return (\n        <RadixCollapsible.Root defaultOpen={defaultOpen} className="group w-full">',
		"export function Collapsible({ title, header, defaultOpen = false, open, onOpenChange, children }: CollapsibleProps) {\n    if (title === undefined && header === undefined) {\n        reportAuthoringMistake('[Collapsible] needs a `title` or a `header`: the toggle row would be empty.');\n    }\n    return (\n        <RadixCollapsible.Root defaultOpen={defaultOpen} open={open} onOpenChange={onOpenChange} className=\"group w-full\">",
	],
	['                <span>{title}</span>', '                {header !== undefined ? <span className="flex min-w-0 flex-1 items-center gap-2 text-left">{header}</span> : <span>{title}</span>}'],
]);
console.log('ok');
