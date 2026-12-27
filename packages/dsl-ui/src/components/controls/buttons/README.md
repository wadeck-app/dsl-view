# ./buttons

Buttons of every kind and their shared base, context and loading effect.

- `ActionButton.tsx`: button that runs a named `$actions` entry (`action`), like a table row action.
- `ButtonAction.tsx`: general button (`variant`, `size`, `icon`, `loading`); ghost/link/neutral are the quiet looks.
- `ButtonFile.tsx`: button that opens a file chooser (`accept`) and calls `onChange` with the chosen files.
- `ChipButton.tsx`: chip that is a toggle (`active`) or a label that acts; `tone` tints the resting chip.
- `CopyButton.tsx`: puts `text` on the clipboard, shows `copiedLabel` on success.
- `DeleteButton.tsx`: danger-styled button, `variant` and `size` fixed.
- `IconButton.tsx`: icon-only button (`icon`, `label`, tooltip, optional `count` badge).
- `RefreshButton.tsx`: refresh button bound to a `source`, shows a spinner while it reloads.
- `TextButton.tsx`: button that looks like surrounding text (`label`; React `children` with `ariaLabel`).
- `ToggleButton.tsx`: pressed/unpressed button (`checked`); onChange gets the requested state.
- `_Button.tsx`: private base button: sizing inside bars, `loading` wait effect.
- `buttonContext.ts`: context by which a bar (ActionBar, CardActions...) owns its buttons' size.
- `buttonExtras.tsx`: hint, trailing icon, count and ref handling shared by ButtonAction and ChipButton.
- `buttonLoading.tsx`: the `orbit` wait ring drawn over a loading button (`LOADING_STYLES`).

Tests and stories sit next to the component (`X.test.tsx`, `X.stories.tsx`).
