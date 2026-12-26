import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: ['cjs'],
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: false,
  shims: true,
  outExtension: () => ({ js: '.js' }),
  external: ['@repo/database', '@prisma/client'],
});
