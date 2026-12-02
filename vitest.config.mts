import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  oxc: { jsx: 'react-jsx' },
  resolve: {
    alias: [
      { find: 'next/link', replacement: path.join(root, 'tests/mocks/next-link.tsx') },
      { find: 'next/navigation', replacement: path.join(root, 'tests/mocks/next-navigation.ts') },
      { find: /^@\//, replacement: `${root}/` },
    ],
  },
  test: {
    include: ['tests/**/*.test.tsx'],
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    restoreMocks: true,
    clearMocks: true,
  },
});
