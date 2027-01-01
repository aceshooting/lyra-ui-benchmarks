/**
 * A page of 100 rows with all 20 columns in the document, for every library. Each step ends when the
 * expected cells are there, never after a fixed wait, and a run without them fails.
 */
import { GRID_20_SPECS, countAllElements, createFrameSampler, makeGrid20Rows, oneFrame, twoFrames } from './data.js';

const ROWS = 10000;
export const PAGE_SIZE = 100;
const CELLS = PAGE_SIZE * GRID_20_SPECS.length;
const PAGES = [2, 10, 50, 1];
const SORTS = [{ colId: 'latencyMs', desc: true }, { colId: 'region', desc: false }, { colId: 'name', desc: true }, null];
// Not the region of the first row: the first id then tells whether the filter is on.
const FILTER = { colId: 'region', value: 'AMER' };
const TIMEOUT_MS = 10000;

const columnIndex = id => GRID_20_SPECS.findIndex(([key]) => key === id);

export function sortRows(rows, sort) {
  if (!sort) return rows;
  const { colId, desc } = sort;
  const direction = desc ? -1 : 1;
  return [...rows].sort((a, b) => (a[colId] < b[colId] ? -direction : a[colId] > b[colId] ? direction : 0));
}

/**
 * `create(wrap, rows, specs)` returns the adapter of one library:
 * `count()` cells in the document, `firstRow()` texts of the first row, `scrollers` for both
 * directions, `page(n)`, `sort(s | null)`, `filter(f | null)` and `destroy()`.
 */
export function makeTablePageScenario({ library, create, ...rest }) {
  /** Waits for a full page whose first row shows `value` in `colId`. */
  const shown = async (grid, colId, value) => {
    const column = columnIndex(colId);
    const start = performance.now();
    for (;;) {
      if (grid.count() === CELLS && grid.firstRow()[column]?.trim() === String(value)) return;
      if (performance.now() - start > TIMEOUT_MS) {
        throw new Error(`${library}: ${grid.count()} of ${CELLS} cells, ${colId} is "${grid.firstRow()[column]}" and not "${value}"`);
      }
      await oneFrame();
    }
  };

  return {
    category: 'data-grids',
    library,
    ...rest,
    async mount(ctx, stage) {
      stage.innerHTML = '';
      const rows = makeGrid20Rows(ROWS);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'width:1120px;height:520px;position:relative;';
      stage.appendChild(wrap);
      const t0 = performance.now();
      const grid = await create(wrap, rows, GRID_20_SPECS);
      await shown(grid, 'id', rows[0].id);
      await twoFrames();
      const mountMs = Number((performance.now() - t0).toFixed(2));
      Object.assign(ctx, { wrap, rows, grid });
      return { mountMs, meta: { rowsCount: ROWS, cells: grid.count(), totalDomElements: countAllElements(wrap) } };
    },
    async stress({ wrap, rows, grid }) {
      const sampler = createFrameSampler();
      sampler.start();
      const t0 = performance.now();
      let checks = 0;
      const step = async (action, colId, value) => {
        await action();
        await shown(grid, colId, value);
        checks++;
        await oneFrame();
      };

      const { vertical, horizontal } = grid.scrollers();
      const maxY = vertical.scrollHeight - vertical.clientHeight;
      const maxX = horizontal.scrollWidth - horizontal.clientWidth;
      if (maxY < 1000 || maxX < 1000) throw new Error(`${library}: the box does not scroll (${maxX} x ${maxY})`);
      const scroll = async (el, side, max, steps) => {
        for (let s = 1; s <= steps; s++) {
          await step(() => { el[side] = Math.floor((max * s) / steps); }, 'id', rows[0].id);
        }
        el[side] = 0;
      };
      await scroll(vertical, 'scrollTop', maxY, 15);
      await scroll(horizontal, 'scrollLeft', maxX, 8);

      for (const page of PAGES) await step(() => grid.page(page), 'id', rows[(page - 1) * PAGE_SIZE].id);
      for (const sort of SORTS) {
        const colId = sort?.colId ?? 'id';
        const expected = sort ? sortedFirst(rows, sort) : rows[0].id;
        await step(() => grid.sort(sort), colId, expected);
      }
      await step(() => grid.filter(FILTER), 'id', rows.find(row => row.region === FILTER.value).id);
      await step(() => grid.filter(null), 'id', rows[0].id);

      const stressMs = Number((performance.now() - t0).toFixed(2));
      return {
        stressMs,
        frames: sampler.stop(),
        details: { checks, cells: grid.count(), totalDomElements: countAllElements(wrap) },
      };
    },
    async teardown(ctx, stage) {
      await ctx.grid?.destroy?.();
      ctx.grid = ctx.rows = ctx.wrap = null;
      stage.innerHTML = '';
      await twoFrames();
    },
  };
}

/** The value the first row must show, found without sorting so the check costs little. */
function sortedFirst(rows, { colId, desc }) {
  let best = rows[0][colId];
  for (const row of rows) if (desc ? row[colId] > best : row[colId] < best) best = row[colId];
  return best;
}
