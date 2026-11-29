import fs from 'node:fs';

const file = 'C:/Workspace_Tooling/dsl-view/.claude/docs/dsl-renderer-consumer-reference.md';
let s = fs.readFileSync(file, 'utf8');

const a = "`Notification = { kind: 'success' | 'error'; message: string; status?: number; action?: string }`";
if (!s.includes(a)) {
	console.error('notification type missing');
	process.exit(1);
}
s = s.replace(a, "`Notification = { kind: 'success' | 'error'; message: string; status?: number; action?: string; transient?: boolean }`");

const marker = '| next |';
const i = s.indexOf(marker);
if (i < 0) {
	console.error('marker missing');
	process.exit(1);
}
const row =
	'| next | A failed `$sources` load notifies with `transient: true`: the page already reads it in `$ctx.$sourceErrors`, so the host should let the notification leave by itself after a few seconds (the inline banner does after 6 s; a host toast maps it to dsl-ui `toast.error(message, { autoDismiss: true })`). Action failures stay without the flag and wait for a click. A source that keeps failing is announced once until it answers again. |\n';
s = s.slice(0, i) + row + s.slice(i);
fs.writeFileSync(file, s);
console.log('ok');
