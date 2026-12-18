/* State selector of the 3D window. Short sets of states stay a segmented control whose highlight slides between
   options. When there are four or more states (the Battery) or a label does not fit on one line (the Configurator's
   "wrench mode"), they become the shared dropdown from picker.js: one button with the current state and its colour
   dot, opening the list. Options keep their data-state attribute, so the click handler in app.js works for both. */
(() => {
  'use strict';
  const MENU_FROM = 4;
  let lastAsset = null;

  function segmented(controls, buttons, asset) {
    controls.classList.remove('as-menu');
    let pill = controls.querySelector(':scope > .segmented-pill');
    if (!pill) { pill = document.createElement('span'); pill.className = 'segmented-pill'; pill.setAttribute('aria-hidden', 'true'); }
    // Keep the pill node in place so its position can transition from the previous option.
    [...controls.children].forEach(child => { if (child !== pill) child.remove(); });
    if (!pill.isConnected) controls.prepend(pill);
    controls.append(...buttons);
    const jump = asset !== lastAsset;
    const place = () => {
      const pressed = buttons.find(b => b.getAttribute('aria-pressed') === 'true');
      if (!pressed || !pressed.offsetWidth) { pill.style.opacity = '0'; return; }
      if (jump) pill.style.transition = 'none';
      pill.style.opacity = '1';
      pill.style.width = pressed.offsetWidth + 'px'; pill.style.height = pressed.offsetHeight + 'px';
      pill.style.transform = `translate(${pressed.offsetLeft}px, ${pressed.offsetTop}px)`;
      pill.dataset.state = pressed.dataset.state;
      if (jump) { void pill.offsetWidth; pill.style.transition = ''; }
    };
    place(); requestAnimationFrame(place);
  }

  // A label that wraps (taller than its neighbours or wider than its button) means the row is too tight.
  function tooTight(buttons) {
    const visible = buttons.filter(b => b.offsetWidth);
    if (!visible.length) return false;
    const lowest = Math.min(...visible.map(b => b.offsetHeight));
    return visible.some(b => b.scrollWidth > b.clientWidth + 1 || b.offsetHeight > lowest + 2 || b.offsetHeight > 40);
  }

  function menu(controls, buttons) {
    controls.classList.add('as-menu');
    const items = buttons.map(b => ({ value: b.dataset.state, label: b.textContent, state: b.dataset.state, selected: b.getAttribute('aria-pressed') === 'true', disabled: b.disabled, data: { state: b.dataset.state } }));
    const picker = window.DFM_PICKER.create({ items, label: controls.getAttribute('aria-label') || '' });
    picker.list.addEventListener('click', event => { if (event.target.closest('[data-state]')) picker.wrap.dataset.refocus = '1'; });
    controls.replaceChildren(picker.wrap);
  }

  window.DFM_STATE_CONTROLS = {
    render(controls, buttons, asset) {
      const refocus = controls.querySelector('.state-menu')?.dataset.refocus || (controls.classList.contains('as-menu') && controls.contains(document.activeElement));
      if (buttons.length >= MENU_FROM || !window.DFM_PICKER) {
        if (window.DFM_PICKER) menu(controls, buttons); else controls.replaceChildren(...buttons);
      } else {
        segmented(controls, buttons, asset);
        if (!controls.hidden && tooTight(buttons)) menu(controls, buttons.map(b => b));
      }
      if (refocus) controls.querySelector('.state-menu-toggle')?.focus();
      lastAsset = asset;
    }
  };
})();
