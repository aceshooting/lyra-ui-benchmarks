/**
 * One workload per component that has a real counterpart in another library: the markup each library documents, with
 * the same text, values and number of elements. `each` runs for every element in each of the five update rounds;
 * `open`/`close` run in twenty cycles, and a cycle step ends when the opened content is (in)visible: `.probe`, or the
 * element that `probe` finds where a library shows a copy of the options in its own list.
 */
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const NAMES = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf', 'Hotel'];
const name = i => NAMES[i % NAMES.length];
const TEXT = 'Short explanation of this entry for the reader.';
const PICTURE = color => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180"><rect width="320" height="180" fill="${color}"/></svg>`)}`;
const prop = (key, value) => (el, tick, i) => { el[key] = value(tick, i); };
const CODE = range(12, i => `export function step${i}(value) {\n  // Adds ${i} to the value.\n  return value + ${i};\n}\n`);
const MARKDOWN = tick => `# Report ${tick}\n\n${range(8, i => `## Section ${i}\n\nSome **bold** text with a [link](https://example.com) and \`code\`.\n\n- one\n- two\n\n| A | B |\n| - | - |\n| ${i} | ${tick} |\n\n`)}`;
// Fluent places the label of a checkbox, radio, switch or slider with its field element.
const fluentField = (label, control) => `<fluent-field label-position="after"><label slot="label">${label}</label>${control}</fluent-field>`;
const raise = (el, open) => { el.open = open; };
/** Popups open and close without animation everywhere; Web Awesome has custom properties for that instead of the media query. */
const AT_ONCE = 'style="--show-duration:0ms;--hide-duration:0ms"';

export const LIBRARIES = {
  'lyra-ui': { library: '@aceshooting/lyra-ui', css: ['/assets/lyra-theme.css'], module: n => `@aceshooting/lyra-ui/components/lr-${n}.js` },
  shoelace: { library: '@shoelace-style/shoelace', css: ['/assets/shoelace-light.css'], module: n => `@shoelace-style/shoelace/dist/components/${n}/${n}.js` },
  webawesome: { library: '@awesome.me/webawesome', css: ['/assets/wa-default.css'], module: n => `@awesome.me/webawesome/dist/components/${n}/${n}.js` },
  material: { library: '@material/web', css: [], module: n => `@material/web/${n}.js` },
  fluent: { library: '@fluentui/web-components', css: [], module: n => `@fluentui/web-components/${n}/define.js` },
};

/** The same markup under another prefix, for the libraries that share names, slots and attributes. */
const same = (html, names, prefixes = { 'lyra-ui': 'lr', shoelace: 'sl', webawesome: 'wa' }) =>
  Object.fromEntries(Object.entries(prefixes).map(([lib, p]) => [lib, { use: names, html: i => html(i, p), tag: `${p}-${names[0]}` }]));
const LW = { 'lyra-ui': 'lr', webawesome: 'wa' };

export const COMPONENT_WORKLOADS = {
  checkbox: { count: 200, each: prop('checked', (t, i) => (t + i) % 2 === 0), libs: { ...same((i, p) => `<${p}-checkbox>${name(i)} ${i}</${p}-checkbox>`, ['checkbox']),
    material: { use: ['checkbox/checkbox'], tag: 'md-checkbox', html: i => `<label><md-checkbox touch-target="wrapper"></md-checkbox>${name(i)} ${i}</label>` },
    fluent: { use: ['field', 'checkbox'], tag: 'fluent-checkbox', html: i => fluentField(`${name(i)} ${i}`, '<fluent-checkbox slot="input"></fluent-checkbox>') } } },
  switch: { count: 200, each: prop('checked', (t, i) => (t + i) % 2 === 0), libs: { ...same((i, p) => `<${p}-switch>${name(i)} ${i}</${p}-switch>`, ['switch']),
    material: { use: ['switch/switch'], tag: 'md-switch', html: i => `<label><md-switch></md-switch>${name(i)} ${i}</label>`, each: prop('selected', (t, i) => (t + i) % 2 === 0) },
    fluent: { use: ['field', 'switch'], tag: 'fluent-switch', html: i => fluentField(`${name(i)} ${i}`, '<fluent-switch slot="input"></fluent-switch>') } } },
  'radio-group': { count: 50, each: prop('value', (t, i) => String((t + i) % 5)), libs: { ...same((i, p) => `<${p}-radio-group label="Group ${i}" name="g${i}" value="0">${range(5, k => `<${p}-radio value="${k}">${name(k)}</${p}-radio>`)}</${p}-radio-group>`, ['radio-group', 'radio']),
    material: { use: ['radio/radio'], tag: '[role=radiogroup]', html: i => `<div role="radiogroup" aria-label="Group ${i}"><div>Group ${i}</div>${range(5, k => `<label><md-radio name="g${i}" value="${k}"${k ? '' : ' checked'}></md-radio>${name(k)}</label>`)}</div>`, each: (el, t, i) => { el.querySelectorAll('md-radio')[(t + i) % 5].checked = true; } },
    fluent: { use: ['field', 'radio-group', 'radio'], tag: 'fluent-radio-group', html: i => `<fluent-field label-position="above"><label slot="label">Group ${i}</label><fluent-radio-group slot="input" name="g${i}" value="0">${range(5, k => fluentField(name(k), `<fluent-radio slot="input" name="g${i}" value="${k}"></fluent-radio>`))}</fluent-radio-group></fluent-field>` } } },
  slider: { count: 100, each: prop('value', (t, i) => (t * 13 + i) % 100), libs: {
    'lyra-ui': { use: ['slider'], tag: 'lr-slider', html: i => `<lr-slider label="Level ${i}" min="0" max="100" value="${i % 100}"></lr-slider>` },
    shoelace: { use: ['range'], tag: 'sl-range', html: i => `<sl-range label="Level ${i}" min="0" max="100" value="${i % 100}"></sl-range>` },
    webawesome: { use: ['slider'], tag: 'wa-slider', html: i => `<wa-slider label="Level ${i}" min="0" max="100" value="${i % 100}"></wa-slider>` },
    material: { use: ['slider/slider'], tag: 'md-slider', html: i => `<label>Level ${i}<md-slider min="0" max="100" value="${i % 100}"></md-slider></label>` },
    fluent: { use: ['field', 'slider'], tag: 'fluent-slider', html: i => `<fluent-field label-position="above"><label slot="label">Level ${i}</label><fluent-slider slot="input" min="0" max="100" value="${i % 100}"></fluent-slider></fluent-field>`, each: prop('value', (t, i) => String((t * 13 + i) % 100)) } } },
  textarea: { count: 100, each: prop('value', (t, i) => `Text ${t}-${i}\nsecond line`), libs: { ...same((i, p) => `<${p}-textarea label="Note ${i}" rows="3" value="${TEXT}"></${p}-textarea>`, ['textarea']),
    material: { use: ['textfield/outlined-text-field'], tag: 'md-outlined-text-field', html: i => `<md-outlined-text-field type="textarea" label="Note ${i}" rows="3" value="${TEXT}"></md-outlined-text-field>` },
    fluent: { use: ['textarea'], tag: 'fluent-textarea', html: i => `<fluent-textarea><label slot="label">Note ${i}</label>${TEXT}</fluent-textarea>` } } },
  'select-50x20': { count: 50, each: prop('value', (t, i) => `v${(t + i) % 20}`), libs: { ...same((i, p) => `<${p}-select label="Choice ${i}" value="v0">${range(20, k => `<${p}-option value="v${k}">${name(k)} ${k}</${p}-option>`)}</${p}-select>`, ['select', 'option']),
    material: { use: ['select/outlined-select', 'select/select-option'], tag: 'md-outlined-select', html: i => `<md-outlined-select label="Choice ${i}">${range(20, k => `<md-select-option value="v${k}"${k ? '' : ' selected'}><div slot="headline">${name(k)} ${k}</div></md-select-option>`)}</md-outlined-select>` },
    fluent: { use: ['field', 'dropdown', 'listbox', 'option'], tag: 'fluent-dropdown', html: i => `<fluent-field label-position="above"><label slot="label">Choice ${i}</label><fluent-dropdown slot="input"><fluent-listbox>${range(20, k => `<fluent-option value="v${k}"${k ? '' : ' selected'}>${name(k)} ${k}</fluent-option>`)}</fluent-listbox></fluent-dropdown></fluent-field>`, each: (el, t, i) => { el.selectOption((t + i) % 20); } } } },
  'select-open': { count: 1, open: el => raise(el, true), close: el => raise(el, false), libs: { ...same((i, p) => `<${p}-select${p === 'wa' ? ` ${AT_ONCE}` : ''} label="Choice" value="v0">${range(20, k => `<${p}-option${k ? '' : ' class="probe"'} value="v${k}">${name(k)} ${k}</${p}-option>`)}</${p}-select>`, ['select', 'option'], { shoelace: 'sl', webawesome: 'wa' }),
    'lyra-ui': { use: ['select', 'option'], tag: 'lr-select', html: () => `<lr-select label="Choice" value="v0">${range(20, k => `<lr-option value="v${k}">${name(k)} ${k}</lr-option>`)}</lr-select>`, probe: el => el.shadowRoot.querySelector('[role=option]') },
    fluent: { use: ['field', 'dropdown', 'listbox', 'option'], tag: 'fluent-dropdown', html: () => `<fluent-field label-position="above"><label slot="label">Choice</label><fluent-dropdown slot="input"><fluent-listbox>${range(20, k => `<fluent-option value="v${k}"${k ? '' : ' class="probe" selected'}>${name(k)} ${k}</fluent-option>`)}</fluent-listbox></fluent-dropdown></fluent-field>`, open: el => el.querySelector('fluent-listbox').showPopover(), close: el => el.querySelector('fluent-listbox').hidePopover() } } },
  'menu-open': { count: 1, open: el => raise(el, true), close: el => raise(el, false), libs: {
    'lyra-ui': { use: ['dropdown', 'dropdown-item', 'button'], tag: 'lr-dropdown', html: () => `<lr-dropdown><lr-button slot="trigger">Menu</lr-button>${range(10, k => `<lr-dropdown-item value="${k}"${k ? '' : ' class="probe"'}>${name(k)} ${k}</lr-dropdown-item>`)}</lr-dropdown>` },
    shoelace: { use: ['dropdown', 'menu', 'menu-item', 'button'], tag: 'sl-dropdown', html: () => `<sl-dropdown><sl-button slot="trigger">Menu</sl-button><sl-menu>${range(10, k => `<sl-menu-item value="${k}"${k ? '' : ' class="probe"'}>${name(k)} ${k}</sl-menu-item>`)}</sl-menu></sl-dropdown>` },
    webawesome: { use: ['dropdown', 'dropdown-item', 'button'], tag: 'wa-dropdown', html: () => `<wa-dropdown ${AT_ONCE}><wa-button slot="trigger">Menu</wa-button>${range(10, k => `<wa-dropdown-item value="${k}"${k ? '' : ' class="probe"'}>${name(k)} ${k}</wa-dropdown-item>`)}</wa-dropdown>` },
    material: { use: ['menu/menu', 'menu/menu-item', 'button/filled-button'], tag: 'md-menu', html: () => `<span style="position:relative"><md-filled-button id="menu-anchor">Menu</md-filled-button><md-menu anchor="menu-anchor" quick>${range(10, k => `<md-menu-item${k ? '' : ' class="probe"'}><div slot="headline">${name(k)} ${k}</div></md-menu-item>`)}</md-menu></span>` },
    fluent: { use: ['menu', 'menu-button', 'menu-list', 'menu-item'], tag: 'fluent-menu', html: () => `<fluent-menu><fluent-menu-button slot="trigger">Menu</fluent-menu-button><fluent-menu-list>${range(10, k => `<fluent-menu-item${k ? '' : ' class="probe"'}>${name(k)} ${k}</fluent-menu-item>`)}</fluent-menu-list></fluent-menu>`, open: el => el.openMenu(), close: el => el.closeMenu() } } },
  'tooltip-open': { count: 1, open: el => raise(el, true), close: el => raise(el, false), libs: {
    'lyra-ui': { use: ['tooltip', 'button'], tag: 'lr-tooltip', html: () => `<lr-tooltip trigger="manual"><lr-button>Save</lr-button><span slot="content" class="probe">${TEXT}</span></lr-tooltip>` },
    shoelace: { use: ['tooltip', 'button'], tag: 'sl-tooltip', html: () => `<sl-tooltip trigger="manual"><sl-button>Save</sl-button><span slot="content" class="probe">${TEXT}</span></sl-tooltip>` },
    webawesome: { use: ['tooltip', 'button'], tag: 'wa-tooltip', html: () => `<wa-button id="tip-anchor">Save</wa-button><wa-tooltip ${AT_ONCE} for="tip-anchor" trigger="manual"><span class="probe">${TEXT}</span></wa-tooltip>` },
    fluent: { use: ['tooltip', 'button'], tag: 'fluent-tooltip', html: () => `<fluent-button id="tip-anchor">Save</fluent-button><fluent-tooltip anchor="tip-anchor"><span class="probe">${TEXT}</span></fluent-tooltip>`, open: el => el.showTooltip(0), close: el => el.hideTooltip(0) } } },
  'popover-open': { count: 1, open: el => raise(el, true), close: el => raise(el, false), libs: {
    'lyra-ui': { use: ['popover', 'button'], tag: 'lr-popover', html: () => `<lr-button id="pop-anchor">Details</lr-button><lr-popover for="pop-anchor"><p class="probe">${TEXT}</p></lr-popover>` },
    webawesome: { use: ['popover', 'button'], tag: 'wa-popover', html: () => `<wa-button id="pop-anchor">Details</wa-button><wa-popover ${AT_ONCE} for="pop-anchor"><p class="probe">${TEXT}</p></wa-popover>` } } },
  'drawer-open': { count: 1, open: el => raise(el, true), close: el => raise(el, false), libs: { ...same((i, p) => `<${p}-drawer${p === 'wa' ? ` ${AT_ONCE}` : ''} label="Settings"><p class="probe">${TEXT}</p></${p}-drawer>`, ['drawer']),
    fluent: { use: ['drawer', 'drawer-body'], tag: 'fluent-drawer', html: () => `<fluent-drawer aria-label="Settings"><fluent-drawer-body><h2 slot="title">Settings</h2><p class="probe">${TEXT}</p></fluent-drawer-body></fluent-drawer>`, open: el => el.show(), close: el => el.hide() } } },
  details: { count: 100, each: prop('open', (t, i) => (t + i) % 2 === 0), libs: same((i, p) => `<${p}-details summary="Section ${i}">${TEXT}</${p}-details>`, ['details']) },
  accordion: { count: 10, each: (el, t) => { [...el.children].forEach((item, k) => { item.expanded = (t + k) % 2 === 0; }); }, libs: { ...same((i, p) => `<${p}-accordion>${range(10, k => `<${p}-accordion-item label="Section ${k}">${TEXT}</${p}-accordion-item>`)}</${p}-accordion>`, ['accordion', 'accordion-item'], LW),
    fluent: { use: ['accordion', 'accordion-item'], tag: 'fluent-accordion', html: () => `<fluent-accordion expand-mode="multi">${range(10, k => `<fluent-accordion-item><span slot="heading">Section ${k}</span>${TEXT}</fluent-accordion-item>`)}</fluent-accordion>` } } },
  tabs: { count: 10, libs: {
    'lyra-ui': { use: ['tab-group', 'tab', 'tab-panel'], tag: 'lr-tab-group', html: () => `<lr-tab-group>${range(8, k => `<lr-tab panel="p${k}">${name(k)}</lr-tab>`)}${range(8, k => `<lr-tab-panel name="p${k}">${name(k)}: ${TEXT}</lr-tab-panel>`)}</lr-tab-group>`, each: (el, t, i) => el.show(`p${(t + i) % 8}`) },
    shoelace: { use: ['tab-group', 'tab', 'tab-panel'], tag: 'sl-tab-group', html: () => `<sl-tab-group>${range(8, k => `<sl-tab slot="nav" panel="p${k}">${name(k)}</sl-tab>`)}${range(8, k => `<sl-tab-panel name="p${k}">${name(k)}: ${TEXT}</sl-tab-panel>`)}</sl-tab-group>`, each: (el, t, i) => el.show(`p${(t + i) % 8}`) },
    webawesome: { use: ['tab-group', 'tab', 'tab-panel'], tag: 'wa-tab-group', html: () => `<wa-tab-group>${range(8, k => `<wa-tab panel="p${k}">${name(k)}</wa-tab>`)}${range(8, k => `<wa-tab-panel name="p${k}">${name(k)}: ${TEXT}</wa-tab-panel>`)}</wa-tab-group>`, each: (el, t, i) => { el.active = `p${(t + i) % 8}`; } },
    // Material and Fluent have tabs without panels; the page shows and hides its own.
    material: { use: ['tabs/tabs', 'tabs/primary-tab'], tag: '.tabs', html: () => `<div class="tabs"><md-tabs>${range(8, k => `<md-primary-tab>${name(k)}</md-primary-tab>`)}</md-tabs>${range(8, k => `<div role="tabpanel"${k ? ' hidden' : ''}>${name(k)}: ${TEXT}</div>`)}</div>`, each: (el, t, i) => { const k = (t + i) % 8; el.querySelector('md-tabs').activeTabIndex = k; el.querySelectorAll('[role=tabpanel]').forEach((p, x) => { p.hidden = x !== k; }); } },
    fluent: { use: ['tablist', 'tab'], tag: '.tabs', html: i => `<div class="tabs"><fluent-tablist activeid="t${i}-0">${range(8, k => `<fluent-tab id="t${i}-${k}" aria-controls="p${i}-${k}">${name(k)}</fluent-tab>`)}</fluent-tablist>${range(8, k => `<div role="tabpanel" id="p${i}-${k}"${k ? ' hidden' : ''}>${name(k)}: ${TEXT}</div>`)}</div>`, each: (el, t, i) => { const k = (t + i) % 8; el.querySelector('fluent-tablist').activeid = `t${i}-${k}`; el.querySelectorAll('[role=tabpanel]').forEach((p, x) => { p.hidden = x !== k; }); } } } },
  'tree-500': { count: 1, each: (el, t) => { [...el.children].forEach((item, k) => { item.expanded = (t + k) % 2 === 0; }); }, libs: {
    'lyra-ui': { use: ['tree', 'tree-item'], tag: 'lr-tree', html: () => `<lr-tree label="Files">${range(20, g => `<lr-tree-item expanded>Folder ${g}${range(24, k => `<lr-tree-item>File ${g}-${k}</lr-tree-item>`)}</lr-tree-item>`)}</lr-tree>` },
    shoelace: { use: ['tree', 'tree-item'], tag: 'sl-tree', html: () => `<sl-tree>${range(20, g => `<sl-tree-item expanded>Folder ${g}${range(24, k => `<sl-tree-item>File ${g}-${k}</sl-tree-item>`)}</sl-tree-item>`)}</sl-tree>` },
    webawesome: { use: ['tree', 'tree-item'], tag: 'wa-tree', html: () => `<wa-tree>${range(20, g => `<wa-tree-item expanded>Folder ${g}${range(24, k => `<wa-tree-item>File ${g}-${k}</wa-tree-item>`)}</wa-tree-item>`)}</wa-tree>` },
    fluent: { use: ['tree', 'tree-item'], tag: 'fluent-tree', html: () => `<fluent-tree>${range(20, g => `<fluent-tree-item expanded>Folder ${g}${range(24, k => `<fluent-tree-item slot="item">File ${g}-${k}</fluent-tree-item>`)}</fluent-tree-item>`)}</fluent-tree>` } } },
  'progress-bar': { count: 200, each: prop('value', (t, i) => (t * 17 + i) % 100), libs: { ...same((i, p) => `<${p}-progress-bar value="${i % 100}" label="Upload"></${p}-progress-bar>`, ['progress-bar']),
    material: { use: ['progress/linear-progress'], tag: 'md-linear-progress', html: i => `<md-linear-progress value="${(i % 100) / 100}" aria-label="Upload"></md-linear-progress>`, each: prop('value', (t, i) => ((t * 17 + i) % 100) / 100) },
    fluent: { use: ['progress-bar'], tag: 'fluent-progress-bar', html: i => `<fluent-progress-bar value="${i % 100}" max="100" aria-label="Upload"></fluent-progress-bar>` } } },
  'progress-ring': { count: 200, each: prop('value', (t, i) => (t * 17 + i) % 100), libs: { ...same((i, p) => `<${p}-progress-ring value="${i % 100}" label="Upload"></${p}-progress-ring>`, ['progress-ring']),
    material: { use: ['progress/circular-progress'], tag: 'md-circular-progress', html: i => `<md-circular-progress value="${(i % 100) / 100}" aria-label="Upload"></md-circular-progress>`, each: prop('value', (t, i) => ((t * 17 + i) % 100) / 100) } } },
  spinner: { count: 200, libs: { ...same((i, p) => `<${p}-spinner></${p}-spinner>`, ['spinner']),
    material: { use: ['progress/circular-progress'], tag: 'md-circular-progress', html: () => '<md-circular-progress indeterminate aria-label="Loading"></md-circular-progress>' },
    fluent: { use: ['spinner'], tag: 'fluent-spinner', html: () => '<fluent-spinner></fluent-spinner>' } } },
  badge: { count: 500, each: prop('textContent', (t, i) => `${t}-${i}`), libs: { ...same((i, p) => `<${p}-badge variant="${p === 'sl' ? 'primary' : 'brand'}">${i}</${p}-badge>`, ['badge']),
    fluent: { use: ['badge'], tag: 'fluent-badge', html: i => `<fluent-badge color="brand">${i}</fluent-badge>` } } },
  tag: { count: 200, each: prop('textContent', (t, i) => `Tag ${t}-${i}`), libs: {
    ...same((i, p) => `<${p}-tag ${p === 'sl' ? 'removable' : 'with-remove'}>Tag ${i}</${p}-tag>`, ['tag']) } },
  avatar: { count: 200, each: prop('initials', (t, i) => 'ABCDEFGH'[(t + i) % 8] + 'X'), libs: { ...same((i, p) => `<${p}-avatar initials="${name(i)[0]}${i % 10}" label="${name(i)}"></${p}-avatar>`, ['avatar']),
    fluent: { use: ['avatar'], tag: 'fluent-avatar', html: i => `<fluent-avatar initials="${name(i)[0]}${i % 10}" name="${name(i)}"></fluent-avatar>` } } },
  card: { count: 100, each: (el, t, i) => { el.querySelector('p').textContent = `Card ${t}-${i}. ${TEXT}`; }, libs: { ...same((i, p) => `<${p}-card><strong slot="header">Card ${i}</strong><p>${TEXT}</p><div slot="footer">Footer ${i}</div></${p}-card>`, ['card']) } },
  callout: { count: 100, each: (el, t, i) => { el.querySelector('p').textContent = `Message ${t}-${i}. ${TEXT}`; }, libs: {
    'lyra-ui': { use: ['callout'], tag: 'lr-callout', html: () => `<lr-callout variant="warning"><p>${TEXT}</p></lr-callout>` },
    shoelace: { use: ['alert'], tag: 'sl-alert', html: () => `<sl-alert variant="warning" open><p>${TEXT}</p></sl-alert>` },
    webawesome: { use: ['callout'], tag: 'wa-callout', html: () => `<wa-callout variant="warning"><p>${TEXT}</p></wa-callout>` },
    fluent: { use: ['message-bar'], tag: 'fluent-message-bar', html: () => `<fluent-message-bar intent="warning"><p>${TEXT}</p></fluent-message-bar>` } } },
  breadcrumb: { count: 50, each: (el, t, i) => { el.lastElementChild.textContent = `Page ${t}-${i}`; }, libs: same((i, p) => `<${p}-breadcrumb label="Path">${range(5, k => `<${p}-breadcrumb-item href="#${k}">${name(k)}</${p}-breadcrumb-item>`)}</${p}-breadcrumb>`, ['breadcrumb', 'breadcrumb-item']) },
  rating: { count: 100, each: prop('value', (t, i) => (t + i) % 6), libs: same((i, p) => `<${p}-rating label="Rating ${i}" value="${i % 6}"></${p}-rating>`, ['rating']) },
  divider: { count: 500, libs: { ...same((i, p) => `<${p}-divider></${p}-divider>`, ['divider']),
    material: { use: ['divider/divider'], tag: 'md-divider', html: () => '<md-divider></md-divider>' }, fluent: { use: ['divider'], tag: 'fluent-divider', html: () => '<fluent-divider></fluent-divider>' } } },
  skeleton: { count: 200, libs: same((i, p) => `<${p}-skeleton effect="sheen" style="inline-size:200px;block-size:16px"></${p}-skeleton>`, ['skeleton']) },
  'copy-button': { count: 100, each: prop('value', (t, i) => `value ${t}-${i}`), libs: same((i, p) => `<${p}-copy-button value="value ${i}"></${p}-copy-button>`, ['copy-button']) },
  'qr-code': { count: 20, each: prop('value', (t, i) => `https://example.com/${t}/${i}`), libs: same((i, p) => `<${p}-qr-code value="https://example.com/${i}" label="Code ${i}"></${p}-qr-code>`, ['qr-code']) },
  'format-number': { count: 500, each: prop('value', (t, i) => t * 1000.5 + i), libs: same((i, p) => `<${p}-format-number type="currency" currency="EUR" lang="en" value="${i * 1000.5}"></${p}-format-number>`, ['format-number']) },
  'format-date': { count: 500, each: prop('date', (t, i) => new Date(1.77e12 + (t * 500 + i) * 864e5)), libs: same((i, p) => `<${p}-format-date month="long" day="numeric" year="numeric" lang="en" date="2026-03-0${1 + (i % 9)}T09:00:00Z"></${p}-format-date>`, ['format-date']) },
  'relative-time': { count: 500, each: prop('date', (t, i) => new Date(Date.now() - (t * 500 + i) * 36e5)), libs: same((i, p) => `<${p}-relative-time lang="en" date="2026-03-0${1 + (i % 9)}T09:00:00Z"></${p}-relative-time>`, ['relative-time']) },
  'split-panel': { count: 20, each: prop('position', (t, i) => 20 + ((t * 7 + i) % 60)), libs: same((i, p) => `<${p}-split-panel position="50" style="block-size:80px"><div slot="start">${name(i)}</div><div slot="end">${TEXT}</div></${p}-split-panel>`, ['split-panel']) },
  'image-comparison': { count: 20, each: prop('position', (t, i) => 20 + ((t * 7 + i) % 60)), libs: Object.fromEntries([['lyra-ui', 'lr-image-comparer'], ['shoelace', 'sl-image-comparer'], ['webawesome', 'wa-comparison']].map(([lib, tag]) => [lib, { use: [tag.slice(3)], tag, html: () => `<${tag} style="inline-size:320px"><img slot="before" alt="Before" width="320" height="180" src="${PICTURE('navy')}"><img slot="after" alt="After" width="320" height="180" src="${PICTURE('teal')}"></${tag}>` }])) },
  carousel: { count: 5, each: (el, t) => el.goToSlide(t % 6, 'instant'), libs: same((i, p) => `<${p}-carousel navigation pagination style="inline-size:400px">${range(6, k => `<${p}-carousel-item><img alt="${name(k)}" width="320" height="180" src="${PICTURE(['navy', 'teal'][k % 2])}"></${p}-carousel-item>`)}</${p}-carousel>`, ['carousel', 'carousel-item']) },
  'color-picker': { count: 50, each: prop('value', (t, i) => `#${((t * 99991 + i * 7919) % 0xffffff).toString(16).padStart(6, '0')}`), libs: same((i, p) => `<${p}-color-picker label="Color ${i}" value="#336699"></${p}-color-picker>`, ['color-picker']) },
  'number-input': { count: 100, each: prop('value', (t, i) => String(t * 100 + i)), libs: same((i, p) => `<${p}-number-input label="Amount ${i}" value="${i}"></${p}-number-input>`, ['number-input'], LW) },
  'time-input': { count: 50, each: prop('value', (t, i) => `${String((t + i) % 24).padStart(2, '0')}:30`), libs: same((i, p) => `<${p}-time-input label="Start ${i}" value="09:30"></${p}-time-input>`, ['time-input'], LW) },
  'date-parts-input': { count: 50, each: prop('value', (t, i) => `2026-0${1 + (t % 9)}-${10 + (i % 18)}`), libs: same((i, p) => `<${p}-known-date label="Birthday ${i}" value="2026-03-01"></${p}-known-date>`, ['known-date'], LW) },
  'otp-input': { count: 50, each: prop('value', (t, i) => String(100000 + t * 1000 + i)), libs: same((i, p) => `<${p}-otp-input label="Code ${i}" value="123456"></${p}-otp-input>`, ['otp-input'], LW) },
  pagination: { count: 50, each: prop('page', (t, i) => 1 + ((t * 3 + i) % 50)), libs: same((i, p) => `<${p}-pagination total="500" page-size="10" page="${1 + (i % 50)}"></${p}-pagination>`, ['pagination'], LW) },
  stepper: { count: 20, each: prop('active', (t, i) => `s${(t + i) % 5}`), libs: same((i, p) => `<${p}-stepper active="s0" label="Checkout">${range(5, k => `<${p}-step name="s${k}">${name(k)}<span slot="description">Step ${k}</span></${p}-step>`)}</${p}-stepper>`, ['stepper', 'step'], LW) },
  timeline: { count: 10, each: (el, t) => { [...el.children].forEach((item, k) => { item.variant = (t + k) % 2 ? 'success' : 'neutral'; }); }, libs: same((i, p) => `<${p}-timeline label="History">${range(20, k => `<${p}-timeline-item>${name(k)}: ${TEXT}</${p}-timeline-item>`)}</${p}-timeline>`, ['timeline', 'timeline-item'], LW) },
  'checkbox-group': { count: 50, each: (el, t, i) => { [...el.children].forEach((box, k) => { box.checked = (t + i + k) % 2 === 0; }); }, libs: same((i, p) => `<${p}-checkbox-group label="Options ${i}">${range(5, k => `<${p}-checkbox value="${k}">${name(k)}</${p}-checkbox>`)}</${p}-checkbox-group>`, ['checkbox-group', 'checkbox'], LW) },
  'toast-item': { count: 20, each: (el, t, i) => { el.querySelector('p').textContent = `Saved ${t}-${i}`; }, libs: same((i, p) => `<${p}-toast-item duration="0"><p>Saved ${i}</p></${p}-toast-item>`, ['toast-item'], LW) },
  'code-highlight': { count: 10, libs: {
    'lyra-ui': { use: ['code-block'], tag: 'lr-code-block', html: () => '<lr-code-block language="javascript"></lr-code-block>', init: el => { el.code = CODE; }, each: (el, t) => { el.code = `${CODE}// ${t}\n`; } },
    webawesome: { use: ['code-highlighter'], tag: 'wa-code-highlighter', html: () => '<wa-code-highlighter language="javascript"></wa-code-highlighter>', init: el => { el.code = CODE; }, each: (el, t) => { el.code = `${CODE}// ${t}\n`; } } } },
  markdown: { count: 5, libs: {
    'lyra-ui': { use: ['markdown'], tag: 'lr-markdown', html: () => '<lr-markdown></lr-markdown>', init: el => { el.content = MARKDOWN(0); }, each: (el, t) => { el.content = MARKDOWN(t); } },
    webawesome: { use: ['markdown'], tag: 'wa-markdown', html: () => `<wa-markdown><script type="text/markdown">${MARKDOWN(0)}</script></wa-markdown>`, each: (el, t) => { el.querySelector('script').textContent = MARKDOWN(t); } } } },
};
