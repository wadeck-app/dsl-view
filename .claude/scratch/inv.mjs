import fs from 'node:fs';
const file = 'C:/Workspace_Tooling/dsl-view/.claude/docs/inventory.md';
let s = fs.readFileSync(file, 'utf8');
const pairs = [
 ['icon, size (xs 22px, sm, md), onClick, loading, ', 'icon, size (xs 22px, sm, md), onClick, loading, ariaExpanded, ariaControls, '],
 ['| `IconButton` | atomic | icon, aria-label, tooltip, size,', '| `IconButton` | atomic | icon, aria-label, tooltip (a longer text, or `false` for no card), size,'],
 ['size (md 38px, sm 26px) | Labelled single-line text input accepting standard HTML input attributes; the default text field. |', 'size (md 38px, sm 26px), icon (leading, React) | Labelled single-line text input accepting standard HTML input attributes (a caller `id` and `aria-*` are kept); the default text field. |'],
 ['onKeyDown, ariaControls (React only) |', 'onKeyDown, ariaControls (React only), width (sm, md, lg, full), ariaLabel, ariaDescribedBy |'],
];
for (const [a, b] of pairs) {
  if (!s.includes(a)) {
    console.error('missing ' + a.slice(0, 50));
    process.exit(1);
  }
  s = s.replace(a, b);
}
fs.writeFileSync(file, s);
