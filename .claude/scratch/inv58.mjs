import fs from 'node:fs';

const file = 'C:/Workspace_Tooling/dsl-view/.claude/docs/inventory.md';
let s = fs.readFileSync(file, 'utf8');

function rep(a, b) {
	if (!s.includes(a)) {
		console.error('MISSING: ' + a.slice(0, 60));
		process.exit(1);
	}
	s = s.replace(a, b);
}

rep(
	'| `Tag` | atomic |',
	'| `Text` | atomic | text, tone, size, mono | Inline run of text: muted/danger/success tone, xs/sm size, monospace for ids, hashes and paths. Adds no block or padding; use it inside a sentence or next to other atoms instead of a hand-rolled span. |\n| `Tag` | atomic |',
);
rep('| `Dialog` | disposition | title, children,', '| `Dialog` | disposition | title, titleContent, children,');
rep('Modal dialog with title, focus trap,', 'Modal dialog with title (`titleContent` for a richer heading), focus trap, a body that scrolls inside the viewport,');
rep('else the first control)', 'else the first control; `ButtonAction autoFocus` marks a footer button)');
rep('value, max, variant, label, showValue, layout, valueLabel | Radix progress bar', 'value, max, variant, label, showValue, layout, valueLabel | Radix progress bar (`valueLabel` is also the aria-valuetext)');
fs.writeFileSync(file, s);
console.log('ok');
