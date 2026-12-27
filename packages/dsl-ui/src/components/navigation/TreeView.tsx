import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { TreeNodeItem } from './TreeNodeItem.js';

export interface TreeNode {
    id: string;
    label: string;
    icon?: React.ReactNode;
    children?: TreeNode[];
    disabled?: boolean;
    data?: unknown;
}

export interface TreeViewProps {
    nodes: TreeNode[];
    onSelect?: (node: TreeNode) => void;
    selectedId?: string;
    defaultExpandedIds?: string[];
    /** Controlled expanded IDs - pair with onExpandChange */
    expandedIds?: string[];
    onExpandChange?: (id: string, expanded: boolean) => void;
    className?: string;
}

function getVisibleNodes(nodes: TreeNode[], expandedSet: Set<string>): TreeNode[] {
    const result: TreeNode[] = [];
    function walk(items: TreeNode[]) {
        for (const node of items) {
            result.push(node);
            if (node.children?.length && expandedSet.has(node.id)) {
                walk(node.children);
            }
        }
    }
    walk(nodes);
    return result;
}

function buildParentMap(nodes: TreeNode[], map: Map<string, string> = new Map(), parentId: string | null = null): Map<string, string> {
    for (const node of nodes) {
        if (parentId !== null) {
          map.set(node.id, parentId);
        }
        if (node.children?.length) {
          buildParentMap(node.children, map, node.id);
        }
    }
    return map;
}

/**
 * @registryCategory composite
 * @registryTags tree treeview hierarchy expandable
 */
export function TreeView({
    nodes,
    onSelect,
    selectedId,
    defaultExpandedIds = [],
    expandedIds,
    onExpandChange,
    className,
}: TreeViewProps) {
    const isControlled = expandedIds !== undefined;
    const [internalExpanded, setInternalExpanded] = useState<Set<string>>(
        () => new Set(defaultExpandedIds)
    );
    const [focusedId, setFocusedId] = useState<string | null>(null);
    const treeRef = useRef<HTMLUListElement>(null);

    const expandedSet = useMemo(
        () => (isControlled ? new Set(expandedIds) : internalExpanded),
        [isControlled, expandedIds, internalExpanded]
    );

    const parentMap = useMemo(() => buildParentMap(nodes), [nodes]);

    const visibleNodes = useMemo(() => getVisibleNodes(nodes, expandedSet), [nodes, expandedSet]);
    // A focused node that is no longer visible (its ancestor was collapsed from outside, or the node
    // disappeared) must not stay the tab stop: nothing would be reachable with Tab.
    const effectiveFocusedId =
        focusedId !== null && visibleNodes.some(n => n.id === focusedId) ? focusedId : null;

    const toggleExpand = useCallback(
        (node: TreeNode) => {
            const isExpanded = expandedSet.has(node.id);
            if (isControlled) {
                onExpandChange?.(node.id, !isExpanded);
            } else {
                setInternalExpanded(prev => {
                    const next = new Set(prev);
                    if (isExpanded) {
                        next.delete(node.id);
                    } else {
                        next.add(node.id);
                    }
                    return next;
                });
            }
        },
        [expandedSet, isControlled, onExpandChange]
    );

    const focusNode = useCallback((nodeId: string) => {
        setFocusedId(nodeId);
        treeRef.current
            ?.querySelector<HTMLElement>(`[data-node-id="${nodeId}"]`)
            ?.focus();
    }, []);

    const handleKeyDown = useCallback(
        (e: React.KeyboardEvent<HTMLUListElement>) => {
            if (visibleNodes.length === 0) {
              return;
            }

            const currentIndex = effectiveFocusedId
                ? visibleNodes.findIndex(n => n.id === effectiveFocusedId)
                : -1;
            const current = currentIndex >= 0 ? visibleNodes[currentIndex] : null;

            switch (e.key) {
                case 'ArrowDown': {
                    e.preventDefault();
                    const nextIndex =
                        currentIndex < 0 ? 0 : Math.min(currentIndex + 1, visibleNodes.length - 1);
                    const next = visibleNodes[nextIndex];
                    if (next) {
                      focusNode(next.id);
                    }
                    break;
                }
                case 'ArrowUp': {
                    e.preventDefault();
                    if (currentIndex <= 0) {
                      break;
                    }
                    const prev = visibleNodes[currentIndex - 1];
                    if (prev) {
                      focusNode(prev.id);
                    }
                    break;
                }
                case 'ArrowRight': {
                    e.preventDefault();
                    if (current && current.children?.length && !expandedSet.has(current.id)) {
                        toggleExpand(current);
                    }
                    break;
                }
                case 'ArrowLeft': {
                    e.preventDefault();
                    if (current && current.children?.length && expandedSet.has(current.id)) {
                        // Collapse open parent node
                        toggleExpand(current);
                    } else if (current) {
                        // Leaf or already-collapsed: move focus to parent (WAI-ARIA 1.1)
                        const parentId = parentMap.get(current.id);
                        if (parentId) {
                          focusNode(parentId);
                        }
                    }
                    break;
                }
                case 'Enter': {
                    e.preventDefault();
                    if (current && !current.disabled) {
                        onSelect?.(current);
                    }
                    break;
                }
            }
        },
        [visibleNodes, expandedSet, effectiveFocusedId, focusNode, toggleExpand, onSelect, parentMap]
    );

    return (
        <ul
            ref={treeRef}
            role="tree"
            className={['select-none outline-none', className].filter(Boolean).join(' ')}
            onKeyDown={handleKeyDown}
        >
            {nodes.map((node, index) => (
                <TreeNodeItem
                    key={node.id}
                    node={node}
                    depth={0}
                    isInitialFocusTarget={index === 0}
                    expandedSet={expandedSet}
                    selectedId={selectedId}
                    focusedId={effectiveFocusedId}
                    onSelect={onSelect}
                    onToggleExpand={toggleExpand}
                    onFocus={focusNode}
                />
            ))}
        </ul>
    );
}
