// The attribute a dimmed stack carries (the class `opacity-60` is added by the stack itself): `data-dimmed="true"`, nothing when not dimmed.
export function dimmedAttribute(dimmed: boolean): { 'data-dimmed'?: 'true' } {
	return dimmed ? { 'data-dimmed': 'true' } : {};
}
