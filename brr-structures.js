/* Bigger Reactors Rework guide: the 3D models of the in-game book, drawn by the plant viewer (brr-plant.js).
   Three.js and the block models are only downloaded when a model comes near the screen. */
(() => {
  'use strict';
  const t = (key, vars) => window.DFM_I18N.t(key, vars);
  const SCRIPTS = ['vendor/three.js', 'brr-models.js?v=3', 'brr-battery-models.js?v=1', 'brr-plant.js?v=17'];
  let ready = null;
  const load = src => new Promise((resolve, reject) => {
    const script = document.createElement('script'); script.src = src; script.onload = resolve; script.onerror = () => reject(new Error(src)); document.head.append(script);
  });
  function viewer() {
    ready ??= SCRIPTS.reduce((chain, src) => chain.then(() => load(src)), Promise.resolve()).catch(error => { ready = null; throw error; });
    return ready;
  }
  const el = (tag, cls, text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text !== undefined) node.textContent = text; return node; };

  /** The widget of one model: { element, dispose }. */
  function create(definition) {
    const root = el('figure', 'plant-stage guide-structure'), canvas = el('div', 'plant-canvas');
    const status = el('p', 'guide-structure-status', t('brr.plant.loading'));
    canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', t('brr.guide.model', { name: t('brr.machine.' + definition.kind) })); canvas.append(status);
    const controls = el('div', 'plant-controls'), layer = el('label', 'plant-layer'), layerLabel = el('span'), range = el('input');
    layerLabel.dataset.plant = 'layer-label'; range.type = 'range'; range.min = 0; range.step = 1; range.value = 0; range.max = definition.size[1]; range.dataset.plant = 'layer';
    layerLabel.textContent = t('brr.all_layers'); layer.append(layerLabel, range);
    const walls = el('div', 'plant-toggle'); walls.setAttribute('role', 'group'); walls.setAttribute('aria-label', t('brr.plant.walls')); walls.append(el('span', 'plant-toggle-label', t('brr.plant.walls')));
    for (const [kind, pressed] of [['casing', false], ['glass', true]]) {
      const button = el('button', '', t('brr.plant.walls_' + kind)); button.type = 'button'; button.dataset.walls = kind; button.setAttribute('aria-pressed', String(pressed)); walls.append(button);
    }
    const motion = el('div', 'plant-toggle'), play = el('button', 'plant-play'), icon = el('span');
    play.type = 'button'; play.dataset.plant = 'animation'; icon.setAttribute('aria-hidden', 'true'); play.append(icon, el('b')); motion.append(play);
    controls.append(layer, walls, motion);
    const hint = el('p', 'plant-hint', t('brr.guide.model_hint'));
    // The viewer outlines fluid and energy ports.
    if (definition.parts.some(part => part[4] && !part[3].endsWith('access_port'))) hint.append(' ', el('span', 'plant-key inlet'), t('brr.plant.inlet'), ' ', el('span', 'plant-key outlet'), t('brr.plant.outlet'));
    const parts = el('details', 'guide-structure-parts'); parts.dataset.plant = 'materials'; parts.append(el('summary', '', t('brr.plant.materials')));
    root.append(el('figcaption', '', definition.title), canvas, controls, hint, parts);

    let view = null, closed = false;
    const near = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      near.disconnect();
      viewer().then(() => {
        if (closed) return;
        status.remove(); view = window.BRR_PLANT.mount(root, window.BRR_PLANT.structure(definition), definition.payload, { embedded: true });
      }).catch(() => { status.textContent = t('brr.guide.model_error'); });
    }, { rootMargin: '400px' });
    near.observe(canvas);
    return { element: root, dispose() { closed = true; near.disconnect(); view?.dispose(); } };
  }
  window.BRR_STRUCTURES = { create };
})();
