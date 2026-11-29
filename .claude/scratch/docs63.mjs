import fs from 'node:fs';

const file = 'C:/Workspace_Tooling/dsl-view/.claude/docs/dsl-renderer-consumer-reference.md';
let s = fs.readFileSync(file, 'utf8');

const anchor = '| `host-contexts-unchecked` | warning |';
const at = s.indexOf(anchor);
if (at < 0) {
	console.error('diagnostic table row missing');
	process.exit(1);
}
const rows =
	'| `unknown-source-key` | error | A `$sources.<name>` entry has a key the renderer does not read (`dependsOn`, `refetchOn`): it does nothing. Known: `url`, `poll`, `pollWhen`, `params`, `cache`. A source refetches only through a `params` value read from `$urlParam.<k>` / `$route.<k>` (see "URL-param-backed components"). |\n' +
	'| `unresolved-source-placeholder` | warning | A `$sources` url has `{name}` and `params` has no `name`: the request goes out with the literal braces. Add `params: { name: $urlParam.name }`. |\n';
s = s.slice(0, at) + rows + s.slice(at);

const marker = '| next |';
const i = s.indexOf(marker);
if (i < 0) {
	console.error('marker missing');
	process.exit(1);
}
const row =
	'| next | The compiler (and, in development, the console of `GenericPageRunner`) reports `unknown-source-key` and `unresolved-source-placeholder` for `$sources` entries. `NativeControlGuard` reads `color(srgb-linear ...)` (how a browser serialises the accent ink) and, on a dsl-ui `Button`, never advises "use a dsl-ui component". |\n';
s = s.slice(0, i) + row + s.slice(i);
fs.writeFileSync(file, s);
console.log('ok');
