import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { execSync } from 'node:child_process';

// The build knows which commit it is, for the pause screen and for feedback sent from the game:
// "v0.20.0" on a release tag, "v0.20.0-3-g1a2b3c4" three commits after one, a bare commit when
// the checkout has no tags, "dev" when it is not a checkout at all.
function buildVersion() {
  if (process.env.VITE_BUILD_VERSION) return process.env.VITE_BUILD_VERSION;
  try {
    return execSync('git describe --tags --match "v*" --always --dirty', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() || 'dev';
  } catch {
    return 'dev';
  }
}

// The whole game (code, physics WASM, art, audio) builds into one dist/index.html.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  define: { __BUILD_VERSION__: JSON.stringify(buildVersion()) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 8000,
    assetsInlineLimit: 100000000,
  },
});
