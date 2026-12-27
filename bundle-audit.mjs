import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(process.env.LYRA_UI_REPO ?? path.join(rootDir, '../lyra-ui'));
const uiDir = path.join(repoDir, 'packages/lyra-ui');
const uiPkg = JSON.parse(fs.readFileSync(path.join(uiDir, 'package.json'), 'utf8'));
const fromUi = createRequire(path.join(uiDir, 'package.json'));
const esbuild = createRequire(fromUi.resolve('@web/dev-server-esbuild'))('esbuild');

const labelIdx = process.argv.indexOf('--label');
const label = labelIdx >= 0 && process.argv[labelIdx + 1] ? process.argv[labelIdx + 1] : null;

const compDir = path.join(uiDir, 'dist/components');
const files = fs
  .readdirSync(compDir)
  .filter(f => f.startsWith('lr-') && f.endsWith('.js'))
  .sort();

const NODE_BUILTINS = [
  'assert', 'buffer', 'child_process', 'crypto', 'dns', 'events', 'fs', 'http',
  'https', 'module', 'net', 'os', 'path', 'perf_hooks', 'process', 'querystring',
  'readline', 'stream', 'string_decoder', 'timers', 'tls', 'tty', 'url', 'util',
  'vm', 'worker_threads', 'zlib', 'node:*',
];

// Complete list of optional peers: every declared peerDependency + known optional/companion packages
const EXTRA_OPTIONAL_PEERS = [
  'emoji-mart',
  'mermaid',
  'three',
  'jszip',
  '@shikijs/core',
  '@shikijs/engine-javascript',
  '@shikijs/engine-oniguruma',
  '@shikijs/langs',
  '@shikijs/themes',
  '@aceshooting/lyra-docs',
  '@aceshooting/lyra-gen',
  '@aceshooting/lyra-live',
];

const optionalPeers = [...new Set([
  ...Object.keys(uiPkg.peerDependencies ?? {}),
  ...EXTRA_OPTIONAL_PEERS,
])].sort();

const peerExternals = optionalPeers.flatMap(p => [p, `${p}/*`]);

// Identify peers that are not installed locally so full-standalone bundling doesn't abort on missing packages
const uninstalledPeers = [];
for (const peer of optionalPeers) {
  try {
    fromUi.resolve(peer);
  } catch {
    try {
      fromUi.resolve(`${peer}/package.json`);
    } catch {
      uninstalledPeers.push(peer);
    }
  }
}

// Legacy/unbundled external list used as fallback when a peer cannot bundle cleanly for browser platform
const standaloneBaseExternals = [
  ...NODE_BUILTINS,
  ...uninstalledPeers.flatMap(p => [p, `${p}/*`]),
];

function compressSizes(buf) {
  return {
    rawBytes: buf.byteLength,
    gzipBytes: zlib.gzipSync(buf, { level: 9 }).byteLength,
    brotliBytes: zlib.brotliCompressSync(buf).byteLength,
  };
}

function normalizePath(p) {
  return p.replaceAll('\\', '/');
}

function isLitModule(p) {
  return (
    /(?:^|\/)node_modules\/(?:lit|lit-html|lit-element|@lit\/|@lit-labs\/|tslib)/.test(p) ||
    /\/\.pnpm\/(?:lit|lit-html|lit-element|@lit\+|@lit-labs\+|tslib)@/.test(p)
  );
}

function isFloatingUiModule(p) {
  return (
    /(?:^|\/)node_modules\/@floating-ui\//.test(p) ||
    /\/\.pnpm\/@floating-ui\+/.test(p)
  );
}

function shortModuleLabel(p) {
  const norm = normalizePath(p);
  const distIdx = norm.indexOf('packages/lyra-ui/dist/');
  if (distIdx >= 0) return norm.slice(distIdx + 'packages/lyra-ui/'.length);
  const nmIdx = norm.lastIndexOf('node_modules/');
  if (nmIdx >= 0) return norm.slice(nmIdx);
  return norm;
}

function extractPeerPackageName(spec) {
  if (!spec || spec.startsWith('.') || spec.startsWith('/')) return null;
  if (spec.startsWith('@')) {
    const parts = spec.split('/');
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : spec;
  }
  return spec.split('/')[0];
}

async function buildFloor(name, contents) {
  const res = await esbuild.build({
    stdin: {
      contents,
      resolveDir: uiDir,
      loader: 'js',
      sourcefile: `${name}.js`,
    },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    write: false,
    metafile: true,
    conditions: ['browser', 'production'],
    define: { 'process.env.NODE_ENV': '"production"' },
    external: [...NODE_BUILTINS, ...peerExternals],
    logLevel: 'silent',
  });
  const code = res.outputFiles[0].contents;
  const sizes = compressSizes(code);
  const inputPaths = new Set(Object.keys(res.metafile.inputs).map(normalizePath));
  return {
    ...sizes,
    moduleCount: inputPaths.size,
    inputPaths,
  };
}

const litFloorFull = await buildFloor(
  'lit-floor',
  `import { LitElement, html, css } from 'lit';
export class LitFloor extends LitElement {
  static styles = css\`:host { display: block; }\`;
  render() { return html\`<slot></slot>\`; }
}
customElements.define('x-lit-floor', LitFloor);`,
);

const lyraBaseFloorFull = await buildFloor(
  'lyra-base-floor',
  `import { html, css } from 'lit';
import { LyraElement } from './dist/internal/lyra-element.js';
import { defineElement } from './dist/internal/prefix.js';
export class LyraFloor extends LyraElement {
  static styles = [LyraElement.styles, css\`:host { display: block; }\`];
  render() { return html\`<slot></slot>\`; }
}
defineElement('base-floor', LyraFloor);`,
);

const lyraBaseInputSet = lyraBaseFloorFull.inputPaths;

const litFloor = {
  rawBytes: litFloorFull.rawBytes,
  gzipBytes: litFloorFull.gzipBytes,
  brotliBytes: litFloorFull.brotliBytes,
  moduleCount: litFloorFull.moduleCount,
};

const lyraElementBase = {
  rawBytes: lyraBaseFloorFull.rawBytes,
  gzipBytes: lyraBaseFloorFull.gzipBytes,
  brotliBytes: lyraBaseFloorFull.brotliBytes,
  moduleCount: lyraBaseFloorFull.moduleCount,
};

function findOwnDirPrefix(entryPath, metafile) {
  const normEntry = normalizePath(entryPath);
  // Find the entry input record in metafile
  const entryMetaKey = Object.keys(metafile.inputs).find(k => {
    const abs = normalizePath(path.resolve(process.cwd(), k));
    return abs === normEntry;
  });
  const ownDirs = new Set();
  if (entryMetaKey) {
    for (const imp of metafile.inputs[entryMetaKey].imports ?? []) {
      const target = normalizePath(imp.path || '');
      const m = target.match(/dist\/components\/([^/]+\/[^/]+)\//);
      if (m) ownDirs.add(`dist/components/${m[1]}/`);
    }
  }
  return ownDirs;
}

function analyzeComposition(entryPath, metafile) {
  const outputs = Object.values(metafile.outputs);
  const out = outputs[0];
  const ownDirs = findOwnDirPrefix(entryPath, metafile);
  const normEntryShort = shortModuleLabel(entryPath);

  const buckets = {
    litBytes: 0,
    floatingUiBytes: 0,
    lyraBaseBytes: 0,
    lyraInternalExtraBytes: 0,
    ownComponentBytes: 0,
    composedComponentsBytes: 0,
    otherThirdPartyBytes: 0,
    totalOutputBytes: 0,
  };

  const contributors = [];
  const composedTags = new Set();

  for (const [inputKey, info] of Object.entries(out.inputs ?? {})) {
    const bytes = info.bytesInOutput ?? 0;
    const norm = normalizePath(inputKey);
    const short = shortModuleLabel(inputKey);
    buckets.totalOutputBytes += bytes;

    let bucket;
    if (isLitModule(norm)) {
      bucket = 'lit';
      buckets.litBytes += bytes;
    } else if (isFloatingUiModule(norm)) {
      bucket = 'floatingUi';
      buckets.floatingUiBytes += bytes;
    } else if (lyraBaseInputSet.has(norm)) {
      bucket = 'lyraBase';
      buckets.lyraBaseBytes += bytes;
    } else if (
      short === normEntryShort ||
      [...ownDirs].some(dir => short.startsWith(dir))
    ) {
      bucket = 'own';
      buckets.ownComponentBytes += bytes;
    } else if (short.startsWith('dist/components/')) {
      bucket = 'composed';
      buckets.composedComponentsBytes += bytes;
      const m = short.match(/^dist\/components\/(?:lr-([a-z0-9-]+)\.js|[^/]+\/([^/]+)\/)/);
      if (m) composedTags.add(m[1] ? `lr-${m[1]}` : m[2]);
    } else if (short.startsWith('dist/')) {
      bucket = 'internalExtra';
      buckets.lyraInternalExtraBytes += bytes;
    } else {
      bucket = 'thirdParty';
      buckets.otherThirdPartyBytes += bytes;
    }

    if (bytes > 0) {
      contributors.push({ module: short, bytes, bucket });
    }
  }

  contributors.sort((a, b) => b.bytes - a.bytes);

  const referencedPeers = new Set();
  for (const imp of out.imports ?? []) {
    if (imp.external) {
      const pkg = extractPeerPackageName(imp.path);
      if (pkg) referencedPeers.add(pkg);
    }
  }

  return {
    composition: {
      ...buckets,
      composedSubcomponents: [...composedTags].sort(),
      topContributors: contributors.slice(0, 8),
    },
    referencedPeers: [...referencedPeers].sort(),
  };
}

async function buildBundle(entry, external) {
  return esbuild.build({
    entryPoints: [entry],
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    write: false,
    metafile: true,
    conditions: ['browser', 'production'],
    define: { 'process.env.NODE_ENV': '"production"' },
    external,
    logLevel: 'silent',
  });
}

async function auditOne(file) {
  const tag = file.replace(/\.js$/, '');
  const entry = path.join(compDir, file);

  // 1. Peer-free build (ALL optional peers externalized)
  const pfRes = await buildBundle(entry, [...NODE_BUILTINS, ...peerExternals]);
  const pfCode = pfRes.outputFiles[0].contents;
  const pfSizes = compressSizes(pfCode);
  const pfModules = Object.keys(pfRes.metafile.inputs).length;
  const { composition, referencedPeers } = analyzeComposition(entry, pfRes.metafile);

  // 2. Full standalone build (bundles all installed browser-compatible peers; falls back if a peer fails browser bundling)
  let fsSizes;
  let fsModules;
  let fsExternalized = [];
  if (referencedPeers.length === 0) {
    // Identical graph when component references no optional peers — skip redundant build
    fsSizes = pfSizes;
    fsModules = pfModules;
  } else {
    try {
      const fsRes = await buildBundle(entry, standaloneBaseExternals);
      const fsCode = fsRes.outputFiles[0].contents;
      fsSizes = compressSizes(fsCode);
      fsModules = Object.keys(fsRes.metafile.inputs).length;
      fsExternalized = uninstalledPeers.filter(p => referencedPeers.includes(p));
    } catch {
      // If an optional peer (e.g. shiki/pdfjs/epubjs) fails browser-platform single-file bundling,
      // progressively externalize referenced peers that fail so we still measure everything else cleanly.
      const extraExt = [...standaloneBaseExternals];
      for (const peer of referencedPeers) {
        if (uninstalledPeers.includes(peer)) continue;
        // Test keeping non-problematic peers if possible, else fall back to peerFree externals
        extraExt.push(peer, `${peer}/*`);
        fsExternalized.push(peer);
      }
      const fsRes = await buildBundle(entry, extraExt);
      const fsCode = fsRes.outputFiles[0].contents;
      fsSizes = compressSizes(fsCode);
      fsModules = Object.keys(fsRes.metafile.inputs).length;
    }
  }

  return {
    tag,
    // Keep top-level rawBytes/gzipBytes/brotliBytes/moduleCount as full standalone for backward compat
    rawBytes: fsSizes.rawBytes,
    gzipBytes: fsSizes.gzipBytes,
    brotliBytes: fsSizes.brotliBytes,
    moduleCount: fsModules,
    fullStandalone: {
      ...fsSizes,
      moduleCount: fsModules,
      peerDeltaRawBytes: Math.max(0, fsSizes.rawBytes - pfSizes.rawBytes),
      peerDeltaGzipBytes: Math.max(0, fsSizes.gzipBytes - pfSizes.gzipBytes),
      unbundledPeers: fsExternalized,
    },
    peerFree: {
      ...pfSizes,
      moduleCount: pfModules,
      aboveBaseRawBytes: Math.max(0, pfSizes.rawBytes - lyraElementBase.rawBytes),
      aboveBaseGzipBytes: Math.max(0, pfSizes.gzipBytes - lyraElementBase.gzipBytes),
    },
    referencedPeers,
    composition,
  };
}

// Run in parallel batches so 349 components finish in a few seconds
const CONCURRENCY = 12;
const results = new Array(files.length);
let cursor = 0;

async function worker() {
  while (true) {
    const idx = cursor++;
    if (idx >= files.length) break;
    results[idx] = await auditOne(files[idx]);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

const byPeerFree = [...results].sort((a, b) => b.peerFree.gzipBytes - a.peerFree.gzipBytes);
const byFullStandalone = [...results].sort((a, b) => b.fullStandalone.gzipBytes - a.fullStandalone.gzipBytes);
const byComposed = [...results]
  .filter(r => r.composition.composedComponentsBytes > 0)
  .sort((a, b) => b.composition.composedComponentsBytes - a.composition.composedComponentsBytes);
const leakedThirdParty = results.filter(r => r.composition.otherThirdPartyBytes > 0);

function quantile(sortedAsc, q) {
  if (!sortedAsc.length) return 0;
  const idx = Math.min(sortedAsc.length - 1, Math.floor(sortedAsc.length * q));
  return sortedAsc[idx];
}

const pfGzipsAsc = results.map(r => r.peerFree.gzipBytes).sort((a, b) => a - b);
const fsGzipsAsc = results.map(r => r.fullStandalone.gzipBytes).sort((a, b) => a - b);

const summary = {
  medianPeerFreeGzipBytes: quantile(pfGzipsAsc, 0.5),
  p90PeerFreeGzipBytes: quantile(pfGzipsAsc, 0.9),
  maxPeerFreeGzipBytes: pfGzipsAsc[pfGzipsAsc.length - 1] ?? 0,
  medianFullStandaloneGzipBytes: quantile(fsGzipsAsc, 0.5),
  p90FullStandaloneGzipBytes: quantile(fsGzipsAsc, 0.9),
  maxFullStandaloneGzipBytes: fsGzipsAsc[fsGzipsAsc.length - 1] ?? 0,
  peerFreeOver25KiBCount: results.filter(r => r.peerFree.gzipBytes > 25 * 1024).length,
  peerFreeOver50KiBCount: results.filter(r => r.peerFree.gzipBytes > 50 * 1024).length,
  componentsReferencingPeers: results.filter(r => r.referencedPeers.length > 0).length,
  unexpectedThirdPartyInPeerFreeCount: leakedThirdParty.length,
};

const report = {
  timestamp: new Date().toISOString(),
  label: label ?? 'default',
  count: results.length,
  optionalPeers,
  uninstalledPeers,
  floors: {
    litOnly: litFloor,
    lyraElementBase,
  },
  summary,
  // Sorted by peerFree gzip descending (primary actionable view)
  results: byPeerFree,
};

fs.mkdirSync(path.join(rootDir, 'results'), { recursive: true });
const outFile = label ? `bundle-audit-${label}.json` : 'bundle-audit.json';
const outPath = path.join(rootDir, 'results', outFile);
fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

const kb = b => (b / 1024).toFixed(1);

console.log(`\n=== Per-Component Production Bundle Audit (${results.length} components) ===`);
console.log(
  `  Floors: Lit-only ${kb(litFloor.rawBytes)} KiB raw / ${kb(litFloor.gzipBytes)} KiB gz | ` +
    `Lit+LyraElement ${kb(lyraElementBase.rawBytes)} KiB raw / ${kb(lyraElementBase.gzipBytes)} KiB gz (${lyraElementBase.moduleCount} mods)`,
);
console.log(
  `  Peer-free gzip: median ${kb(summary.medianPeerFreeGzipBytes)} KiB | p90 ${kb(summary.p90PeerFreeGzipBytes)} KiB | ` +
    `max ${kb(summary.maxPeerFreeGzipBytes)} KiB | >25 KiB: ${summary.peerFreeOver25KiBCount} | >50 KiB: ${summary.peerFreeOver50KiBCount}`,
);

console.log('\nTop 25 largest components by PEER-FREE gzip (Lit + LyraElement + component + composed):');
console.log(
  `  ${'Component'.padEnd(30)} ${'PF gz'.padStart(8)} ${'+Base'.padStart(8)} ${'Full gz'.padStart(9)} ${'Own'.padStart(7)} ${'Comp'.padStart(7)} ${'IntX'.padStart(7)} ${'Base'.padStart(7)}  Top Non-Base Contributor`,
);
for (const r of byPeerFree.slice(0, 25)) {
  const c = r.composition;
  const baseRaw = c.litBytes + c.lyraBaseBytes + c.floatingUiBytes;
  const topNonBase = c.topContributors.find(x => x.bucket !== 'lit' && x.bucket !== 'lyraBase');
  const topNote = topNonBase ? `${topNonBase.module.replace(/^dist\//, '')} (${kb(topNonBase.bytes)}K)` : '-';
  console.log(
    `  ${r.tag.padEnd(30)} ${(kb(r.peerFree.gzipBytes) + 'K').padStart(8)} ${('+' + kb(r.peerFree.aboveBaseGzipBytes) + 'K').padStart(8)} ${(kb(r.fullStandalone.gzipBytes) + 'K').padStart(9)} ${(kb(c.ownComponentBytes) + 'K').padStart(7)} ${(kb(c.composedComponentsBytes) + 'K').padStart(7)} ${(kb(c.lyraInternalExtraBytes) + 'K').padStart(7)} ${(kb(baseRaw) + 'K').padStart(7)}  ${topNote}`,
  );
}

console.log('\nTop 15 largest components by FULL STANDALONE gzip (incl. installed optional peers):');
for (const r of byFullStandalone.slice(0, 15)) {
  const peers = r.referencedPeers.length ? r.referencedPeers.join(', ') : '(none)';
  console.log(
    `  ${r.tag.padEnd(30)} full ${(kb(r.fullStandalone.gzipBytes) + 'K').padStart(8)} | pf ${(kb(r.peerFree.gzipBytes) + 'K').padStart(7)} | peerΔ +${(kb(r.fullStandalone.peerDeltaGzipBytes) + 'K').padStart(8)} | peers: ${peers}`,
  );
}

console.log('\nTop 15 largest COMPOSED sub-component pull-ins (raw minified bytes in peer-free bundle):');
for (const r of byComposed.slice(0, 15)) {
  const subs = r.composition.composedSubcomponents.slice(0, 5).join(', ');
  const more = r.composition.composedSubcomponents.length > 5 ? ` (+${r.composition.composedSubcomponents.length - 5})` : '';
  console.log(
    `  ${r.tag.padEnd(30)} composed ${(kb(r.composition.composedComponentsBytes) + 'K').padStart(8)} | pf gz ${(kb(r.peerFree.gzipBytes) + 'K').padStart(7)} | ${subs}${more}`,
  );
}

if (leakedThirdParty.length > 0) {
  console.log(`\n[WARN] Unexpected third-party modules inside peer-free bundles (${leakedThirdParty.length} components):`);
  for (const r of leakedThirdParty.slice(0, 10)) {
    const mods = r.composition.topContributors.filter(x => x.bucket === 'thirdParty').map(x => `${x.module} (${kb(x.bytes)}K)`).join(', ');
    console.log(`  ${r.tag.padEnd(30)} ${kb(r.composition.otherThirdPartyBytes)} KiB -> ${mods}`);
  }
}

console.log(`\nSmallest 5 (peer-free): ${byPeerFree.slice(-5).map(r => `${r.tag} (${kb(r.peerFree.gzipBytes)} KiB)`).join(', ')}`);
console.log(`Saved -> ${outPath}`);
