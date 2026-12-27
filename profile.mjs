import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { startHarnessServer } from './server.mjs';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(process.env.LYRA_UI_REPO ?? path.join(rootDir, '../lyra-ui'));
const requireFromRepo = createRequire(path.join(repoDir, 'package.json'));
const pw = await import(requireFromRepo.resolve('playwright'));
const chromium = pw.chromium ?? pw.default?.chromium;

const labelArgIdx = process.argv.indexOf('--label');
const label = labelArgIdx >= 0 && process.argv[labelArgIdx + 1] ? process.argv[labelArgIdx + 1] : 'baseline';

function metricsMap(list) {
  const m = Object.create(null);
  for (const item of list) m[item.name] = item.value;
  return m;
}

function summarizeCpuProfile(profile, topN = 12) {
  const nodeMap = new Map();
  for (const n of profile.nodes || []) nodeMap.set(n.id, n);
  const selfTimeUs = new Map();
  const samples = profile.samples || [];
  const deltas = profile.timeDeltas || [];
  let totalUs = 0;
  for (let i = 0; i < samples.length; i++) {
    const id = samples[i];
    const dt = deltas[i] ?? 0;
    totalUs += dt;
    const node = nodeMap.get(id);
    if (!node) continue;
    const cf = node.callFrame || {};
    const fn = cf.functionName || '(anonymous)';
    if (fn === '(idle)' || fn === '(program)') continue;
    const url = (cf.url || '').replace(/^http:\/\/127\.0\.0\.1:\d+/, '');
    const key = `${fn} @ ${url}:${(cf.lineNumber ?? 0) + 1}`;
    selfTimeUs.set(key, (selfTimeUs.get(key) || 0) + dt);
  }
  return [...selfTimeUs.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([frame, us]) => ({ frame, selfMs: Number((us / 1000).toFixed(2)) }));
}

const { server, url, tags } = await startHarnessServer(0);
const browser = await chromium.launch({ headless: true });

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(String(err)));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Profiler.enable');
  await cdp.send('HeapProfiler.enable');

  const navT0 = performance.now();
  await page.goto(url, { waitUntil: 'networkidle' });
  const bootMs = Number((performance.now() - navT0).toFixed(1));

  const benchNames = await page.evaluate(() => Object.keys(window.__LYRA_PROFILER__.BENCHMARKS));
  const benchmarks = {};

  // Warm up JIT once with a tiny button mount
  await page.evaluate(() => window.__LYRA_PROFILER__.runBenchmark('mount-1000-buttons'));

  for (const name of benchNames) {
    if (name === 'mount-unmount-churn-25-cycles') {
      await cdp.send('HeapProfiler.collectGarbage');
    }
    const before = metricsMap((await cdp.send('Performance.getMetrics')).metrics);
    await cdp.send('Profiler.start');
    const res = await page.evaluate(n => window.__LYRA_PROFILER__.runBenchmark(n), name);
    const { profile } = await cdp.send('Profiler.stop');
    if (name === 'mount-unmount-churn-25-cycles') {
      await cdp.send('HeapProfiler.collectGarbage');
    }
    const after = metricsMap((await cdp.send('Performance.getMetrics')).metrics);

    benchmarks[name] = {
      ...res,
      ms: Number(res.ms.toFixed(2)),
      layoutDelta: Math.round((after.LayoutCount || 0) - (before.LayoutCount || 0)),
      recalcStyleDelta: Math.round((after.RecalcStyleCount || 0) - (before.RecalcStyleCount || 0)),
      layoutMs: Number((((after.LayoutDuration || 0) - (before.LayoutDuration || 0)) * 1000).toFixed(2)),
      recalcStyleMs: Number((((after.RecalcStyleDuration || 0) - (before.RecalcStyleDuration || 0)) * 1000).toFixed(2)),
      scriptMs: Number((((after.ScriptDuration || 0) - (before.ScriptDuration || 0)) * 1000).toFixed(2)),
      heapUsedMB: Number(((after.JSHeapUsedSize || 0) / (1024 * 1024)).toFixed(2)),
      heapDeltaMB: Number((((after.JSHeapUsedSize || 0) - (before.JSHeapUsedSize || 0)) / (1024 * 1024)).toFixed(2)),
      nodesDelta: Math.round((after.Nodes || 0) - (before.Nodes || 0)),
      listenersDelta: Math.round((after.JSEventListeners || 0) - (before.JSEventListeners || 0)),
      topCpu: summarizeCpuProfile(profile, 8),
    };
  }

  // Deep CPU profile for top slow-mounting components
  const slowTargets = ['lr-rich-text-editor', 'lr-tree', 'lr-code-editor', 'lr-counter', 'lr-combobox', 'lr-agent-workspace'];
  const slowComponentProfiles = {};
  for (const tag of slowTargets) {
    if (!tags.includes(tag)) continue;
    await cdp.send('Profiler.start');
    const res = await page.evaluate(t => window.__LYRA_PROFILER__.mountSingleComponent(t), tag);
    const { profile } = await cdp.send('Profiler.stop');
    slowComponentProfiles[tag] = {
      ms: res.ms,
      topCpu: summarizeCpuProfile(profile, 8),
    };
  }

  // Mount all 333 components on a fresh page so heap/DOM is clean
  const allPage = await context.newPage();
  const allPageErrors = [];
  allPage.on('pageerror', err => allPageErrors.push(String(err)));
  const allCdp = await context.newCDPSession(allPage);
  await allCdp.send('Performance.enable');
  await allPage.goto(url, { waitUntil: 'networkidle' });
  const beforeAll = metricsMap((await allCdp.send('Performance.getMetrics')).metrics);
  const allRes = await allPage.evaluate(t => window.__LYRA_PROFILER__.mountAllComponents(t), tags);
  const afterAll = metricsMap((await allCdp.send('Performance.getMetrics')).metrics);

  const report = {
    label,
    timestamp: new Date().toISOString(),
    bootMs,
    benchmarks,
    slowComponentProfiles,
    allComponents: {
      ...allRes,
      layoutDelta: Math.round((afterAll.LayoutCount || 0) - (beforeAll.LayoutCount || 0)),
      recalcStyleDelta: Math.round((afterAll.RecalcStyleCount || 0) - (beforeAll.RecalcStyleCount || 0)),
      heapUsedMB: Number(((afterAll.JSHeapUsedSize || 0) / (1024 * 1024)).toFixed(2)),
      pageErrors: allPageErrors,
    },
    pageErrors,
    consoleErrors,
  };

  fs.mkdirSync(path.join(rootDir, 'results'), { recursive: true });
  const outPath = path.join(rootDir, 'results', `${label}.json`);
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

  console.log(`\n=== Lyra UI Browser Profile (${label}) — boot ${bootMs} ms ===`);
  for (const [name, b] of Object.entries(benchmarks)) {
    console.log(
      `  ${name.padEnd(34)} ${String(b.ms).padStart(7)} ms | script ${String(b.scriptMs).padStart(6)} ms | style ${String(b.recalcStyleDelta).padStart(4)} (${b.recalcStyleMs} ms) | layout ${String(b.layoutDelta).padStart(4)} (${b.layoutMs} ms) | heap ${b.heapUsedMB} MB`
    );
    if (b.topCpu.length > 0) {
      const top3 = b.topCpu.slice(0, 3).map(f => `${f.frame} (${f.selfMs}ms)`).join(' ; ');
      console.log(`      top CPU: ${top3}`);
    }
  }
  console.log(
    `\n  All ${allRes.total} components: mounted=${allRes.mounted}, errors=${allRes.errors.length}, pageErrors=${allPageErrors.length}, sum=${allRes.totalMs} ms, style=${report.allComponents.recalcStyleDelta}, layout=${report.allComponents.layoutDelta}, heap=${report.allComponents.heapUsedMB} MB`
  );
  console.log('  Slowest 10 components to mount+first-render:');
  for (const s of allRes.slowest20.slice(0, 10)) {
    console.log(`    ${s.tag.padEnd(32)} ${s.ms} ms`);
  }
  console.log(`\nSaved full profile -> ${outPath}`);
} finally {
  await browser.close();
  await server.close();
}
