// Elements that own their click: a click on one of them inside a clickable container (a Card, a DataTable row) must not also activate the container.
const NESTED_INTERACTIVE =
	'a[href], button, input, select, textarea, label, summary, [role="button"], [role="link"], [role="checkbox"], [role="switch"], [role="menuitem"], [role="tab"], [contenteditable=""], [contenteditable="true"]';

/** Whether the click target is (inside) an interactive element that sits INSIDE `container`, not the container itself. */
export function isNestedInteractive(target: EventTarget | null, container: HTMLElement): boolean {
	if (!(target instanceof Element)) {
		return false;
	}
	const interactive = target.closest(NESTED_INTERACTIVE);
	return interactive !== null && interactive !== container && container.contains(interactive);
}
