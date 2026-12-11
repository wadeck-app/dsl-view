import fs from 'node:fs';
import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// jsdom suite for the React components. Relative imports written with a ".js" extension map to the .ts/.tsx file next to them.
export default defineConfig({
  plugins: [
    react(),
    {
      name: 'resolve-js-to-ts',
      enforce: 'pre',
      resolveId(id, importer) {
        if (!importer || !id.startsWith('.') || !id.endsWith('.js')) return;
        const abs = path.resolve(path.dirname(importer), id);
        const tsx = abs.replace(/\.js$/, '.tsx');
        const ts = abs.replace(/\.js$/, '.ts');
        if (fs.existsSync(tsx)) return tsx;
        if (fs.existsSync(ts)) return ts;
      },
    },
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    restoreMocks: true,
    // At most 4 test workers: the machine is the user's working desktop.
    maxWorkers: 4,
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
