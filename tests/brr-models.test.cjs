const test = require('node:test');
const assert = require('node:assert/strict');

global.window = {};
require('../brr-models.js');
require('../brr-battery-models.js');
const M = window.BRR_MODELS;

test('every block state of the plant viewer points to exported models and textures', () => {
  const models = new Set();
  for (const state of Object.values(M.states)) {
    const entries = state.variants ? Object.values(state.variants) : state.multipart.map(part => part.apply);
    for (const entry of entries) for (const variant of [].concat(entry)) models.add(variant.model);
  }
  for (const id of models) {
    if (id.endsWith('block/invisible')) continue;
    assert.ok(M.models[id], 'missing model ' + id);
    for (const element of M.models[id].el) for (const face of Object.values(element.faces))
      assert.ok(M.textures[face.t], 'missing texture ' + face.t + ' in ' + id);
  }
});

test('fluids, heated coolants and glass corner sprites are exported', () => {
  for (const fluid of Object.values(M.fluids)) assert.ok(M.textures[fluid.t], fluid.t);
  for (const prefix of Object.values(M.glassPatches))
    for (const edge of ['tlr', 'blr', 'tbl', 'tbr']) assert.ok(M.textures[prefix + edge], prefix + edge);
  for (const channel of ['hot_channel', 'cold_channel']) for (const shape of ['connected_tb', 'connected_bn'])
    assert.ok(M.models['biggerreactorsrework:block/heat_exchanger/' + channel + '/' + shape]);
});

test('the live terminal screens of every machine are exported', () => {
  const screens = { reactor: ['active_solid', 'active_liquid', 'gauges'], turbine: ['active', 'gauges', 'rotor'], heat_exchanger: ['active', 'gauges'], battery: ['active', 'gauges'] };
  for (const [machine, names] of Object.entries(screens)) for (const name of names) {
    const texture = M.textures[`biggerreactorsrework:block/${machine}/terminal/${name}`];
    assert.ok(texture, machine + ' ' + name); assert.equal(texture.w, 32);
    if (name.startsWith('active')) assert.ok(texture.anim.n > 1, machine + ' ' + name);
  }
});
