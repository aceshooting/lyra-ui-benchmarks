import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { startHarnessServer } from './server.mjs';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const repoDir = path.resolve(rootDir, '../lyra-ui');
const requireFromRepo = createRequire(path.join(repoDir, 'package.json'));
const pw = await import(requireFromRepo.resolve('playwright'));
const chromium = pw.chromium ?? pw.default?.chromium;

const labelIdx = process.argv.indexOf('--label');
const label = labelIdx >= 0 && process.argv[labelIdx + 1] ? process.argv[labelIdx + 1] : 'ecosystem';

const { server, url, tags } = await startHarnessServer(0);
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

try {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', err => pageErrors.push(String(err)));
  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(`${url}/ecosystem.html`, { waitUntil: 'networkidle' });

  const results = {};

  console.log(`\n=== Lyra Full-Ecosystem Audit (${label}) — ${tags.length} lyra-ui components + 5 companions ===`);

  // 1. Narrow 320px Light + Dark + RTL + Forced-Colors component sweep
  results.responsiveLight320 = await page.evaluate(
    t => window.__LYRA_ECOSYSTEM__.ECOSYSTEM_SUITES.auditAllComponentsResponsive({ tags: t, dark: false, rtl: false, widthPx: 320 }),
    tags,
  );
  console.log(`  [lyra-ui 320px Light]   ${results.responsiveLight320.totalMs} ms | errors=${results.responsiveLight320.errors.length} | overflows=${results.responsiveLight320.overflowCount}`);

  results.responsiveDarkRtl320 = await page.evaluate(
    t => window.__LYRA_ECOSYSTEM__.ECOSYSTEM_SUITES.auditAllComponentsResponsive({ tags: t, dark: true, rtl: true, widthPx: 320 }),
    tags,
  );
  console.log(`  [lyra-ui 320px DarkRTL] ${results.responsiveDarkRtl320.totalMs} ms | errors=${results.responsiveDarkRtl320.errors.length} | overflows=${results.responsiveDarkRtl320.overflowCount}`);

  await page.emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce' });
  results.forcedColorsReducedMotion = await page.evaluate(
    t => window.__LYRA_ECOSYSTEM__.ECOSYSTEM_SUITES.auditAllComponentsResponsive({ tags: t, dark: false, rtl: false, widthPx: 400 }),
    tags,
  );
  await page.emulateMedia({ forcedColors: 'none', reducedMotion: 'no-preference' });
  console.log(`  [lyra-ui ForcedColors]  ${results.forcedColorsReducedMotion.totalMs} ms | errors=${results.forcedColorsReducedMotion.errors.length}`);

  // 2. Companion packages
  for (const [key, fn] of [
    ['lyraMap', 'stressLyraMap'],
    ['lyra3d', 'stressLyra3d'],
    ['lyraGen', 'stressLyraGen'],
    ['lyraDocs', 'stressLyraDocs'],
    ['lyraLive', 'stressLyraLive'],
  ]) {
    try {
      results[key] = await page.evaluate(f => window.__LYRA_ECOSYSTEM__.ECOSYSTEM_SUITES[f](), fn);
      console.log(`  [${key.padEnd(20)}] ${results[key].ms} ms |`, JSON.stringify(results[key]));
    } catch (err) {
      results[key] = { error: String(err?.message ?? err) };
      console.log(`  [${key.padEnd(20)}] ERROR:`, results[key].error);
    }
  }

  // 3. Strict CSP audit (style-src 'self', zero 'unsafe-inline') across ALL lyra-ui components
  const cspPage = await context.newPage();
  const cspErrors = [];
  cspPage.on('pageerror', err => cspErrors.push(String(err)));
  await cspPage.goto(`${url}/csp.html`, { waitUntil: 'networkidle' });
  results.strictCspAudit = await cspPage.evaluate(t => window.__LYRA_CSP_AUDIT__.run(t), tags);
  results.strictCspAudit.pageErrors = cspErrors;
  console.log(
    `  [strictCspAudit      ] violations=${results.strictCspAudit.totalViolations} | offendingTags=${results.strictCspAudit.offendingTags.length} | pageErrors=${cspErrors.length}`,
  );
  await cspPage.close();

  const report = {
    label,
    timestamp: new Date().toISOString(),
    tagCount: tags.length,
    results,
    pageErrors,
    consoleErrors,
  };
  fs.mkdirSync(path.join(rootDir, 'results'), { recursive: true });
  const outPath = path.join(rootDir, 'results', `${label}.json`);
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(`\nSaved ecosystem audit -> ${outPath} (pageErrors=${pageErrors.length}, consoleErrors=${consoleErrors.length})`);
} finally {
  await browser.close();
  await server.close();
}
