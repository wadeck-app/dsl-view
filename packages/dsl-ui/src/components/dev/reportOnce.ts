const reported = new Set<string>();

// Logs `message` the first time only: a render loop or a list of identical nodes must not flood the console.
// The memory lives in this module, so it spans every caller (AbTest nodes, useRegisterAbTests) for the page's lifetime.
/** Test hook: forget what was already reported, so one test's report cannot silence the next test's. */
export function resetReportedMessages(): void {
	reported.clear();
}

export function reportOnce(message: string, log: (message: string) => void = console.warn): void {
	if (!reported.has(message)) {
		reported.add(message);
		log(message);
	}
}

/**
 * Like `reportOnce`, but remembers `key` instead of the text: for a message that embeds a value that keeps changing (a
 * ticking input), so the set of remembered reports stays bounded and the message is not even built again.
 */
export function reportOnceByKey(key: string, message: () => string, log: (message: string) => void = console.warn): void {
	// A prefix that no message starts with, so a key can never silence a message with the same text.
	const remembered = `key:${key}`;
	if (!reported.has(remembered)) {
		reported.add(remembered);
		log(message());
	}
}
