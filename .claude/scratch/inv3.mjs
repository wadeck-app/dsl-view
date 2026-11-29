import fs from 'node:fs';

const file = 'C:/Workspace_Tooling/dsl-view/.claude/docs/inventory.md';
let s = fs.readFileSync(file, 'utf8');
const a = '| `FieldWrapper` | disposition | label, children, description, required, error | Renders label, description, required marker and validation message around one control; the Field components use it internally. |';
const b = '| `FieldWrapper` | disposition | label, children, description, helpText, required, error | Renders label, description (above the control), required marker, help text (small muted text under the control, listed in aria-describedby) and validation message around one control; the Field components use it internally and every Field* takes `helpText`. |';
if (!s.includes(a)) {
	console.error('missing');
	process.exit(1);
}
fs.writeFileSync(file, s.replace(a, b));
console.log('ok');
