import React from 'react';

import { reportAuthoringMistake } from '@dsl-ui/utils/diagnostics/devDiagnostics.js';

export interface FormScopeProps {
	/** The id a submit button names with its `form` prop (`ButtonAction type="submit" form="..."`), so the button can sit outside the scope: in the footer of a `Dialog`. */
	id: string;
	/** Called on a submit (the button, or Enter in a field). The native submit is always prevented: the page never reloads. */
	onSubmit: () => void;
	children: React.ReactNode;
}

/**
 * The submit scope of a code-only dialog: its fields share one native form, and a submit button anywhere (the `actions` footer of a `Dialog`)
 * submits it by id. For a form that holds its own state and fields, use `Form` or `DialogForm` instead. Code only: a YAML page has `DialogForm`.
 */
export function FormScope({ id, onSubmit, children }: FormScopeProps) {
	if (typeof id !== 'string' || id === '') {
		reportAuthoringMistake('[FormScope] needs an id: a submit button names it with its `form` prop, without it the button submits nothing.');
	}
	return (
		<form
			id={id}
			onSubmit={event => {
				event.preventDefault();
				onSubmit();
			}}
		>
			{children}
		</form>
	);
}
