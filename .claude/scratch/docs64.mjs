import fs from 'node:fs';

const file = 'C:/Workspace_Tooling/dsl-view/.claude/docs/dsl-renderer-consumer-reference.md';
let s = fs.readFileSync(file, 'utf8');
const a = 'Still on `--color-on-solid` and therefore white in light themes with a light accent: Badge `primary`, Avatar, selected options of FieldAsyncSelect/FieldMultiSelect.';
if (!s.includes(a)) {
	console.error('sentence missing');
	process.exit(1);
}
s = s.replace(
	a,
	'The fills drawn with `--color-primary` (Badge `primary`, Avatar, selected options of FieldAsyncSelect/FieldMultiSelect) read `--color-on-primary`, derived per theme the same way (from the solid on light, from the lighter tint on dark).'
);
fs.writeFileSync(file, s);
console.log('ok');
