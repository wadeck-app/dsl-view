import fs from 'node:fs';

const file = 'C:/Workspace_Tooling/dsl-view/.claude/docs/inventory.md';
let s = fs.readFileSync(file, 'utf8');
const pairs = [
	['loading, ariaExpanded, ariaControls, ', 'loading, ariaExpanded, ariaControls, underline (link variant: always), '],
	['| `Collapsible` | disposition | title, children, defaultOpen |', '| `Collapsible` | disposition | title, header, children, defaultOpen, open, onOpenChange |'],
	['pick it for optional content inside a page or form. |', 'pick it for optional content inside a page or form. `header` (instead of `title`) puts icon, name and chips in the toggle row; `open` + `onOpenChange` control it from the page. |'],
];
for (const [a, b] of pairs) {
	if (!s.includes(a)) {
		console.error('missing ' + a.slice(0, 50));
		process.exit(1);
	}
	s = s.replace(a, b);
}
fs.writeFileSync(file, s);
console.log('ok');
