import { Home } from 'lucide-react';
import React from 'react';
import { Button } from '../controls/buttons/_Button.js';
import { parseBreadcrumbSegments } from './breadcrumbSegments.js';

export interface BreadcrumbProps {
	currentPath: string;
	onNavigate: (path: string) => void;
}

/**
 * @registryCategory atomic
 * @registryTags navigation breadcrumb
 */
export function Breadcrumb({ currentPath, onNavigate }: BreadcrumbProps) {
	const segments = parseBreadcrumbSegments(currentPath);
	return (
		<div className="flex items-center gap-1">
			<Button variant="ghost" size="sm" onClick={() => onNavigate('/')} aria-label="Navigate to root">
				<Home className="h-3.5 w-3.5" aria-hidden="true" />
			</Button>
			{segments.map(({ label, path, isLast }) => (
				<React.Fragment key={path}>
					<span className="text-muted" aria-hidden="true">/</span>
					{isLast ? (
						<span className="text-xs font-medium text-content">{label}</span>
					) : (
						<Button variant="ghost" size="sm" onClick={() => onNavigate(path)} aria-label={`Navigate to ${path}`}>
							{label}
						</Button>
					)}
				</React.Fragment>
			))}
		</div>
	);
}
