# __mocks__

Vitest stubs of positioning libraries, so tests do not wait on async layout that jsdom cannot do.

- `@floating-ui/react-dom.ts`: synchronous `useFloating` returning a static position.
- `@radix-ui/react-popper.ts`: pass-through components replacing Radix popper positioning.
