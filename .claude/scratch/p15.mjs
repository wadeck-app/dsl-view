import fs from 'node:fs';

const dir = 'C:/Workspace_Tooling/dsl-view/packages/dsl-ui/src/components/form/';
const PROP = '\n\t/** Small muted text under the field (a format, a hint). It describes the control (aria-describedby). `description` sits above the field. */\n\thelpText?: string;';

function read(file) {
	return fs.readFileSync(dir + file + '.tsx', 'utf8');
}
function write(file, text) {
	fs.writeFileSync(dir + file + '.tsx', text);
}
function must(text, needle, file) {
	if (!text.includes(needle)) {
		console.error('MISSING in ' + file + ': ' + needle.slice(0, 70));
		process.exit(1);
	}
}

// 1. FieldWrapper: the text, its id, and aria-describedby.
{
	const f = 'FieldWrapper';
	let s = read(f);
	must(s, "\tdescription?: string;\n\t/** Marks the field as required", f);
	s = s.replace("\tdescription?: string;\n\t/** Marks the field as required", "\tdescription?: string;" + PROP + "\n\t/** Marks the field as required");
	must(s, 'export function FieldWrapper({ label, description, required,', f);
	s = s.replace('export function FieldWrapper({ label, description, required,', 'export function FieldWrapper({ label, description, helpText, required,');
	must(s, "\tconst errorId = `${id}-error`;", f);
	s = s.replace("\tconst errorId = `${id}-error`;", "\tconst errorId = `${id}-error`;\n\tconst helpId = `${id}-help`;");
	must(s, "'aria-describedby': error ? errorId : undefined,", f);
	s = s.replace("'aria-describedby': error ? errorId : undefined,", "'aria-describedby': [helpText ? helpId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined,");
	must(s, '\t\t\t{body}\n', f);
	s = s.replace('\t\t\t{body}\n', '\t\t\t{body}\n\t\t\t{helpText && <p id={helpId} className="mt-1 text-xs text-muted">{helpText}</p>}\n');
	write(f, s);
}

// 2. Fields that hand their props to FieldWrapper.
for (const f of ['FieldAutocomplete', 'FieldDate', 'FieldDateRange', 'FieldDateTime', 'FieldNumber', 'FieldReadOnly', 'FieldSecret', 'FieldSelect', 'FieldText', 'FieldTextarea', 'FieldTime']) {
	let s = read(f);
	must(s, '\tdescription?: string;', f);
	s = s.replace('\tdescription?: string;', '\tdescription?: string;' + PROP);
	if (s.includes('\n\tdescription,\n')) {
		s = s.replace('\n\tdescription,\n', '\n\tdescription,\n\thelpText,\n');
	} else {
		must(s, '{ label, description, ', f);
		s = s.replace('{ label, description, ', '{ label, description, helpText, ');
	}
	must(s, 'description={description}', f);
	s = s.replace('description={description}', 'description={description} helpText={helpText}');
	write(f, s);
}

// 3. Fields with their own layout: the text under the control, before the error.
for (const [f, errorLine] of [
	['FieldMultiSelect', '\t\t\t{error && ('],
	['FieldTags', '\t\t\t{error && ('],
	['FieldAsyncSelect', '\t\t\t{error && <p id={errorId}'],
]) {
	let s = read(f);
	must(s, '\tdescription?: string;', f);
	s = s.replace('\tdescription?: string;', '\tdescription?: string;' + PROP);
	must(s, '\n\tdescription,\n', f);
	s = s.replace('\n\tdescription,\n', '\n\tdescription,\n\thelpText,\n');
	must(s, errorLine, f);
	s = s.replace(errorLine, '\t\t\t{helpText && <p id={`${id}-help`} className="mt-1 text-xs text-muted">{helpText}</p>}\n' + errorLine);
	if (f === 'FieldTags') {
		must(s, "const describedBy = [error ? errorId : null,", f);
		s = s.replace('const describedBy = [error ? errorId : null,', 'const describedBy = [helpText ? `${id}-help` : null, error ? errorId : null,');
	}
	if (f === 'FieldAsyncSelect') {
		must(s, 'aria-describedby={error ? errorId : undefined}', f);
		s = s.replace('aria-describedby={error ? errorId : undefined}', "aria-describedby={[helpText ? `${id}-help` : null, error ? errorId : null].filter(Boolean).join(' ') || undefined}");
	}
	write(f, s);
}
console.log('ok');
