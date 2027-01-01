/** Scenarios of `table-page-100x20`: every library shows the same page of 100 rows and 20 columns. */
const WORKLOAD = 'table-page-100x20';
const LYRA_CSS = ['/assets/lyra-theme.css'];

const ENTRIES = {
  'lyra-table': {
    library: '@aceshooting/lyra-ui (lr-table)',
    label: 'lr-table, 100 rows per page',
    cssLinks: LYRA_CSS,
    imports: `import '@aceshooting/lyra-ui/components/lr-table.js';`,
    create: `(wrap, rows, specs) => {
      const table = document.createElement('lr-table');
      table.style.cssText = 'display:block;width:1120px;--lr-table-max-height:520px;';
      table.maxRows = rows.length;
      table.pageSize = PAGE_SIZE;
      table.filterable = true;
      table.rowKey = r => r.id;
      table.columns = specs.map(([key, label]) => ({
        key, label, width: '130px', sortable: true, resizable: true, sortValue: r => r[key], cell: r => String(r[key]),
      }));
      table.rows = rows;
      wrap.appendChild(table);
      const root = table.shadowRoot;
      return {
        count: () => root.querySelectorAll('tbody td').length,
        firstRow: () => Array.from(root.querySelectorAll('tbody tr:first-child td'), cell => cell.textContent),
        scrollers: () => { const base = root.querySelector('[part="base"]'); return { vertical: base, horizontal: base }; },
        page: n => { table.page = n; return table.updateComplete; },
        sort: s => { table.sortKey = s ? s.colId : ''; table.sortDir = s?.desc ? 'desc' : 'asc'; return table.updateComplete; },
        // The filter field of lr-table searches the text of every column.
        filter: f => { table['query' in table ? 'query' : 'filterText'] = f ? f.value : ''; return table.updateComplete; },
      };
    }`,
  },
  'lyra-data-grid': {
    library: '@aceshooting/lyra-ui (lr-data-grid)',
    label: 'lr-data-grid, 100 rows per page',
    cssLinks: LYRA_CSS,
    imports: `import '@aceshooting/lyra-ui/components/lr-data-grid.js';`,
    create: `(wrap, rows, specs) => {
      // Without a maximum height the grid draws every row and column; the box around it scrolls.
      wrap.style.overflow = 'auto';
      const grid = document.createElement('lr-data-grid');
      grid.style.cssText = 'display:block;width:1120px;--max-height:none;';
      const firstPage = grid.page; // 0 up to Lyra UI 38.4.0, 1 since
      grid.maxRows = rows.length;
      grid.rowKey = 'id';
      grid.paginate = true;
      grid.pageSize = PAGE_SIZE;
      grid.columns = specs.map(([id, label, editable]) => ({
        id, field: id, label, width: 130, sortable: true, filterable: true, resizable: true, editable,
      }));
      grid.data = rows;
      wrap.appendChild(grid);
      const root = grid.shadowRoot;
      return {
        count: () => root.querySelectorAll('[part="body"] [part~="cell"]').length,
        firstRow: () => Array.from(root.querySelector('[part="body"] [part~="row"]')?.querySelectorAll('[part~="cell"]') ?? [], cell => cell.textContent),
        scrollers: () => ({ vertical: wrap, horizontal: root.querySelector('[part="body"]') }),
        page: n => { grid.page = firstPage + n - 1; return grid.updateComplete; },
        sort: s => { grid.sort = s ? [{ id: s.colId, desc: s.desc }] : []; return grid.updateComplete; },
        filter: f => { grid.filters = f ? [{ id: f.colId, value: f.value }] : []; return grid.updateComplete; },
      };
    }`,
  },
  'tanstack-table': {
    library: '@tanstack/table-core',
    label: 'TanStack Table, 100 rows per page',
    cssLinks: [],
    imports: `import {
  constructTable, tableFeatures, rowSortingFeature, columnFilteringFeature, rowPaginationFeature,
  createSortedRowModel, createFilteredRowModel, createPaginatedRowModel, sortFns, filterFns,
} from '@tanstack/table-core';
import { storeReactivityBindings } from '@tanstack/table-core/store-reactivity-bindings';`,
    create: `(wrap, rows, specs) => {
      const table = constructTable({
        features: tableFeatures({
          coreReactivityFeature: storeReactivityBindings(),
          rowSortingFeature, columnFilteringFeature, rowPaginationFeature,
          sortedRowModel: createSortedRowModel(),
          filteredRowModel: createFilteredRowModel(),
          paginatedRowModel: createPaginatedRowModel(),
          sortFns, filterFns,
        }),
        data: rows,
        columns: specs.map(([id, label]) => ({ accessorKey: id, id, header: label })),
        initialState: { pagination: { pageIndex: 0, pageSize: PAGE_SIZE } },
      });
      const cellCss = 'padding:8px;height:36px;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
      const box = document.createElement('div');
      box.style.cssText = 'width:1120px;height:520px;overflow:auto;border:1px solid #d1d5db;font-size:13px;';
      const el = document.createElement('table');
      el.style.cssText = 'table-layout:fixed;border-collapse:collapse;width:' + specs.length * 130 + 'px;';
      const headRow = el.createTHead().insertRow();
      for (const [, label] of specs) {
        const th = document.createElement('th');
        th.style.cssText = cellCss + 'position:sticky;top:0;background:#f8fafc;text-align:start;';
        th.textContent = label;
        headRow.appendChild(th);
      }
      const body = el.createTBody();
      const render = () => {
        body.replaceChildren(...table.getRowModel().rows.map(row => {
          const tr = document.createElement('tr');
          tr.style.borderBottom = '1px solid #e5e7eb';
          for (const [id] of specs) {
            const td = document.createElement('td');
            td.style.cssText = cellCss;
            td.textContent = String(row.original[id]);
            tr.appendChild(td);
          }
          return tr;
        }));
      };
      render();
      box.appendChild(el);
      wrap.appendChild(box);
      return {
        count: () => body.querySelectorAll('td').length,
        firstRow: () => Array.from(body.rows[0]?.cells ?? [], cell => cell.textContent),
        scrollers: () => ({ vertical: box, horizontal: box }),
        page: n => { table.setPageIndex(n - 1); render(); },
        sort: s => { table.setSorting(s ? [{ id: s.colId, desc: s.desc }] : []); render(); },
        filter: f => { table.setColumnFilters(f ? [{ id: f.colId, value: f.value }] : []); render(); },
      };
    }`,
  },
  revogrid: {
    library: '@revolist/revogrid',
    label: 'RevoGrid, 100 rows per page',
    cssLinks: [],
    imports: `import { defineCustomElement } from '@revolist/revogrid/standalone/revo-grid.js';
import { sortRows } from './src/table-page.js';
defineCustomElement();`,
    create: `(wrap, rows, specs) => {
      // The free grid has no paging: the page around it sorts, filters and hands over 100 rows.
      const state = { page: 1, sort: null, filter: null };
      const grid = document.createElement('revo-grid');
      const show = () => {
        const found = state.filter ? rows.filter(row => row[state.filter.colId] === state.filter.value) : rows;
        const start = (state.page - 1) * PAGE_SIZE;
        grid.source = sortRows(found, state.sort).slice(start, start + PAGE_SIZE);
      };
      grid.style.cssText = 'display:block;width:1120px;height:520px;';
      grid.rowSize = 36;
      grid.filter = true;
      grid.disableVirtualX = true;
      grid.disableVirtualY = true;
      grid.columns = specs.map(([prop, name]) => ({ prop, name, size: 130, sortable: true, filter: true }));
      show();
      wrap.appendChild(grid);
      const scroller = side => [...grid.querySelectorAll('*')].find(el =>
        /auto|scroll/.test(getComputedStyle(el)[side === 'y' ? 'overflowY' : 'overflowX']) &&
        (side === 'y' ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth) > 1000);
      return {
        count: () => grid.querySelectorAll('.rgCell').length,
        firstRow: () => Array.from(grid.querySelectorAll('.rgRow[data-rgrow="0"] .rgCell'), cell => cell.textContent),
        scrollers: () => ({ vertical: scroller('y') ?? grid, horizontal: scroller('x') ?? grid }),
        page: n => { state.page = n; show(); },
        sort: s => { state.sort = s; state.page = 1; show(); },
        filter: f => { state.filter = f; state.page = 1; show(); },
      };
    }`,
  },
  'ag-grid': {
    library: 'ag-grid-community',
    label: 'AG Grid, 100 rows per page',
    cssLinks: [],
    imports: `import {
  createGrid, ModuleRegistry, ClientSideRowModelModule, ColumnApiModule, PaginationModule,
  TextFilterModule, NumberFilterModule, themeQuartz,
} from 'ag-grid-community';
ModuleRegistry.registerModules([ClientSideRowModelModule, ColumnApiModule, PaginationModule, TextFilterModule, NumberFilterModule]);`,
    create: `(wrap, rows, specs) => {
      const host = document.createElement('div');
      host.style.cssText = 'width:1120px;height:520px;';
      wrap.appendChild(host);
      const api = createGrid(host, {
        theme: themeQuartz,
        rowHeight: 36,
        animateRows: false,
        pagination: true,
        paginationPageSize: PAGE_SIZE,
        suppressRowVirtualisation: true,
        suppressColumnVirtualisation: true,
        columnDefs: specs.map(([field, headerName]) => ({
          field, headerName, width: 130, sortable: true, filter: true, resizable: true,
        })),
        rowData: rows,
      });
      const find = (selector, side, client) => [...host.querySelectorAll(selector)].find(el => el[side] - el[client] > 1000) ?? host;
      return {
        count: () => host.querySelectorAll('.ag-center-cols-container .ag-cell, .ag-row .ag-cell').length,
        firstRow: () => {
          const index = api.paginationGetCurrentPage() * PAGE_SIZE;
          const cells = host.querySelectorAll('.ag-row[row-index="' + index + '"] .ag-cell');
          return specs.map(([id]) => [...cells].find(cell => cell.getAttribute('col-id') === id)?.textContent);
        },
        scrollers: () => ({
          vertical: find('.ag-body-viewport, .ag-body-vertical-scroll-viewport, .ag-grid-viewport', 'scrollHeight', 'clientHeight'),
          horizontal: find('.ag-body-horizontal-scroll-viewport, .ag-center-cols-viewport, .ag-grid-viewport', 'scrollWidth', 'clientWidth'),
        }),
        page: n => api.paginationGoToPage(n - 1),
        sort: s => api.applyColumnState({
          state: s ? [{ colId: s.colId, sort: s.desc ? 'desc' : 'asc' }] : [],
          defaultState: { sort: null },
        }),
        filter: f => api.setFilterModel(f ? { [f.colId]: { filterType: 'text', type: 'equals', filter: f.value } } : null),
        destroy: () => api.destroy(),
      };
    }`,
  },
};

export const TABLE_PAGE_SCENARIOS = Object.entries(ENTRIES).map(([name, { imports, create, ...entry }]) => ({
  id: `grids/${WORKLOAD}/${name}`,
  category: 'data-grids',
  workload: WORKLOAD,
  ...entry,
  entryCode: `${imports}
import { PAGE_SIZE, makeTablePageScenario } from './src/table-page.js';
export const scenario = makeTablePageScenario({
  id: 'grids/${WORKLOAD}/${name}',
  workload: '${WORKLOAD}',
  library: ${JSON.stringify(entry.library)},
  label: ${JSON.stringify(entry.label)},
  create: ${create},
});`,
}));
