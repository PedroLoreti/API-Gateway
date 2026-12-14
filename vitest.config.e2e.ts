import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    exclude: ['node_modules/**', 'dist/**', 'services/**'],
    // Required by env.schema.ts, so the e2e suite runs without a .env file.
    env: {
      CATALOG_URL: 'http://localhost:3001',
      ORDERS_URL: 'http://localhost:3002',
    },
  },
});
