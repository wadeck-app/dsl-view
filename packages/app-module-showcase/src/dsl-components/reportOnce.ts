// Reports a DATA problem (a row of a source that has the wrong shape) once per message, in every build.
//
// Why not dsl-ui's `reportAuthoringMistake`: that one is development-only, for mistakes in what the author wrote. A bad row comes from
// the server at run time and must stay visible in production, so it has its own once-set. No silent drop: every discarded input is named.
const seen = new Set<string>();

export function reportOnce(message: string, log: (message: string) => void = console.warn): void {
	if (seen.has(message)) {
		return;
	}
	seen.add(message);
	log(message);
}

/** For tests only: forget what was reported. */
export function resetReportedForTests(): void {
	seen.clear();
}
