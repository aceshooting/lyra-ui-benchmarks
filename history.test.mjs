import assert from 'node:assert/strict';
import test from 'node:test';
import { changes, render, sameUpdates, spread, verdict } from './history.mjs';

test('spread is median, lowest and highest', () => {
  assert.deepEqual(spread([3, 1, 2]), [2, 1, 3]);
  assert.deepEqual(spread([4, 2]), [3, 2, 4]);
  assert.equal(spread([]), null);
});

test('a change needs 10%, the floor and separate ranges', () => {
  assert.equal(verdict('updateMs', [100, 95, 105], [130, 120, 140]), 'worse');
  assert.equal(verdict('updateMs', [130, 120, 140], [100, 95, 105]), 'better');
  assert.equal(verdict('updateMs', [100, 95, 125], [130, 120, 140]), null, 'overlapping runs');
  assert.equal(verdict('updateMs', [2, 2, 2], [4, 4, 4]), null, 'below the floor');
  assert.equal(verdict('updateMs', [1000, 999, 1001], [1050, 1049, 1051]), null, 'below 10%');
  assert.equal(verdict('updateMs', undefined, [130, 120, 140]), null, 'not measured before');
});

test('render lists changes between versions and never compares single sweeps', () => {
  const entry = (version, layouts, sweepRuns = 3) => ({ version, commit: 'a'.repeat(40), date: '2026-01-01', sweepRuns, confirmedLeaks: 0, components: { 'lr-x': { updateLayouts: [layouts, layouts, layouts] } } });
  const before = entry('38.9.0', 100), after = entry('38.10.0', 200);
  assert.deepEqual(changes(before, after).map(({ name, result }) => [name, result]), [['lr-x', 'worse']]);
  const text = render([after, before]);
  assert.match(text, /## 38\.9\.0 to 38\.10\.0/);
  assert.match(text, /\| `lr-x` \| Layouts, property changes \| 100 \| 200 \|/);
  assert.match(render([entry('1.0.0', 1, 1), entry('1.1.0', 9)]), /single components are not compared/);
});

test('update cost is compared only where both versions changed the same properties', () => {
  const entry = (version, layouts, properties) => ({ version, commit: 'a'.repeat(40), date: '2026-01-01', sweepRuns: 3, confirmedLeaks: 0, updatedProperties: { 'lr-x': properties }, components: { 'lr-x': { updateLayouts: [layouts, layouts, layouts], mountLayouts: [layouts, layouts, layouts] } } });
  const before = entry('1.0.0', 100, ['label']), after = entry('1.1.0', 200, ['label', 'added']);
  assert.equal(sameUpdates(before, after, 'lr-x'), false);
  assert.deepEqual(changes(before, after).map(({ metric }) => metric), ['mountLayouts']);
  assert.match(render([before, after]), /property changes of 1 components are not compared/);
  assert.equal(changes(before, entry('1.1.0', 200, ['label'])).length, 2);
});

test('versions are compared only within one machine', () => {
  const entry = (version, layouts, machine) => ({ version, ...(machine ? { machine } : {}), commit: 'a'.repeat(40), date: '2026-01-01', sweepRuns: 3, confirmedLeaks: 0, components: { 'lr-x': { updateLayouts: [layouts, layouts, layouts] } } });
  const text = render([entry('1.1.0', 300, 'B'), entry('1.2.0', 100, 'B'), entry('1.0.0', 100), entry('1.1.0', 100)]);
  assert.match(text, /\| Median component \| 1\.0\.0 \(A\) \| 1\.1\.0 \(A\) \| 1\.1\.0 \(B\) \| 1\.2\.0 \(B\) \|/);
  assert.match(text, /## 1\.1\.0 to 1\.2\.0 \(machine B\)/);
  assert.match(text, /\| `lr-x` \| Layouts, property changes \| 300 \| 100 \|/);
  assert.equal(text.match(/^## 1\./gm).length, 2, 'no comparison between the machines');
});

test('the initial download and the size with on-demand parts are compared separately', () => {
  const entry = (version, gzipKiB, initialGzipKiB) => ({ version, commit: 'a'.repeat(40), date: '2026-01-01', sweepRuns: 3, confirmedLeaks: 0, components: {}, gzipKiB: { 'lr-x': gzipKiB }, ...(initialGzipKiB ? { initialGzipKiB: { 'lr-x': initialGzipKiB } } : {}) });
  assert.deepEqual(changes(entry('1.0.0', 50, 40), entry('1.1.0', 60, 30)).map(({ metric, result }) => [metric, result]), [['initialGzipKiB', 'better'], ['gzipKiB', 'worse']]);
  assert.deepEqual(changes(entry('1.0.0', 50), entry('1.1.0', 60, 30)).map(({ metric }) => metric), ['gzipKiB'], 'not measured before');
});

test('update cost is not compared across methods or where the entry says so, and explanations are printed', () => {
  const entry = (version, layouts, extra = {}) => ({ version, commit: 'a'.repeat(40), date: '2026-01-01', sweepRuns: 3, confirmedLeaks: 0, components: { 'lr-x': { updateLayouts: [layouts, layouts, layouts], mountLayouts: [layouts, layouts, layouts] } }, ...extra });
  const before = entry('1.0.0', 100);
  const metrics = (after) => changes(before, after).map(({ metric }) => metric).sort();
  assert.deepEqual(metrics(entry('1.1.0', 200)), ['mountLayouts', 'updateLayouts']);
  assert.deepEqual(metrics(entry('1.1.0', 200, { updateMethod: 'warm' })), ['mountLayouts']);
  const noted = entry('1.1.0', 200, { updatesNotComparable: { 'lr-x': 'not drawn.' }, explanations: { 'lr-x': 'intended.' } });
  assert.deepEqual(metrics(noted), ['mountLayouts']);
  assert.match(render([before, noted]), /- `lr-x`: not drawn\.[^]*\*\*Explanations\*\*\n\n- `lr-x`: intended\./);
  assert.match(render([before, entry('1.1.0', 200, { updateMethod: 'warm' })]), /ran them once untimed/);
});
