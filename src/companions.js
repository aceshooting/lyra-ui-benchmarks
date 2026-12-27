/** One mount-and-update workload for each element of the companion packages. */
import { wordDocument, workbook } from './office-files.js';

const stage = document.getElementById('stage');
const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const place = tag => {
  stage.innerHTML = '';
  const el = document.createElement(tag);
  el.style.cssText = 'display:block;height:560px;';
  stage.append(el);
  return el;
};
const deepText = root => [...(root.shadowRoot ?? root).childNodes].map(n => n.nodeType === 3 ? n.data : n.nodeType === 1 && !/^(style|script)$/i.test(n.localName) ? deepText(n) : '').join(' ');
const shows = (el, text) => { if (!deepText(el).includes(text)) throw new Error(`Not shown: ${text}; ${deepText(el).replace(/\s+/g, ' ').slice(0, 300)}`); };
const opened = result => { if (!result.ok) throw new Error(`Not opened: ${result.code}`); };

/** `create(modules)` returns the element; `update(el, i, ctx)` runs `updates` times, each followed by a frame. */
const scenario = (id, label, imports, updates, create, update) => ({
  id: `companions/${id}`,
  suite: 'companions',
  label,
  imports,
  async mount(ctx, modules) {
    const t0 = performance.now();
    ctx.el = await create(modules, ctx);
    await ctx.el.updateComplete;
    await frames();
    return { mountMs: Number((performance.now() - t0).toFixed(2)) };
  },
  async stress(ctx) {
    const t0 = performance.now();
    for (let i = 1; i <= updates; i++) {
      await update(ctx.el, i, ctx);
      await ctx.el.updateComplete;
      await frames();
    }
    return { stressMs: Number((performance.now() - t0).toFixed(2)), details: { updates } };
  },
});

/** A checked view, as an application gets it from its model: 12 figures and a table with 40 rows. */
function generatedView({ dashboardCatalog, validateView }, step) {
  const catalog = dashboardCatalog();
  const checked = validateView({ version: '1', catalog: { id: catalog.id, version: catalog.version }, surfaceId: 'answer', revision: step, root: { id: 'root', type: 'stack', children: [
  { id: 'title', type: 'heading', text: 'Live figures' },
  { id: 'figures', type: 'row', children: Array.from({ length: 12 }, (_, i) => ({ id: `stat-${i}`, type: 'stat', props: { label: `Metric ${i}`, value: String((i + 1) * 124 + step) } })) },
  { id: 'table', type: 'table', props: { caption: 'Regions', columns: [{ key: 'c0', label: 'Region' }, { key: 'c1', label: 'Rate' }], rows: Array.from({ length: 40 }, (_, i) => ({ c0: `Zone ${i}`, c1: 1000 + i * 73 + step })) } },
] } }, catalog);
  if (!checked.ok) throw new Error(`Rejected view: ${JSON.stringify(checked).slice(0, 500)}`);
  return checked.value;
}
const showView = (modules, ctx) => {
  ctx.gen = { ...modules['gen-catalog'], ...modules['gen-runtime'] };
  const view = place('lr-gen-view');
  view.catalog = ctx.gen.dashboardCatalog();
  view.document = generatedView(ctx.gen, 0);
  return view;
};
const CODES = 'fr de it es pt nl be lu ch at pl cz sk hu ro bg gr tr se no fi dk ee lv lt ie gb us ca mx br ar cl pe co jp kr cn in id th vn ph my sg au nz za eg ma ng ke tn sa ae il ua is mt cy'.split(' ');

export const COMPANION_SCENARIOS = [
  scenario('flags-60', 'lr-flag (60 flags from the flags package, 5 code changes each)', ['lr-flag', 'flags'], 5, async modules => {
    modules['lr-flag'].setFlagUrlResolver(modules.flags.createFlagUrlResolver());
    const wrap = place('div');
    wrap.innerHTML = CODES.map(code => `<lr-flag code="${code}"></lr-flag>`).join('');
    await Promise.all([...wrap.children].map(flag => flag.updateComplete));
    return wrap;
  }, (wrap, step) => { [...wrap.children].forEach((flag, i) => { flag.setAttribute('code', CODES[(i + step) % CODES.length]); }); }),
  scenario('docx-editor-200', 'lr-docx-editor (200 paragraphs, 20 formatting changes)', ['docx-editor'], 20, async () => {
    const editor = place('lr-docx-editor');
    await editor.updateComplete;
    opened(await editor.open(wordDocument(200), { name: 'report.docx' }));
    return editor;
  }, async (editor, step) => {
    const part = editor.readFragment({ start: step, maxBlocks: 1 });
    opened(part);
    opened(await editor.applyEdits([{ edit: { type: 'alignment', value: step % 2 ? 'center' : 'right' }, target: part.value.blocks[0].id }], { expectedRevision: part.value.revision }));
  }),
  scenario('xlsx-editor-2000x10', 'lr-xlsx-editor (2,000 rows, 20 cell changes)', ['xlsx-editor'], 20, async () => {
    const editor = place('lr-xlsx-editor');
    await editor.updateComplete;
    opened(await editor.open(workbook(2000, 10), { name: 'figures.xlsx' }));
    return editor;
  }, (editor, step) => opened(editor.setCells([{ sheet: 0, row: step, column: 1, value: step * 1000 }]))),
  scenario('gen-view-30', 'lr-gen-view (15 generated nodes with a table, 30 new views)', ['gen-view', 'gen-catalog', 'gen-runtime'], 30, showView, async (view, step, { gen }) => { view.document = generatedView(gen, step); await view.updateComplete; if (step === 30) shows(view, String(124 + step)); }),
  scenario('gen-devtools-30', 'lr-gen-devtools (inspects a view that changes 30 times)', ['gen-view', 'gen-devtools', 'gen-catalog', 'gen-runtime'], 30, async (modules, ctx) => {
    const view = showView(modules, ctx);
    await view.updateComplete;
    const inspector = document.createElement('lr-gen-devtools');
    inspector.target = view;
    stage.append(inspector);
    return inspector;
  }, async (inspector, step, { gen }) => { inspector.target.document = generatedView(gen, step); await inspector.target.updateComplete; }),
  scenario('live-chat-10', 'lr-live-chat (scripted, 10 answered turns)', ['live-chat', 'live-transports', 'gen-catalog'], 10, modules => {
    const chat = place('lr-live-chat');
    const steps = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`s${i}`, { id: `s${i}`, choices: i < 11 ? [{ id: 'next', next: `s${i + 1}`, copy: `Show ${i + 1}` }, { id: 'last', next: 's11', copy: 'Show the end' }] : [] }]));
    chat.mode = 'scripted';
    chat.transport = modules['live-transports'].scriptedTransport({ tree: { start: 's0', steps }, catalog: modules['gen-catalog'].liveDashboardCatalog, thinkMs: 0,
      step: path => ({ reply: `Here is ${path.step}.`, title: path.step, view: { root: { id: 'root', type: 'text', text: `The view for ${path.step}.` } } }) });
    return chat;
  }, async (chat, step) => {
    const choice = () => [...chat.shadowRoot.querySelectorAll('*')].flatMap(el => [el, ...(el.shadowRoot?.querySelectorAll('button') ?? [])]).filter(el => el.localName === 'button' && el.textContent.trim() === `Show ${step}`).at(-1);
    for (let wait = 0; wait < 200 && !choice(); wait++) await frames();
    if (!choice()) throw new Error(`No choice for turn ${step}`);
    choice().click();
  }),
];
