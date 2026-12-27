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

function getArg(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const label = getArg('--label', 'extreme');
const suiteFilter = getArg('--suite', 'all');
const timeoutMs = Number(getArg('--timeout-ms', '90000')) || 90000;
const soakCycles = Number(getArg('--soak-cycles', '10')) || 10;

const MB = 1024 * 1024;
const KB = 1024;

function metricsMap(list) {
  const m = Object.create(null);
  for (const item of list) m[item.name] = item.value;
  return m;
}

function round(v, digits = 2) {
  const f = 10 ** digits;
  return Math.round((Number(v) || 0) * f) / f;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function collectGc(cdp, passes = 2) {
  for (let i = 0; i < passes; i++) {
    await cdp.send('HeapProfiler.collectGarbage');
    if (i + 1 < passes) await sleep(35);
  }
}

async function getMetrics(cdp) {
  const res = await cdp.send('Performance.getMetrics');
  return metricsMap(res.metrics);
}

function withTimeout(promise, ms, labelText) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timeout after ${ms}ms in ${labelText}`)), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

/** Totals per function: `selfMs` in its own code, `totalMs` including callees (recursion counted once). */
function summarizeProfile(profile, limit = 45) {
  const byId = new Map(profile.nodes.map(node => [node.id, node]));
  const self = new Map();
  profile.samples.forEach((id, index) => self.set(id, (self.get(id) ?? 0) + profile.timeDeltas[index] / 1000));
  const rows = new Map();
  const rowFor = ({ functionName, url, lineNumber }) => {
    const key = `${functionName || '(anonymous)'} ${url.split('?')[0].split('/').slice(-2).join('/')}:${lineNumber + 1}`;
    if (!rows.has(key)) rows.set(key, { fn: key, selfMs: 0, totalMs: 0 });
    return rows.get(key);
  };
  const visit = (id, open) => {
    const node = byId.get(id);
    const row = rowFor(node.callFrame);
    const nested = open.has(row);
    if (!nested) open.add(row);
    let total = self.get(id) ?? 0;
    row.selfMs += total;
    for (const child of node.children ?? []) total += visit(child, open);
    if (!nested) {
      row.totalMs += total;
      open.delete(row);
    }
    return total;
  };
  visit(profile.nodes[0].id, new Set());
  const top = key =>
    [...rows.values()]
      .sort((a, b) => b[key] - a[key])
      .slice(0, limit)
      .map(row => ({ fn: row.fn, selfMs: round(row.selfMs, 1), totalMs: round(row.totalMs, 1) }));
  return { bySelf: top('selfMs'), byTotal: top('totalMs') };
}

const profiling = process.argv.includes('--profile');

async function runStressScenario(context, baseUrl, meta) {
  const page = await context.newPage();
  const errors = [];
  const warnings = [];
  page.on('pageerror', err => errors.push(`pageerror: ${String(err?.message ?? err)}`));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    else if (msg.type() === 'warning' && warnings.length < 30) warnings.push(msg.text());
  });

  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('HeapProfiler.enable');

  let pollTimer = null;
  try {
    await page.goto(`${baseUrl}/extreme.html`, { waitUntil: 'load' });
    await collectGc(cdp, 2);
    const mPreImport = await getMetrics(cdp);

    // Phase 1: Cold dynamic module import
    const imp = await withTimeout(
      page.evaluate(id => window.__LYRA_EXTREME__.importScenarioModules(id), meta.id),
      timeoutMs,
      `${meta.id}:import`,
    );
    await collectGc(cdp, 2);
    const mBefore = await getMetrics(cdp);

    const heapPreImportMb = round((mPreImport.JSHeapUsedSize || 0) / MB);
    const heapBeforeMb = round((mBefore.JSHeapUsedSize || 0) / MB);
    const moduleHeapMb = round(((mBefore.JSHeapUsedSize || 0) - (mPreImport.JSHeapUsedSize || 0)) / MB);
    const nodesBefore = Math.round(mBefore.Nodes || 0);
    const listenersBefore = Math.round(mBefore.JSEventListeners || 0);

    let peakHeapBytes = mBefore.JSHeapUsedSize || 0;
    let peakNodes = nodesBefore;
    let peakListeners = listenersBefore;

    const recordPeak = m => {
      if ((m.JSHeapUsedSize || 0) > peakHeapBytes) peakHeapBytes = m.JSHeapUsedSize;
      if ((m.Nodes || 0) > peakNodes) peakNodes = Math.round(m.Nodes);
      if ((m.JSEventListeners || 0) > peakListeners) peakListeners = Math.round(m.JSEventListeners);
    };

    if (profiling) {
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 500 });
      await cdp.send('Profiler.start');
    }
    const takeProfile = async restart => {
      if (!profiling) return undefined;
      const { profile } = await cdp.send('Profiler.stop');
      if (restart) await cdp.send('Profiler.start');
      return summarizeProfile(profile);
    };

    // Phase 2: First mount + settle
    const mountRes = await withTimeout(
      page.evaluate(id => window.__LYRA_EXTREME__.mountScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:mount`,
    );
    const mAfterMount = await getMetrics(cdp);
    recordPeak(mAfterMount);
    const mountProfile = await takeProfile(true);

    // Phase 3: Extreme stress workload with periodic peak-RAM/DOM sampling
    let polling = false;
    pollTimer = setInterval(async () => {
      if (polling) return;
      polling = true;
      try {
        const snap = await getMetrics(cdp);
        recordPeak(snap);
      } catch {
        // Page closed or detached
      } finally {
        polling = false;
      }
    }, 200);

    const stressRes = await withTimeout(
      page.evaluate(id => window.__LYRA_EXTREME__.stressScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:stress`,
    );
    clearInterval(pollTimer);
    pollTimer = null;

    const mAfterStress = await getMetrics(cdp);
    recordPeak(mAfterStress);
    const stressProfile = await takeProfile(false);
    const phase = (from, to) => ({
      taskMs: round(((to.TaskDuration || 0) - (from.TaskDuration || 0)) * 1000),
      layoutMs: round(((to.LayoutDuration || 0) - (from.LayoutDuration || 0)) * 1000),
      styleMs: round(((to.RecalcStyleDuration || 0) - (from.RecalcStyleDuration || 0)) * 1000),
      nodes: Math.round(to.Nodes || 0),
    });

    // Phase 4: Unmount + GC leak check (Cycle 1 — includes one-time template/module caches)
    await withTimeout(
      page.evaluate(id => window.__LYRA_EXTREME__.teardownScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:teardown`,
    );
    await collectGc(cdp, 2);
    let mAfterGc = await getMetrics(cdp);
    if ((mAfterGc.JSHeapUsedSize || 0) - (mBefore.JSHeapUsedSize || 0) > 256 * KB) {
      await sleep(60);
      await collectGc(cdp, 2);
      mAfterGc = await getMetrics(cdp);
    }

    // Phase 5: Repeat clean mount + unmount + GC (Cycle 2 — isolates true per-lifecycle GC leaks
    // from one-time Lit <template> caches and lazy sub-component/peer imports)
    await withTimeout(
      page.evaluate(id => window.__LYRA_EXTREME__.mountScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:cycle2-mount`,
    );
    await withTimeout(
      page.evaluate(id => window.__LYRA_EXTREME__.teardownScenario(id), meta.id),
      timeoutMs,
      `${meta.id}:cycle2-teardown`,
    );
    await collectGc(cdp, 2);
    let mAfterCycle2Gc = await getMetrics(cdp);
    if ((mAfterCycle2Gc.JSHeapUsedSize || 0) - (mAfterGc.JSHeapUsedSize || 0) > 256 * KB) {
      await sleep(60);
      await collectGc(cdp, 2);
      mAfterCycle2Gc = await getMetrics(cdp);
    }

    const heapPeakMb = round(peakHeapBytes / MB);
    const heapAfterGcMb = round((mAfterGc.JSHeapUsedSize || 0) / MB);
    const firstCycleRetainedMb = round(((mAfterGc.JSHeapUsedSize || 0) - (mBefore.JSHeapUsedSize || 0)) / MB, 3);
    const firstCycleNodesDelta = Math.round(mAfterGc.Nodes || 0) - nodesBefore;
    const firstCycleListenersDelta = Math.round(mAfterGc.JSEventListeners || 0) - listenersBefore;

    const heapAfterCycle2GcMb = round((mAfterCycle2Gc.JSHeapUsedSize || 0) / MB);
    const retainedMb = round(((mAfterCycle2Gc.JSHeapUsedSize || 0) - (mAfterGc.JSHeapUsedSize || 0)) / MB, 3);
    const nodesAfterGc = Math.round(mAfterCycle2Gc.Nodes || 0);
    const listenersAfterGc = Math.round(mAfterCycle2Gc.JSEventListeners || 0);
    const nodesRetained = nodesAfterGc - Math.round(mAfterGc.Nodes || 0);
    const listenersRetained = listenersAfterGc - Math.round(mAfterGc.JSEventListeners || 0);

    const taskDurationMs = round(((mAfterStress.TaskDuration || 0) - (mBefore.TaskDuration || 0)) * 1000);
    const scriptDurationMs = round(((mAfterStress.ScriptDuration || 0) - (mBefore.ScriptDuration || 0)) * 1000);
    const layoutCount = Math.round((mAfterStress.LayoutCount || 0) - (mBefore.LayoutCount || 0));
    const layoutDurationMs = round(((mAfterStress.LayoutDuration || 0) - (mBefore.LayoutDuration || 0)) * 1000);
    const recalcStyleCount = Math.round((mAfterStress.RecalcStyleCount || 0) - (mBefore.RecalcStyleCount || 0));
    const recalcStyleDurationMs = round(((mAfterStress.RecalcStyleDuration || 0) - (mBefore.RecalcStyleDuration || 0)) * 1000);

    const leakFlagged =
      retainedMb > 0.25 ||
      nodesRetained > 5 ||
      listenersRetained > 3 ||
      firstCycleRetainedMb > 5.0;

    return {
      id: meta.id,
      suite: meta.suite,
      label: meta.label,
      timedOut: false,
      importMs: imp.importMs,
      mountMs: mountRes.mountMs,
      stressMs: stressRes.stressMs,
      totalMs: round(imp.importMs + mountRes.mountMs + stressRes.stressMs),
      taskDurationMs,
      phases: { mount: phase(mBefore, mAfterMount), stress: phase(mAfterMount, mAfterStress) },
      profile: profiling ? { mount: mountProfile, stress: stressProfile } : undefined,
      scriptDurationMs,
      layoutCount,
      layoutDurationMs,
      recalcStyleCount,
      recalcStyleDurationMs,
      frames: stressRes.frames,
      nodesBefore,
      nodesPeak: peakNodes,
      nodesAfterGc,
      nodesRetained,
      firstCycleNodesDelta,
      listenersBefore,
      listenersPeak: peakListeners,
      listenersAfterGc,
      listenersRetained,
      firstCycleListenersDelta,
      heapPreImportMb,
      moduleHeapMb,
      heapBeforeMb,
      heapPeakMb,
      peakInstanceMb: round((peakHeapBytes - (mBefore.JSHeapUsedSize || 0)) / MB),
      heapAfterGcMb,
      heapAfterCycle2GcMb,
      firstCycleRetainedMb,
      retainedMb,
      leakFlagged,
      mountMeta: mountRes.meta ?? {},
      stressDetails: stressRes.details ?? {},
      errors,
      warningsCount: warnings.length,
      warningsSample: warnings.slice(0, 5),
    };
  } catch (err) {
    if (pollTimer) clearInterval(pollTimer);
    return {
      id: meta.id,
      suite: meta.suite,
      label: meta.label,
      timedOut: String(err?.message ?? err).includes('Timeout'),
      fatalError: String(err?.message ?? err),
      errors,
      warningsCount: warnings.length,
    };
  } finally {
    if (pollTimer) clearInterval(pollTimer);
    await cdp.detach().catch(() => {});
    await page.close().catch(() => {});
  }
}

async function runAllComponentsSweepAndSoak(context, baseUrl) {
  console.log('\n[Suite 4] Running All-Components Mount Sweep...');
  const sweepPage = await context.newPage();
  const sweepPageErrors = [];
  sweepPage.on('pageerror', err => sweepPageErrors.push(String(err?.message ?? err)));
  const sweepCdp = await context.newCDPSession(sweepPage);
  await sweepCdp.send('Performance.enable');
  await sweepCdp.send('HeapProfiler.enable');

  let allImportMs = 0;
  let allTags = [];
  const mountRows = [];

  try {
    await sweepPage.goto(`${baseUrl}/extreme.html`, { waitUntil: 'load' });
    const imported = await sweepPage.evaluate(() => window.__LYRA_EXTREME__.importAllRegistered());
    allImportMs = imported.importMs;
    allTags = imported.tags;
    await sweepPage.evaluate(() => window.__LYRA_EXTREME__.warmupBase());
    await collectGc(sweepCdp, 2);

    console.log(`  Registered ${allTags.length} unique lr-* components in ${allImportMs} ms. Sweeping mounts...`);
    for (let i = 0; i < allTags.length; i++) {
      const tag = allTags[i];
      await collectGc(sweepCdp, 1);
      const before = await getMetrics(sweepCdp);
      const res = await withTimeout(
        sweepPage.evaluate(t => window.__LYRA_EXTREME__.mountSingleForSweep(t), tag),
        15000,
        `sweep:${tag}`,
      ).catch(err => ({ tag, mountMs: 15000, error: String(err?.message ?? err) }));
      const after = await getMetrics(sweepCdp);
      await sweepPage.evaluate(() => window.__LYRA_EXTREME__.clearStageSettled()).catch(() => {});

      mountRows.push({
        tag,
        mountMs: res.mountMs,
        layoutCount: Math.round((after.LayoutCount || 0) - (before.LayoutCount || 0)),
        layoutDurationMs: round(((after.LayoutDuration || 0) - (before.LayoutDuration || 0)) * 1000),
        recalcStyleCount: Math.round((after.RecalcStyleCount || 0) - (before.RecalcStyleCount || 0)),
        scriptDurationMs: round(((after.ScriptDuration || 0) - (before.ScriptDuration || 0)) * 1000),
        taskDurationMs: round(((after.TaskDuration || 0) - (before.TaskDuration || 0)) * 1000),
        heapDeltaKb: round(((after.JSHeapUsedSize || 0) - (before.JSHeapUsedSize || 0)) / KB, 1),
        nodesDelta: Math.round((after.Nodes || 0) - (before.Nodes || 0)),
        listenersDelta: Math.round((after.JSEventListeners || 0) - (before.JSEventListeners || 0)),
        error: res.error,
      });
    }
  } finally {
    await sweepCdp.detach().catch(() => {});
    await sweepPage.close().catch(() => {});
  }

  console.log(`\n[Suite 4] Running ${soakCycles}-Cycle Mount -> Update -> Unmount -> GC Leak Soak across ${allTags.length} components...`);
  const soakPage = await context.newPage();
  const soakPageErrors = [];
  soakPage.on('pageerror', err => soakPageErrors.push(String(err?.message ?? err)));
  const soakCdp = await context.newCDPSession(soakPage);
  await soakCdp.send('Performance.enable');
  await soakCdp.send('HeapProfiler.enable');

  const soakRows = [];
  try {
    await soakPage.goto(`${baseUrl}/extreme.html`, { waitUntil: 'load' });
    await soakPage.evaluate(() => window.__LYRA_EXTREME__.importAllRegistered());
    await soakPage.evaluate(() => window.__LYRA_EXTREME__.warmupBase());
    await collectGc(soakCdp, 2);

    for (let i = 0; i < allTags.length; i++) {
      const tag = allTags[i];
      // Warmup 1 lifecycle so lazy sub-component registrations & static caches are already loaded
      const warm = await withTimeout(
        soakPage.evaluate(t => window.__LYRA_EXTREME__.soakWarmupOne(t), tag),
        15000,
        `soak-warm:${tag}`,
      ).catch(err => ({ error: String(err?.message ?? err) }));
      await collectGc(soakCdp, 1);
      const before = await getMetrics(soakCdp);

      const res = await withTimeout(
        soakPage.evaluate(([t, c]) => window.__LYRA_EXTREME__.soakCycles(t, c), [tag, soakCycles]),
        30000,
        `soak:${tag}`,
      ).catch(err => ({ ms: 30000, error: String(err?.message ?? err) }));

      await collectGc(soakCdp, 1);
      let after = await getMetrics(soakCdp);

      let retainedKb = round(((after.JSHeapUsedSize || 0) - (before.JSHeapUsedSize || 0)) / KB, 1);
      let nodesLeaked = Math.round((after.Nodes || 0) - (before.Nodes || 0));
      let listenersLeaked = Math.round((after.JSEventListeners || 0) - (before.JSEventListeners || 0));

      // Verify elevated readings with an extra GC pass to avoid weak-ref / deferred microtask false positives
      if (retainedKb > 256 || nodesLeaked > 2 || listenersLeaked > 1) {
        await sleep(50);
        await collectGc(soakCdp, 2);
        after = await getMetrics(soakCdp);
        retainedKb = round(((after.JSHeapUsedSize || 0) - (before.JSHeapUsedSize || 0)) / KB, 1);
        nodesLeaked = Math.round((after.Nodes || 0) - (before.Nodes || 0));
        listenersLeaked = Math.round((after.JSEventListeners || 0) - (before.JSEventListeners || 0));
      }

      const flagged = retainedKb > 512 || nodesLeaked > 5 || listenersLeaked > 3;
      soakRows.push({
        tag,
        cycles: soakCycles,
        ms: res.ms,
        retainedKb,
        nodesLeaked,
        listenersLeaked,
        flagged,
        error: warm.error || res.error || null,
      });
    }
  } finally {
    await soakCdp.detach().catch(() => {});
    await soakPage.close().catch(() => {});
  }

  const top25SlowestMount = [...mountRows].sort((a, b) => b.mountMs - a.mountMs).slice(0, 25);
  const top25HighestLayoutCount = [...mountRows]
    .sort((a, b) => b.layoutCount - a.layoutCount || b.layoutDurationMs - a.layoutDurationMs)
    .slice(0, 25);
  const top25HighestHeapDelta = [...mountRows].sort((a, b) => b.heapDeltaKb - a.heapDeltaKb).slice(0, 25);

  const leakSuspects = soakRows
    .filter(r => r.flagged)
    .sort((a, b) => b.retainedKb - a.retainedKb || b.nodesLeaked - a.nodesLeaked || b.listenersLeaked - a.listenersLeaked);
  const top25SoakRetained = [...soakRows].sort((a, b) => b.retainedKb - a.retainedKb).slice(0, 25);

  return {
    totalComponents: allTags.length,
    allRegisteredImportMs: allImportMs,
    mountErrors: mountRows.filter(r => r.error),
    soakErrors: soakRows.filter(r => r.error),
    sweepPageErrors,
    soakPageErrors,
    top25SlowestMount,
    top25HighestLayoutCount,
    top25HighestHeapDelta,
    soakCycles,
    leakSuspectsCount: leakSuspects.length,
    leakSuspects,
    top25SoakRetained,
    allMountRows: mountRows,
    allSoakRows: soakRows,
  };
}

function printTopBottlenecks(scenarios, sweep) {
  const ok = scenarios.filter(s => !s.fatalError);
  const failed = scenarios.filter(s => s.fatalError);

  console.log(`\n================================================================================`);
  console.log(`  LYRA UI EXTREME STRESS REPORT (${label}) — ${ok.length}/${scenarios.length} scenarios passed`);
  console.log(`================================================================================`);

  if (failed.length > 0) {
    console.log('\n[FAILED / TIMED OUT SCENARIOS]');
    for (const f of failed) {
      console.log(`  ${f.id.padEnd(36)} ${f.timedOut ? 'TIMEOUT' : 'ERROR'}: ${f.fatalError}`);
    }
  }

  const printTable = (title, rows, cols) => {
    console.log(`\n${title}`);
    const header = cols.map(c => (c.align === 'right' ? c.title.padStart(c.w) : c.title.padEnd(c.w))).join('  ');
    console.log(`  ${header}`);
    console.log(`  ${'-'.repeat(header.length)}`);
    for (const r of rows) {
      const line = cols
        .map(c => {
          const val = String(c.get(r));
          return c.align === 'right' ? val.padStart(c.w) : val.padEnd(c.w);
        })
        .join('  ');
      console.log(`  ${line}`);
    }
  };

  if (ok.length > 0) {
    printTable(
      '1) TOP CPU BOTTLENECKS (sorted by ScriptDuration / TaskDuration):',
      [...ok].sort((a, b) => b.taskDurationMs - a.taskDurationMs).slice(0, 15),
      [
        { title: 'Scenario', w: 36, get: r => r.id },
        { title: 'Task ms', w: 9, align: 'right', get: r => r.taskDurationMs.toFixed(1) },
        { title: 'Script ms', w: 9, align: 'right', get: r => r.scriptDurationMs.toFixed(1) },
        { title: 'Stress ms', w: 9, align: 'right', get: r => r.stressMs.toFixed(1) },
        { title: 'p95 frm', w: 8, align: 'right', get: r => `${r.frames?.p95Ms ?? 0}ms` },
        { title: 'max frm', w: 8, align: 'right', get: r => `${r.frames?.maxFrameMs ?? 0}ms` },
      ],
    );

    printTable(
      '2) TOP LAYOUT THRASH BOTTLENECKS (sorted by LayoutDuration / LayoutCount):',
      [...ok].sort((a, b) => b.layoutDurationMs - a.layoutDurationMs || b.layoutCount - a.layoutCount).slice(0, 15),
      [
        { title: 'Scenario', w: 36, get: r => r.id },
        { title: 'Layouts', w: 8, align: 'right', get: r => r.layoutCount },
        { title: 'Lay ms', w: 9, align: 'right', get: r => r.layoutDurationMs.toFixed(1) },
        { title: 'Recalcs', w: 8, align: 'right', get: r => r.recalcStyleCount },
        { title: 'Rec ms', w: 9, align: 'right', get: r => r.recalcStyleDurationMs.toFixed(1) },
        { title: 'PeakNodes', w: 9, align: 'right', get: r => r.nodesPeak },
      ],
    );

    printTable(
      '3) TOP PEAK RAM BOTTLENECKS (sorted by Peak JS Heap):',
      [...ok].sort((a, b) => b.heapPeakMb - a.heapPeakMb).slice(0, 15),
      [
        { title: 'Scenario', w: 36, get: r => r.id },
        { title: 'Peak MB', w: 8, align: 'right', get: r => r.heapPeakMb.toFixed(1) },
        { title: 'Inst+ MB', w: 8, align: 'right', get: r => r.peakInstanceMb.toFixed(1) },
        { title: 'Mod MB', w: 7, align: 'right', get: r => r.moduleHeapMb.toFixed(2) },
        { title: 'AfterGC', w: 8, align: 'right', get: r => r.heapAfterGcMb.toFixed(1) },
        { title: 'RetainMB', w: 8, align: 'right', get: r => r.retainedMb.toFixed(3) },
      ],
    );

    printTable(
      '4) TOP RETAINED RAM / LEAKS AFTER UNMOUNT + GC (Cycle 2 true leak Δ + Cycle 1 static/cache Δ):',
      [...ok]
        .sort(
          (a, b) =>
            b.retainedMb - a.retainedMb ||
            b.firstCycleRetainedMb - a.firstCycleRetainedMb ||
            b.nodesRetained - a.nodesRetained,
        )
        .slice(0, 15),
      [
        { title: 'Scenario', w: 36, get: r => r.id },
        { title: 'Cyc2Δ MB', w: 9, align: 'right', get: r => r.retainedMb.toFixed(3) },
        { title: 'Cyc1Δ MB', w: 9, align: 'right', get: r => (r.firstCycleRetainedMb ?? 0).toFixed(3) },
        { title: 'NodesΔ', w: 7, align: 'right', get: r => r.nodesRetained },
        { title: 'ListnΔ', w: 7, align: 'right', get: r => r.listenersRetained },
        { title: 'Flag', w: 6, align: 'right', get: r => (r.leakFlagged ? 'LEAK!' : 'ok') },
        { title: 'Errors', w: 6, align: 'right', get: r => r.errors.length },
      ],
    );

    printTable(
      '5) TOP COLD LOADING & FIRST-MOUNT BOTTLENECKS (sorted by importMs + mountMs):',
      [...ok].sort((a, b) => b.importMs + b.mountMs - (a.importMs + a.mountMs)).slice(0, 15),
      [
        { title: 'Scenario', w: 36, get: r => r.id },
        { title: 'Import ms', w: 9, align: 'right', get: r => r.importMs.toFixed(1) },
        { title: 'Mount ms', w: 9, align: 'right', get: r => r.mountMs.toFixed(1) },
        { title: 'ColdSum', w: 9, align: 'right', get: r => (r.importMs + r.mountMs).toFixed(1) },
        { title: 'Mod MB', w: 7, align: 'right', get: r => r.moduleHeapMb.toFixed(2) },
      ],
    );
  }

  if (sweep) {
    console.log(
      `\n6) ALL-COMPONENTS SWEEP (${sweep.totalComponents} tags, bulk import ${sweep.allRegisteredImportMs} ms, mountErrors=${sweep.mountErrors.length}, soakErrors=${sweep.soakErrors.length}, leakSuspects=${sweep.leakSuspectsCount}):`,
    );
    printTable('   Top 15 Slowest Mounts:', sweep.top25SlowestMount.slice(0, 15), [
      { title: 'Component', w: 32, get: r => r.tag },
      { title: 'Mount ms', w: 9, align: 'right', get: r => r.mountMs.toFixed(1) },
      { title: 'Script ms', w: 9, align: 'right', get: r => r.scriptDurationMs.toFixed(1) },
      { title: 'Layouts', w: 8, align: 'right', get: r => r.layoutCount },
      { title: 'HeapΔ KB', w: 9, align: 'right', get: r => r.heapDeltaKb.toFixed(1) },
      { title: 'NodesΔ', w: 7, align: 'right', get: r => r.nodesDelta },
    ]);

    printTable('   Top 15 Highest LayoutCount on First Mount:', sweep.top25HighestLayoutCount.slice(0, 15), [
      { title: 'Component', w: 32, get: r => r.tag },
      { title: 'Layouts', w: 8, align: 'right', get: r => r.layoutCount },
      { title: 'Lay ms', w: 8, align: 'right', get: r => r.layoutDurationMs.toFixed(2) },
      { title: 'Recalcs', w: 8, align: 'right', get: r => r.recalcStyleCount },
      { title: 'Mount ms', w: 9, align: 'right', get: r => r.mountMs.toFixed(1) },
    ]);

    printTable('   Top 15 Highest Heap Delta on First Mount:', sweep.top25HighestHeapDelta.slice(0, 15), [
      { title: 'Component', w: 32, get: r => r.tag },
      { title: 'HeapΔ KB', w: 9, align: 'right', get: r => r.heapDeltaKb.toFixed(1) },
      { title: 'NodesΔ', w: 7, align: 'right', get: r => r.nodesDelta },
      { title: 'ListnΔ', w: 7, align: 'right', get: r => r.listenersDelta },
      { title: 'Mount ms', w: 9, align: 'right', get: r => r.mountMs.toFixed(1) },
    ]);

    if (sweep.leakSuspects.length > 0) {
      printTable(
        `   FLAGGED LEAK SUSPECTS (${sweep.soakCycles}-cycle soak: >512 KiB or >5 DOM nodes or >3 listeners):`,
        sweep.leakSuspects.slice(0, 25),
        [
          { title: 'Component', w: 32, get: r => r.tag },
          { title: 'Retain KB', w: 10, align: 'right', get: r => r.retainedKb.toFixed(1) },
          { title: 'NodesΔ', w: 7, align: 'right', get: r => r.nodesLeaked },
          { title: 'ListnΔ', w: 7, align: 'right', get: r => r.listenersLeaked },
          { title: 'Soak ms', w: 8, align: 'right', get: r => r.ms.toFixed(1) },
        ],
      );
    } else {
      console.log(
        `\n   [OK] Zero components exceeded leak thresholds (>512 KiB / >5 DOM nodes / >3 listeners) over ${sweep.soakCycles} cycles!`,
      );
      printTable('   Top 10 Highest Retained KB (all under threshold):', sweep.top25SoakRetained.slice(0, 10), [
        { title: 'Component', w: 32, get: r => r.tag },
        { title: 'Retain KB', w: 10, align: 'right', get: r => r.retainedKb.toFixed(1) },
        { title: 'NodesΔ', w: 7, align: 'right', get: r => r.nodesLeaked },
        { title: 'ListnΔ', w: 7, align: 'right', get: r => r.listenersLeaked },
      ]);
    }
  }
}

const { server, url } = await startHarnessServer(0);
const browser = await chromium.launch({
  headless: true,
  ...(process.argv.includes('--gpu')
    ? { channel: 'chromium', args: ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] }
    : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }),
});

try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    ...(process.argv.includes('--reduced-motion') ? { reducedMotion: 'reduce' } : {}),
  });

  // Discover scenario metadata from extreme.html AND pre-warm Vite's npm dep optimizer once
  // on a throwaway page so Vite never triggers a mid-benchmark HMR full-reload during Suite 4
  // or pollutes browser timing with dev-server dep pre-bundling.
  const probePage = await context.newPage();
  await probePage.goto(`${url}/extreme.html`, { waitUntil: 'load' });
  const allScenarios = await probePage.evaluate(() => window.__LYRA_EXTREME__.listScenarios());
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      await probePage.evaluate(() => window.__LYRA_EXTREME__.importAllRegistered());
      break;
    } catch (err) {
      if (attempt === 4) throw err;
      await probePage.waitForLoadState('load').catch(() => {});
      await sleep(300);
    }
  }
  await probePage.close();

  const selectedScenarios =
    suiteFilter === 'all'
      ? allScenarios
      : suiteFilter === 'sweep'
        ? []
        : allScenarios.filter(s => suiteFilter.split(',').some(part => s.suite === part || s.id === part));

  const scenarioResults = [];
  for (const meta of selectedScenarios) {
    process.stdout.write(`  Running ${meta.id.padEnd(36)} ... `);
    const res = await runStressScenario(context, url, meta);
    scenarioResults.push(res);
    if (res.fatalError) {
      console.log(`FAILED (${res.fatalError})`);
    } else {
      const leakTag = res.leakFlagged ? ' [LEAK!]' : '';
      const errTag = res.errors.length ? ` [err:${res.errors.length}]` : '';
      console.log(
        `imp=${res.importMs}ms mnt=${res.mountMs}ms str=${res.stressMs}ms | ` +
          `task=${res.taskDurationMs}ms lay=${res.layoutCount}(${res.layoutDurationMs}ms) | ` +
          `peak=${res.heapPeakMb}MB c2=${res.retainedMb}MB(c1=${res.firstCycleRetainedMb}MB) nodesΔ=${res.nodesRetained}${leakTag}${errTag}`,
      );
    }
  }

  let sweepReport = null;
  if (suiteFilter === 'all' || suiteFilter === 'sweep') {
    sweepReport = await runAllComponentsSweepAndSoak(context, url);
  }

  const report = {
    label,
    suiteFilter,
    timestamp: new Date().toISOString(),
    scenarios: scenarioResults,
    allComponentsSweep: sweepReport,
  };

  fs.mkdirSync(path.join(rootDir, 'results'), { recursive: true });
  const outPath = path.join(rootDir, 'results', `extreme-${label}.json`);
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));

  printTopBottlenecks(scenarioResults, sweepReport);
  console.log(`\nSaved full extreme stress report -> ${outPath}`);
} finally {
  await browser.close();
  await server.close();
}
