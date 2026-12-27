# components/overlay

Dialogs, drawers, popovers, menus, tooltips and toasts. Component files live at these paths because consumers' generated entries import `@wadeck-app/dsl-ui/dist/components/overlay/<File>.js`, so files here are never moved or renamed.

- `index.ts`: published barrel of the folder.
- `Dialog.tsx`, `DialogForm.tsx`, `DialogButton.tsx`, `DialogCancel.tsx`: dialog, form dialog and its buttons.
- `ConfirmDialog.tsx`, `useConfirmDialog.tsx`, `useConfirmNotifyDialog.tsx`: confirm dialog and promise-style hooks (with notice variant).
- `Drawer.tsx`, `ModalBackdrop.tsx`: side drawer, modal backdrop with body scroll lock.
- `modalEscape.ts`, `useOpenerFocus.ts`, `usePopupTrigger.ts`: Escape rule, focus return, popup trigger wiring.
- `Popover.tsx`, `ContextMenu.tsx`: anchored panel and context menu.
- `Tooltip.tsx`, `TooltipDetails.tsx`: tooltip and its detail rows.
- `Toast.tsx`, `toastFlash.tsx`: toast context and the flash toast that survives a page load.

Tests and stories sit next to the code.
