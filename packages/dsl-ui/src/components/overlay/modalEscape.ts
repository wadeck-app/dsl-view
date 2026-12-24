/**
 * The Escape rule of a modal, for the `onEscapeKeyDown` of a Radix dialog layer (which listens in the capture phase and only for the
 * topmost layer, so a nested Radix popover keeps its own Escape):
 * - the key never reaches a page shortcut (the modal owns it);
 * - a target outside the modal (an overlay of ours portaled elsewhere, not a Radix layer) has its own Escape: the modal does not close for it.
 *   Radix closes unless the event is default-prevented, so that is how it is told to stay. No target element (the document, the body) is the modal's;
 * - `dismissible: false` swallows the key and the modal stays.
 */
export function handleModalEscape(event: KeyboardEvent, modal: HTMLElement | null, dismissible: boolean): void {
	const target = event.target;
	// An open combobox (its list is not a Radix layer, like the suggestions of FieldTags) takes the key to close its list first: the modal stays, and the key
	// goes on to the field, which stops it itself. Without this the dialog swallowed Escape and the open list could not be closed with the keyboard.
	if (target instanceof Element && target.closest('[role="combobox"][aria-expanded="true"]') !== null && modal?.contains(target)) {
		event.preventDefault();
		return;
	}
	const isOutside =
		target instanceof Node &&
		modal !== null &&
		target !== document &&
		target !== document.body &&
		target !== document.documentElement &&
		!modal.contains(target);
	if (isOutside) {
		event.preventDefault();
		return;
	}
	event.stopPropagation();
	if (!dismissible) {
		event.preventDefault();
	}
}
