/**
 * Builds the module's stylesheet: src/dsl-components/style.css in app-module-showcase.
 *
 *   npm run css --workspace=packages/dsl-lib-showcase
 *
 * `app-core-cli package` copies that file as built (it runs no CSS tool), so this must run first.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import autoprefixer from 'autoprefixer';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import baseTailwind from '../tailwind.config.ts';
// @ts-expect-error - plain JS preset shipped by dsl-ui, no type declarations
import { dslUiContent } from '@wadeck-app/dsl-ui/tailwind-preset';
import { MODULE_STYLE_CSS, MODULE_VIEWS_DIR, LIB_CSS, SRC_DIR } from '../src/paths.ts';

const toGlob = (p: string): string => p.replace(/\\/g, '/');

/** The utilities the components and the module's YAML use; the shell scans only its own sources and dsl-ui. No preflight (the shell has it). */
export async function buildCss(outfile: string = MODULE_STYLE_CSS): Promise<void> {
  const source = fs.readFileSync(LIB_CSS, 'utf8');
  const config = {
    ...baseTailwind,
    content: [
      toGlob(path.join(SRC_DIR, '**', '*.{ts,tsx}')),
      `!${toGlob(path.join(SRC_DIR, '**', '*.{test,stories}.{ts,tsx}'))}`,
      `!${toGlob(path.join(SRC_DIR, 'generated', '**'))}`,
      toGlob(path.join(MODULE_VIEWS_DIR, '*.yaml')),
      // dsl-ui too, exactly as the shell does, so the two sheets agree on utility order (same reason as dsl-lib-machine).
      ...(dslUiContent as string[]),
    ],
  };
  const result = await postcss([tailwindcss(config), autoprefixer]).process(source, { from: LIB_CSS, to: outfile });
  fs.mkdirSync(path.dirname(outfile), { recursive: true });
  fs.writeFileSync(outfile, result.css);
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  await buildCss();
  process.stdout.write(`built ${path.relative(process.cwd(), MODULE_STYLE_CSS)}\n`);
}
