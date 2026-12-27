#!/usr/bin/env node
/**
 * Deep V8/Blink/CSS Performance, Memory/GC & Bundle-Size Profiler for @aceshooting/lyra-ui.
 *
 * Self-contained: spins up an in-process Vite dev server pointing at --repo, runs esbuild
 * metafiles (splitting: false and splitting: true) + CSS-in-JS duplication analysis across
 * every built .styles.js file, and runs 24 extreme data-heavy CDP stress + V8 CPU profiling
 * scenarios with Performance.getMetrics, HeapProfiler.collectGarbage, and Profiler.start/stop.
 *
 * Usage:
 *   node deep-audit.mjs [--repo ../lyra-ui] [--out-dir ./results] [--only all|bundle|stress] [--filter <substr>] [--timeout-ms 90000]
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const repoDir = path.resolve(getArg('--repo', process.env.LYRA_UI_REPO ?? path.join(scriptDir, '../lyra-ui')));
const outDir = path.resolve(getArg('--out-dir', path.join(scriptDir, 'results')));
const onlyMode = getArg('--only', 'all'); // all | bundle | stress
const filterSubstr = getArg('--filter', '');
const timeoutMs = Number(getArg('--timeout-ms', '90000')) || 90000;

const uiDir = path.join(repoDir, 'packages/lyra-ui');
const uiPkg = JSON.parse(fs.readFileSync(path.join(uiDir, 'package.json'), 'utf8'));
const requireFromRepo = createRequire(path.join(repoDir, 'package.json'));
const requireFromUi = createRequire(path.join(uiDir, 'package.json'));
const esbuild = createRequire(requireFromUi.resolve('@web/dev-server-esbuild'))('esbuild');

const MB = 1024 * 1024;
const KB = 1024;

function round(v, digits = 2) {
  const f = 10 ** digits;
  return Math.round((Number(v) || 0) * f) / f;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function normalizePath(p) {
  return String(p || '').replaceAll('\\', '/');
}

function compressSizes(buf, { withBrotli = true } = {}) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf);
  return {
    rawBytes: b.byteLength,
    gzipBytes: zlib.gzipSync(b, { level: 9 }).byteLength,
    ...(withBrotli
      ? {
          brotliBytes: zlib.brotliCompressSync(b, {
            params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 },
          }).byteLength,
        }
      : {}),
  };
}

const NODE_BUILTINS = [
  'assert', 'buffer', 'child_process', 'crypto', 'dns', 'events', 'fs', 'http',
  'https', 'module', 'net', 'os', 'path', 'perf_hooks', 'process', 'querystring',
  'readline', 'stream', 'string_decoder', 'timers', 'tls', 'tty', 'url', 'util',
  'vm', 'worker_threads', 'zlib', 'node:*',
];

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

function isCssInJsModule(shortPath) {
  return (
    shortPath.endsWith('.styles.js') ||
    shortPath.includes('document-tokens.generated.js') ||
    shortPath.includes('host-tokens.styles.js') ||
    shortPath.includes('tokens.styles.js')
  );
}

function shortModuleLabel(p) {
  const norm = normalizePath(p);
  const distIdx = norm.indexOf('packages/lyra-ui/dist/');
  if (distIdx >= 0) return norm.slice(distIdx + 'packages/lyra-ui/'.length);
  const pkgIdx = norm.indexOf('packages/');
  if (pkgIdx >= 0) return norm.slice(pkgIdx);
  const nmIdx = norm.lastIndexOf('node_modules/');
  if (nmIdx >= 0) return norm.slice(nmIdx);
  return norm;
}

function walkFiles(dir, predicate, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, predicate, out);
    else if (predicate(full)) out.push(full);
  }
  return out;
}

/* ============================================================================
 * PART 1: DEEP BUNDLE-SIZE, BASE-FLOOR & CSS-IN-JS DUPLICATION AUDIT
 * ============================================================================ */

function classifyBaseModule(short) {
  if (isLitModule(short)) return 'lit';
  if (isFloatingUiModule(short)) return 'floatingUi';
  if (short.includes('document-tokens') || short.includes('host-tokens') || short.includes('tokens.styles')) {
    return 'base-tokens-css';
  }
  if (short.includes('localization') || short.includes('default-strings') || short.includes('intl-cache') || short.includes('locale-number')) {
    return 'base-i18n';
  }
  if (short.includes('inherited-context') || short.includes('context-update')) {
    return 'base-inherited-context';
  }
  if (short.includes('dev-mode-attribute-warning') || short.includes('runtime-diagnostics')) {
    return 'base-diagnostics';
  }
  if (short.includes('lyra-element.js') || short.includes('prefix.js') || short.includes('lyra-event.js')) {
    return 'base-core';
  }
  if (short.startsWith('dist/internal/')) {
    return 'base-internal-other';
  }
  if (short.startsWith('dist/components/')) {
    return 'component';
  }
  return 'other';
}

async function analyzeTargetBundle(name, entryOrStdin, { splitting = false, tmpSplitDir }) {
  const isEntryFile = typeof entryOrStdin === 'string';
  const buildOpts = {
    ...(isEntryFile
      ? { entryPoints: [entryOrStdin] }
      : {
          stdin: {
            contents: entryOrStdin.contents,
            resolveDir: uiDir,
            loader: 'js',
            sourcefile: `${name}.js`,
          },
        }),
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    minify: true,
    metafile: true,
    conditions: ['browser', 'production'],
    define: { 'process.env.NODE_ENV': '"production"' },
    external: [...NODE_BUILTINS, ...peerExternals],
    logLevel: 'silent',
  };

  if (splitting) {
    const outSubdir = path.join(tmpSplitDir, name.replace(/[^a-z0-9_-]/gi, '_'));
    fs.rmSync(outSubdir, { recursive: true, force: true });
    fs.mkdirSync(outSubdir, { recursive: true });
    const res = await esbuild.build({
      ...buildOpts,
      splitting: true,
      outdir: outSubdir,
      write: true,
    });
    const chunks = [];
    let eagerChunk = null;
    let totalRaw = 0;
    let totalGzip = 0;
    let totalBrotli = 0;
    let lazyRaw = 0;
    let lazyGzip = 0;
    let lazyBrotli = 0;

    const normTargetEntry = isEntryFile ? normalizePath(path.resolve(entryOrStdin)) : null;
    for (const [outRel, outMeta] of Object.entries(res.metafile.outputs)) {
      if (!outRel.endsWith('.js')) continue;
      const absOut = path.resolve(process.cwd(), outRel);
      const buf = fs.readFileSync(absOut);
      const sz = compressSizes(buf);
      const epNorm = outMeta.entryPoint ? normalizePath(path.resolve(process.cwd(), outMeta.entryPoint)) : '';
      const isMainEntry = isEntryFile
        ? epNorm === normTargetEntry
        : Boolean(outMeta.entryPoint && (outMeta.entryPoint.endsWith(`${name}.js`) || outMeta.entryPoint === '<stdin>'));
      const inputs = Object.entries(outMeta.inputs ?? {})
        .map(([k, v]) => ({
          module: shortModuleLabel(k),
          bytesInOutput: v.bytesInOutput ?? 0,
          isCss: isCssInJsModule(shortModuleLabel(k)),
          category: classifyBaseModule(shortModuleLabel(k)),
        }))
        .filter(x => x.bytesInOutput > 0)
        .sort((a, b) => b.bytesInOutput - a.bytesInOutput);

      const cssBytesInChunk = inputs.filter(x => x.isCss).reduce((s, x) => s + x.bytesInOutput, 0);
      const chunkRec = {
        file: path.basename(outRel),
        isEntry: isMainEntry,
        entryPoint: outMeta.entryPoint ? shortModuleLabel(outMeta.entryPoint) : null,
        ...sz,
        cssBytesInChunk,
        dynamicImports: (outMeta.imports ?? []).filter(i => i.kind === 'dynamic-import').map(i => path.basename(i.path)),
        staticImports: (outMeta.imports ?? []).filter(i => i.kind === 'import-statement' && !i.external).map(i => path.basename(i.path)),
        inputCount: inputs.length,
        inputs: inputs.slice(0, 30),
      };
      chunks.push(chunkRec);
      totalRaw += sz.rawBytes;
      totalGzip += sz.gzipBytes;
      totalBrotli += sz.brotliBytes;
      if (isMainEntry) {
        eagerChunk = chunkRec;
      }
    }

    // Determine eager graph (entry + static imports transitively) vs lazy chunks (reachable only via dynamic import)
    const byFile = new Map(chunks.map(c => [c.file, c]));
    const eagerFiles = new Set();
    if (eagerChunk) {
      const stack = [eagerChunk.file];
      while (stack.length > 0) {
        const f = stack.pop();
        if (eagerFiles.has(f)) continue;
        eagerFiles.add(f);
        const rec = byFile.get(f);
        for (const dep of rec?.staticImports ?? []) stack.push(dep);
      }
    }

    let eagerRaw = 0;
    let eagerGzip = 0;
    let eagerBrotli = 0;
    let eagerCssBytes = 0;
    let lazyCssBytes = 0;
    const eagerModules = [];
    const lazyChunks = [];

    for (const c of chunks) {
      if (eagerFiles.has(c.file)) {
        eagerRaw += c.rawBytes;
        eagerGzip += c.gzipBytes;
        eagerBrotli += c.brotliBytes;
        eagerCssBytes += c.cssBytesInChunk;
        for (const inp of c.inputs) eagerModules.push({ ...inp, chunk: c.file });
      } else {
        lazyRaw += c.rawBytes;
        lazyGzip += c.gzipBytes;
        lazyBrotli += c.brotliBytes;
        lazyCssBytes += c.cssBytesInChunk;
        lazyChunks.push(c);
      }
    }
    eagerModules.sort((a, b) => b.bytesInOutput - a.bytesInOutput);

    fs.rmSync(outSubdir, { recursive: true, force: true });
    return {
      splitting: true,
      chunkCount: chunks.length,
      eagerChunkCount: eagerFiles.size,
      lazyChunkCount: lazyChunks.length,
      eagerRawBytes: eagerRaw,
      eagerGzipBytes: eagerGzip,
      eagerBrotliBytes: eagerBrotli,
      eagerCssBytes,
      lazyRawBytes: lazyRaw,
      lazyGzipBytes: lazyGzip,
      lazyBrotliBytes: lazyBrotli,
      lazyCssBytes,
      totalRawBytes: totalRaw,
      totalGzipBytes: totalGzip,
      totalBrotliBytes: totalBrotli,
      eagerModules: eagerModules.slice(0, 40),
      lazyChunks: lazyChunks.map(c => ({
        file: c.file,
        rawBytes: c.rawBytes,
        gzipBytes: c.gzipBytes,
        cssBytesInChunk: c.cssBytesInChunk,
        topInputs: c.inputs.slice(0, 8),
      })),
    };
  }

  // splitting: false
  const res = await esbuild.build({
    ...buildOpts,
    write: false,
  });
  const buf = res.outputFiles[0].contents;
  const sz = compressSizes(buf);
  const outMeta = Object.values(res.metafile.outputs)[0];
  const modules = Object.entries(outMeta.inputs ?? {})
    .map(([k, v]) => {
      const short = shortModuleLabel(k);
      const absPath = path.resolve(process.cwd(), k);
      let standaloneGzip = 0;
      try {
        if (fs.existsSync(absPath)) {
          const src = fs.readFileSync(absPath);
          standaloneGzip = zlib.gzipSync(src, { level: 9 }).byteLength;
        }
      } catch { /* ignore */ }
      return {
        module: short,
        bytesInOutput: v.bytesInOutput ?? 0,
        standaloneFileGzipBytes: standaloneGzip,
        isCss: isCssInJsModule(short),
        category: classifyBaseModule(short),
      };
    })
    .filter(x => x.bytesInOutput > 0)
    .sort((a, b) => b.bytesInOutput - a.bytesInOutput);

  const totalInputBytes = modules.reduce((s, m) => s + m.bytesInOutput, 0) || 1;
  const cssBytes = modules.filter(m => m.isCss).reduce((s, m) => s + m.bytesInOutput, 0);
  const categoryTotals = {};
  for (const m of modules) {
    m.pctOfOutput = round((m.bytesInOutput / totalInputBytes) * 100, 2);
    m.estGzipShareBytes = Math.round((m.bytesInOutput / totalInputBytes) * sz.gzipBytes);
    categoryTotals[m.category] = (categoryTotals[m.category] ?? 0) + m.bytesInOutput;
  }

  return {
    splitting: false,
    ...sz,
    moduleCount: modules.length,
    totalInputBytes,
    cssBytes,
    jsBytes: totalInputBytes - cssBytes,
    categoryTotals,
    modules,
    inputKeysSet: new Set(Object.keys(res.metafile.inputs).map(normalizePath)),
  };
}

/**
 * Extract CSS text from a built .styles.js file (all css`...` template literals).
 */
function extractCssTemplatesFromJs(code) {
  const chunks = [];
  // Match tagged template literals css`...` or unsafeCSS("...") or raw template strings containing CSS rules
  const re = /(?:css|i)\s*`([^`\\]*(?:\\.[^`\\]*)*)`/g;
  let m;
  while ((m = re.exec(code)) !== null) {
    // Strip ${...} interpolations to keep clean CSS rule structure
    const body = m[1].replace(/\$\{[^}]*\}/g, '/*interp*/');
    if (body.includes('{') && body.includes('}')) {
      chunks.push(body);
    }
  }
  return chunks;
}

/**
 * Parse top-level and media-nested CSS rule blocks (selector { decls }) from compacted CSS text.
 */
function parseCssBlocks(cssText) {
  const blocks = [];
  let i = 0;
  const n = cssText.length;
  while (i < n) {
    // Find next '{'
    const open = cssText.indexOf('{', i);
    if (open < 0) break;
    let sel = cssText.slice(i, open).trim();
    // Skip leading closing braces or stray semicolons
    sel = sel.replace(/^[};\s]+/, '').trim();
    // Match balanced '}'
    let depth = 1;
    let j = open + 1;
    while (j < n && depth > 0) {
      const ch = cssText[j];
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      j++;
    }
    const inner = cssText.slice(open + 1, j - 1).trim();
    if (sel.startsWith('@media') || sel.startsWith('@supports') || sel.startsWith('@container')) {
      blocks.push({ kind: 'at-rule', selector: sel, body: inner, full: `${sel}{${inner}}` });
      // Also parse rules inside the at-rule
      for (const sub of parseCssBlocks(inner)) {
        blocks.push({ ...sub, atContext: sel });
      }
    } else if (sel && inner && !inner.includes('{')) {
      const decls = inner
        .split(';')
        .map(d => d.trim())
        .filter(Boolean);
      blocks.push({ kind: 'rule', selector: sel, body: inner, decls, full: `${sel}{${inner}}` });
    }
    i = j;
  }
  return blocks;
}

function extractCssTemplatesFromMinifiedJs(code) {
  const chunks = [];
  const re = /[A-Za-z_$][A-Za-z0-9_$]*`([^`\\]*(?:\\.[^`\\]*)*)`/g;
  let m;
  while ((m = re.exec(code)) !== null) {
    const body = m[1];
    if (body.length < 12) continue;
    if (body.includes('{') && body.includes('}') && body.includes(':') && !/<\/?[a-z]/i.test(body)) {
      chunks.push(body);
    }
  }
  return chunks;
}
function compactCssForAudit(cssText) {
  return cssText
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\s+/g, ' ')
    .replace(/\s*([{}:;,>~+])\s*/g, '$1')
    .replace(/;}/g, '}')
    .trim();
}

function auditCssInJsDuplication() {
  const srcDir = path.join(uiDir, 'src');
  const distDir = path.join(uiDir, 'dist');
  // Scan ALL authored .styles.ts files (~390 files, covering all 348+ components even where dist inlined small sheets into .class.js)
  const styleFiles = walkFiles(srcDir, f => f.endsWith('.styles.ts')).sort();
  const compStyleFiles = styleFiles.filter(f => normalizePath(f).includes('/src/components/'));
  const internalStyleFiles = styleFiles.filter(f => normalizePath(f).includes('/src/internal/'));
  const distStyleCount = walkFiles(distDir, f => f.endsWith('.styles.js')).length;

  let totalRawFileBytes = 0;
  let totalCssTextBytes = 0;
  let sumIndividualGzipBytes = 0;
  const allCssTexts = [];
  const fileStats = [];

  // Exact rule & declaration-block & media-block duplication maps
  const exactFullRuleMap = new Map(); // full -> { files: Set, bytes }
  const exactDeclBlockMap = new Map(); // normalized body -> { files: Set, sampleSelectors: Set, bytes }
  const exactDeclLineMap = new Map(); // single declaration -> { count, files: Set }
  const patternCounts = {
    boxSizingBorderBox: { files: 0, totalBytes: 0 },
    hostHiddenDisplayNone: { files: 0, totalBytes: 0 },
    hostDisplayBlock: { files: 0, totalBytes: 0 },
    forcedColorsMedia: { files: 0, totalBytes: 0 },
    reducedMotionMedia: { files: 0, totalBytes: 0 },
    focusVisibleRule: { files: 0, totalBytes: 0 },
    scrollbarStyling: { files: 0, totalBytes: 0 },
    buttonReset: { files: 0, totalBytes: 0 },
    srOnlyPattern: { files: 0, totalBytes: 0 },
    varThemeFallbackChains: { count: 0, totalBytes: 0 },
  };

  for (const f of styleFiles) {
    const code = fs.readFileSync(f, 'utf8');
    const normF = normalizePath(f);
    const rel = normF.slice(normF.indexOf('src/'));
    const cssChunks = extractCssTemplatesFromJs(code).map(compactCssForAudit).filter(Boolean);
    const cssText = cssChunks.join('\n');
    const sz = compressSizes(cssText, { withBrotli: false });
    totalRawFileBytes += Buffer.byteLength(code, 'utf8');
    totalCssTextBytes += sz.rawBytes;
    sumIndividualGzipBytes += sz.gzipBytes;
    allCssTexts.push(cssText);

    fileStats.push({
      file: rel,
      compactedCssBytes: sz.rawBytes,
      gzipCssBytes: sz.gzipBytes,
      templateCount: cssChunks.length,
    });

    // Only measure cross-component duplication across component stylesheets
    if (!normF.includes('/src/components/')) continue;

    if (/box-sizing\s*:\s*border-box/.test(cssText)) {
      patternCounts.boxSizingBorderBox.files++;
      const matches = cssText.match(/[^}]*box-sizing\s*:\s*border-box[^}]*}/g) ?? [];
      patternCounts.boxSizingBorderBox.totalBytes += matches.reduce((s, x) => s + x.length, 0);
    }
    if (/:host\(\[hidden\]\)/.test(cssText)) {
      patternCounts.hostHiddenDisplayNone.files++;
      const matches = cssText.match(/:host\(\[hidden\]\)\s*\{[^}]*\}/g) ?? [];
      patternCounts.hostHiddenDisplayNone.totalBytes += matches.reduce((s, x) => s + x.length, 0);
    }
    if (/:host\s*\{[^}]*display\s*:\s*block/.test(cssText)) {
      patternCounts.hostDisplayBlock.files++;
    }
    if (/forced-colors\s*:\s*active/.test(cssText)) {
      patternCounts.forcedColorsMedia.files++;
      const m = cssText.match(/@media\s*\(forced-colors\s*:\s*active\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g) ?? [];
      patternCounts.forcedColorsMedia.totalBytes += m.reduce((s, x) => s + x.length, 0);
    }
    if (/prefers-reduced-motion\s*:\s*reduce/.test(cssText)) {
      patternCounts.reducedMotionMedia.files++;
      const m = cssText.match(/@media\s*\(prefers-reduced-motion\s*:\s*reduce\)\s*\{(?:[^{}]|\{[^{}]*\})*\}/g) ?? [];
      patternCounts.reducedMotionMedia.totalBytes += m.reduce((s, x) => s + x.length, 0);
    }
    if (/:focus-visible/.test(cssText)) {
      patternCounts.focusVisibleRule.files++;
      const m = cssText.match(/[^{}]*:focus-visible[^{]*\{[^}]*\}/g) ?? [];
      patternCounts.focusVisibleRule.totalBytes += m.reduce((s, x) => s + x.length, 0);
    }
    if (/scrollbar-color|scrollbar-width|::-webkit-scrollbar/.test(cssText)) {
      patternCounts.scrollbarStyling.files++;
      const m = cssText.match(/(?:scrollbar-(?:color|width|gutter)[^;}\n]*|::-webkit-scrollbar[^{]*\{[^}]*\})/g) ?? [];
      patternCounts.scrollbarStyling.totalBytes += m.reduce((s, x) => s + x.length, 0);
    }
    if (/appearance\s*:\s*none/.test(cssText) || /font\s*:\s*inherit/.test(cssText)) {
      patternCounts.buttonReset.files++;
    }
    if (/clip-path\s*:\s*inset\(50%\)|clip\s*:\s*rect\(0/.test(cssText)) {
      patternCounts.srOnlyPattern.files++;
    }
    const varMatches = cssText.match(/var\(--lr-[a-z0-9-]+,\s*var\(--lr-[a-z0-9-]+[^)]*\)\)/g) ?? [];
    patternCounts.varThemeFallbackChains.count += varMatches.length;
    patternCounts.varThemeFallbackChains.totalBytes += varMatches.reduce((s, x) => s + x.length, 0);

    const blocks = parseCssBlocks(cssText);
    for (const blk of blocks) {
      if (blk.kind === 'rule') {
        const normFull = blk.full.replace(/\s+/g, ' ').trim();
        if (normFull.length >= 25) {
          let rec = exactFullRuleMap.get(normFull);
          if (!rec) {
            rec = { rule: normFull, files: new Set(), bytesPerCopy: Buffer.byteLength(normFull, 'utf8') };
            exactFullRuleMap.set(normFull, rec);
          }
          rec.files.add(rel);
        }
        const normBody = blk.body.replace(/\s+/g, ' ').trim();
        if (normBody.length >= 30) {
          let brec = exactDeclBlockMap.get(normBody);
          if (!brec) {
            brec = { body: normBody, files: new Set(), sampleSelectors: new Set(), bytesPerCopy: Buffer.byteLength(normBody, 'utf8') };
            exactDeclBlockMap.set(normBody, brec);
          }
          brec.files.add(rel);
          if (brec.sampleSelectors.size < 4) brec.sampleSelectors.add(blk.selector.slice(0, 60));
        }
        for (const decl of blk.decls) {
          const nd = decl.replace(/\s+/g, ' ');
          if (nd.length < 18) continue;
          let drec = exactDeclLineMap.get(nd);
          if (!drec) {
            drec = { decl: nd, count: 0, files: new Set(), bytes: Buffer.byteLength(nd, 'utf8') };
            exactDeclLineMap.set(nd, drec);
          }
          drec.count++;
          drec.files.add(rel);
        }
      }
    }
  }

  const concatSz = compressSizes(allCssTexts.join('\n'));
  const topDuplicatedFullRules = [...exactFullRuleMap.values()]
    .filter(r => r.files.size >= 4)
    .map(r => ({
      rule: r.rule.slice(0, 220),
      fileCount: r.files.size,
      bytesPerCopy: r.bytesPerCopy,
      redundantBytes: (r.files.size - 1) * r.bytesPerCopy,
    }))
    .sort((a, b) => b.redundantBytes - a.redundantBytes)
    .slice(0, 30);

  const topDuplicatedDeclBlocks = [...exactDeclBlockMap.values()]
    .filter(r => r.files.size >= 5)
    .map(r => ({
      body: r.body.slice(0, 220),
      sampleSelectors: [...r.sampleSelectors],
      fileCount: r.files.size,
      bytesPerCopy: r.bytesPerCopy,
      redundantBytes: (r.files.size - 1) * r.bytesPerCopy,
    }))
    .sort((a, b) => b.redundantBytes - a.redundantBytes)
    .slice(0, 30);

  const topDuplicatedDeclarations = [...exactDeclLineMap.values()]
    .filter(r => r.count >= 20)
    .map(r => ({
      decl: r.decl.slice(0, 160),
      occurrences: r.count,
      fileCount: r.files.size,
      totalRawBytes: r.count * r.bytes,
    }))
    .sort((a, b) => b.totalRawBytes - a.totalRawBytes)
    .slice(0, 30);

  const totalExactFullRuleRedundantBytes = [...exactFullRuleMap.values()]
    .filter(r => r.files.size >= 2)
    .reduce((s, r) => s + (r.files.size - 1) * r.bytesPerCopy, 0);

  const totalExactDeclBlockRedundantBytes = [...exactDeclBlockMap.values()]
    .filter(r => r.files.size >= 2)
    .reduce((s, r) => s + (r.files.size - 1) * r.bytesPerCopy, 0);

  // Also check shared internal .styles.js import frequency across component .styles.js
  const internalStyleImporters = new Map();
  for (const f of compStyleFiles) {
    const code = fs.readFileSync(f, 'utf8');
    for (const m of code.matchAll(/from\s+['"]([^'"]*internal\/[^'"]+\.styles\.js)['"]/g)) {
      const target = path.basename(m[1]);
      internalStyleImporters.set(target, (internalStyleImporters.get(target) ?? 0) + 1);
    }
  }

  // Also measure document-token-css.generated.js, document-tokens.generated.js, and host-tokens.styles.js directly
  const docTokenCssPath = path.join(distDir, 'internal/document-token-css.generated.js');
  const docTokensPath = path.join(distDir, 'internal/document-tokens.generated.js');
  const hostTokensPath = path.join(distDir, 'internal/host-tokens.styles.js');
  const docTokenCssSize = fs.existsSync(docTokenCssPath) ? compressSizes(fs.readFileSync(docTokenCssPath)) : null;
  const docTokensSize = fs.existsSync(docTokensPath) ? compressSizes(fs.readFileSync(docTokensPath)) : null;
  const hostTokensSize = fs.existsSync(hostTokensPath) ? compressSizes(fs.readFileSync(hostTokensPath)) : null;

  fileStats.sort((a, b) => b.compactedCssBytes - a.compactedCssBytes);

  return {
    totalStyleFiles: styleFiles.length,
    distSeparateStyleFiles: distStyleCount,
    inlinedStyleFilesCount: styleFiles.length - distStyleCount,
    componentStyleFiles: compStyleFiles.length,
    internalStyleFiles: internalStyleFiles.length,
    totalRawFileBytes,
    totalCssTextBytes,
    sumIndividualGzipBytes,
    concatenatedCssRawBytes: concatSz.rawBytes,
    concatenatedCssGzipBytes: concatSz.gzipBytes,
    concatenatedCssBrotliBytes: concatSz.brotliBytes,
    compressionRatioPct: round((1 - concatSz.gzipBytes / (totalCssTextBytes || 1)) * 100, 1),
    totalExactFullRuleRedundantBytes,
    totalExactDeclBlockRedundantBytes,
    documentTokenCssGeneratedSize: docTokenCssSize,
    documentTokensGeneratedSize: docTokensSize,
    hostTokensStylesSize: hostTokensSize,
    patternCounts,
    internalStyleSheetUsage: [...internalStyleImporters.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([file, importerCount]) => ({ file, importerCount })),
    top25LargestStyleFiles: fileStats.slice(0, 25),
    topDuplicatedFullRules,
    topDuplicatedDeclBlocks,
    topDuplicatedDeclarations,
  };
}

async function runBundleAndCssAudit() {
  console.log('\n[Part 1] Running Deep Bundle-Size, Base-Floor & CSS-in-JS Duplication Audit...');
  const tmpSplitDir = path.join(outDir, '.tmp-esbuild-split');
  fs.mkdirSync(tmpSplitDir, { recursive: true });

  try {
    const litFloorStdin = {
      contents: `import { LitElement, html, css } from 'lit';
export class LitFloor extends LitElement {
  static styles = css\`:host { display: block; }\`;
  render() { return html\`<slot></slot>\`; }
}
customElements.define('x-lit-floor', LitFloor);`,
    };
    const lyraBaseStdin = {
      contents: `import { html, css } from 'lit';
import { LyraElement } from './dist/internal/lyra-element.js';
import { defineElement } from './dist/internal/prefix.js';
export class LyraFloor extends LyraElement {
  static styles = [LyraElement.styles, css\`:host { display: block; }\`];
  render() { return html\`<slot></slot>\`; }
}
defineElement('base-floor', LyraFloor);`,
    };

    const baseTargets = [
      ['lit-only', litFloorStdin],
      ['lyra-base', lyraBaseStdin],
      ['lr-button', path.join(uiDir, 'dist/components/lr-button.js')],
      ['lr-badge', path.join(uiDir, 'dist/components/lr-badge.js')],
      ['lr-divider', path.join(uiDir, 'dist/components/lr-divider.js')],
    ];

    const baseFloorBreakdown = {};
    let lyraBaseInputSet = new Set();

    for (const [name, target] of baseTargets) {
      const noSplit = await analyzeTargetBundle(name, target, { splitting: false, tmpSplitDir });
      const withSplit = await analyzeTargetBundle(name, target, { splitting: true, tmpSplitDir });
      if (name === 'lyra-base') {
        lyraBaseInputSet = noSplit.inputKeysSet;
      }
      // Strip non-serializable Set
      const { inputKeysSet: _omit, ...noSplitClean } = noSplit;
      baseFloorBreakdown[name] = {
        withoutSplitting: noSplitClean,
        withSplitting: withSplit,
      };
      console.log(
        `  Base [${name.padEnd(11)}] no-split=${round(noSplit.gzipBytes / KB, 2)} KiB gz (${round(noSplit.rawBytes / KB, 1)} KiB raw, CSS=${round(noSplit.cssBytes / KB, 1)} KiB) | ` +
          `split eager=${round(withSplit.eagerGzipBytes / KB, 2)} KiB gz + lazy=${round(withSplit.lazyGzipBytes / KB, 2)} KiB gz (${withSplit.lazyChunkCount} lazy chunks)`,
      );
    }

    // Counterfactual exact gzip impact of each major internal subsystem in LyraElement
    // (measure standalone minified+gzipped size of each module in lyra-base so we know exact savings if deferred/shrunk)
    const lyraBaseModules = baseFloorBreakdown['lyra-base'].withoutSplitting.modules;
    const subsystemGroups = {
      'document-tokens-css': m => m.module.includes('document-tokens') || m.module.includes('host-tokens'),
      'lyra-element-class': m => m.module.includes('lyra-element.js'),
      'localization-runtime': m => m.module.includes('localization') || m.module.includes('intl-cache') || m.module.includes('locale-number'),
      'inherited-context': m => m.module.includes('inherited-context') || m.module.includes('context-update'),
      'diagnostics-and-dev-warnings': m => m.module.includes('dev-mode-attribute-warning') || m.module.includes('runtime-diagnostics'),
      'focus-and-active-element': m => m.module.includes('focus-modality') || m.module.includes('active-element'),
      'lit-runtime': m => isLitModule(m.module),
    };
    const baseSubsystems = {};
    for (const [groupName, pred] of Object.entries(subsystemGroups)) {
      const matched = lyraBaseModules.filter(pred);
      const rawInOutput = matched.reduce((s, m) => s + m.bytesInOutput, 0);
      const estGzip = matched.reduce((s, m) => s + m.estGzipShareBytes, 0);
      baseSubsystems[groupName] = {
        rawBytesInOutput: rawInOutput,
        estGzipShareBytes: estGzip,
        modules: matched.map(m => ({ module: m.module, bytesInOutput: m.bytesInOutput, estGzipShareBytes: m.estGzipShareBytes })),
      };
    }

    // Check whether DEV_DIAGNOSTICS is actually dead-code eliminated in production builds
    const devWarnRes = await esbuild.build({
      stdin: {
        contents: `import { DEV_DIAGNOSTICS, warnUnknownAttributes, warnThemeScopeUsage } from './dist/internal/dev-mode-attribute-warning.js';
export { DEV_DIAGNOSTICS, warnUnknownAttributes, warnThemeScopeUsage };`,
        resolveDir: uiDir,
        loader: 'js',
      },
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      minify: true,
      write: false,
      conditions: ['browser', 'production'],
      define: { 'process.env.NODE_ENV': '"production"' },
      logLevel: 'silent',
    });
    const devWarnCode = new TextDecoder().decode(devWarnRes.outputFiles[0].contents);
    const lyraBaseRawCodeRes = await esbuild.build({
      stdin: {
        contents: lyraBaseStdin.contents,
        resolveDir: uiDir,
        loader: 'js',
      },
      bundle: true,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      minify: true,
      write: false,
      conditions: ['browser', 'production'],
      define: { 'process.env.NODE_ENV': '"production"' },
      external: [...NODE_BUILTINS, ...peerExternals],
      logLevel: 'silent',
    });
    const lyraBaseMinifiedStr = new TextDecoder().decode(lyraBaseRawCodeRes.outputFiles[0].contents);
    const devDiagnosticsCheck = {
      devWarnModuleRawBytes: devWarnRes.outputFiles[0].contents.byteLength,
      devWarnSurvivedInProdLyraBase:
        lyraBaseMinifiedStr.includes('unknown attribute') ||
        lyraBaseMinifiedStr.includes('warnUnknownAttributes') ||
        lyraBaseMinifiedStr.includes('did you mean'),
      runtimeDiagnosticsSurvivedInProdLyraBase:
        lyraBaseMinifiedStr.includes('Multiple') || lyraBaseMinifiedStr.includes('Lyra'),
      devWarnSnippet: devWarnCode.slice(0, 300),
    };

    // Audit ALL components (peer-free) to get exact Top 25 heaviest single components + reasons
    const compDir = path.join(uiDir, 'dist/components');
    const files = fs
      .readdirSync(compDir)
      .filter(f => f.startsWith('lr-') && f.endsWith('.js'))
      .sort();

    const lyraBaseGzip = baseFloorBreakdown['lyra-base'].withoutSplitting.gzipBytes;
    const compResults = new Array(files.length);
    let cursor = 0;

    async function compWorker() {
      while (true) {
        const idx = cursor++;
        if (idx >= files.length) break;
        const file = files[idx];
        const tag = file.replace(/\.js$/, '');
        const entry = path.join(compDir, file);
        const res = await esbuild.build({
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
          external: [...NODE_BUILTINS, ...peerExternals],
          logLevel: 'silent',
        });
        const buf = res.outputFiles[0].contents;
        const codeStr = new TextDecoder().decode(buf);
        const sz = compressSizes(buf, { withBrotli: false });
        const outMeta = Object.values(res.metafile.outputs)[0];
        // Also measure exact css`...` literal bytes directly inside the minified output (catches inlined .styles.js too!)
        const inlineCssChunks = extractCssTemplatesFromMinifiedJs(codeStr);
        const measuredCssLiteralsInOutputBytes = inlineCssChunks.reduce((s, c) => s + Buffer.byteLength(c, 'utf8'), 0);

        // Find own component directory from entry's direct imports
        const normEntry = normalizePath(entry);
        const entryKey = Object.keys(res.metafile.inputs).find(
          k => normalizePath(path.resolve(process.cwd(), k)) === normEntry,
        );
        const ownDirs = new Set();
        if (entryKey) {
          for (const imp of res.metafile.inputs[entryKey].imports ?? []) {
            const m = normalizePath(imp.path || '').match(/dist\/components\/([^/]+\/[^/]+)\//);
            if (m) ownDirs.add(`dist/components/${m[1]}/`);
          }
        }

        const normEntryShort = shortModuleLabel(entry);
        let litBytes = 0;
        let floatingUiBytes = 0;
        let lyraBaseBytes = 0;
        let ownJsBytes = 0;
        let ownCssBytes = 0;
        let composedJsBytes = 0;
        let composedCssBytes = 0;
        let internalExtraJsBytes = 0;
        let internalExtraCssBytes = 0;
        let otherThirdPartyBytes = 0;
        let totalCssInJsBytes = 0;
        const composedTags = new Set();
        const contributors = [];

        for (const [k, info] of Object.entries(outMeta.inputs ?? {})) {
          const bytes = info.bytesInOutput ?? 0;
          if (!bytes) continue;
          const norm = normalizePath(k);
          const short = shortModuleLabel(k);
          const isCss = isCssInJsModule(short);
          if (isCss) totalCssInJsBytes += bytes;

          let bucket;
          if (isLitModule(norm)) {
            bucket = 'lit';
            litBytes += bytes;
          } else if (isFloatingUiModule(norm)) {
            bucket = 'floatingUi';
            floatingUiBytes += bytes;
          } else if (lyraBaseInputSet.has(norm)) {
            bucket = 'lyraBase';
            lyraBaseBytes += bytes;
          } else if (short === normEntryShort || [...ownDirs].some(d => short.startsWith(d))) {
            bucket = isCss ? 'ownCss' : 'ownJs';
            if (isCss) ownCssBytes += bytes;
            else ownJsBytes += bytes;
          } else if (short.startsWith('dist/components/')) {
            bucket = isCss ? 'composedCss' : 'composedJs';
            if (isCss) composedCssBytes += bytes;
            else composedJsBytes += bytes;
            const m = short.match(/^dist\/components\/(?:lr-([a-z0-9-]+)\.js|[^/]+\/([^/]+)\/)/);
            if (m) composedTags.add(m[1] ? `lr-${m[1]}` : m[2]);
          } else if (short.startsWith('dist/')) {
            bucket = isCss ? 'internalExtraCss' : 'internalExtraJs';
            if (isCss) internalExtraCssBytes += bytes;
            else internalExtraJsBytes += bytes;
          } else {
            bucket = 'thirdParty';
            otherThirdPartyBytes += bytes;
          }

          contributors.push({ module: short, bytes, bucket, isCss });
        }
        contributors.sort((a, b) => b.bytes - a.bytes);

        // Quick SVG / inline data literal heuristic
        const svgMatches = codeStr.match(/<svg[\s\S]*?<\/svg>/g) ?? [];
        const inlineSvgBytes = svgMatches.reduce((s, x) => s + x.length, 0);
        const dataUriMatches = codeStr.match(/data:image\/[^"'`)\s]+/g) ?? [];
        const dataUriBytes = dataUriMatches.reduce((s, x) => s + x.length, 0);

        compResults[idx] = {
          tag,
          ...sz,
          aboveBaseGzipBytes: Math.max(0, sz.gzipBytes - lyraBaseGzip),
          moduleCount: Object.keys(res.metafile.inputs).length,
          totalCssInJsBytes: Math.max(totalCssInJsBytes, measuredCssLiteralsInOutputBytes),
          cssModuleBytes: totalCssInJsBytes,
          measuredCssLiteralBytes: measuredCssLiteralsInOutputBytes,
          ownJsBytes,
          ownCssBytes,
          composedJsBytes,
          composedCssBytes,
          composedTotalBytes: composedJsBytes + composedCssBytes,
          internalExtraJsBytes,
          internalExtraCssBytes,
          internalExtraTotalBytes: internalExtraJsBytes + internalExtraCssBytes,
          litBytes,
          floatingUiBytes,
          lyraBaseBytes,
          otherThirdPartyBytes,
          inlineSvgCount: svgMatches.length,
          inlineSvgBytes,
          dataUriBytes,
          composedSubcomponents: [...composedTags].sort(),
          topNonBaseContributors: contributors
            .filter(c => c.bucket !== 'lit' && c.bucket !== 'lyraBase')
            .slice(0, 10),
        };
      }
    }

    await Promise.all(Array.from({ length: 16 }, () => compWorker()));
    compResults.sort((a, b) => b.gzipBytes - a.gzipBytes);

    // Also measure splitting: true on the Top 20 heaviest single components
    const top20Heaviest = compResults.slice(0, 20);
    for (const item of top20Heaviest) {
      const entry = path.join(compDir, `${item.tag}.js`);
      const sp = await analyzeTargetBundle(`top-${item.tag}`, entry, { splitting: true, tmpSplitDir });
      item.withSplitting = {
        eagerRawBytes: sp.eagerRawBytes,
        eagerGzipBytes: sp.eagerGzipBytes,
        lazyRawBytes: sp.lazyRawBytes,
        lazyGzipBytes: sp.lazyGzipBytes,
        lazyChunkCount: sp.lazyChunkCount,
      };
    }

    const cssAudit = auditCssInJsDuplication();

    console.log(
      `  Audited ${compResults.length} components + ${cssAudit.totalStyleFiles} .styles.js files ` +
        `(total CSS-in-JS=${round(cssAudit.totalCssTextBytes / KB, 1)} KiB raw, exact full-rule duplication=${round(cssAudit.totalExactFullRuleRedundantBytes / KB, 1)} KiB raw)`,
    );

    return {
      componentCount: compResults.length,
      baseFloorBreakdown,
      baseSubsystems,
      devDiagnosticsCheck,
      top25HeaviestComponents: compResults.slice(0, 25),
      top15LargestOwnCssComponents: [...compResults]
        .sort((a, b) => b.ownCssBytes - a.ownCssBytes)
        .slice(0, 15)
        .map(c => ({
          tag: c.tag,
          ownCssBytes: c.ownCssBytes,
          totalCssInJsBytes: c.totalCssInJsBytes,
          gzipBytes: c.gzipBytes,
        })),
      top15LargestComposedPullins: [...compResults]
        .filter(c => c.composedTotalBytes > 0)
        .sort((a, b) => b.composedTotalBytes - a.composedTotalBytes)
        .slice(0, 15)
        .map(c => ({
          tag: c.tag,
          composedTotalBytes: c.composedTotalBytes,
          composedJsBytes: c.composedJsBytes,
          composedCssBytes: c.composedCssBytes,
          gzipBytes: c.gzipBytes,
          composedSubcomponents: c.composedSubcomponents,
        })),
      top15LargestInlineSvg: [...compResults]
        .filter(c => c.inlineSvgBytes > 0)
        .sort((a, b) => b.inlineSvgBytes - a.inlineSvgBytes)
        .slice(0, 15)
        .map(c => ({
          tag: c.tag,
          inlineSvgCount: c.inlineSvgCount,
          inlineSvgBytes: c.inlineSvgBytes,
          gzipBytes: c.gzipBytes,
        })),
      cssInJsDuplication: cssAudit,
    };
  } finally {
    fs.rmSync(tmpSplitDir, { recursive: true, force: true });
  }
}

/* ============================================================================
 * PART 2: EMBEDDED VITE HARNESS + 24 EXTREME CDP STRESS & V8 CPU SCENARIOS
 * ============================================================================ */

function buildBrowserHarnessScript() {
  // Runs inside the Chromium page served by our embedded Vite server.
  // Every dynamic import uses a static literal specifier so Vite resolves it from repoDir.
  return `
const stage = document.getElementById('stage');

function oneFrame() {
  return new Promise(r => requestAnimationFrame(() => r()));
}
function twoFrames() {
  return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
}
function pauseMs(ms) {
  return new Promise(r => setTimeout(r, ms));
}
function clearStage() {
  stage.innerHTML = '';
}
function makeRng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
function createFrameSampler() {
  let running = false;
  let rafId = 0;
  let lastTs = 0;
  const deltas = [];
  const tick = ts => {
    if (!running) return;
    if (lastTs > 0) deltas.push(ts - lastTs);
    lastTs = ts;
    rafId = requestAnimationFrame(tick);
  };
  return {
    start() { running = true; lastTs = 0; deltas.length = 0; rafId = requestAnimationFrame(tick); },
    stop() {
      running = false;
      if (rafId) cancelAnimationFrame(rafId);
      if (!deltas.length) return { count: 0, p50Ms: 0, p95Ms: 0, p99Ms: 0, maxFrameMs: 0, droppedOver16ms: 0, droppedOver50ms: 0 };
      const s = [...deltas].sort((a, b) => a - b);
      const q = p => Number(s[Math.min(s.length - 1, Math.floor(s.length * p))].toFixed(2));
      return {
        count: s.length,
        p50Ms: q(0.5),
        p95Ms: q(0.95),
        p99Ms: q(0.99),
        maxFrameMs: Number(s[s.length - 1].toFixed(2)),
        droppedOver16ms: s.filter(d => d > 20).length,
        droppedOver50ms: s.filter(d => d > 50).length,
      };
    },
  };
}
function countShadowElements(root) {
  if (!root) return 0;
  let count = 0;
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    const children = node.children || [];
    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      count++;
      stack.push(child);
      if (child.shadowRoot) stack.push(child.shadowRoot);
    }
  }
  return count;
}
function findScrollable(root, selectors = []) {
  if (!root) return null;
  const isScrollable = el => Boolean(el) && (el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2);
  const vl = root.querySelector('lr-virtual-list');
  if (vl) {
    const sc = vl.scrollContainer ?? vl.shadowRoot?.querySelector('[part="base"]');
    if (isScrollable(sc)) return sc;
  }
  let fallback = null;
  for (const sel of selectors) {
    const found = root.querySelector(sel);
    if (found) {
      const target = found.localName === 'lr-virtual-list'
        ? (found.scrollContainer ?? found.shadowRoot?.querySelector('[part="base"]') ?? found)
        : found;
      if (isScrollable(target)) return target;
      if (!fallback) fallback = target;
    }
  }
  for (const el of root.querySelectorAll('*')) {
    if (isScrollable(el)) return el;
    if (el.shadowRoot) {
      for (const sel of selectors) {
        const f = el.shadowRoot.querySelector(sel);
        if (isScrollable(f)) return f;
      }
      for (const sub of el.shadowRoot.querySelectorAll('*')) {
        if (isScrollable(sub)) return sub;
      }
    }
  }
  return fallback;
}

const MODULE_LOADERS = {
  'lr-pivot-table': () => import('@aceshooting/lyra-ui/components/lr-pivot-table.js'),
  'lr-graph': () => import('@aceshooting/lyra-ui/components/lr-graph.js'),
  'lr-knowledge-graph-explorer': () => import('@aceshooting/lyra-ui/components/lr-knowledge-graph-explorer.js'),
  'lr-csv-viewer': () => import('@aceshooting/lyra-ui/components/lr-csv-viewer.js'),
  'lr-spreadsheet-viewer': () => import('@aceshooting/lyra-ui/components/lr-spreadsheet-viewer.js'),
  'lr-dataset-viewer': () => import('@aceshooting/lyra-ui/components/lr-dataset-viewer.js'),
  'lr-kanban': () => import('@aceshooting/lyra-ui/components/lr-kanban.js'),
  'lr-calendar': () => import('@aceshooting/lyra-ui/components/lr-calendar.js'),
  'lr-timeline': () => import('@aceshooting/lyra-ui/components/lr-timeline.js'),
  'lr-select': () => import('@aceshooting/lyra-ui/components/lr-select.js'),
  'lr-combobox': () => import('@aceshooting/lyra-ui/components/lr-combobox.js'),
  'lr-markdown': () => import('@aceshooting/lyra-ui/components/lr-markdown.js'),
  'lr-code-block': () => import('@aceshooting/lyra-ui/components/lr-code-block.js'),
  'lr-diff-view': () => import('@aceshooting/lyra-ui/components/lr-diff-view.js'),
  'lr-json-viewer': () => import('@aceshooting/lyra-ui/components/lr-json-viewer.js'),
  'lr-xml-viewer': () => import('@aceshooting/lyra-ui/components/lr-xml-viewer.js'),
  'lr-histogram': () => import('@aceshooting/lyra-ui/components/lr-histogram.js'),
  'lr-histogram-core': () => import('@aceshooting/lyra-ui/components/lr-histogram-core.js'),
  'lr-sparkline': () => import('@aceshooting/lyra-ui/components/lr-sparkline.js'),
  'lr-file-tree': () => import('@aceshooting/lyra-ui/components/lr-file-tree.js'),
  'lr-tree': () => import('@aceshooting/lyra-ui/components/lr-tree.js'),
  'lr-table': () => import('@aceshooting/lyra-ui/components/lr-table.js'),
  'lr-gantt': () => import('@aceshooting/lyra-ui/components/lr-gantt.js'),
  'lr-scheduler': () => import('@aceshooting/lyra-ui/components/lr-scheduler.js'),
  'data-preparation': () => import('@aceshooting/lyra-ui/utilities/data-preparation.js'),
};

const loadedModules = new Map();
async function importModules(keys) {
  const t0 = performance.now();
  const out = {};
  for (const key of keys) {
    if (!loadedModules.has(key)) {
      loadedModules.set(key, await MODULE_LOADERS[key]());
    }
    out[key] = loadedModules.get(key);
  }
  return { importMs: Number((performance.now() - t0).toFixed(2)), modules: out };
}

const REGIONS = ['EMEA', 'AMER', 'APAC', 'LATAM'];
const COUNTRIES = ['US', 'DE', 'FR', 'GB', 'JP', 'SG', 'BR', 'CA', 'AU', 'NL', 'SE', 'KR'];
const CATEGORIES = ['Compute', 'Storage', 'Network', 'Database', 'AI-ML', 'Security', 'Analytics', 'Edge'];
const QUARTERS = ['2026-Q1', '2026-Q2', '2026-Q3', '2026-Q4'];
const TIERS = ['free', 'pro', 'team', 'enterprise'];
const STATUSES = ['active', 'pending', 'archived', 'paused'];
const OWNERS = ['alice', 'bob', 'carol', 'dave', 'erin', 'frank', 'grace', 'heidi'];

function makeTabularSource100k(rowCount = 100000, colCount = 12, revision = 'tab-100k') {
  const colLabels = ['ID', 'Service', 'Region', 'Country', 'Category', 'Tier', 'Status', 'Owner', 'LatencyMs', 'Requests', 'ErrorPct', 'Notes'];
  const columns = Array.from({ length: colCount }, (_, i) => ({ key: 'c' + i, label: colLabels[i] || ('Col ' + i) }));
  return {
    revision,
    rowCount,
    columnCount: colCount,
    columnAt: i => columns[i],
    rowKeyAt: r => 'row-' + r,
    indexOfRowKey: k => {
      const m = String(k).match(/^row-(\\d+)$/);
      if (!m) return -1;
      const n = Number(m[1]);
      return n >= 0 && n < rowCount ? n : -1;
    },
    cellAt(r, c) {
      switch (c) {
        case 0: return 'ROW-' + r;
        case 1: return 'service-node-' + r;
        case 2: return REGIONS[r & 3];
        case 3: return COUNTRIES[r % COUNTRIES.length];
        case 4: return CATEGORIES[r & 7];
        case 5: return TIERS[(r >> 2) & 3];
        case 6: return STATUSES[(r >> 4) & 3];
        case 7: return OWNERS[r & 7];
        case 8: return (r * 17 + 5) % 950;
        case 9: return (r * 131 + 7) % 100000;
        case 10: return ((r * 7) % 400) / 100;
        default: return 'Telemetry shard ' + (r % 64) + ' (' + REGIONS[r & 3] + ')';
      }
    },
    async search(req) {
      const q = String(req.query || '').toLowerCase();
      const hits = [];
      const limit = Math.min(req.limit || 200, 500);
      let total = 0;
      if (!q) return { hits: [], total: 0, exhaustive: true };
      for (let r = 0; r < rowCount; r++) {
        if (req.signal?.aborted) break;
        const svc = 'service-node-' + r;
        if (svc.includes(q) || REGIONS[r & 3].toLowerCase().includes(q)) {
          total++;
          if (hits.length < limit) hits.push({ row: r, column: 1 });
        }
      }
      return { hits, total, exhaustive: hits.length === total };
    },
  };
}

function makeGraph10k() {
  const N = 10000;
  const E = 20000;
  const rng = makeRng(10000);
  const types = ['service', 'database', 'queue', 'cache', 'gateway'];
  const nodes = new Array(N);
  for (let i = 0; i < N; i++) {
    nodes[i] = {
      id: 'n-' + i,
      label: 'Node ' + i,
      type: types[i % 5],
      radius: 8 + (i % 7),
      communityId: 'c-' + (i % 20),
    };
  }
  const edges = new Array(E);
  for (let i = 0; i < E; i++) {
    const src = i < N ? i : Math.floor(rng() * N);
    // Mix local cluster edges + long-range edges
    const tgt = i % 3 === 0 ? (src + 1 + Math.floor(rng() * 12)) % N : Math.floor(rng() * N);
    edges[i] = {
      id: 'e-' + i,
      source: 'n-' + src,
      target: 'n-' + (tgt === src ? (src + 1) % N : tgt),
      directed: i % 4 === 0,
    };
  }
  const nodeTypes = [
    { id: 'service', label: 'Service', color: '#3b82f6' },
    { id: 'database', label: 'Database', color: '#10b981' },
    { id: 'queue', label: 'Queue', color: '#f59e0b' },
    { id: 'cache', label: 'Cache', color: '#8b5cf6' },
    { id: 'gateway', label: 'Gateway', color: '#ef4444' },
  ];
  return { nodes, edges, nodeTypes };
}

function makeHistogramIndexedInput(count, seed, revision = 'hist-1') {
  const rng = makeRng(seed);
  const vals = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    vals[i] = (rng() + rng() + rng() + rng() - 2) * 25 + 100;
  }
  return {
    revision,
    count,
    read(start, len) {
      const out = new Array(len);
      for (let i = 0; i < len; i++) out[i] = vals[start + i];
      return out;
    },
  };
}

function makeTableRows(count) {
  const rows = new Array(count);
  for (let i = 0; i < count; i++) {
    rows[i] = {
      id: 'row-' + i,
      name: 'Service Node ' + i,
      region: REGIONS[i & 3],
      status: STATUSES[(i >> 2) & 3],
      owner: OWNERS[i & 7],
      latencyMs: (i * 17 + 7) % 450,
      requests: (i * 97 + 13) % 100000,
      score: Number((((i * 29) % 1000) / 10).toFixed(1)),
    };
  }
  return rows;
}
function makeTableColumns() {
  return [
    { key: 'id', label: 'ID', sortable: true, resizable: true, sortValue: r => r.id, cell: r => r.id },
    { key: 'name', label: 'Name', sortable: true, resizable: true, sortValue: r => r.name, cell: r => r.name },
    { key: 'region', label: 'Region', sortable: true, resizable: true, sortValue: r => r.region, cell: r => r.region },
    { key: 'status', label: 'Status', sortable: true, resizable: true, sortValue: r => r.status, cell: r => r.status },
    { key: 'owner', label: 'Owner', sortable: true, resizable: true, sortValue: r => r.owner, cell: r => r.owner },
    { key: 'latencyMs', label: 'Latency (ms)', sortable: true, resizable: true, align: 'end', sortValue: r => r.latencyMs, cell: r => String(r.latencyMs) },
    { key: 'requests', label: 'Requests', sortable: true, resizable: true, align: 'end', sortValue: r => r.requests, cell: r => String(r.requests) },
    { key: 'score', label: 'Score', sortable: true, resizable: true, align: 'end', sortValue: r => r.score, cell: r => String(r.score) },
  ];
}

function makeLegacyTreeData(branches, subBranches, leaves, expandRoots = 5) {
  const roots = new Array(branches);
  for (let b = 0; b < branches; b++) {
    const subs = new Array(subBranches);
    for (let s = 0; s < subBranches; s++) {
      const children = new Array(leaves);
      for (let l = 0; l < leaves; l++) {
        children[l] = { id: 'n-' + b + '-' + s + '-' + l, label: 'Leaf ' + b + '.' + s + '.' + l, description: 'Item ' + b + '/' + s + '/' + l };
      }
      subs[s] = { id: 'n-' + b + '-' + s, label: 'Group ' + b + '.' + s, expanded: b < expandRoots && s < 2, children };
    }
    roots[b] = { id: 'n-' + b, label: 'Root ' + b, expanded: b < expandRoots, children: subs };
  }
  return roots;
}

function makeLegacyFileTreeNodes(dirs, subDirs, filesPerDir) {
  const statuses = ['modified', 'added', 'untracked', undefined];
  const roots = new Array(dirs);
  for (let d = 0; d < dirs; d++) {
    const subs = new Array(subDirs);
    for (let s = 0; s < subDirs; s++) {
      const files = new Array(filesPerDir);
      for (let f = 0; f < filesPerDir; f++) {
        const name = 'module-' + f + '.ts';
        files[f] = { path: 'pkg-' + d + '/sub-' + s + '/' + name, name, kind: 'file', status: statuses[(d + s + f) & 3], additions: (f * 7) % 80, deletions: (f * 3) % 30 };
      }
      subs[s] = { path: 'pkg-' + d + '/sub-' + s, name: 'sub-' + s, kind: 'directory', children: files };
    }
    roots[d] = { path: 'pkg-' + d, name: 'pkg-' + d, kind: 'directory', children: subs };
  }
  return roots;
}

function makeMarkdownChunk(idx) {
  return [
    '## Section ' + idx + ': Telemetry & Distributed Latency Architecture',
    '',
    'This section summarizes **cluster shard ' + idx + '** performance across _EMEA_, _AMER_, and _APAC_ with inline \`metric_p99_ms\` and [reference link](https://example.org/shard/' + idx + ').',
    '',
    '| Region | P50 (ms) | P95 (ms) | P99 (ms) | Status |',
    '| --- | ---: | ---: | ---: | --- |',
    '| EMEA | ' + (12 + (idx % 9)) + ' | ' + (44 + (idx % 17)) + ' | ' + (98 + (idx % 40)) + ' | Healthy |',
    '| AMER | ' + (15 + (idx % 7)) + ' | ' + (51 + (idx % 19)) + ' | ' + (112 + (idx % 33)) + ' | Healthy |',
    '| APAC | ' + (18 + (idx % 11)) + ' | ' + (62 + (idx % 21)) + ' | ' + (145 + (idx % 45)) + ' | Elevated |',
    '',
    '> Operational note #' + idx + ': verify queue depth stays below threshold under peak burst traffic.',
    '',
    '- [x] Check ingress TLS termination for shard-' + idx,
    '- [ ] Validate replica lag across availability zones',
    '- [x] Confirm circuit breaker telemetry emission',
    '',
    '\`\`\`ts',
    'export function evaluateShard' + idx + '(samples: readonly number[]): number {',
    '  let acc = 0;',
    '  for (let i = 0; i < samples.length; i++) acc += samples[i] * 1.05;',
    '  return samples.length ? acc / samples.length : 0;',
    '}',
    '\`\`\`',
    '',
  ].join('\\n');
}

function makeLargeCode(lines) {
  const out = new Array(lines);
  for (let i = 0; i < lines; i++) {
    if (i % 12 === 0) out[i] = 'export function computeMetric_' + i + '(input: readonly number[], scale = 1.25): number {';
    else if (i % 12 === 11) out[i] = '}';
    else out[i] = '  const v' + (i % 12) + ' = (input[' + (i % 16) + '] ?? ' + (i % 100) + ') * scale + ' + ((i * 13) % 97) + '; // telemetry line ' + i;
  }
  return out.join('\\n');
}

function makeLargeDiffTexts(lines) {
  // Keep total chars < MAX_DIFF_CHARACTERS (1,000,000) and changed span k*l < MAX_DIFF_COMPARISONS (4,000,000)
  // so all 10,000 lines actually diff and render (while separately auditing the Hirschberg O(k*l) ceiling).
  const oldArr = new Array(lines);
  const newArr = new Array(lines);
  const winStart = Math.floor(lines * 0.42);
  const winEnd = Math.min(lines - 1, winStart + 1800);
  for (let i = 0; i < lines; i++) {
    const base = 'fn h_' + i + '(r) { return run(r,' + (i % 32) + '); }';
    oldArr[i] = base;
    if (i >= winStart && i <= winEnd && i % 15 === 0) {
      newArr[i] = 'fn h_' + i + '(r) { return processPayloadV2(r,' + i + '); }';
    } else if (i >= winStart && i <= winEnd && i % 40 === 12) {
      newArr[i] = '// audit ' + i + '\\n' + base;
    } else if (i >= winStart && i <= winEnd && i % 40 === 28) {
      newArr[i] = '';
    } else {
      newArr[i] = base;
    }
  }
  return { oldText: oldArr.join('\\n'), newText: newArr.filter(x => x !== '').join('\\n') };
}

function makeJson10k() {
  // ~10,000 logical JSON nodes: 1 root -> 10 clusters -> 100 services -> 10 scalar/nested fields each (~10,111 nodes)
  const clusters = {};
  for (let c = 0; c < 10; c++) {
    const services = [];
    for (let s = 0; s < 100; s++) {
      const id = c * 100 + s;
      services.push({
        id: 'svc-' + id,
        name: 'Service ' + id,
        region: REGIONS[id & 3],
        status: STATUSES[id & 3],
        latencyMs: (id * 17) % 450,
        rps: (id * 97) % 50000,
        healthy: id % 7 !== 0,
        owner: OWNERS[id & 7],
        meta: { tier: TIERS[id & 3], shard: id % 16 },
      });
    }
    clusters['cluster_' + c] = services;
  }
  return { version: '2026.12', clusters };
}

function makeXml10k() {
  // ~10,000 XML element/text nodes
  const parts = ['<telemetry version="2026.12">'];
  for (let c = 0; c < 10; c++) {
    parts.push('<cluster id="c-' + c + '" region="' + REGIONS[c & 3] + '">');
    for (let s = 0; s < 125; s++) {
      const id = c * 125 + s;
      parts.push(
        '<service id="svc-' + id + '" tier="' + TIERS[id & 3] + '">' +
        '<name>Service ' + id + '</name>' +
        '<region>' + REGIONS[id & 3] + '</region>' +
        '<latency>' + ((id * 17) % 450) + '</latency>' +
        '<status>' + STATUSES[id & 3] + '</status>' +
        '</service>',
      );
    }
    parts.push('</cluster>');
  }
  parts.push('</telemetry>');
  return parts.join('');
}

const SCENARIOS = [
  /* 1. lr-pivot-table 50k */
  {
    id: 'pivot-table-50k',
    tag: 'lr-pivot-table',
    label: 'lr-pivot-table (50k rows × 3 row dims × 2 col dims × 3 measures + sort + group toggle + export)',
    imports: ['lr-pivot-table'],
    async mount(ctx) {
      clearStage();
      const rows = new Array(50000);
      for (let i = 0; i < 50000; i++) {
        rows[i] = {
          region: REGIONS[i & 3],
          country: COUNTRIES[i % COUNTRIES.length],
          category: CATEGORIES[i & 7],
          quarter: QUARTERS[(i >> 2) & 3],
          tier: TIERS[(i >> 4) & 3],
          revenue: ((i * 73 + 19) % 25000) + 100,
          cost: ((i * 41 + 7) % 12000) + 50,
          accountId: 'acct-' + (i % 2500),
        };
      }
      const t0 = performance.now();
      const pt = document.createElement('lr-pivot-table');
      pt.style.display = 'block';
      pt.style.width = '1200px';
      pt.label = 'Revenue Pivot';
      pt.fields = [
        { id: 'region', label: 'Region', type: 'string' },
        { id: 'country', label: 'Country', type: 'string' },
        { id: 'category', label: 'Category', type: 'string' },
        { id: 'quarter', label: 'Quarter', type: 'string' },
        { id: 'tier', label: 'Tier', type: 'string' },
        { id: 'revenue', label: 'Revenue', type: 'number' },
        { id: 'cost', label: 'Cost', type: 'number' },
        { id: 'accountId', label: 'Account', type: 'string' },
      ];
      pt.rows = ['region', 'country', 'category'];
      pt.columns = ['quarter', 'tier'];
      pt.measures = [
        { id: 'rev', field: 'revenue', aggregation: 'sum', label: 'Revenue' },
        { id: 'avgCost', field: 'cost', aggregation: 'avg', label: 'Avg Cost' },
        { id: 'accounts', field: 'accountId', aggregation: 'distinct', label: 'Accounts' },
      ];
      pt.data = rows;
      stage.appendChild(pt);
      await pt.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.pt = pt;
      return {
        mountMs,
        meta: { rawRows: 50000, renderedTr: pt.shadowRoot?.querySelectorAll('tbody tr').length ?? 0 },
      };
    },
    async stress(ctx) {
      const { pt } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const s of [
        { measure: 'rev', direction: 'desc' },
        { measure: 'rev', direction: 'asc' },
        { measure: 'avgCost', direction: 'desc' },
        null,
      ]) {
        pt.sort = s;
        await pt.updateComplete;
        await oneFrame();
      }
      // Group collapse/expand toggles by clicking real toggle buttons or setting collapsedKeys
      const toggles = [...(pt.shadowRoot?.querySelectorAll('button[aria-expanded]') ?? [])];
      for (let i = 0; i < Math.min(8, toggles.length); i++) {
        toggles[i].click();
        await pt.updateComplete;
        await oneFrame();
      }
      // Dimension swap re-aggregation
      pt.rows = ['category', 'region', 'country'];
      await pt.updateComplete;
      await oneFrame();
      pt.rows = ['region', 'country', 'category'];
      await pt.updateComplete;
      await oneFrame();
      const csvLen = pt.exportData?.('csv')?.length ?? 0;
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { toggleClicks: Math.min(8, toggles.length), csvLen, shadowNodes: countShadowElements(pt.shadowRoot) } };
    },
  },

  /* 2. lr-graph 10k nodes / 20k edges Canvas */
  {
    id: 'graph-canvas-10k',
    tag: 'lr-graph',
    label: 'lr-graph (10k nodes / 20k edges Canvas render + hover hit-test + selection + zoom/pan)',
    imports: ['lr-graph'],
    async mount(ctx) {
      clearStage();
      const { nodes, edges, nodeTypes } = makeGraph10k();
      const t0 = performance.now();
      const g = document.createElement('lr-graph');
      g.renderer = 'canvas';
      g.width = 1100;
      g.height = 600;
      g.selectionMode = 'multiple';
      g.nodeTypes = nodeTypes;
      g.nodes = nodes;
      g.edges = edges;
      stage.appendChild(g);
      await g.updateComplete;
      await twoFrames();
      await pauseMs(60);
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.g = g;
      return {
        mountMs,
        meta: { nodes: nodes.length, edges: edges.length, hasCanvas: Boolean(g.shadowRoot?.querySelector('canvas')) },
      };
    },
    async stress(ctx) {
      const { g } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      const canvas = g.shadowRoot?.querySelector('canvas');
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        // 40 hover hit-test moves
        for (let i = 0; i < 40; i++) {
          const x = rect.left + ((i % 10) + 0.5) * (rect.width / 10);
          const y = rect.top + (Math.floor(i / 10) + 0.5) * (rect.height / 4);
          canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, composed: true }));
          if (i % 4 === 3) await oneFrame();
        }
        // Wheel zoom in/out
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        for (const dy of [-200, -200, -200, 150, 150, 150]) {
          canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, clientX: cx, clientY: cy, bubbles: true, composed: true, cancelable: true }));
          await oneFrame();
        }
        // Pan drag
        canvas.dispatchEvent(new PointerEvent('pointerdown', { clientX: cx, clientY: cy, button: 0, pointerId: 1, bubbles: true, composed: true }));
        for (let step = 1; step <= 8; step++) {
          canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: cx + step * 18, clientY: cy + step * 10, buttons: 1, pointerId: 1, bubbles: true, composed: true }));
          await oneFrame();
        }
        canvas.dispatchEvent(new PointerEvent('pointerup', { clientX: cx + 144, clientY: cy + 80, button: 0, pointerId: 1, bubbles: true, composed: true }));
        await oneFrame();
      }
      // Selection churn
      for (const sel of [['n-0', 'n-1', 'n-2'], ['n-500', 'n-501', 'n-502', 'n-503'], ['n-9999'], []]) {
        g.selectedNodeIds = sel;
        await g.updateComplete;
        await oneFrame();
      }
      g.fit?.();
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(g.shadowRoot) } };
    },
  },

  /* 3. lr-knowledge-graph-explorer 10k nodes / 20k edges */
  {
    id: 'kge-10k',
    tag: 'lr-knowledge-graph-explorer',
    label: 'lr-knowledge-graph-explorer (10k nodes / 20k edges Canvas + hover + select + query + filter)',
    imports: ['lr-knowledge-graph-explorer'],
    async mount(ctx) {
      clearStage();
      const { nodes, edges, nodeTypes } = makeGraph10k();
      const entityDetails = {};
      for (let i = 0; i < 200; i++) {
        entityDetails['n-' + i] = { id: 'n-' + i, label: 'Node ' + i, type: nodeTypes[i % 5].id, summary: 'Entity summary ' + i };
      }
      const t0 = performance.now();
      const kge = document.createElement('lr-knowledge-graph-explorer');
      kge.renderer = 'canvas';
      kge.width = 1100;
      kge.height = 600;
      kge.nodeTypes = nodeTypes;
      kge.entityDetails = entityDetails;
      kge.nodes = nodes;
      kge.edges = edges;
      stage.appendChild(kge);
      await kge.updateComplete;
      await twoFrames();
      await pauseMs(60);
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.kge = kge;
      return { mountMs, meta: { nodes: nodes.length, edges: edges.length } };
    },
    async stress(ctx) {
      const { kge } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      const innerGraph = kge.shadowRoot?.querySelector('lr-graph');
      const canvas = innerGraph?.shadowRoot?.querySelector('canvas');
      if (canvas) {
        const rect = canvas.getBoundingClientRect();
        for (let i = 0; i < 24; i++) {
          const x = rect.left + ((i % 8) + 0.5) * (rect.width / 8);
          const y = rect.top + (Math.floor(i / 8) + 0.5) * (rect.height / 3);
          canvas.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, composed: true }));
          if (i % 4 === 3) await oneFrame();
        }
      }
      for (const id of ['n-0', 'n-42', 'n-150', 'n-5000', null]) {
        kge.selectedNodeId = id;
        await kge.updateComplete;
        await oneFrame();
      }
      for (const q of ['node 4', 'node 42', 'node 999', '']) {
        kge.query = q;
        await kge.updateComplete;
        await oneFrame();
      }
      kge.hiddenTypes = ['cache', 'queue'];
      await kge.updateComplete;
      await oneFrame();
      kge.hiddenTypes = [];
      await kge.updateComplete;
      await oneFrame();
      kge.resetView?.();
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(kge.shadowRoot) } };
    },
  },

  /* 4. lr-csv-viewer 100k rows virtual scroll + search */
  {
    id: 'csv-viewer-100k',
    tag: 'lr-csv-viewer',
    label: 'lr-csv-viewer (100k rows × 12 cols dataSource virtual scroll + search)',
    imports: ['lr-csv-viewer'],
    async mount(ctx) {
      clearStage();
      const src = makeTabularSource100k(100000, 12, 'csv-100k');
      const t0 = performance.now();
      const el = document.createElement('lr-csv-viewer');
      el.style.display = 'block';
      el.style.width = '1120px';
      el.maxHeight = '520px';
      el.name = 'telemetry-100k.csv';
      el.dataSource = src;
      stage.appendChild(el);
      await el.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.el = el;
      return { mountMs, meta: { rowCount: 100000, renderedRows: el.shadowRoot?.querySelectorAll('[part="data-row"]').length ?? 0 } };
    },
    async stress(ctx) {
      const { el } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      const scroller = findScrollable(el.shadowRoot, ['lr-virtual-list', '[part="rows"]', '[part="sheet"]']);
      let maxRenderedRows = 0;
      if (scroller) {
        const maxY = Math.max(4000, scroller.scrollHeight - scroller.clientHeight);
        for (let step = 1; step <= 40; step++) {
          scroller.scrollTop = Math.floor((maxY * step) / 40);
          scroller.dispatchEvent(new Event('scroll'));
          await el.updateComplete;
          const cnt = el.shadowRoot?.querySelectorAll('[part="data-row"]').length ?? 0;
          if (cnt > maxRenderedRows) maxRenderedRows = cnt;
          if (step % 2 === 0) await oneFrame();
        }
        scroller.scrollTop = 0;
        scroller.dispatchEvent(new Event('scroll'));
        await oneFrame();
      }
      let searchHits = 0;
      for (const q of ['service-node-42', 'service-node-9999', 'emea', 'service-node-50000']) {
        searchHits += (await el.search?.(q)) ?? 0;
        await el.updateComplete;
        await oneFrame();
      }
      el.clearSearch?.();
      await el.updateComplete;
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { maxRenderedRows, searchHits, shadowNodes: countShadowElements(el.shadowRoot) } };
    },
  },

  /* 5. lr-spreadsheet-viewer 100k rows virtual scroll + sheets + search */
  {
    id: 'spreadsheet-viewer-100k',
    tag: 'lr-spreadsheet-viewer',
    label: 'lr-spreadsheet-viewer (100k rows × 3 sheets dataSource virtual scroll + sheet switch + search)',
    imports: ['lr-spreadsheet-viewer'],
    async mount(ctx) {
      clearStage();
      const wb = {
        revision: 'wb-100k',
        sheets: [
          { key: 's1', name: 'Main 100k', data: makeTabularSource100k(100000, 12, 'wb-s1') },
          { key: 's2', name: 'Regional 25k', data: makeTabularSource100k(25000, 12, 'wb-s2') },
          { key: 's3', name: 'Summary 10k', data: makeTabularSource100k(10000, 12, 'wb-s3') },
        ],
        async search(req) {
          const r1 = await this.sheets[0].data.search(req);
          return {
            hits: r1.hits.map(h => ({ ...h, sheetKey: 's1' })),
            total: r1.total,
            exhaustive: r1.exhaustive,
          };
        },
      };
      const t0 = performance.now();
      const el = document.createElement('lr-spreadsheet-viewer');
      el.style.display = 'block';
      el.style.width = '1120px';
      el.maxHeight = '520px';
      el.name = 'telemetry-100k.xlsx';
      el.dataSource = wb;
      stage.appendChild(el);
      await el.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.el = el;
      return { mountMs, meta: { sheets: 3, primaryRows: 100000 } };
    },
    async stress(ctx) {
      const { el } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      const scroller = findScrollable(el.shadowRoot, ['lr-virtual-list', '[part="rows"]', '[part="sheet"]']);
      if (scroller) {
        const maxY = Math.max(4000, scroller.scrollHeight - scroller.clientHeight);
        for (let step = 1; step <= 30; step++) {
          scroller.scrollTop = Math.floor((maxY * step) / 30);
          scroller.dispatchEvent(new Event('scroll'));
          await el.updateComplete;
          if (step % 2 === 0) await oneFrame();
        }
      }
      const tabs = [...(el.shadowRoot?.querySelectorAll('[role="tab"]') ?? [])];
      for (const tab of [tabs[1], tabs[2], tabs[0]].filter(Boolean)) {
        tab.click();
        await el.updateComplete;
        await oneFrame();
      }
      for (const q of ['service-node-42', 'service-node-8888', 'emea']) {
        await el.search?.(q);
        await el.updateComplete;
        await oneFrame();
      }
      el.clearSearch?.();
      await el.updateComplete;
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { tabsFound: tabs.length, shadowNodes: countShadowElements(el.shadowRoot) } };
    },
  },

  /* 6. lr-dataset-viewer 100k rows virtual scroll + search */
  {
    id: 'dataset-viewer-100k',
    tag: 'lr-dataset-viewer',
    label: 'lr-dataset-viewer (100k rows × 12 cols dataSource virtual scroll + search)',
    imports: ['lr-dataset-viewer'],
    async mount(ctx) {
      clearStage();
      const src = makeTabularSource100k(100000, 12, 'ds-100k');
      const t0 = performance.now();
      const el = document.createElement('lr-dataset-viewer');
      el.style.display = 'block';
      el.style.width = '1120px';
      el.maxHeight = '520px';
      el.name = 'telemetry-100k.parquet';
      el.dataSource = src;
      stage.appendChild(el);
      await el.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.el = el;
      return { mountMs, meta: { rowCount: 100000 } };
    },
    async stress(ctx) {
      const { el } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      const scroller = findScrollable(el.shadowRoot, ['lr-virtual-list', '[part="rows"]', '[part="table"]']);
      if (scroller) {
        const maxY = Math.max(4000, scroller.scrollHeight - scroller.clientHeight);
        for (let step = 1; step <= 40; step++) {
          scroller.scrollTop = Math.floor((maxY * step) / 40);
          scroller.dispatchEvent(new Event('scroll'));
          await el.updateComplete;
          if (step % 2 === 0) await oneFrame();
        }
      }
      for (const q of ['service-node-42', 'service-node-77777', 'amer']) {
        await el.search?.(q);
        await el.updateComplete;
        await oneFrame();
      }
      el.clearSearch?.();
      await el.updateComplete;
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(el.shadowRoot) } };
    },
  },

  /* 7. lr-kanban 5k cards across 10 lanes */
  {
    id: 'kanban-5k',
    tag: 'lr-kanban',
    label: 'lr-kanban (5k cards across 4 cols × 10 lanes + scroll + card updates)',
    imports: ['lr-kanban'],
    async mount(ctx) {
      clearStage();
      const columns = [
        { id: 'backlog', label: 'Backlog' },
        { id: 'in-progress', label: 'In Progress', limit: 1500 },
        { id: 'review', label: 'Review' },
        { id: 'done', label: 'Done' },
      ];
      const lanes = Array.from({ length: 10 }, (_, l) => ({ id: 'lane-' + l, label: 'Team Lane ' + (l + 1) }));
      const makeCards = shift => {
        const cards = new Array(5000);
        for (let i = 0; i < 5000; i++) {
          cards[i] = {
            id: 'card-' + i,
            column: columns[(i + shift) & 3].id,
            lane: lanes[i % 10].id,
            label: 'Work Item #' + i,
            description: 'Sprint deliverable in ' + REGIONS[i & 3],
          };
        }
        return cards;
      };
      const t0 = performance.now();
      const kb = document.createElement('lr-kanban');
      kb.style.display = 'block';
      kb.style.width = '1280px';
      kb.style.height = '620px';
      kb.columns = columns;
      kb.lanes = lanes;
      kb.cards = makeCards(0);
      stage.appendChild(kb);
      await kb.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.kb = kb;
      ctx.makeCards = makeCards;
      return { mountMs, meta: { cards: 5000, lanes: 10, cols: 4, renderedCards: kb.shadowRoot?.querySelectorAll('[part="card"]').length ?? 0 } };
    },
    async stress(ctx) {
      const { kb, makeCards } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      // Scroll cell containers
      const cells = [...(kb.shadowRoot?.querySelectorAll('[part="cell"], lr-virtual-list') ?? [])];
      for (let i = 0; i < Math.min(10, cells.length); i++) {
        const sc = findScrollable(cells[i].shadowRoot || cells[i], ['[part="base"]']) || cells[i];
        if (sc) {
          sc.scrollTop = 600;
          sc.dispatchEvent(new Event('scroll'));
        }
      }
      await oneFrame();
      // 4 card reassignment bursts (simulating column moves/filter updates)
      for (let shift = 1; shift <= 4; shift++) {
        kb.cards = makeCards(shift);
        await kb.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(kb.shadowRoot) } };
    },
  },

  /* 8. lr-calendar 5k events */
  {
    id: 'calendar-5k',
    tag: 'lr-calendar',
    label: 'lr-calendar (5k events: month nav + month/agenda/year view switches + date select)',
    imports: ['lr-calendar'],
    async mount(ctx) {
      clearStage();
      const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
      const baseMs = Date.UTC(2026, 0, 1);
      const events = new Array(5000);
      for (let i = 0; i < 5000; i++) {
        const d = new Date(baseMs + (i % 365) * 86400000);
        events[i] = {
          id: 'cal-' + i,
          date: d.toISOString().slice(0, 10),
          title: 'Milestone Event #' + i,
          color: colors[i % colors.length],
        };
      }
      const t0 = performance.now();
      const cal = document.createElement('lr-calendar');
      cal.style.display = 'block';
      cal.style.width = '1100px';
      cal.viewDate = '2026-06-01';
      cal.events = events;
      stage.appendChild(cal);
      await cal.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.cal = cal;
      ctx.events = events;
      return { mountMs, meta: { events: 5000 } };
    },
    async stress(ctx) {
      const { cal, events } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const vd of ['2026-01-01', '2026-03-01', '2026-06-01', '2026-09-01', '2026-12-01', '2026-06-01']) {
        cal.viewDate = vd;
        await cal.updateComplete;
        await oneFrame();
      }
      for (const v of ['agenda', 'year', 'month', 'agenda', 'year', 'month']) {
        cal.view = v;
        await cal.updateComplete;
        await oneFrame();
      }
      for (const val of ['2026-06-05', '2026-06-15', '2026-06-25']) {
        cal.value = val;
        await cal.updateComplete;
        await oneFrame();
      }
      cal.events = events.slice();
      await cal.updateComplete;
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(cal.shadowRoot) } };
    },
  },

  /* 9. lr-timeline 5k events */
  {
    id: 'timeline-5k',
    tag: 'lr-timeline',
    label: 'lr-timeline (5k slotted lr-timeline-item events: flow/time scale + collision modes)',
    imports: ['lr-timeline'],
    async mount(ctx) {
      clearStage();
      const baseMs = Date.UTC(2026, 0, 1);
      const t0 = performance.now();
      const tl = document.createElement('lr-timeline');
      tl.style.display = 'block';
      tl.style.maxHeight = '520px';
      tl.style.overflow = 'auto';
      tl.scale = 'time';
      tl.collision = 'stack';
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 5000; i++) {
        const item = document.createElement('lr-timeline-item');
        item.timestamp = new Date(baseMs + i * 3600000);
        item.textContent = 'Deployment Event #' + i + ' (' + REGIONS[i & 3] + ')';
        frag.appendChild(item);
      }
      tl.appendChild(frag);
      stage.appendChild(tl);
      await tl.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.tl = tl;
      return { mountMs, meta: { items: 5000 } };
    },
    async stress(ctx) {
      const { tl } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const col of ['cluster', 'overlap', 'stack']) {
        tl.collision = col;
        await tl.updateComplete;
        await oneFrame();
      }
      tl.scale = 'flow';
      await tl.updateComplete;
      await oneFrame();
      tl.scale = 'time';
      await tl.updateComplete;
      await oneFrame();
      tl.orientation = 'horizontal';
      await tl.updateComplete;
      await oneFrame();
      tl.orientation = 'vertical';
      await tl.updateComplete;
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(tl.shadowRoot) } };
    },
  },

  /* 10. lr-select 10k options */
  {
    id: 'select-10k',
    tag: 'lr-select',
    label: 'lr-select (10k lr-option children: mount + open + type-ahead + keyboard nav + virtualize)',
    imports: ['lr-select'],
    async mount(ctx) {
      clearStage();
      const t0 = performance.now();
      const sel = document.createElement('lr-select');
      sel.label = 'Target Service';
      sel.style.width = '360px';
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 10000; i++) {
        const opt = document.createElement('lr-option');
        opt.value = 'opt-' + i;
        opt.textContent = 'Service Option ' + i + ' (' + REGIONS[i & 3] + ')';
        frag.appendChild(opt);
      }
      sel.appendChild(frag);
      stage.appendChild(sel);
      await sel.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.sel = sel;
      return { mountMs, meta: { options: 10000 } };
    },
    async stress(ctx) {
      const { sel } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      // Open default (bounded maxRender=200)
      sel.open = true;
      await sel.updateComplete;
      await twoFrames();
      const defaultRenderedOptions = sel.shadowRoot?.querySelectorAll('[part="option"]').length ?? 0;
      const trigger = sel.shadowRoot?.querySelector('[role="combobox"], button');
      if (trigger) {
        trigger.focus();
        for (let i = 0; i < 15; i++) {
          trigger.dispatchEvent(new KeyboardEvent('keydown', { key: i % 5 === 4 ? 'PageDown' : 'ArrowDown', bubbles: true, composed: true }));
          await sel.updateComplete;
        }
        await oneFrame();
        // Type-ahead
        for (const ch of ['s', 'e', 'r', 'v']) {
          trigger.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true, composed: true }));
          await sel.updateComplete;
        }
        await oneFrame();
      }
      sel.open = false;
      await sel.updateComplete;
      await oneFrame();
      // Enable virtualize=true and open + scroll
      sel.virtualize = true;
      sel.open = true;
      await sel.updateComplete;
      await twoFrames();
      const scroller = findScrollable(sel.shadowRoot, ['lr-virtual-list', '[part="listbox"]']);
      if (scroller) {
        for (let s = 1; s <= 15; s++) {
          scroller.scrollTop = s * 1200;
          scroller.dispatchEvent(new Event('scroll'));
          await sel.updateComplete;
          if (s % 3 === 0) await oneFrame();
        }
      }
      sel.open = false;
      await sel.updateComplete;
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { defaultRenderedOptions, shadowNodes: countShadowElements(sel.shadowRoot) } };
    },
  },

  /* 11. lr-combobox 10k options */
  {
    id: 'combobox-10k',
    tag: 'lr-combobox',
    label: 'lr-combobox (10k lr-option children: open + filter typing storm + keyboard nav)',
    imports: ['lr-combobox'],
    async mount(ctx) {
      clearStage();
      const t0 = performance.now();
      const cb = document.createElement('lr-combobox');
      cb.label = 'Search Service';
      cb.style.width = '360px';
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 10000; i++) {
        const opt = document.createElement('lr-option');
        opt.value = 'opt-' + i;
        opt.textContent = 'Service Option ' + i + ' (' + REGIONS[i & 3] + ')';
        frag.appendChild(opt);
      }
      cb.appendChild(frag);
      stage.appendChild(cb);
      await cb.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.cb = cb;
      return { mountMs, meta: { options: 10000 } };
    },
    async stress(ctx) {
      const { cb } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      cb.open = true;
      await cb.updateComplete;
      await twoFrames();
      const input = cb.shadowRoot?.querySelector('input');
      const queries = ['s', 'se', 'ser', 'service option 4', 'service option 42', 'service option 420', 'emea', 'zzz-none', ''];
      for (const q of queries) {
        if (input) {
          input.value = q;
          input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        } else {
          cb.query = q;
        }
        await cb.updateComplete;
        await oneFrame();
      }
      if (input) {
        for (let i = 0; i < 15; i++) {
          input.dispatchEvent(new KeyboardEvent('keydown', { key: i % 5 === 4 ? 'PageDown' : 'ArrowDown', bubbles: true, composed: true }));
          await cb.updateComplete;
        }
        await oneFrame();
      }
      cb.open = false;
      await cb.updateComplete;
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { queriesRun: queries.length, shadowNodes: countShadowElements(cb.shadowRoot) } };
    },
  },

  /* 12. lr-markdown 100 KiB doc + 60-frame streaming append */
  {
    id: 'markdown-100k-stream',
    tag: 'lr-markdown',
    label: 'lr-markdown (100 KiB GFM+code mount + 60-frame progressive streaming append)',
    imports: ['lr-markdown'],
    async mount(ctx, mods) {
      clearStage();
      // Pre-load markdown peers outside mount or inside? Let's preload so we measure rendering not dynamic peer fetch
      await mods['lr-markdown'].preloadMarkdown?.();
      const chunks = Array.from({ length: 120 }, (_, i) => makeMarkdownChunk(i));
      const fullDoc = chunks.join('\\n');
      const t0 = performance.now();
      const md = document.createElement('lr-markdown');
      md.style.display = 'block';
      md.style.width = '900px';
      md.maxHeight = '520px';
      md.content = fullDoc;
      stage.appendChild(md);
      await md.updateComplete;
      await twoFrames();
      await pauseMs(60);
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.md = md;
      ctx.chunks = chunks;
      return { mountMs, meta: { docBytes: fullDoc.length, renderedNodes: countShadowElements(md.shadowRoot) } };
    },
    async stress(ctx) {
      const { md, chunks } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      // 60-frame progressive streaming append (2 chunks per frame = ~100 KiB total)
      md.content = '';
      md.streaming = true;
      md.streamingRender = 'progressive';
      await md.updateComplete;
      let acc = '';
      for (let f = 0; f < 60; f++) {
        acc += chunks[f * 2] + '\\n' + chunks[f * 2 + 1] + '\\n';
        md.content = acc;
        await md.updateComplete;
        await oneFrame();
      }
      md.streaming = false;
      await md.updateComplete;
      await twoFrames();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { streamedBytes: acc.length, shadowNodes: countShadowElements(md.shadowRoot) } };
    },
  },

  /* 13. lr-code-block 10k lines */
  {
    id: 'code-block-10k',
    tag: 'lr-code-block',
    label: 'lr-code-block (10k lines TS + lineNumbers + highlightLines + scroll + wrap toggle)',
    imports: ['lr-code-block'],
    async mount(ctx) {
      clearStage();
      const code = makeLargeCode(10000);
      const t0 = performance.now();
      const cb = document.createElement('lr-code-block');
      cb.style.display = 'block';
      cb.style.width = '1100px';
      cb.maxHeight = '520px';
      cb.language = 'typescript';
      cb.filename = 'telemetry-engine.ts';
      cb.lineNumbers = true;
      cb.highlightLines = '10-25,500,2500-2520,9900-9910';
      cb.code = code;
      stage.appendChild(cb);
      await cb.updateComplete;
      await twoFrames();
      await pauseMs(80);
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.cb = cb;
      ctx.code = code;
      return { mountMs, meta: { lines: 10000, bytes: code.length, shadowNodes: countShadowElements(cb.shadowRoot) } };
    },
    async stress(ctx) {
      const { cb } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      const scroller = findScrollable(cb.shadowRoot, ['[part="body"]', 'pre']);
      if (scroller) {
        const maxY = Math.max(2000, scroller.scrollHeight - scroller.clientHeight);
        for (let s = 1; s <= 20; s++) {
          scroller.scrollTop = Math.floor((maxY * s) / 20);
          scroller.dispatchEvent(new Event('scroll'));
          if (s % 2 === 0) await oneFrame();
        }
      }
      for (const ln of [500, 5000, 9900, 1]) {
        await cb.scrollToAnchor?.({ kind: 'line-range', startLine: ln, endLine: ln });
        await oneFrame();
      }
      cb.wrap = true;
      await cb.updateComplete;
      await oneFrame();
      cb.wrap = false;
      await cb.updateComplete;
      await oneFrame();
      cb.highlightLines = '1-100,4000-4100';
      await cb.updateComplete;
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(cb.shadowRoot) } };
    },
  },

  /* 14. lr-diff-view 10k-line diff */
  {
    id: 'diff-view-10k',
    tag: 'lr-diff-view',
    label: 'lr-diff-view (10k-line diff: unified<->split toggle + search + contextLines churn)',
    imports: ['lr-diff-view'],
    async mount(ctx) {
      clearStage();
      const { oldText, newText } = makeLargeDiffTexts(10000);
      const t0 = performance.now();
      const dv = document.createElement('lr-diff-view');
      dv.style.display = 'block';
      dv.style.width = '1200px';
      dv.maxHeight = '520px';
      dv.maxLines = 12000;
      dv.oldText = oldText;
      dv.newText = newText;
      stage.appendChild(dv);
      await dv.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.dv = dv;
      return { mountMs, meta: { lines: 10000, shadowNodes: countShadowElements(dv.shadowRoot) } };
    },
    async stress(ctx) {
      const { dv } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      dv.layout = 'split';
      await dv.updateComplete;
      await oneFrame();
      dv.layout = 'unified';
      await dv.updateComplete;
      await oneFrame();
      const hits = (await dv.search?.('processPayloadV2')) ?? 0;
      await dv.updateComplete;
      for (let i = 0; i < 8; i++) {
        await dv.searchNext?.();
        await dv.updateComplete;
      }
      await oneFrame();
      dv.clearSearch?.();
      await dv.updateComplete;
      for (const cl of [3, 10, undefined]) {
        dv.contextLines = cl;
        await dv.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { searchHits: hits, shadowNodes: countShadowElements(dv.shadowRoot) } };
    },
  },

  /* 15. lr-json-viewer 10k nodes */
  {
    id: 'json-viewer-10k',
    tag: 'lr-json-viewer',
    label: 'lr-json-viewer (10k JSON nodes: mount expandDepth=3 + search query churn + expandDepth)',
    imports: ['lr-json-viewer'],
    async mount(ctx) {
      clearStage();
      const data = makeJson10k();
      const t0 = performance.now();
      const jv = document.createElement('lr-json-viewer');
      jv.style.display = 'block';
      jv.style.width = '1000px';
      jv.maxHeight = '520px';
      jv.maxNodes = 12000;
      jv.expandDepth = 3;
      jv.data = data;
      stage.appendChild(jv);
      await jv.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.jv = jv;
      return { mountMs, meta: { approxNodes: 10111, shadowNodes: countShadowElements(jv.shadowRoot) } };
    },
    async stress(ctx) {
      const { jv } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const q of ['svc-4', 'svc-42', 'EMEA', 'latency', '']) {
        jv.query = q;
        await jv.updateComplete;
        await oneFrame();
      }
      for (const d of [1, 4, 2, 3]) {
        jv.expandDepth = d;
        await jv.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(jv.shadowRoot) } };
    },
  },

  /* 16. lr-xml-viewer 10k nodes */
  {
    id: 'xml-viewer-10k',
    tag: 'lr-xml-viewer',
    label: 'lr-xml-viewer (10k XML nodes: mount expandDepth=3 + search churn + expandDepth)',
    imports: ['lr-xml-viewer'],
    async mount(ctx) {
      clearStage();
      const xml = makeXml10k();
      const t0 = performance.now();
      const xv = document.createElement('lr-xml-viewer');
      xv.style.display = 'block';
      xv.style.width = '1000px';
      xv.maxHeight = '520px';
      xv.maxNodes = 20000;
      xv.maxRows = 12000;
      xv.expandDepth = 3;
      xv.xml = xml;
      stage.appendChild(xv);
      await xv.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.xv = xv;
      return { mountMs, meta: { xmlBytes: xml.length, shadowNodes: countShadowElements(xv.shadowRoot) } };
    },
    async stress(ctx) {
      const { xv } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const q of ['svc-4', 'svc-42', 'EMEA', 'latency']) {
        await xv.search?.(q);
        await xv.updateComplete;
        await oneFrame();
      }
      xv.clearSearch?.();
      await xv.updateComplete;
      for (const d of [1, 4, 2, 3]) {
        xv.expandDepth = d;
        await xv.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(xv.shadowRoot) } };
    },
  },

  /* 17. lr-histogram 500k prepared (exact repro to capture V8 CPU profile!) */
  {
    id: 'histogram-500k-prepared',
    tag: 'lr-histogram',
    label: 'lr-histogram (500k prepared + 4 rebin passes — exact V8 CPU hotspot capture)',
    imports: ['lr-histogram', 'data-preparation'],
    async mount(ctx, mods) {
      clearStage();
      const { prepareLyraHistogram } = mods['data-preparation'];
      const source = makeHistogramIndexedInput(500000, 500099, 'h-rev-1');
      const t0 = performance.now();
      const tPrep0 = performance.now();
      const dist = await prepareLyraHistogram(source, { binCount: 100 });
      const prepareMs = Number((performance.now() - tPrep0).toFixed(2));
      const wrap = document.createElement('div');
      wrap.style.width = '1100px';
      stage.appendChild(wrap);
      const hist = document.createElement('lr-histogram');
      hist.height = '320px';
      if ('withoutAnimation' in hist) hist.withoutAnimation = true;
      hist.distribution = dist;
      wrap.appendChild(hist);
      await hist.updateComplete;
      await twoFrames();
      await pauseMs(50);
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.hist = hist;
      ctx.wrap = wrap;
      ctx.source = source;
      ctx.prepareLyraHistogram = prepareLyraHistogram;
      return { mountMs, meta: { prepareMs, bins: dist.binCounts.length } };
    },
    async stress(ctx) {
      const { hist, source, prepareLyraHistogram, wrap } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const binCount of [50, 200, 400, 120]) {
        const nextDist = await prepareLyraHistogram(source, { binCount });
        hist.distribution = nextDist;
        await hist.updateComplete;
        await oneFrame();
      }
      for (const w of [420, 1100]) {
        wrap.style.width = w + 'px';
        void hist.offsetWidth;
        await hist.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(hist.shadowRoot) } };
    },
  },

  /* 18. lr-histogram-core 500k prepared */
  {
    id: 'histogram-core-500k-prepared',
    tag: 'lr-histogram-core',
    label: 'lr-histogram-core (500k prepared + 4 rebin passes — exact V8 CPU hotspot capture)',
    imports: ['lr-histogram-core', 'data-preparation'],
    async mount(ctx, mods) {
      clearStage();
      const { prepareLyraHistogram } = mods['data-preparation'];
      const source = makeHistogramIndexedInput(500000, 500199, 'hc-rev-1');
      const t0 = performance.now();
      const tPrep0 = performance.now();
      const dist = await prepareLyraHistogram(source, { binCount: 100 });
      const prepareMs = Number((performance.now() - tPrep0).toFixed(2));
      const wrap = document.createElement('div');
      wrap.style.width = '1100px';
      stage.appendChild(wrap);
      const hist = document.createElement('lr-histogram-core');
      hist.height = '320px';
      if ('withoutAnimation' in hist) hist.withoutAnimation = true;
      hist.distribution = dist;
      wrap.appendChild(hist);
      await hist.updateComplete;
      await twoFrames();
      await pauseMs(50);
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.hist = hist;
      ctx.wrap = wrap;
      ctx.source = source;
      ctx.prepareLyraHistogram = prepareLyraHistogram;
      return { mountMs, meta: { prepareMs, bins: dist.binCounts.length } };
    },
    async stress(ctx) {
      const { hist, source, prepareLyraHistogram, wrap } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const binCount of [50, 200, 400, 120]) {
        const nextDist = await prepareLyraHistogram(source, { binCount });
        hist.distribution = nextDist;
        await hist.updateComplete;
        await oneFrame();
      }
      for (const w of [420, 1100]) {
        wrap.style.width = w + 'px';
        void hist.offsetWidth;
        await hist.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(hist.shadowRoot) } };
    },
  },

  /* 19. lr-sparkline 500-instance grid (exact repro for 1.56s mount!) */
  {
    id: 'sparkline-500-grid',
    tag: 'lr-sparkline',
    label: 'lr-sparkline (50k hero + 500-instance grid mount & 5 ticks — V8 CPU + layout capture)',
    imports: ['lr-sparkline'],
    async mount(ctx) {
      clearStage();
      const rng = makeRng(4242);
      const big50k = new Array(50000);
      for (let i = 0; i < 50000; i++) big50k[i] = Math.sin(i * 0.01) * 50 + 60 + rng() * 10;
      const t0 = performance.now();
      const hero = document.createElement('lr-sparkline');
      hero.style.display = 'block';
      hero.style.width = '1100px';
      hero.style.height = '64px';
      hero.appearance = 'gradient';
      hero.curve = 'linear';
      hero.values = big50k;
      stage.appendChild(hero);
      const grid = document.createElement('div');
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(10,1fr);gap:8px;width:1100px;';
      const sparks = new Array(500);
      const appearances = ['gradient', 'line', 'solid'];
      const frag = document.createDocumentFragment();
      for (let i = 0; i < 500; i++) {
        const sp = document.createElement('lr-sparkline');
        sp.appearance = appearances[i % 3];
        sp.mark = i % 5 === 0 ? 'bar' : 'line';
        const arr = new Array(120);
        for (let k = 0; k < 120; k++) arr[k] = Math.sin((k + i) * 0.15) * 30 + 50;
        sp.values = arr;
        sparks[i] = sp;
        frag.appendChild(sp);
      }
      grid.appendChild(frag);
      stage.appendChild(grid);
      await hero.updateComplete;
      await Promise.all(sparks.map(s => s.updateComplete));
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.hero = hero;
      ctx.sparks = sparks;
      return { mountMs, meta: { heroPoints: 50000, gridCount: 500 } };
    },
    async stress(ctx) {
      const { hero, sparks } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (let tick = 1; tick <= 5; tick++) {
        const nextBig = new Array(50000);
        for (let i = 0; i < 50000; i++) nextBig[i] = Math.sin((i + tick * 20) * 0.01) * 50 + 60;
        hero.values = nextBig;
        for (let i = 0; i < sparks.length; i++) {
          const arr = new Array(120);
          for (let k = 0; k < 120; k++) arr[k] = Math.sin((k + i + tick) * 0.15) * 30 + 50;
          sparks[i].values = arr;
        }
        await hero.updateComplete;
        await Promise.all(sparks.map(s => s.updateComplete));
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { ticks: 5 } };
    },
  },

  /* 20. lr-file-tree 5k nodes */
  {
    id: 'file-tree-5k',
    tag: 'lr-file-tree',
    label: 'lr-file-tree (5k legacy nodes: revealPath + expandAll/collapseAll + filter — V8/recalc capture)',
    imports: ['lr-file-tree'],
    async mount(ctx) {
      clearStage();
      const nodes = makeLegacyFileTreeNodes(50, 10, 9);
      const t0 = performance.now();
      const ft = document.createElement('lr-file-tree');
      ft.style.display = 'block';
      ft.style.maxHeight = '520px';
      ft.style.overflow = 'auto';
      ft.maxNodes = 5500;
      ft.nodes = nodes;
      stage.appendChild(ft);
      await ft.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.ft = ft;
      ctx.nodes = nodes;
      return { mountMs, meta: { logicalNodes: 5050 } };
    },
    async stress(ctx) {
      const { ft, nodes } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const p of ['pkg-0/sub-0/module-4.ts', 'pkg-12/sub-5/module-8.ts', 'pkg-49/sub-9/module-8.ts']) {
        await ft.revealPath?.(p);
        await ft.updateComplete;
        await oneFrame();
      }
      await ft.expandAll?.();
      await ft.updateComplete;
      await oneFrame();
      await ft.collapseAll?.();
      await ft.updateComplete;
      await oneFrame();
      for (const mod of [2, 5, 1]) {
        ft.nodes = mod === 1 ? nodes : nodes.filter((_, idx) => idx % mod === 0);
        await ft.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(ft.shadowRoot) } };
    },
  },

  /* 21. lr-tree 5k nodes */
  {
    id: 'tree-5k',
    tag: 'lr-tree',
    label: 'lr-tree (5k legacy nodes: expandAll/collapseAll + filter — V8/recalc capture)',
    imports: ['lr-tree'],
    async mount(ctx) {
      clearStage();
      const data = makeLegacyTreeData(50, 10, 9, 5);
      const t0 = performance.now();
      const tree = document.createElement('lr-tree');
      tree.style.display = 'block';
      tree.style.maxHeight = '520px';
      tree.style.overflow = 'auto';
      tree.maxNodes = 5500;
      tree.selection = 'multiple';
      tree.data = data;
      stage.appendChild(tree);
      await tree.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.tree = tree;
      ctx.data = data;
      return { mountMs, meta: { logicalNodes: 5050 } };
    },
    async stress(ctx) {
      const { tree, data } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      await tree.expandAll?.();
      await tree.updateComplete;
      await oneFrame();
      await tree.collapseAll?.();
      await tree.updateComplete;
      await oneFrame();
      for (const mod of [2, 5, 10, 3, 1]) {
        tree.data = mod === 1 ? data : data.filter((_, idx) => idx % mod === 0);
        await tree.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(tree.shadowRoot) } };
    },
  },

  /* 22. lr-table 25k rows */
  {
    id: 'table-25k',
    tag: 'lr-table',
    label: 'lr-table (25k rows: sort + filter + scroll + page + select-all + resize)',
    imports: ['lr-table'],
    async mount(ctx) {
      clearStage();
      const rows = makeTableRows(25000);
      const cols = makeTableColumns();
      const t0 = performance.now();
      const tbl = document.createElement('lr-table');
      tbl.style.display = 'block';
      tbl.style.setProperty('--lr-table-max-height', '480px');
      tbl.maxRows = 25000;
      tbl.pageSize = 100;
      tbl.filterable = true;
      tbl.selectionMode = 'multiple';
      tbl.rowKey = r => r.id;
      tbl.columns = cols;
      tbl.rows = rows;
      stage.appendChild(tbl);
      await tbl.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.tbl = tbl;
      ctx.rows = rows;
      return { mountMs, meta: { rowsCount: 25000 } };
    },
    async stress(ctx) {
      const { tbl, rows } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const [key, dir] of [['latencyMs', 'desc'], ['latencyMs', 'asc'], ['name', 'desc'], ['requests', 'desc']]) {
        tbl.sortKey = key;
        tbl.sortDir = dir;
        await tbl.updateComplete;
        await oneFrame();
      }
      for (const q of ['s', 'se', 'ser', 'service', 'service node 42', '', 'emea', 'pending', '']) {
        tbl.filterText = q;
        await tbl.updateComplete;
        await oneFrame();
      }
      for (const p of [2, 5, 10, 1]) {
        tbl.page = p;
        await tbl.updateComplete;
        await oneFrame();
      }
      tbl.selectedRowKeys = new Set(rows.map(r => r.id));
      await tbl.updateComplete;
      await oneFrame();
      tbl.selectedRowKeys = new Set();
      await tbl.updateComplete;
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(tbl.shadowRoot) } };
    },
  },

  /* 23. lr-gantt 1k tasks */
  {
    id: 'gantt-1k',
    tag: 'lr-gantt',
    label: 'lr-gantt (1k tasks + 600 deps + 25 resources: zoom + expandAll + scroll + view switch)',
    imports: ['lr-gantt'],
    async mount(ctx) {
      clearStage();
      const baseDay = Date.UTC(2026, 4, 1);
      const dayIso = off => new Date(baseDay + off * 86400000).toISOString().slice(0, 10);
      const resources = Array.from({ length: 25 }, (_, i) => ({ id: 'res-' + i, name: 'Team ' + (i + 1) }));
      const tasks = [];
      const dependencies = [];
      for (let e = 0; e < 100; e++) {
        const epicId = 'epic-' + e;
        tasks.push({ id: epicId, title: 'Epic ' + (e + 1), collapsed: e > 25 });
        for (let t = 0; t < 9; t++) {
          const id = 't-' + e + '-' + t;
          const startOff = e * 2 + t * 3;
          tasks.push({
            id,
            parent: epicId,
            title: 'Task ' + (e + 1) + '.' + (t + 1),
            start: dayIso(startOff),
            end: dayIso(startOff + 4 + (t % 5)),
            progress: ((e + t) % 10) / 10,
            resourceId: 'res-' + ((e + t) % 25),
            critical: t === 8,
          });
          if (t > 0 && dependencies.length < 600) {
            dependencies.push({ from: 't-' + e + '-' + (t - 1), to: id, type: 'finish-to-start' });
          }
        }
      }
      const t0 = performance.now();
      const gantt = document.createElement('lr-gantt');
      gantt.style.display = 'block';
      gantt.style.width = '1180px';
      gantt.style.height = '560px';
      gantt.editable = true;
      gantt.resources = resources;
      gantt.tasks = tasks;
      gantt.dependencies = dependencies;
      stage.appendChild(gantt);
      await gantt.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.gantt = gantt;
      return { mountMs, meta: { tasks: tasks.length, dependencies: dependencies.length } };
    },
    async stress(ctx) {
      const { gantt } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const sc of ['week', 'month', 'quarter', 'day']) {
        gantt.scale = sc;
        await gantt.updateComplete;
        await oneFrame();
      }
      gantt.expandAll?.();
      await gantt.updateComplete;
      await oneFrame();
      const scroller = findScrollable(gantt.shadowRoot, ['[part="body"]', '[part="timeline"]', '[part="viewport"]', '[part="base"]']);
      if (scroller) {
        for (let step = 1; step <= 20; step++) {
          scroller.scrollTop = step * 350;
          scroller.scrollLeft = step * 120;
          scroller.dispatchEvent(new Event('scroll'));
          await gantt.updateComplete;
          if (step % 2 === 0) await oneFrame();
        }
      }
      gantt.view = 'resources';
      await gantt.updateComplete;
      await oneFrame();
      gantt.view = 'tasks';
      await gantt.updateComplete;
      await oneFrame();
      gantt.collapseAll?.();
      await gantt.updateComplete;
      await oneFrame();
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(gantt.shadowRoot) } };
    },
  },

  /* 24. lr-scheduler 2k events */
  {
    id: 'scheduler-2k',
    tag: 'lr-scheduler',
    label: 'lr-scheduler (2k events: view switches + date nav + slotDuration churn)',
    imports: ['lr-scheduler'],
    async mount(ctx) {
      clearStage();
      const baseMs = Date.UTC(2026, 5, 1, 8, 0, 0);
      const events = Array.from({ length: 2000 }, (_, i) => {
        const start = new Date(baseMs + (i % 28) * 86400000 + ((i * 3) % 10) * 3600000);
        const end = new Date(start.getTime() + (30 + (i % 3) * 30) * 60000);
        return { id: 'ev-' + i, title: 'Sync Meeting #' + i, date: start.toISOString(), end: end.toISOString(), allDay: i % 40 === 0 };
      });
      const t0 = performance.now();
      const sched = document.createElement('lr-scheduler');
      sched.style.display = 'block';
      sched.style.width = '1180px';
      sched.viewDate = '2026-06-15';
      sched.view = 'week';
      sched.editable = true;
      sched.events = events;
      stage.appendChild(sched);
      await sched.updateComplete;
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      ctx.sched = sched;
      return { mountMs, meta: { events: 2000 } };
    },
    async stress(ctx) {
      const { sched } = ctx;
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      for (const v of ['work-week', 'day', 'week']) {
        sched.view = v;
        await sched.updateComplete;
        await oneFrame();
      }
      for (const d of ['2026-06-01', '2026-06-08', '2026-06-15', '2026-06-22', '2026-06-15']) {
        sched.viewDate = d;
        await sched.updateComplete;
        await oneFrame();
      }
      for (const slot of [15, 60, 30]) {
        sched.slotDuration = slot;
        await sched.updateComplete;
        await oneFrame();
      }
      const stressMs = Number((performance.now() - t0).toFixed(2));
      return { stressMs, frames: sampler.stop(), details: { shadowNodes: countShadowElements(sched.shadowRoot) } };
    },
  },
];

const scenarioMap = new Map(SCENARIOS.map(s => [s.id, s]));
const activeContexts = new Map();

window.__DEEP_AUDIT__ = {
  listScenarios() {
    return SCENARIOS.map(s => ({ id: s.id, tag: s.tag, label: s.label, imports: s.imports }));
  },
  async importScenarioModules(id) {
    const s = scenarioMap.get(id);
    const { importMs, modules } = await importModules(s.imports);
    activeContexts.set(id, { modules });
    return { importMs };
  },
  async mountScenario(id) {
    const s = scenarioMap.get(id);
    const ctx = activeContexts.get(id) || { modules: (await importModules(s.imports)).modules };
    activeContexts.set(id, ctx);
    return await s.mount(ctx, ctx.modules);
  },
  async stressScenario(id) {
    const s = scenarioMap.get(id);
    const ctx = activeContexts.get(id);
    return await s.stress(ctx);
  },
  async teardownScenario(id) {
    clearStage();
    activeContexts.delete(id);
    await twoFrames();
    await pauseMs(20);
  },
};
`;
}

async function startEmbeddedViteServer() {
  const { createServer } = await import(requireFromRepo.resolve('vite'));
  const { lyraMapWorkerPlugin } = await import(
    pathToFileURL(path.join(repoDir, 'packages/lyra-map/src/vite.mjs')).href
  );

  const workspacePkgs = [
    ['@aceshooting/lyra-ui', path.join(repoDir, 'packages/lyra-ui')],
    ['@aceshooting/lyra-gen', path.join(repoDir, 'packages/lyra-gen')],
    ['@aceshooting/lyra-live', path.join(repoDir, 'packages/lyra-live')],
    ['@aceshooting/lyra-docs', path.join(repoDir, 'packages/lyra-docs')],
    ['@aceshooting/lyra-map', path.join(repoDir, 'packages/lyra-map')],
    ['@aceshooting/lyra-3d', path.join(repoDir, 'packages/lyra-3d')],
    ['@aceshooting/lyra-flags', path.join(repoDir, 'packages/lyra-flags')],
    ['@aceshooting/lyra-translations', path.join(repoDir, 'packages/lyra-translations')],
  ];

  const extractTarget = val => {
    if (typeof val === 'string') return val;
    if (val && typeof val === 'object') {
      for (const k of ['browser', 'import', 'default']) {
        const f = extractTarget(val[k]);
        if (f) return f;
      }
    }
    return null;
  };

  const manifests = workspacePkgs.map(([name, dir]) => ({
    name,
    dir,
    pkg: JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')),
  }));

  const harnessRoot = path.join(outDir, '.tmp-vite-root');
  fs.rmSync(harnessRoot, { recursive: true, force: true });
  fs.mkdirSync(harnessRoot, { recursive: true });
  fs.writeFileSync(
    path.join(harnessRoot, 'index.html'),
    `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Lyra UI Deep Audit Harness</title>
  <link rel="stylesheet" href="/theme.css" />
  <style>
    body { margin: 0; padding: 16px; font-family: system-ui, sans-serif; }
    #stage { position: relative; min-height: 640px; }
  </style>
</head>
<body>
  <div id="stage"></div>
  <script type="module" src="/harness.js"></script>
</body>
</html>`,
  );
  fs.writeFileSync(path.join(harnessRoot, 'harness.js'), buildBrowserHarnessScript());

  const server = await createServer({
    configFile: false,
    root: harnessRoot,
    cacheDir: path.join(harnessRoot, '.vite-cache'),
    server: {
      host: '127.0.0.1',
      port: 0,
      strictPort: false,
      hmr: false,
      fs: { allow: [harnessRoot, repoDir] },
    },
    plugins: [
      {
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
            if (target) return path.resolve(dir, target);
          }
          return null;
        },
        configureServer(srv) {
          srv.middlewares.use('/theme.css', (_req, res) => {
            res.setHeader('content-type', 'text/css');
            res.end(fs.readFileSync(path.join(uiDir, 'dist/theme.css'), 'utf8'));
          });
        },
      },
      lyraMapWorkerPlugin({
        workerEntry: path.join(repoDir, 'packages/lyra-map/dist/worker.mjs'),
      }),
    ],
    resolve: {
      dedupe: ['lit', '@lit/reactive-element', 'lit-html', 'lit-element', 'tslib', '@floating-ui/dom', 'three'],
    },
    optimizeDeps: {
      exclude: workspacePkgs.map(([name]) => name),
      include: [
        'lit',
        'lit/decorators.js',
        'lit/directives/repeat.js',
        'lit/directives/style-map.js',
        'lit/directives/unsafe-html.js',
        'lit/directives/class-map.js',
        'lit/directives/live.js',
        'lit/directives/if-defined.js',
        'lit/directives/ref.js',
        'd3-force',
        'd3-zoom',
        'd3-selection',
        'd3-timer',
        'papaparse',
        'marked',
        'dompurify',
        'chart.js',
        '@floating-ui/dom',
      ],
    },
    logLevel: 'error',
  });
  await server.listen();
  const addr = server.httpServer.address();
  return {
    server,
    harnessRoot,
    url: `http://127.0.0.1:${addr.port}`,
  };
}

function normalizeProfileUrl(url) {
  if (!url) return '(native)';
  const norm = normalizePath(url);
  const idx = norm.indexOf('packages/lyra-ui/');
  if (idx >= 0) return norm.slice(idx).replace(/\?.*$/, '');
  const nm = norm.lastIndexOf('node_modules/');
  if (nm >= 0) return norm.slice(nm).replace(/\?.*$/, '');
  const viteFs = norm.indexOf('/@fs/');
  if (viteFs >= 0) return norm.slice(viteFs + 4).replace(/\?.*$/, '');
  return norm.replace(/^http:\/\/127\.0\.0\.1:\d+/, '').replace(/\?.*$/, '');
}

function classifyProfileUrl(fnName, url) {
  if (fnName === '(idle)') return 'idle';
  if (fnName === '(garbage collector)') return 'gc';
  if (fnName === '(program)') return 'blink_program';
  if (!url || url === '(native)') return 'native_dom';
  if (url.includes('packages/lyra-ui/dist/components/')) return 'lyra_component';
  if (url.includes('packages/lyra-ui/dist/internal/') || url.includes('packages/lyra-ui/dist/utilities/')) return 'lyra_internal';
  if (url.includes('/lit') || url.includes('lit-html') || url.includes('reactive-element')) return 'lit';
  if (url.includes('harness.js')) return 'harness';
  return 'third_party';
}

function summarizeCpuProfile(profile) {
  if (!profile || !Array.isArray(profile.nodes) || !Array.isArray(profile.samples)) {
    return null;
  }
  const nodeById = new Map();
  const parentById = new Map();
  for (const n of profile.nodes) {
    nodeById.set(n.id, n);
    for (const cid of n.children ?? []) {
      parentById.set(cid, n.id);
    }
  }

  const samples = profile.samples;
  const deltas = profile.timeDeltas ?? [];
  const selfUs = new Map(); // key -> { fn, url, line, col, us, category }
  const totalUs = new Map();
  const categoryUs = {};
  let totalWallUs = 0;
  let activeUs = 0;

  const keyFor = node => {
    const cf = node.callFrame || {};
    const fn = cf.functionName || '(anonymous)';
    const url = normalizeProfileUrl(cf.url);
    const line = (cf.lineNumber ?? -1) + 1;
    return `${fn}|${url}|${line}`;
  };

  for (let i = 0; i < samples.length; i++) {
    const id = samples[i];
    const dt = Math.max(0, deltas[i] ?? 0);
    totalWallUs += dt;
    const node = nodeById.get(id);
    if (!node) continue;
    const cf = node.callFrame || {};
    const fn = cf.functionName || '(anonymous)';
    const url = normalizeProfileUrl(cf.url);
    const line = (cf.lineNumber ?? -1) + 1;
    const cat = classifyProfileUrl(fn, url);
    categoryUs[cat] = (categoryUs[cat] ?? 0) + dt;
    if (fn === '(idle)') continue;
    activeUs += dt;

    const k = `${fn}|${url}|${line}`;
    let rec = selfUs.get(k);
    if (!rec) {
      rec = { fn, url, line, us: 0, category: cat };
      selfUs.set(k, rec);
    }
    rec.us += dt;

    // Walk up call stack for inclusive time (deduplicate keys along stack for recursion)
    const seen = new Set();
    let cur = id;
    let guard = 0;
    while (cur !== undefined && guard++ < 200) {
      const curNode = nodeById.get(cur);
      if (!curNode) break;
      const ccf = curNode.callFrame || {};
      const cfn = ccf.functionName || '(anonymous)';
      if (cfn !== '(root)' && cfn !== '(idle)' && cfn !== '(program)') {
        const ck = keyFor(curNode);
        if (!seen.has(ck)) {
          seen.add(ck);
          let trec = totalUs.get(ck);
          if (!trec) {
            const curl = normalizeProfileUrl(ccf.url);
            trec = {
              fn: cfn,
              url: curl,
              line: (ccf.lineNumber ?? -1) + 1,
              us: 0,
              category: classifyProfileUrl(cfn, curl),
            };
            totalUs.set(ck, trec);
          }
          trec.us += dt;
        }
      }
      cur = parentById.get(cur);
    }
  }

  const denom = activeUs || 1;
  const topSelf = [...selfUs.values()]
    .sort((a, b) => b.us - a.us)
    .slice(0, 12)
    .map(r => ({
      fn: r.fn,
      url: r.url,
      line: r.line,
      category: r.category,
      selfMs: round(r.us / 1000, 2),
      selfPct: round((r.us / denom) * 100, 1),
    }));

  const topInclusive = [...totalUs.values()]
    .filter(r => r.category !== 'harness')
    .sort((a, b) => b.us - a.us)
    .slice(0, 12)
    .map(r => ({
      fn: r.fn,
      url: r.url,
      line: r.line,
      category: r.category,
      totalMs: round(r.us / 1000, 2),
      totalPct: round((r.us / denom) * 100, 1),
    }));

  const categoriesMs = {};
  for (const [k, v] of Object.entries(categoryUs)) {
    categoriesMs[k] = round(v / 1000, 2);
  }

  return {
    sampleCount: samples.length,
    wallMs: round(totalWallUs / 1000, 2),
    activeCpuMs: round(activeUs / 1000, 2),
    categoriesMs,
    topSelf,
    topInclusive,
  };
}

function metricsMap(list) {
  const m = Object.create(null);
  for (const item of list) m[item.name] = item.value;
  return m;
}
async function collectGc(cdp, passes = 2) {
  for (let i = 0; i < passes; i++) {
    await cdp.send('HeapProfiler.collectGarbage');
    if (i + 1 < passes) await sleep(35);
  }
}
async function getMetrics(cdp) {
  return metricsMap((await cdp.send('Performance.getMetrics')).metrics);
}
function withTimeout(promise, ms, labelText) {
  let timer;
  const tp = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms in ${labelText}`)), ms);
  });
  return Promise.race([promise, tp]).finally(() => clearTimeout(timer));
}

async function runSingleProfiledScenario(context, baseUrl, meta) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(`pageerror: ${String(err?.message ?? err)}`));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
  });

  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 100 });

  let pollTimer = null;
  let profilerActive = false;

  async function stopProfileSafe() {
    if (!profilerActive) return null;
    profilerActive = false;
    try {
      const { profile } = await cdp.send('Profiler.stop');
      return summarizeCpuProfile(profile);
    } catch {
      return null;
    }
  }

  try {
    await page.goto(`${baseUrl}/`, { waitUntil: 'load' });
    await collectGc(cdp, 2);
    const mPreImport = await getMetrics(cdp);

    // Phase 1: Cold dynamic import
    const imp = await withTimeout(
      page.evaluate(id => window.__DEEP_AUDIT__.importScenarioModules(id), meta.id),
      timeoutMs,
      `${meta.id}:import`,
    );
    await collectGc(cdp, 2);
    const mBefore = await getMetrics(cdp);

    let peakHeapBytes = mBefore.JSHeapUsedSize || 0;
    let peakNodes = Math.round(mBefore.Nodes || 0);
    let peakListeners = Math.round(mBefore.JSEventListeners || 0);
    const recordPeak = m => {
      if ((m.JSHeapUsedSize || 0) > peakHeapBytes) peakHeapBytes = m.JSHeapUsedSize;
      if ((m.Nodes || 0) > peakNodes) peakNodes = Math.round(m.Nodes);
      if ((m.JSEventListeners || 0) > peakListeners) peakListeners = Math.round(m.JSEventListeners);
    };

    // Phase 2: Mount WITH V8 CPU Profiling
    await cdp.send('Profiler.start');
    profilerActive = true;
    const mountRes = await withTimeout(
      page.evaluate(id => window.__DEEP_AUDIT__.mountScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:mount`,
    );
    const mountCpu = await stopProfileSafe();
    const mAfterMount = await getMetrics(cdp);
    recordPeak(mAfterMount);

    // Phase 3: Stress WITH V8 CPU Profiling + periodic peak sampling
    let polling = false;
    pollTimer = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        recordPeak(await getMetrics(cdp));
      } catch { /* ignore */ } finally {
        polling = false;
      }
    }, 250);

    await cdp.send('Profiler.start');
    profilerActive = true;
    const stressRes = await withTimeout(
      page.evaluate(id => window.__DEEP_AUDIT__.stressScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:stress`,
    );
    const stressCpu = await stopProfileSafe();
    clearInterval(pollTimer);
    pollTimer = null;

    const mAfterStress = await getMetrics(cdp);
    recordPeak(mAfterStress);

    // Phase 4: Teardown + GC Cycle 1
    await withTimeout(
      page.evaluate(id => window.__DEEP_AUDIT__.teardownScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:teardown`,
    );
    await collectGc(cdp, 2);
    let mAfterGc1 = await getMetrics(cdp);
    if ((mAfterGc1.JSHeapUsedSize || 0) - (mBefore.JSHeapUsedSize || 0) > 256 * KB) {
      await sleep(60);
      await collectGc(cdp, 2);
      mAfterGc1 = await getMetrics(cdp);
    }

    // Phase 5: Cycle 2 clean mount + teardown + GC (isolates real per-lifecycle leak)
    await withTimeout(
      page.evaluate(id => window.__DEEP_AUDIT__.mountScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:cycle2-mount`,
    );
    await withTimeout(
      page.evaluate(id => window.__DEEP_AUDIT__.teardownScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:cycle2-teardown`,
    );
    await collectGc(cdp, 2);
    let mAfterGc2 = await getMetrics(cdp);
    if ((mAfterGc2.JSHeapUsedSize || 0) - (mAfterGc1.JSHeapUsedSize || 0) > 256 * KB) {
      await sleep(60);
      await collectGc(cdp, 2);
      mAfterGc2 = await getMetrics(cdp);
    }

    const mountMetrics = {
      taskMs: round(((mAfterMount.TaskDuration || 0) - (mBefore.TaskDuration || 0)) * 1000),
      scriptMs: round(((mAfterMount.ScriptDuration || 0) - (mBefore.ScriptDuration || 0)) * 1000),
      layoutCount: Math.round((mAfterMount.LayoutCount || 0) - (mBefore.LayoutCount || 0)),
      layoutMs: round(((mAfterMount.LayoutDuration || 0) - (mBefore.LayoutDuration || 0)) * 1000),
      recalcCount: Math.round((mAfterMount.RecalcStyleCount || 0) - (mBefore.RecalcStyleCount || 0)),
      recalcMs: round(((mAfterMount.RecalcStyleDuration || 0) - (mBefore.RecalcStyleDuration || 0)) * 1000),
      heapAfterMountMb: round((mAfterMount.JSHeapUsedSize || 0) / MB),
      nodesAfterMount: Math.round(mAfterMount.Nodes || 0),
    };

    const stressMetrics = {
      taskMs: round(((mAfterStress.TaskDuration || 0) - (mAfterMount.TaskDuration || 0)) * 1000),
      scriptMs: round(((mAfterStress.ScriptDuration || 0) - (mAfterMount.ScriptDuration || 0)) * 1000),
      layoutCount: Math.round((mAfterStress.LayoutCount || 0) - (mAfterMount.LayoutCount || 0)),
      layoutMs: round(((mAfterStress.LayoutDuration || 0) - (mAfterMount.LayoutDuration || 0)) * 1000),
      recalcCount: Math.round((mAfterStress.RecalcStyleCount || 0) - (mAfterMount.RecalcStyleCount || 0)),
      recalcMs: round(((mAfterStress.RecalcStyleDuration || 0) - (mAfterMount.RecalcStyleDuration || 0)) * 1000),
    };

    const totalTaskMs = round(((mAfterStress.TaskDuration || 0) - (mBefore.TaskDuration || 0)) * 1000);
    const totalScriptMs = round(((mAfterStress.ScriptDuration || 0) - (mBefore.ScriptDuration || 0)) * 1000);
    const totalLayoutCount = Math.round((mAfterStress.LayoutCount || 0) - (mBefore.LayoutCount || 0));
    const totalLayoutMs = round(((mAfterStress.LayoutDuration || 0) - (mBefore.LayoutDuration || 0)) * 1000);
    const totalRecalcCount = Math.round((mAfterStress.RecalcStyleCount || 0) - (mBefore.RecalcStyleCount || 0));
    const totalRecalcMs = round(((mAfterStress.RecalcStyleDuration || 0) - (mBefore.RecalcStyleDuration || 0)) * 1000);

    const firstCycleRetainedMb = round(((mAfterGc1.JSHeapUsedSize || 0) - (mBefore.JSHeapUsedSize || 0)) / MB, 3);
    const retainedMb = round(((mAfterGc2.JSHeapUsedSize || 0) - (mAfterGc1.JSHeapUsedSize || 0)) / MB, 3);
    const nodesRetained = Math.round(mAfterGc2.Nodes || 0) - Math.round(mAfterGc1.Nodes || 0);
    const listenersRetained = Math.round(mAfterGc2.JSEventListeners || 0) - Math.round(mAfterGc1.JSEventListeners || 0);

    const leakFlagged =
      retainedMb > 0.25 || nodesRetained > 5 || listenersRetained > 3 || firstCycleRetainedMb > 5.0;

    return {
      id: meta.id,
      tag: meta.tag,
      label: meta.label,
      timedOut: false,
      importMs: imp.importMs,
      mountMs: mountRes.mountMs,
      stressMs: stressRes.stressMs,
      totalMs: round(imp.importMs + mountRes.mountMs + stressRes.stressMs),
      mountMetrics,
      stressMetrics,
      totalTaskMs,
      totalScriptMs,
      totalLayoutCount,
      totalLayoutMs,
      totalRecalcCount,
      totalRecalcMs,
      frames: stressRes.frames,
      moduleHeapMb: round(((mBefore.JSHeapUsedSize || 0) - (mPreImport.JSHeapUsedSize || 0)) / MB),
      heapBeforeMb: round((mBefore.JSHeapUsedSize || 0) / MB),
      heapPeakMb: round(peakHeapBytes / MB),
      peakInstanceMb: round((peakHeapBytes - (mBefore.JSHeapUsedSize || 0)) / MB),
      nodesPeak: peakNodes,
      listenersPeak: peakListeners,
      firstCycleRetainedMb,
      retainedMb,
      nodesRetained,
      listenersRetained,
      leakFlagged,
      mountMeta: mountRes.meta ?? {},
      stressDetails: stressRes.details ?? {},
      mountCpu,
      stressCpu,
      errors,
    };
  } catch (err) {
    if (pollTimer) clearInterval(pollTimer);
    const partialCpu = await stopProfileSafe();
    return {
      id: meta.id,
      tag: meta.tag,
      label: meta.label,
      timedOut: String(err?.message ?? err).includes('Timeout'),
      fatalError: String(err?.message ?? err),
      partialCpu,
      errors,
    };
  } finally {
    if (pollTimer) clearInterval(pollTimer);
    await cdp.detach().catch(() => {});
    await page.close().catch(() => {});
  }
}

async function runStressAndCpuAudit() {
  console.log('\n[Part 2] Starting Embedded Vite Server + Chromium CDP V8 CPU Profiler...');
  const pw = await import(requireFromRepo.resolve('playwright'));
  const chromium = pw.chromium ?? pw.default?.chromium;

  const { server, harnessRoot, url } = await startEmbeddedViteServer();
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });

    // Discover scenarios + warm Vite dep optimizer
    const probe = await context.newPage();
    await probe.goto(`${url}/`, { waitUntil: 'load' });
    const allScenarios = await probe.evaluate(() => window.__DEEP_AUDIT__.listScenarios());
    // Pre-warm key modules so Vite dep optimization never triggers mid-benchmark HMR reload
    for (const key of ['lr-histogram', 'lr-markdown', 'lr-code-block', 'lr-graph', 'lr-csv-viewer', 'lr-spreadsheet-viewer', 'lr-dataset-viewer', 'lr-diff-view']) {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const found = allScenarios.find(s => s.imports.includes(key));
          if (found) await probe.evaluate(k => window.__DEEP_AUDIT__.importScenarioModules(k), found.id);
          break;
        } catch {
          await probe.waitForLoadState('load').catch(() => {});
          await sleep(250);
        }
      }
    }
    await probe.close();

    const selected = filterSubstr
      ? allScenarios.filter(s => s.id.includes(filterSubstr) || s.tag.includes(filterSubstr))
      : allScenarios;

    const results = [];
    for (const meta of selected) {
      process.stdout.write(`  [${meta.id.padEnd(28)}] ... `);
      const res = await runSingleProfiledScenario(context, url, meta);
      results.push(res);
      if (res.fatalError) {
        const topFn = res.partialCpu?.topSelf?.[0];
        console.log(
          `FAILED: ${res.fatalError}${topFn ? ` | topCpu=${topFn.fn}@${topFn.url}:${topFn.line} (${topFn.selfMs}ms)` : ''}`,
        );
      } else {
        const mTop = res.mountCpu?.topSelf?.find(x => x.category !== 'blink_program') ?? res.mountCpu?.topSelf?.[0];
        const sTop = res.stressCpu?.topSelf?.find(x => x.category !== 'blink_program') ?? res.stressCpu?.topSelf?.[0];
        const leakTag = res.leakFlagged ? ' [LEAK!]' : '';
        const errTag = res.errors.length ? ` [err:${res.errors.length}]` : '';
        console.log(
          `mnt=${res.mountMs}ms str=${res.stressMs}ms | lay=${res.totalLayoutCount}(${res.totalLayoutMs}ms) rec=${res.totalRecalcCount}(${res.totalRecalcMs}ms) | ` +
            `peak=${res.heapPeakMb}MB c2=${res.retainedMb}MB | ` +
            `topMnt=${mTop ? `${mTop.fn}(${mTop.selfMs}ms)` : '-'} topStr=${sTop ? `${sTop.fn}(${sTop.selfMs}ms)` : '-'}${leakTag}${errTag}`,
        );
      }
    }
    return results;
  } finally {
    await browser.close().catch(() => {});
    await server.close().catch(() => {});
    fs.rmSync(harnessRoot, { recursive: true, force: true });
  }
}

/* ============================================================================
 * MAIN
 * ============================================================================ */

fs.mkdirSync(outDir, { recursive: true });
const tStart = performance.now();

const report = {
  timestamp: new Date().toISOString(),
  repoDir,
  lyraUiVersion: uiPkg.version,
  nodeVersion: process.version,
  onlyMode,
  filterSubstr,
  bundleAudit: null,
  stressAudit: null,
};

if (onlyMode === 'all' || onlyMode === 'bundle') {
  report.bundleAudit = await runBundleAndCssAudit();
}
if (onlyMode === 'all' || onlyMode === 'stress') {
  report.stressAudit = await runStressAndCpuAudit();
}

report.totalWallSeconds = round((performance.now() - tStart) / 1000, 1);

const jsonPath = path.join(outDir, 'deep-optimization-audit.json');
fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2));
console.log(`\nSaved deep audit JSON (${round(fs.statSync(jsonPath).size / KB, 1)} KiB) -> ${jsonPath} in ${report.totalWallSeconds}s`);
