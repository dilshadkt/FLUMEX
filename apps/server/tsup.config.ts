import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { server: 'src/server.ts', seed: 'scripts/seed.ts' },
  format: ['esm'],
  platform: 'node',
  target: 'node22',
  sourcemap: true,
  clean: true,
  // Dependencies stay in node_modules; only the app's own code (and @app/shared) is bundled.
  noExternal: ['@app/shared'],
});
