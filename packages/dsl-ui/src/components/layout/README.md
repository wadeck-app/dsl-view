# components/layout

Page and shell structure: stacks, cards, sections, the app shell (top bar, tabs, side menu) and the header-actions slot. Component files live at these paths because consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/layout/<File>.js`, so files here are never moved or renamed.

- `index.ts`: published barrel of the folder.
- `AppShell.tsx`: the app frame (top bar, tabs, side menu, content); `ShellTabs.tsx`, `ShellSideMenu.tsx`, `ShellBadge.tsx` are its parts.
- `_ShellMenuNav.tsx`, `_ShellResizeHandle.tsx`, `_ShellTabIcon.tsx`: internal pieces of the shell menu and tabs.
- `shellMenuEntries.ts`, `shellMenuVariants.ts`, `shellMenuWidth.ts`: menu entry cleanup, `menuVariant` values, shell CSS variables.
- `useMenuWidth.ts`, `useBarHeight.ts`, `useBarOnScroll.ts`, `barHeightMotion.ts`: persisted menu width, top bar height and scroll behaviour.
- `HeaderActions.tsx`, `_HeaderActionsProvider.tsx`, `_HeaderActionsSlot.tsx`, `_headerActionsContext.ts`: portal pages put actions into the shell title row.
- `Card.tsx`, `CardActions.tsx`, `_CardRibbon.tsx`: card, its action row and its ribbon.
- `Section.tsx`, `PageSection.tsx`, `PageHeader.tsx`, `PageContent.tsx`, `_SectionActionsScale.tsx`: page sections, header (compat path of PageSection) and width steps.
- `VerticalStack.tsx`, `HorizontalStack.tsx`: flex stacks (gap, padding, reveal, dimmed live in utils/stack*).
- `SplitLayout.tsx`, `SplitPane.tsx`, `ResizeHandle.tsx`: resizable two-pane layouts.
- `ActionBar.tsx`, `NavBar.tsx`, `DialogFooter.tsx`, `TableRowActions.tsx`: slot rows for actions.
- `Collapsible.tsx`, `Divider.tsx`, `ScrollArea.tsx`, `StatTile.tsx`, `Portal.tsx`: collapsible row, divider, scroll region, stat tile, portal into a given container.
- `ThemeScope.tsx`, `SurfaceLevel.tsx`, `AccentScope.tsx`, `accent.ts`, `surfaceStep.ts`, `useRootAccent.ts`: subtree palette, surface depth, accent recolor.

Tests and stories sit next to the code.
