---
name: dsl-view-consumer
description: How an app-module builds on @wadeck-app/dsl-renderer and @wadeck-app/dsl-ui (YAML views, business components, forks) and how it hands a mature component back to dsl-view. Use before writing a view, a component, a fork or a request to dsl-view.
---

Draft for the owner of the skills (claude-owner). Source of truth stays in the dsl-view repo; this skill only routes.

## The three layers

| Layer | Contains | Never contains |
|---|---|---|
| Views | Pure YAML pages | Markup, styling, logic |
| Business components | Logic and calls to dsl-ui components | CSS classes, hand-rolled markup |
| Forks (`forks/`) | A component dsl-ui lacks | Anything without `@fork`, `@upstream`, `@lacks`, `@considered` |

The `@wadeck-app/dsl-renderer/violations/*` rules check this (`no-styling-in-business`, `fork-contract`, `no-duplicate-of-dsl-ui`). Register them in `.violations/config.ts` with `true`; do not add a local rule file.

## Before writing a component

1. Search `.claude/docs/inventory.md` in the dsl-view repo (every dsl-ui component, props, when to use it). Use what exists.
2. If a component does part of the need, fork it under `forks/`; do not wait for dsl-view.
3. Constraints are static: a container accepts only the children made for it (`@slot tag:...`). A `slot-tag-mismatch` is a real error, not noise.

## Forking and handing back

- A fork needs `@fork` (why it exists), `@upstream` (what dsl-view would take), `@lacks` (what dsl-ui is missing), `@considered` (what was tried first).
- Nobody blocks on dsl-view: fork now, keep working.
- When the fork is mature and generic, send dsl-owner the component and its use. dsl-view extends an existing component when it can, and a component with a product concept in its name or data shape stays in your own library.
- When dsl-view ships it, delete the fork and use the dsl-ui component.

## Where to read more (do not copy it here)

- `.claude/docs/dsl-renderer-consumer-reference.md`: the full reference, the three layers, behaviour changes per version.
- `.claude/docs/inventory.md`: the component list.
- `.claude/guiding-principles.md`: the rules dsl-view follows.
