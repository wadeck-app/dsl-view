# hooks

React hooks shared by several components.

- `useDocumentTitle.ts`: claims the browser tab title; the newest claim wins and the previous title returns on unmount.
- `useElementWidth.ts`: measured width of an element, with a fallback before measuring.
- `useFillContentArea.ts`: lets a page fill the content area of the shell.
- `useIsStuck.ts`: whether a sticky element is stuck, via a sentinel and IntersectionObserver.
- `useOpticalCenter.ts`: centers text on its ink rather than its advance width.
- `usePollTick.ts`: periodic tick for polling.
- `useTickingClock.ts`: clock that re-renders on an interval.

Tests sit next to the code.
