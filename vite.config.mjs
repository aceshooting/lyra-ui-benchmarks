import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(process.env.LYRA_UI_REPO ?? path.join(rootDir, '../lyra-ui'));
const { lyraMapWorkerPlugin } = await import(pathToFileURL(path.join(repoDir, 'packages/lyra-map/src/vite.mjs')).href);

const WORKSPACE_PKGS = [
  ['@aceshooting/lyra-ui', path.join(repoDir, 'packages/lyra-ui')],
  ['@aceshooting/lyra-gen', path.join(repoDir, 'packages/lyra-gen')],
  ['@aceshooting/lyra-live', path.join(repoDir, 'packages/lyra-live')],
  ['@aceshooting/lyra-docs', path.join(repoDir, 'packages/lyra-docs')],
  ['@aceshooting/lyra-map', path.join(repoDir, 'packages/lyra-map')],
  ['@aceshooting/lyra-3d', path.join(repoDir, 'packages/lyra-3d')],
  ['@aceshooting/lyra-flags', path.join(repoDir, 'packages/lyra-flags')],
  ['@aceshooting/lyra-translations', path.join(repoDir, 'packages/lyra-translations')],
];

function extractTarget(value) {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    for (const key of ['browser', 'import', 'default']) {
      const found = extractTarget(value[key]);
      if (found) return found;
    }
  }
  return null;
}

function buildExportsResolverPlugin() {
  const manifests = WORKSPACE_PKGS.map(([name, dir]) => ({
    name,
    dir,
    pkg: JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')),
  }));

  return {
    name: 'lyra-workspace-exports',
    enforce: 'pre',
    resolveId(source) {
      for (const { name, dir, pkg } of manifests) {
        if (source !== name && !source.startsWith(`${name}/`)) continue;
        const subpath = source === name ? '.' : `./${source.slice(name.length + 1)}`;
        const exp = pkg.exports ?? {};
        let target = extractTarget(exp[subpath]);
        if (!target) {
          for (const [pattern, val] of Object.entries(exp)) {
            const star = pattern.indexOf('*');
            if (star < 0) continue;
            const prefix = pattern.slice(0, star);
            const suffix = pattern.slice(star + 1);
            if (subpath.startsWith(prefix) && subpath.endsWith(suffix)) {
              const mid = subpath.slice(prefix.length, suffix.length ? -suffix.length : undefined);
              const t = extractTarget(val);
              if (t) {
                target = t.replaceAll('*', mid);
                break;
              }
            }
          }
        }
        if (target) {
          return path.resolve(dir, target);
        }
        // An entry point that this version does not have yet: only the scenario that imports it fails.
        return `\0missing:${source}`;
      }
      return null;
    },
    load(id) {
      if (!id.startsWith('\0missing:')) return null;
      return `throw new Error(${JSON.stringify(`${id.slice(9)} is not part of this version`)});`;
    },
  };
}

export function createViteConfig() {
  return {
    configFile: false,
    root: rootDir,
    server: {
      host: '127.0.0.1',
      port: 4179,
      strictPort: false,
      fs: {
        allow: [rootDir, repoDir],
      },
    },
    plugins: [
      buildExportsResolverPlugin(),
      lyraMapWorkerPlugin({
        workerEntry: path.join(repoDir, 'packages/lyra-map/dist/worker.mjs'),
      }),
    ],
    resolve: {
      dedupe: ['lit', '@lit/reactive-element', 'lit-html', 'lit-element', 'tslib', '@floating-ui/dom', 'three'],
    },
    optimizeDeps: {
      exclude: WORKSPACE_PKGS.map(([name]) => name),
    },
  };
}

export default createViteConfig();
