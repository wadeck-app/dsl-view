# layout/shell

App shell, nav bar, side menu, tabs and their sizing hooks.

- `AppShell.tsx`: page frame: bar, side menu, tabs and content.
- `NavBar.tsx`: top navigation bar.
- `ShellBadge.tsx`: badge shown on a shell entry.
- `ShellSideMenu.tsx`: side menu of the shell.
- `ShellTabs.tsx`: tab strip of the shell.
- `_ShellMenuNav.tsx`: private: keyboard navigation of the menu.
- `_ShellResizeHandle.tsx`: private: drag handle of the menu width.
- `_ShellTabIcon.tsx`: private: icon of a shell tab.
- `barHeightMotion.ts`: motion values of the bar height.
- `shellMenuEntries.ts`: menu entry types and helpers.
- `shellMenuVariants.ts`: menu look variants.
- `shellMenuWidth.ts`: menu width limits and steps.
- `useBarHeight.ts`: bar height state.
- `useBarOnScroll.ts`: bar hide/show on scroll.
- `useMenuWidth.ts`: stored menu width.

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
