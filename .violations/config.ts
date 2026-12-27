import type { ViolationsConfig } from '@wadeck-app/violations-rules'

export default {
  projectTags: ['ts', 'react', 'tailwind'],
  globalExclude: [
    '**/node_modules/**',
    '**/dist/**',
    '**/storybook-static/**',
    '**/*.tsbuildinfo',
  ],
  rules: {
    // Test files use raw HTML elements as minimal fixtures — not production UI
    // Stories draw minimal triggers around the component they show. ListChevron (the chevron of the list fields) and the tree node are the primitives themselves: they need
    // tabIndex -1, a mousedown that keeps the focus, no Button chrome; <Button> would change their DOM and look.
    'react/no-raw-button': { $exclude: ['**/*.test.tsx', '**/*.test.ts', '**/*.stories.tsx', 'packages/dsl-ui/src/components/form/fields/_listParts.tsx', 'packages/dsl-ui/src/components/navigation/TreeNodeItem.tsx'] },
    'react/no-raw-input':  { $exclude: ['**/*.test.tsx', '**/*.test.ts', '**/*.stories.tsx'] },
    // Test/story files may use inline SVGs as fixtures (rule fix in source, pending package release)
    // _ChartSvg is the one wrapper that holds the chart <svg> (it is the dedicated SVG component the rule asks for).
    'react/no-inline-svg': { $exclude: ['**/*.test.tsx', '**/*.stories.tsx', 'packages/dsl-ui/src/components/display/charts/_ChartSvg.tsx'] },
    // dsl-renderer engine processes DSL node shapes as unknown at runtime — casts are unavoidable
    'ts/no-unsafe-type-cast': { $exclude: ['packages/dsl-renderer/**'] },
    // A component annotated for the registry that no barrel re-exports cannot be imported at
    // all. Checkbox and Radio were both in that state, which is why a consumer put raw inputs
    // in their place.
    './.violations/rules/no-unexported-component.ts': true,
    // An invented category compiles fine here and fails as a type error in a CONSUMING app's
    // generated registry. Two components shipped with "layout", which is not a category.
    './.violations/rules/valid-registry-category.ts': true,
    // A component missing from the inventory is, for a consuming agent, a component that does not
    // exist: it hand-rolls the thing instead.
    './.violations/rules/component-in-inventory.ts': true,
    // A dark: variant applies under ANY .dark ancestor, so a component using one cannot be nested
    // inside a ThemeScope that re-asserts light. Tokens resolve against the nearest scope instead.
    './.violations/rules/no-dark-variant.ts': true,
    // packages/app-module-showcase makes violations auto-activate the app-module manifest rule, which needs
    // @wadeck-app/app-core-sdk installed here. The module is validated by `app-core-cli check` instead
    // (see packages/app-module-showcase/README.md); installing the SDK for one rule is a separate decision.
    '@wadeck-app/app-core-sdk/violations': { $severity: false },
    // dsl-ui depends on the PUBLISHED dsl-renderer on purpose (commit 2466f5d: internal deps use the `latest` dist-tag, so a build never depends on an unpublished 0.1.0).
    // npm therefore installs the registry copy next to the workspace one; removing it would only be undone by the next install.
    'shared/no-workspace-shadow': { $exclude: ['package.json'] },
    // An app-module backend entry must be named src/backend/index.ts (app-core's fixed layout), not a barrel.
    'ts/no-barrel-index': { $exclude: ['packages/app-module-showcase/src/backend/index.ts', 'packages/dsl-lib-showcase/src/index.ts'] },
    // Public prop and data types that deliberately accept free text (a badge count or text, a date given as text, a Section heading id): closing them to literals would break consumers.
    'ts/no-union-with-string': {
      $exclude: [
        'packages/dsl-ui/src/components/controls/buttons/ButtonFile.tsx',
        'packages/dsl-ui/src/components/controls/buttons/IconButton.tsx',
        'packages/dsl-ui/src/components/display/text/DateText.tsx',
        'packages/dsl-ui/src/components/display/text/RelativeDate.tsx',
        'packages/dsl-ui/src/components/layout/sections/Section.tsx',
        'packages/dsl-ui/src/dates/dateFormatter.ts',
        // Fixture source code fed to the schema generator.
        'packages/dsl-ui/src/schemas/generateNodeSchemas.fixture.test.ts',
      ],
    },
    // One file is the public unit of several registry components (ListRow + ListRowGroup, NoticeRow + NoticeList) or one component and its private calendar: splitting changes the exports or the DOM.
    'ts/no-inline-subcomponent': {
      $exclude: [
        'packages/dsl-ui/src/components/controls/rows/ListRow.tsx',
        'packages/dsl-ui/src/components/display/feedback/NoticeRow.tsx',
        'packages/dsl-ui/src/components/form/dates/DateRangePicker.tsx',
      ],
    },
    // Tests that mock a Radix popover or toggle an inner runner from outside need a context created in the test.
    'react/no-context-in-renderer': { $exclude: ['**/*.test.tsx'] },
    // These tests import the renderer's built dist on purpose (the alias resolves to an older published copy, and the reset functions must be the module instances the components use)
    // or the tailwind preset at the package root, outside src (the alias cannot reach it).
    'ts/no-cross-package-relative': { $exclude: ['packages/dsl-ui/src/generatedEntries/generatedEntries.actionButton.test.tsx', 'packages/dsl-ui/src/registry.robustness.test.tsx'] },
    'ts/no-deep-relative': {
      $exclude: [
        'packages/dsl-ui/src/generatedEntries/generatedEntries.actionButton.test.tsx',
        'packages/dsl-ui/src/registry.robustness.test.tsx',
        'packages/dsl-ui/src/components/controls/buttons/ChipButton.tone.test.tsx',
        'packages/dsl-ui/src/components/layout/cards/CardScrollRadius.test.tsx',
        'packages/dsl-ui/src/components/layout/sections/Collapsible.look.test.tsx',
        'packages/dsl-ui/src/theme/hoverOverlay.test.ts',
        'packages/dsl-ui/src/theme/scrollRadius.test.ts',
        'packages/dsl-ui/src/theme/surfaceLevels.test.ts',
        'packages/dsl-ui/src/theme/themeTokensDefined.test.ts',
      ],
    },
    // Tests assert the palette classes a hue emits; the swatches ARE the raw colours; TreeView.stories draws sample status colours.
    'tailwind/no-raw-color-class': {
      $exclude: ['**/*.test.tsx', 'packages/dsl-ui/src/components/controls/toggles/_RadioSwatches.tsx', 'packages/dsl-ui/src/components/navigation/TreeView.stories.tsx'],
    },
    // The test of the Button itself passes a className to prove the override.
    'tailwind/no-button-classname-style-override': { $exclude: ['**/*.test.tsx'] },
  },
} satisfies ViolationsConfig
