import fs from 'node:fs';

const dir = 'C:/Workspace_Tooling/dsl-view/packages/dsl-ui/src/components/';

function edit(file, pairs) {
	let s = fs.readFileSync(dir + file, 'utf8');
	for (const [a, b] of pairs) {
		if (!s.includes(a)) {
			console.error('MISSING in ' + file + ': ' + a.slice(0, 70));
			process.exit(1);
		}
		s = s.replace(a, b);
	}
	fs.writeFileSync(dir + file, s);
}

fs.writeFileSync(
	dir + 'display/Text.tsx',
	`import React from 'react';

import { classFor } from '@dsl-ui/utils/warnUnknownChoice.js';

export interface TextProps {
	text: string;
	/** Colour of the text. \`muted\` is the secondary text of a row (a timestamp, a hint). */
	tone?: 'default' | 'muted' | 'danger' | 'success';
	/** \`inherit\` keeps the size of the surrounding text. */
	size?: 'inherit' | 'xs' | 'sm';
	/** Monospace: identifiers, hashes, paths, commands. */
	mono?: boolean;
}

const TONE_CLASSES: Record<NonNullable<TextProps['tone']>, string> = {
	default: 'text-content',
	muted: 'text-muted',
	danger: 'text-danger',
	success: 'text-success',
};

const SIZE_CLASSES: Record<NonNullable<TextProps['size']>, string> = {
	inherit: '',
	xs: 'text-xs',
	sm: 'text-sm',
};

/**
 * Inline run of text with a tone, a size and optionally monospace. It sits inside a sentence or next to other
 * atoms; it adds no block, no padding.
 *
 * @registryCategory atomic
 * @registryTags text muted mono code inline
 */
export function Text({ text, tone = 'default', size = 'inherit', mono = false }: TextProps) {
	const classes = [
		classFor('Text', 'tone', tone, TONE_CLASSES, 'default'),
		classFor('Text', 'size', size, SIZE_CLASSES, 'inherit'),
		mono ? 'font-mono' : '',
	]
		.filter(Boolean)
		.join(' ');
	return <span className={classes}>{text}</span>;
}
`,
);

edit('display/index.ts', [["export * from './Tag.js';", "export * from './Tag.js';\nexport * from './Text.js';"]]);

edit('controls/ButtonAction.tsx', [
	[
		"\tunderline?: 'hover' | 'always';\n}",
		"\tunderline?: 'hover' | 'always';\n\t/** In a Dialog or Drawer: this button takes the focus when it opens (the safe choice of a confirmation), instead of the first control. */\n\tautoFocus?: boolean;\n}",
	],
	['ariaControls, underline }: ButtonActionProps', 'ariaControls, underline, autoFocus }: ButtonActionProps'],
	['\t\t\tunderline={underline}\n', '\t\t\tunderline={underline}\n\t\t\t// Read by the focus handling of Dialog and Drawer (focusInitialIn), not React autoFocus: the dialog mounts before it can move focus.\n\t\t\tdata-autofocus={autoFocus ? \'\' : undefined}\n'],
]);

edit('overlay/Dialog.tsx', [
	[
		'export interface DialogProps {\n\ttitle: string;',
		"export interface DialogProps {\n\t/** The accessible name of the dialog, and its heading unless `titleContent` is given. */\n\ttitle: string;\n\t/** Replaces the heading text with richer content (a name in monospace, a status next to it). `title` stays the accessible name. @slot tag:atomic, tag:composite */\n\ttitleContent?: React.ReactNode;",
	],
	['export function Dialog({\n\ttitle,', 'export function Dialog({\n\ttitle,\n\ttitleContent,'],
	[
		"className={['relative w-full rounded-lg bg-surface shadow-xl focus:outline-none', sizeClass]",
		"className={['relative flex max-h-full w-full flex-col rounded-lg bg-surface shadow-xl focus:outline-none', sizeClass]",
	],
	["{title}\n\t\t\t\t\t\t\t</h2>", "{titleContent ?? title}\n\t\t\t\t\t\t\t</h2>"],
	['<div className="px-6 py-4">{children}</div>', '<div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">{children}</div>'],
]);

edit('display/Progress.tsx', [['            max={max}\n            className', '            max={max}\n            // Radix gives a percentage; a precise label (99.94% available) is what a screen reader should hear.\n            aria-valuetext={valueLabel}\n            className']]);

edit('form/FieldReadOnly.tsx', [
	["import React from 'react';\n\nimport { useToast } from '../overlay/Toast.js';", "import React, { useContext, useEffect, useRef, useState } from 'react';\n\nimport { ToastContext } from '../overlay/Toast.js';"],
	[
		'\tconst toast = useToast();\n',
		"\t// Optional: a page without a ToastProvider still shows the field; the copy result then shows in the button itself.\n\tconst toast = useContext(ToastContext);\n\tconst [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');\n\tconst resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);\n\tuseEffect(() => () => { if (resetTimer.current) clearTimeout(resetTimer.current); }, []);\n\n\tfunction report(ok: boolean) {\n\t\tif (toast) {\n\t\t\tif (ok) toast.success('Copied to clipboard');\n\t\t\telse toast.error('Failed to copy - please copy manually');\n\t\t\treturn;\n\t\t}\n\t\tsetCopyState(ok ? 'copied' : 'failed');\n\t\tif (resetTimer.current) clearTimeout(resetTimer.current);\n\t\tresetTimer.current = setTimeout(() => setCopyState('idle'), 2000);\n\t}\n",
	],
	["\t\t\ttoast.error('Failed to copy - please copy manually');\n\t\t\treturn;", '\t\t\treport(false);\n\t\t\treturn;'],
	["\t\t\t() => toast.success('Copied to clipboard'),\n\t\t\t() => toast.error('Failed to copy - please copy manually')", '\t\t\t() => report(true),\n\t\t\t() => report(false)'],
	['\t\t\t\t\t\tCopy\n', "\t\t\t\t\t\t{copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy'}\n"],
]);

edit('table/DataTable.tsx', [
	[
		"\t\t\t\t\t\t<tr\n\t\t\t\t\t\t\tclassName={[\n\t\t\t\t\t\t\t\t'border-b border-border group',",
		"\t\t\t\t\t\t<tr\n\t\t\t\t\t\t\t// A stable handle for tests and automation: the row's own key, not its position.\n\t\t\t\t\t\t\tdata-row-key={row[rowKey] === undefined || row[rowKey] === null ? undefined : String(row[rowKey])}\n\t\t\t\t\t\t\tclassName={[\n\t\t\t\t\t\t\t\t'border-b border-border group',",
	],
]);
console.log('ok');
