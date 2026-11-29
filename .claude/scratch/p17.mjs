import fs from 'node:fs';

const dir = 'C:/Workspace_Tooling/dsl-view/packages/dsl-ui/src/components/dev/';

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

edit('abTypes.ts', [
	[
		'export interface AbTest {',
		'// A button at the end of a row that does something instead of choosing an option (reset a scenario, reload fixtures).\nexport interface AbAction {\n\tid: string;\n\tlabel: string;\n\t// Tooltip: what the button does.\n\ttitle: string;\n\tonClick: () => void;\n}\n\nexport interface AbTest {',
	],
	['\tonSelect: (id: string) => void;\n', '\tonSelect: (id: string) => void;\n\t// Buttons after the options. They never change the choice.\n\tactions?: readonly AbAction[];\n'],
]);

edit('AbRow.tsx', [
	[
		'\t\t\t\t})}\n\t\t\t</div>\n\t\t</div>\n\t);\n}',
		'\t\t\t\t})}\n\t\t\t\t{test.actions?.map((action) => (\n\t\t\t\t\t// violations-suppress: react/no-raw-button AbDock IS the atomic wrapper for the A/B option picker; its row buttons own their geometry\n\t\t\t\t\t<button\n\t\t\t\t\t\tkey={action.id}\n\t\t\t\t\t\ttype="button"\n\t\t\t\t\t\tonClick={action.onClick}\n\t\t\t\t\t\tonMouseEnter={() => onHint?.(action.title)}\n\t\t\t\t\t\tonMouseLeave={() => onHint?.(null)}\n\t\t\t\t\t\ttitle={action.title}\n\t\t\t\t\t\tclassName="ml-1 shrink-0 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted hover:bg-muted-bg hover:text-content"\n\t\t\t\t\t>\n\t\t\t\t\t\t{action.label}\n\t\t\t\t\t</button>\n\t\t\t\t))}\n\t\t\t</div>\n\t\t</div>\n\t);\n}',
	],
]);

edit('useRegisterAbTests.ts', [
	['return JSON.stringify([test.id, test.label, test.summary, test.value, test.options]);', 'return JSON.stringify([test.id, test.label, test.summary, test.value, test.options, (test.actions ?? []).map((a) => [a.id, a.label, a.title])]);'],
	[
		'\t\t\t\t\tonSelect: (id) => latest.current.find((t) => t.id === test.id)?.onSelect(id),\n',
		'\t\t\t\t\tonSelect: (id) => latest.current.find((t) => t.id === test.id)?.onSelect(id),\n\t\t\t\t\t...(test.actions ? { actions: test.actions.map((action) => ({ ...action, onClick: () => latest.current.find((t) => t.id === test.id)?.actions?.find((a) => a.id === action.id)?.onClick() })) } : {}),\n',
	],
]);

edit('AbExperiments.tsx', [
	[
		'\tenabled: boolean;\n\tstore: AbStore;\n}',
		'\tenabled: boolean;\n\t// Whether `<AbTest>` nodes of the views take part. False: they render their `initial` variant and add no row (tests declared in code still do).\n\tviewTests: boolean;\n\tstore: AbStore;\n}',
	],
	[
		'\t/** Side of the strip the dock sits on',
		'\t/**\n\t * Whether `<AbTest>` nodes written in views take part. Turn it off for a host that runs experiments for another purpose (a scenario\n\t * picker registered with `useRegisterAbTests`) and does not want the A/B variants of views. @default true\n\t */\n\tviewTests?: boolean;\n\t/** Side of the strip the dock sits on',
	],
	['export function AbExperiments({ enabled = isDev(), tests = [], align, children }', 'export function AbExperiments({ enabled = isDev(), viewTests = true, tests = [], align, children }'],
	['const value = useMemo<AbExperimentsContextValue>(() => ({ enabled, store }), [enabled, store]);', 'const value = useMemo<AbExperimentsContextValue>(() => ({ enabled, viewTests, store }), [enabled, viewTests, store]);'],
]);

edit('AbTest.tsx', [['const enabled = host ? host.enabled : isDev();', 'const enabled = host ? host.enabled && host.viewTests : isDev();']]);
console.log('ok');
