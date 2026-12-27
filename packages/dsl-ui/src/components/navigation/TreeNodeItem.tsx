import { ChevronRight } from 'lucide-react';
import React from 'react';

import type { TreeNode } from './TreeView.js';

interface TreeNodeItemProps {
    node: TreeNode;
    depth: number;
    /** Only true for the very first top-level node - initial keyboard tab stop */
    isInitialFocusTarget: boolean;
    expandedSet: Set<string>;
    selectedId?: string;
    focusedId: string | null;
    onSelect?: (node: TreeNode) => void;
    onToggleExpand: (node: TreeNode) => void;
    onFocus: (id: string) => void;
}

const CHEVRON_BUTTON_CLASS = 'flex h-4 w-4 flex-shrink-0 items-center justify-center rounded text-muted hover:text-content focus:outline-none';

export function TreeNodeItem({
    node,
    depth,
    isInitialFocusTarget,
    expandedSet,
    selectedId,
    focusedId,
    onSelect,
    onToggleExpand,
    onFocus,
}: TreeNodeItemProps) {
    const hasChildren = Boolean(node.children?.length);
    const isExpanded = expandedSet.has(node.id);
    const isSelected = selectedId === node.id;
    const isDisabled = node.disabled === true;

    // Roving tabIndex: focused node (or initial tab stop when nothing focused) gets 0
    const tabIndex = focusedId
        ? (focusedId === node.id ? 0 : -1)
        : (isInitialFocusTarget ? 0 : -1);

    const indentStyle = { paddingLeft: `${depth * 16 + 4}px` };

    const rowClass = [
        'flex items-center gap-1 h-7 pr-2 rounded text-sm outline-none',
        'focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary-solid)]',
        isDisabled
            ? 'opacity-50 cursor-not-allowed text-muted'
            : isSelected
                ? 'bg-[var(--color-primary-solid)] text-primary-ink cursor-pointer'
                : 'text-content hover:bg-muted-bg cursor-pointer',
    ]
        .filter(Boolean)
        .join(' ');

    function handleRowClick() {
        onFocus(node.id);
        if (!isDisabled) {
            onSelect?.(node);
        }
    }

    function handleChevronClick(e: React.MouseEvent) {
        e.stopPropagation();
        onFocus(node.id);
        onToggleExpand(node);
    }

    return (
        <li
            role="treeitem"
            aria-expanded={hasChildren ? isExpanded : undefined}
            aria-selected={isSelected}
            aria-disabled={isDisabled || undefined}
        >
            <div
                className={rowClass}
                style={indentStyle}
                tabIndex={tabIndex}
                data-node-id={node.id}
                onClick={handleRowClick}
                onFocus={() => onFocus(node.id)}
            >
                {/* Chevron or spacer for indentation alignment */}
                {hasChildren ? (
                    <button
                        type="button"
                        aria-label={isExpanded ? 'Collapse' : 'Expand'}
                        tabIndex={-1}
                        className={CHEVRON_BUTTON_CLASS}
                        onClick={handleChevronClick}
                    >
                        <ChevronRight
                            className={[
                                'h-3.5 w-3.5 transition-transform duration-150',
                                isExpanded ? 'rotate-90' : '',
                            ]
                                .filter(Boolean)
                                .join(' ')}
                            aria-hidden="true"
                        />
                    </button>
                ) : (
                    // Spacer to align leaf nodes with parent labels
                    <span className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                )}

                {/* Optional icon */}
                {node.icon !== undefined && (
                    <span className="flex h-4 w-4 flex-shrink-0 items-center justify-center" aria-hidden="true">
                        {node.icon}
                    </span>
                )}

                {/* Label */}
                <span className="truncate">{node.label}</span>
            </div>

            {/* Children group */}
            {hasChildren && isExpanded && (
                <ul role="group">
                    {node.children!.map(child => (
                        <TreeNodeItem
                            key={child.id}
                            node={child}
                            depth={depth + 1}
                            isInitialFocusTarget={false}
                            expandedSet={expandedSet}
                            selectedId={selectedId}
                            focusedId={focusedId}
                            onSelect={onSelect}
                            onToggleExpand={onToggleExpand}
                            onFocus={onFocus}
                        />
                    ))}
                </ul>
            )}
        </li>
    );
}
