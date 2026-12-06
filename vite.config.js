import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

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

// The third-party code bundled into the game, whose licenses ask for their notices to go with every
// copy. Minifying strips them from the code, so the built page carries them in a comment at the top.
// ATTRIBUTIONS.md lists them for people reading the repository.
const BUNDLED = ['three', '@dimforge/rapier3d-compat'];
function notices() {
  const own = 'Dustin Simulator. Code: MIT. Story, characters and writing: all rights reserved. See LICENSE and ATTRIBUTIONS.md.';
  const parts = BUNDLED.map((name) => {
    const pkg = JSON.parse(readFileSync(`node_modules/${name}/package.json`, 'utf8'));
    const text = readFileSync(`node_modules/${name}/LICENSE`, 'utf8').replace(/--+/g, '-');
    return `${name} ${pkg.version} (${pkg.license})\n\n${text.trim()}`;
  });
  return `<!--\n${own}\nThis page bundles third-party software under these licenses:\n\n${parts.join('\n\n' + '='.repeat(72) + '\n\n')}\n-->\n`;
}
const licenseNotices = {
  name: 'license-notices',
  enforce: 'post',
  transformIndexHtml: { order: 'post', handler: (html) => html.replace(/^(<!DOCTYPE html>\s*)/i, (m) => m + notices()) },
};

// The whole game (code, physics WASM, art, audio) builds into one dist/index.html.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile(), licenseNotices],
  define: { __BUILD_VERSION__: JSON.stringify(buildVersion()) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 8000,
    assetsInlineLimit: 100000000,
  },
});
