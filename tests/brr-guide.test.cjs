const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const locales = { en: JSON.parse(read('i18n/en.json')), pt: JSON.parse(read('i18n/pt.json')) };
function guide(lang) {
  const ctx = { window: { DFM_I18N: { t: key => locales[lang].messages[key] ?? locales.en.messages[key] ?? key } } };
  for (const file of ['bigger-reactors-guide-data.js', 'localize-data.js']) vm.runInNewContext(read(file), ctx);
  return ctx.window;
}
const { structure } = require('../brr-plant.js');

test('the guide has the six chapters of the book, without the calculator, in both languages', () => {
  for (const lang of ['en', 'pt']) {
    const { DFM_GUIDE: data } = guide(lang), text = JSON.stringify(data);
    assert.deepEqual([...data.chapters].map(c => c.id), ['start', 'materials', 'reactor', 'turbine', 'battery', 'exchanger']);
    assert.ok(!text.includes('i18n:') && !text.includes('%s') && !text.includes('calculator'), lang);
    for (const key of Object.keys(locales.en.messages)) if (key.startsWith('guide.biggerreactorsrework.')) assert.ok(locales.pt.messages[key], key);
  }
});

test('every block of the guide resolves, and every item has a name and an icon file', () => {
  const { DFM_GUIDE: data, DFM_ICONS: icons } = guide('pt');
  const sources = { recipe: data.recipes, process: data.processes, table: data.tables, structure: data.structures };
  for (const block of data.chapters.flatMap(c => c.blocks)) if (sources[block.type]) assert.ok(sources[block.type][block.id], block.type + ' ' + block.id); else assert.ok(block.text);
  for (const id of Object.keys(data.names)) { assert.ok(icons[id], 'icon of ' + id); assert.ok(fs.existsSync(path.join(root, icons[id])), icons[id]); }
  const used = value => { if (Array.isArray(value)) value.forEach(used); else if (value && typeof value === 'object') { for (const key of ['item', 'tag', 'id']) if (value[key]) assert.ok(data.names[value[key]], value[key]); Object.values(value).forEach(used); } };
  used(Object.values(data.recipes).map(r => [r.key, r.ingredients, r.ingredient, r.result])); used(Object.values(data.processes).map(p => [p.inputs, p.result]));
});

test('the tables hold the default values the book describes', () => {
  const { tables } = guide('en').DFM_GUIDE, row = (table, name) => [...tables[table].rows.find(r => r[0].text === name)].slice(1);
  assert.deepEqual(row('moderators', 'Snow Block'), [1, 1113]);
  assert.deepEqual(row('moderators', 'Diamond Block'), [60, 66750]);
  // Blocks of other mods only show in the game, when their mod is installed.
  for (const table of ['moderators', 'coils']) for (const [{ text, item }] of tables[table].rows) assert.ok(text === 'Air' || /^(minecraft|biggerreactorsrework):/.test(item), text);
  assert.deepEqual(row('coils', 'Iron Block'), [2.75, 500]);
  assert.equal(tables.coolants.rows.length, 3); assert.equal(tables.exchanges.rows.length, 3);
});

test('each 3D model is a closed shell with its terminal and known block models', () => {
  global.window = {}; require('../brr-models.js'); require('../brr-battery-models.js');
  const { structures } = guide('en').DFM_GUIDE;
  assert.deepEqual(Object.keys(structures).sort(), ['active', 'battery', 'exchanger', 'minimal', 'moderated', 'turbine']);
  for (const [id, definition] of Object.entries(structures)) {
    const { parts, size: [w, h, d] } = structure(definition).machines[0].layout;
    let shell = 0;
    for (const position of parts.keys()) { const [x, y, z] = position.split(',').map(Number); if (!x || !y || !z || x === w - 1 || y === h - 1 || z === d - 1) shell++; }
    assert.equal(shell, w * h * d - (w - 2) * (h - 2) * (d - 2), id);
    assert.equal([...parts.values()].filter(([block]) => block.endsWith('_terminal')).length, 1, id);
    for (const [block] of parts.values()) assert.ok(global.window.BRR_MODELS.states[block], block);
  }
});

test('every fluid of the guide has its animation strip', () => {
  const ctx = guide('en'), { DFM_FLUIDS: fluids } = ctx;
  assert.deepEqual(Object.keys(fluids).sort(), ['biggerreactorsrework:frozen_obsidian', 'biggerreactorsrework:heated/frozen_obsidian',
    'biggerreactorsrework:heated/liquid_obsidian', 'biggerreactorsrework:liquid_obsidian', 'biggerreactorsrework:steam', 'minecraft:water']);
  for (const { src, meta } of Object.values(fluids)) {
    const png = fs.readFileSync(path.join(root, src)), width = png.readUInt32BE(16), height = png.readUInt32BE(20);
    assert.equal(width, 16, src); assert.ok(height > width && height % width === 0, src); assert.ok(meta.frametime > 0, src);
    for (const frame of meta.frames || []) assert.ok(frame < height / width, src);
  }
});

test('the Electric Furnace recipe of the miner guide shows its name and picture', () => {
  const ctx = { window: {} }; vm.runInNewContext(read('guide-data.js'), ctx);
  const { recipes, names, icons } = ctx.window.DFM_GUIDE, { id } = recipes.alloy_smelter.result;
  assert.ok(locales.pt.messages[names[id].slice(5)]); assert.ok(fs.existsSync(path.join(root, icons[id])));
});
