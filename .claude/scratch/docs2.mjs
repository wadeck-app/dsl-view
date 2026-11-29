import fs from 'node:fs';

const root = 'C:/Workspace_Tooling/dsl-view/.claude/';

{
	const file = root + 'docs/dsl-renderer-consumer-reference.md';
	let s = fs.readFileSync(file, 'utf8');
	const marker = '| next | `GenericPageRunner` `scenarioState`';
	const i = s.indexOf(marker);
	if (i < 0) {
		console.error('marker missing');
		process.exit(1);
	}
	const row =
		'| next | The dock row (`AbTest` of `useRegisterAbTests`) can carry `actions` (buttons after the options, e.g. "Reset scenario"; they never change the choice). `<AbExperiments viewTests={false}>` keeps the `<AbTest>` nodes of views out of the dock and on their `initial` variant while tests registered from code still show (a host that runs the dock only for a scenario picker). A row\'s options may differ per page: register it from a component that mounts with the page. |\n';
	s = s.slice(0, i) + row + s.slice(i);
	fs.writeFileSync(file, s);
}

{
	const file = root + 'session/decisions.md';
	let s = fs.readFileSync(file, 'utf8');
	s +=
		'## D9 scenarios: what the library gives (2026-11-28)\n' +
		'Decision: the mock lives in the host (browser, fetcher swap), so dsl-ui/dsl-renderer only gain small pieces: `GenericPageRunner.scenarioState` (seed `$vars` and action results; kept because it is tested and cheap, not used by the host design for now), dock row `actions`, `AbExperiments viewTests`. No `$scenario` DSL variable, no change to the compiler. Convention in guiding-principles: state a user can reach is a prop. Options: a `$scenario` expression readable by any node (more DSL surface, compiler change) vs state from the mock (chosen by app-core-owner). Reverse: remove `scenarioState` (renderer), `actions` (AbRow, abTypes, useRegisterAbTests), `viewTests` (AbExperiments, AbTest); nothing published depends on them yet.\n';
	fs.writeFileSync(file, s);
}
console.log('ok');
