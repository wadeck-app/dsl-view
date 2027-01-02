# components/navigation

Links, tabs, breadcrumbs, steppers and trees. Component files live at these paths because consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/navigation/<File>.js`, so files here are never moved or renamed.

- `index.ts`: published barrel of the folder.
- `AppLink.tsx`, `Link.tsx`, `ButtonLink.tsx`, `BackLink.tsx`, `ExternalSvgLink.tsx`: router-aware and external links.
- `RouterProvider.tsx`: provides the router service (see `../../RouterContext.ts`).
- `Breadcrumb.tsx`, `breadcrumbSegments.ts`: breadcrumb from the current path.
- `Tabs.tsx`, `PageTabs.tsx`, `tabKeyboard.ts`, `useTabUrlState.ts`: tab bars, their keyboard navigation and the selected tab in the URL.
- `RangeNav.tsx`, `_PrevNextBar.tsx`: previous/next range controls.
- `Stepper.tsx`: multi-step flow.
- `TreeView.tsx`, `TreeNodeItem.tsx`: expandable tree and its node row.

Tests and stories sit next to the code.
