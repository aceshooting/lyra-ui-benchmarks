#!/usr/bin/env node
/**
 * Download size of every Lyra UI component alone, from the published package in LYRA_UI_REPO.
 *
 *   LYRA_UI_REPO=<dir> node component-sizes.mjs --out sizes.json [--modules lr-button,lr-input]
 *
 * `gzip` bundles the entry without splitting: everything, including the parts a component loads on
 * demand. `initialGzip` splits the same entry and counts only the entry chunk and its static imports:
 * what loads before any on-demand part. Optional peers are left out of both.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LYRA_UI_DIR, compressSizes, loadEsbuild, measureInitialJs } from './competitors/lib/resolve.mjs';

const arg = (flag, fallback) => { const index = process.argv.indexOf(flag); return index < 0 ? fallback : process.argv[index + 1]; };
const esbuild = loadEsbuild();
const pkg = JSON.parse(fs.readFileSync(path.join(LYRA_UI_DIR, 'package.json'), 'utf8'));
const { entries } = JSON.parse(fs.readFileSync(path.join(LYRA_UI_DIR, 'registrations.json'), 'utf8'));
const external = Object.keys(pkg.peerDependencies ?? {}).filter((name) => pkg.peerDependenciesMeta?.[name]?.optional).flatMap((name) => [name, `${name}/*`]);
const withModules = new Set(arg('--modules', '').split(',').filter(Boolean));
const files = new Map(entries.filter(({ tag, entry }) => path.basename(entry, '.js') === tag).map(({ tag, entry }) => [tag, path.join(LYRA_UI_DIR, 'dist', entry.replace(/^\.\//, '').replace(/^dist\//, ''))]));

const components = {};
const queue = [...files];
await Promise.all(Array.from({ length: Math.min(8, os.availableParallelism()) }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [tag, file] = next;
    const options = { entryPoints: [file], bundle: true, format: 'esm', minify: true, external, write: false, logLevel: 'silent' };
    const [whole, initial] = await Promise.all([esbuild.build(options), measureInitialJs(esbuild, options)]);
    components[tag] = {
      gzip: { bytes: compressSizes(whole.outputFiles[0].contents).gzipBytes },
      initialGzip: { bytes: initial.sizes.gzipBytes, rawBytes: initial.sizes.rawBytes, chunks: initial.chunks },
      ...(withModules.has(tag) ? { modules: Object.fromEntries(Object.entries(initial.modules).map(([name, bytes]) => [path.relative(path.dirname(path.dirname(LYRA_UI_DIR)), path.resolve(name)), bytes]).sort((a, b) => b[1] - a[1])) } : {}),
    };
  }
}));
fs.writeFileSync(arg('--out', 'component-sizes.json'), `${JSON.stringify({ version: pkg.version, esbuild: esbuild.version, components })}\n`);
console.log(`${pkg.version}: ${Object.keys(components).length} components`);
