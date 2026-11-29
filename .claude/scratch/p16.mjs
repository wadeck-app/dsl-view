import fs from 'node:fs';

const dir = 'C:/Workspace_Tooling/dsl-view/packages/dsl-renderer/src/';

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

edit('GenericPageRunner.tsx', [
	[
		'\tsuspenseFallback?: React.ReactNode;\n}',
		"\tsuspenseFallback?: React.ReactNode;\n\t/**\n\t * Opens the page in a chosen state, for a host that shows scenarios (a dialog already open, a step of a flow): a name that is a\n\t * `$vars` key replaces that variable's initial value; any other name is seeded as an action result, what `visible: $dialog` reads.\n\t * Applied once, when the page mounts. The page is otherwise the real one. Development tooling: a production host does not pass it.\n\t */\n\tscenarioState?: Record<string, unknown>;\n}",
	],
	['\tsuspenseFallback,\n}: GenericPageRunnerProps) {', '\tsuspenseFallback,\n\tscenarioState,\n}: GenericPageRunnerProps) {'],
	[
		'\tconst { vars, setVar, seedFrom } = useVars(varsDecl as Record<string, unknown> | undefined);',
		"\t// A scenario name that is a declared $var starts that variable; every other name starts as an action result.\n\tconst declaredVars = varsDecl as Record<string, unknown> | undefined;\n\tconst scenarioVars = useMemo(() => Object.fromEntries(Object.entries(scenarioState ?? {}).filter(([name]) => declaredVars !== undefined && name in declaredVars)), [scenarioState, declaredVars]);\n\tconst scenarioExtras = useMemo(() => Object.fromEntries(Object.entries(scenarioState ?? {}).filter(([name]) => declaredVars === undefined || !(name in declaredVars))), [scenarioState, declaredVars]);\n\tconst { vars, setVar, seedFrom } = useVars(declaredVars === undefined ? undefined : { ...declaredVars, ...scenarioVars });",
	],
	['\t\tconfirm,\n', '\t\tconfirm,\n\t\tinitialExtras: scenarioExtras,\n'],
]);

edit('pageRunner/useActionHandlers.ts', [
	['\tconfirm: Confirm;\n', '\tconfirm: Confirm;\n\t/** Values present as action results from the start (a host opening the page in a chosen state). */\n\tinitialExtras?: Record<string, unknown>;\n'],
	['const [extras, setExtras] = useState<Record<string, unknown>>({});', 'const [extras, setExtras] = useState<Record<string, unknown>>(() => params.initialExtras ?? {});'],
]);
console.log('ok');
