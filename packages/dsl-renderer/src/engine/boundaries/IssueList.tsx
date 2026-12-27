import React from 'react';

/** Zod issues as a list, for the dev-mode schema alerts. */
export function IssueList({ issues }: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }> }) {
	return (
		<ul>
			{issues.map((issue, i) => (
				<li key={i}>
					{issue.path.join('.') || 'root'}: {issue.message}
				</li>
			))}
		</ul>
	);
}
