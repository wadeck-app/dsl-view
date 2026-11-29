import fs from 'node:fs';

const base = 'C:/Workspace_Tooling/dsl-view/packages/dsl-ui/src/components/controls/';

function edit(file, pairs) {
	const path = base + file;
	let s = fs.readFileSync(path, 'utf8');
	for (const [a, b] of pairs) {
		if (!s.includes(a)) {
			console.error('MISSING ' + file + ': ' + a.slice(0, 70));
			process.exit(1);
		}
		s = s.replace(a, b);
	}
	fs.writeFileSync(path, s);
}

edit('_Button.tsx', [
	[
		'\tloadingStyle?: LoadingStyle;\n}',
		"\tloadingStyle?: LoadingStyle;\n\t/** Only for the `link` variant: `hover` (default) underlines on hover, `always` underlines at rest too. */\n\tunderline?: 'hover' | 'always';\n}",
	],
	["\tloadingStyle = 'spinner',\n", "\tloadingStyle = 'spinner',\n\tunderline = 'hover',\n"],
	[
		"\tconst variantClasses = classFor('Button', 'variant', resolvedVariant, VARIANT_CLASSES, 'primary');",
		"\tconst baseVariantClasses = classFor('Button', 'variant', resolvedVariant, VARIANT_CLASSES, 'primary');\n\tconst variantClasses = resolvedVariant === 'link' && underline === 'always' ? baseVariantClasses.replace('hover:underline', 'underline') : baseVariantClasses;\n\t// A link is text, not a box: it takes the size's font and gap but never its padding.\n\tconst sizeClasses = classFor('Button', 'size', resolvedSize, SIZE_CLASSES, 'md');\n\tconst sizeForVariant = resolvedVariant === 'link' ? sizeClasses.split(' ').filter(token => !/^p[xy]-/.test(token)).join(' ') : sizeClasses;",
	],
	["!isStack && classFor('Button', 'size', resolvedSize, SIZE_CLASSES, 'md'), classFor('Button', 'shape'", "!isStack && sizeForVariant, classFor('Button', 'shape'"],
]);

edit('ButtonAction.tsx', [
	[
		'\tariaControls?: string;\n}',
		"\tariaControls?: string;\n\t/** Only with `variant: link`: `always` underlines the text at rest (it underlines on hover only by default). */\n\tunderline?: 'hover' | 'always';\n}",
	],
	['ariaExpanded, ariaControls }: ButtonActionProps', 'ariaExpanded, ariaControls, underline }: ButtonActionProps'],
	['\t\t\taria-controls={ariaControls}\n', '\t\t\taria-controls={ariaControls}\n\t\t\tunderline={underline}\n'],
]);
console.log('ok');
