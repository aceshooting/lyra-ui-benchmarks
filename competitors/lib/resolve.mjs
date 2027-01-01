import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const libDir = path.dirname(fileURLToPath(import.meta.url));
export const COMP_DIR = path.resolve(libDir, '..');
export const BENCH_ROOT = path.resolve(COMP_DIR, '..');
const configuredRepo = process.env.LYRA_UI_REPO
  ? path.resolve(process.env.LYRA_UI_REPO)
  : path.resolve(BENCH_ROOT, '../lyra-ui');
export const HAS_LOCAL_WORKSPACE = fs.existsSync(path.join(configuredRepo, 'packages/lyra-ui/package.json'));
export const REPO_DIR = configuredRepo;
export const LYRA_UI_DIR = HAS_LOCAL_WORKSPACE
  ? path.join(REPO_DIR, 'packages/lyra-ui')
  : path.join(COMP_DIR, 'node_modules/@aceshooting/lyra-ui');
export const LYRA_3D_DIR = HAS_LOCAL_WORKSPACE
  ? path.join(REPO_DIR, 'packages/lyra-3d')
  : path.join(COMP_DIR, 'node_modules/@aceshooting/lyra-3d');

export const NODE_BUILTINS = [
  'assert', 'child_process', 'crypto', 'dns', 'fs', 'http',
  'https', 'module', 'net', 'os', 'path', 'perf_hooks', 'process', 'querystring',
  'readline', 'stream', 'string_decoder', 'timers', 'tls', 'tty', 'url', 'util',
  'vm', 'worker_threads', 'zlib', 'node:*',
];

export function loadEsbuild() {
  try {
    const reqLocal = createRequire(path.join(COMP_DIR, 'package.json'));
    const eb = reqLocal('esbuild');
    // Probe that native binary is usable
    if (eb && typeof eb.build === 'function') return eb;
  } catch {
    // fallback below
  }
  const fromUi = createRequire(path.join(LYRA_UI_DIR, 'package.json'));
  return createRequire(fromUi.resolve('@web/dev-server-esbuild'))('esbuild');
}

export async function loadPlaywright() {
  for (const pkgJson of [
    path.join(COMP_DIR, 'package.json'),
    path.join(BENCH_ROOT, 'package.json'),
    path.join(REPO_DIR, 'package.json'),
  ]) {
    if (!fs.existsSync(pkgJson)) continue;
    try {
      const req = createRequire(pkgJson);
      const pw = await import(req.resolve('playwright'));
      return pw.chromium ?? pw.default?.chromium;
    } catch {
      // try next search root
    }
  }
  throw new Error('Could not resolve "playwright". Install it in competitors/ or pass LYRA_UI_REPO.');
}

export function compressSizes(buf) {
  const buffer = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  return {
    rawBytes: buffer.byteLength,
    gzipBytes: zlib.gzipSync(buffer, { level: 9 }).byteLength,
    brotliBytes: zlib.brotliCompressSync(buffer, {
      params: {
        [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
      },
    }).byteLength,
  };
}

export function sumSizes(a, b) {
  return {
    rawBytes: (a?.rawBytes ?? 0) + (b?.rawBytes ?? 0),
    gzipBytes: (a?.gzipBytes ?? 0) + (b?.gzipBytes ?? 0),
    brotliBytes: (a?.brotliBytes ?? 0) + (b?.brotliBytes ?? 0),
  };
}

export function zeroSizes() {
  return { rawBytes: 0, gzipBytes: 0, brotliBytes: 0 };
}

/**
 * What loads before any on-demand part: the entry chunk plus every chunk it imports statically, each
 * compressed alone as a server sends it. `options` has `stdin` or one file in `entryPoints`.
 * `modules` is the minified size of each source module in those chunks.
 */
export async function measureInitialJs(esbuild, options) {
  const res = await esbuild.build({ ...options, write: false, metafile: true, splitting: true, outdir: path.join(COMP_DIR, '.initial') });
  const outputs = res.metafile.outputs;
  const contents = new Map(res.outputFiles.map(file => [path.resolve(file.path), file.contents]));
  const source = options.stdin?.sourcefile ?? options.entryPoints[0];
  // An entry point file is named relative to the working directory, as esbuild does it; dynamic imports are entry points too.
  const isEntry = name => name && (options.stdin ? name.endsWith(source) : path.resolve(name) === path.resolve(source));
  const entry = Object.keys(outputs).find(key => isEntry(outputs[key].entryPoint));
  if (!entry) throw new Error(`No initial chunk found for ${source}`);
  const initial = new Set([entry]);
  // A Set visits entries added while it is iterated, so this walks the whole static import graph.
  for (const key of initial) {
    for (const { path: imported, kind } of outputs[key].imports) {
      if (kind === 'import-statement' && outputs[imported]) initial.add(imported);
    }
  }
  let sizes = zeroSizes();
  const modules = {};
  for (const key of initial) {
    sizes = sumSizes(sizes, compressSizes(contents.get(path.resolve(key))));
    for (const [name, { bytesInOutput }] of Object.entries(outputs[key].inputs)) modules[name] = (modules[name] ?? 0) + bytesInOutput;
  }
  return { sizes, modules, chunks: initial.size };
}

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

function resolvePackageExport(pkgDir, pkgJson, subpath) {
  const exp = pkgJson.exports ?? {};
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
  return target ? path.resolve(pkgDir, target) : null;
}

/**
 * Esbuild plugin that resolves `@aceshooting/lyra-ui` and `@aceshooting/lyra-3d`
 * cleanly against the built workspace packages, and falls back to `lyra-ui`'s
 * node_modules for Lyra peer deps (e.g. `d3-*`, `three`, `@floating-ui/dom`, `tslib`,
 * `chartjs-plugin-zoom`) when bundling from `competitors/`.
 */
function matchesExternal(spec, externals) {
  for (const ext of externals) {
    if (ext === spec) return true;
    if (ext.endsWith('/*')) {
      const prefix = ext.slice(0, -1);
      if (spec.startsWith(prefix)) return true;
    } else if (ext.endsWith(':*')) {
      const prefix = ext.slice(0, -1);
      if (spec.startsWith(prefix)) return true;
    }
  }
  return false;
}

export function createWorkspaceResolverPlugin(externals = []) {
  const workspaces = [
    { name: '@aceshooting/lyra-ui', dir: LYRA_UI_DIR },
    { name: '@aceshooting/lyra-3d', dir: LYRA_3D_DIR },
  ]
    .filter(({ dir }) => fs.existsSync(path.join(dir, 'package.json')))
    .map(({ name, dir }) => ({
      name,
      dir,
      pkg: JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')),
    }));
  const safeRequire = (dir) => {
    const pkgPath = path.join(dir, 'package.json');
    return fs.existsSync(pkgPath) ? createRequire(pkgPath) : null;
  };
  const reqFromUi = safeRequire(LYRA_UI_DIR);
  const reqFrom3d = safeRequire(LYRA_3D_DIR);
  const reqFromComp = createRequire(path.join(COMP_DIR, 'package.json'));

  // Packages that must always dedupe cleanly across Lyra and competitors
  const fallbackSearchDirs = [
    path.join(COMP_DIR, 'node_modules'),
    path.join(LYRA_UI_DIR, 'node_modules'),
    path.join(LYRA_3D_DIR, 'node_modules'),
    path.join(REPO_DIR, 'node_modules'),
  ].filter(dir => fs.existsSync(dir));

  // Resolve canonical ESM tslib.es6.js once so libraries like echarts (tslib@2.3.0) never hit CJS/ESM default-import mismatch
  let tslibEsmPath = null;
  for (const req of [reqFromUi, reqFromComp].filter(Boolean)) {
    try {
      const pkgPath = req.resolve('tslib/package.json');
      const es6 = path.join(path.dirname(pkgPath), 'tslib.es6.js');
      if (fs.existsSync(es6)) {
        tslibEsmPath = es6;
        break;
      }
    } catch {
      // continue
    }
  }

  return {
    name: 'lyra-competitor-workspace-resolver',
    setup(build) {
      if (tslibEsmPath) {
        build.onResolve({ filter: /^tslib$/ }, () => ({ path: tslibEsmPath }));
      }

      build.onResolve({ filter: /^@aceshooting\/lyra-(ui|3d)(\/.*)?$/ }, args => {
        if (matchesExternal(args.path, externals)) {
          return { path: args.path, external: true };
        }
        for (const ws of workspaces) {
          if (args.path !== ws.name && !args.path.startsWith(`${ws.name}/`)) continue;
          const subpath = args.path === ws.name ? '.' : `./${args.path.slice(ws.name.length + 1)}`;
          const resolved = resolvePackageExport(ws.dir, ws.pkg, subpath);
          if (resolved && fs.existsSync(resolved)) {
            return { path: resolved };
          }
          // Direct dist fallback
          const direct = path.resolve(ws.dir, 'dist', subpath.replace(/^\.\//, ''));
          if (fs.existsSync(direct)) return { path: direct };
        }
        return null;
      });

      // Fallback resolver for Lyra internal/optional peers (d3-*, three, @floating-ui/*, tslib, chartjs-plugin-zoom, etc.)
      build.onResolve({ filter: /^[^./]/ }, async args => {
        if (args.pluginData?.fallbackAttempt) return null;
        if (args.path.startsWith('@aceshooting/')) return null;
        if (matchesExternal(args.path, externals)) return { path: args.path, external: true };
        if (NODE_BUILTINS.includes(args.path) || args.path.startsWith('node:')) return null;

        // First try normal resolution from the importer's directory
        const normal = await build.resolve(args.path, {
          resolveDir: args.resolveDir,
          kind: args.kind,
          pluginData: { fallbackAttempt: true },
        });
        if (normal.errors.length === 0 && normal.path) {
          return normal;
        }

        // Next try resolving from lyra-ui, lyra-3d, and competitors roots
        for (const dir of [LYRA_UI_DIR, LYRA_3D_DIR, REPO_DIR, COMP_DIR].filter(d => fs.existsSync(d))) {
          const alt = await build.resolve(args.path, {
            resolveDir: dir,
            kind: args.kind,
            pluginData: { fallbackAttempt: true },
          });
          if (alt.errors.length === 0 && alt.path) {
            return alt;
          }
        }

        // Last resort: Node CJS/ESM require.resolve
        for (const req of [reqFromComp, reqFromUi, reqFrom3d].filter(Boolean)) {
          try {
            return { path: req.resolve(args.path) };
          } catch {
            // continue
          }
        }
        for (const nm of fallbackSearchDirs) {
          const cand = path.join(nm, args.path);
          if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
            return { path: cand };
          }
        }
        return null;
      });
    },
  };
}

export function readInstalledVersions() {
  const compPkg = JSON.parse(fs.readFileSync(path.join(COMP_DIR, 'package.json'), 'utf8'));
  const uiPkg = JSON.parse(fs.readFileSync(path.join(LYRA_UI_DIR, 'package.json'), 'utf8'));
  const versions = {
    '@aceshooting/lyra-ui': uiPkg.version,
  };
  for (const name of Object.keys(compPkg.dependencies ?? {})) {
    try {
      const p = JSON.parse(fs.readFileSync(path.join(COMP_DIR, 'node_modules', name, 'package.json'), 'utf8'));
      versions[name] = p.version;
    } catch {
      versions[name] = compPkg.dependencies[name];
    }
  }
  return versions;
}

export function kb(bytes, digits = 1) {
  return (bytes / 1024).toFixed(digits);
}
