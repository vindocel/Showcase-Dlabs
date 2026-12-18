/* One dropdown look for every list in the 3D window (state with four or more options, core, variant, tank fluids):
   a button that shows the current choice, with an optional colour dot, and a list that opens below it. The native
   <select> elements stay in the page as the source of truth (app.js reads and writes them); this script only draws
   the menu over them and sends a normal "change" event when the visitor picks an option. */
(() => {
  'use strict';
  const CHEVRON = '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
  let uid = 0;
  const open = new Set();
  document.addEventListener('pointerdown', event => open.forEach(menu => { if (!menu.wrap.contains(event.target)) menu.close(false); }));

  function dotFor(item) {
    const dot = document.createElement('span'); dot.className = 'state-dot';
    if (item.state) dot.dataset.state = item.state;
    if (item.color) dot.style.setProperty('--dot', item.color);
    if (item.empty) dot.classList.add('is-empty');
    return dot;
  }

  /* items: [{ value, label, selected, disabled, state?, color?, empty?, data? }] */
  function create({ items, label, attrs = {} }) {
    const id = 'picker-list-' + (++uid);
    const current = items.find(item => item.selected) || items[0];
    const withDots = items.some(item => item.state || item.color || item.empty);
    const toggle = document.createElement('button'); toggle.type = 'button'; toggle.className = 'state-menu-toggle';
    toggle.setAttribute('aria-haspopup', 'listbox'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-controls', id);
    if (label) toggle.setAttribute('aria-label', label);
    Object.entries(attrs).forEach(([key, value]) => toggle.setAttribute(key, value));
    const text = document.createElement('span'); text.className = 'state-menu-label'; text.textContent = current?.label || '';
    const chevron = document.createElement('span'); chevron.className = 'state-menu-chevron'; chevron.innerHTML = CHEVRON;
    if (withDots && current) toggle.append(dotFor(current));
    toggle.append(text, chevron);
    const list = document.createElement('div'); list.className = 'state-menu-list'; list.id = id; list.setAttribute('role', 'listbox'); list.hidden = true;
    if (label) list.setAttribute('aria-label', label);
    const buttons = items.map(item => {
      const button = document.createElement('button'); button.type = 'button'; button.setAttribute('role', 'option'); button.tabIndex = -1;
      button.dataset.value = item.value; Object.entries(item.data || {}).forEach(([key, value]) => { button.dataset[key] = value; });
      button.setAttribute('aria-selected', String(item === current)); button.disabled = !!item.disabled;
      const name = document.createElement('span'); name.textContent = item.label;
      if (withDots) button.append(dotFor(item));
      button.append(name); list.append(button); return button;
    });
    const wrap = document.createElement('div'); wrap.className = 'state-menu'; wrap.append(toggle, list);
    const options = () => buttons.filter(b => !b.disabled);
    const menu = {
      wrap, toggle, list, buttons,
      open(focusIndex) {
        open.forEach(other => other !== menu && other.close(false));
        list.hidden = false; toggle.setAttribute('aria-expanded', 'true'); open.add(menu);
        // Inside the scrolling side panel, bring the whole list into view.
        list.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
        const all = options(); (all[focusIndex] || all.find(b => b.getAttribute('aria-selected') === 'true') || all[0])?.focus({ preventScroll: true });
      },
      close(focus) { if (list.hidden) return; list.hidden = true; toggle.setAttribute('aria-expanded', 'false'); open.delete(menu); if (focus) toggle.focus(); }
    };
    toggle.addEventListener('click', () => (list.hidden ? menu.open() : menu.close(false)));
    toggle.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); menu.open(event.key === 'ArrowUp' ? options().length - 1 : undefined); }
    });
    list.addEventListener('keydown', event => {
      const all = options(), index = all.indexOf(document.activeElement);
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); menu.close(true); }
      else if (event.key === 'Tab') menu.close(false);
      else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        all[event.key === 'Home' ? 0 : event.key === 'End' ? all.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus();
      }
    });
    return menu;
  }

  /* Draws a picker over a native <select>; call sync() whenever app.js may have changed the select. */
  const enhanced = new Map();
  function enhance(select, describe = () => ({})) {
    if (enhanced.has(select)) return enhanced.get(select);
    const host = document.createElement('div'); host.className = 'select-menu';
    select.classList.add('select-native'); select.tabIndex = -1; select.setAttribute('aria-hidden', 'true');
    select.after(host);
    const entry = { select, host, signature: '' };
    entry.sync = () => {
      if (host.hidden !== select.hidden) host.hidden = select.hidden;
      const labelEl = select.id && document.querySelector(`label[for="${select.id}"]`);
      const label = (labelEl?.textContent || select.getAttribute('aria-label') || '').trim();
      const items = [...select.options].map(option => ({ value: option.value, label: option.textContent, selected: option.value === select.value, disabled: option.disabled, ...describe(option.value) }));
      const signature = label + '|' + select.value + '|' + items.map(i => i.value + ':' + i.label + ':' + (i.disabled ? 1 : 0)).join(',');
      if (signature === entry.signature) return;
      entry.signature = signature;
      const hadFocus = host.contains(document.activeElement);
      const menu = create({ items, label });
      menu.list.addEventListener('click', event => {
        const button = event.target.closest('[data-value]'); if (!button || button.disabled) return;
        menu.close(true);
        if (select.value !== button.dataset.value) { select.value = button.dataset.value; select.dispatchEvent(new Event('change', { bubbles: true })); }
        entry.sync(); host.querySelector('.state-menu-toggle')?.focus();
      });
      host.replaceChildren(menu.wrap);
      if (labelEl) {
        labelEl.id ||= 'picker-label-' + (++uid); menu.toggle.setAttribute('aria-labelledby', labelEl.id);
        // A click on the label goes to the visible button, not to the hidden select.
        if (!labelEl.dataset.picker) { labelEl.dataset.picker = '1'; labelEl.addEventListener('click', event => { const target = document.getElementById(labelEl.htmlFor); const own = target && enhanced.get(target); if (own) { event.preventDefault(); own.host.querySelector('.state-menu-toggle')?.focus(); } }); }
      }
      if (hadFocus) menu.toggle.focus();
    };
    entry.sync(); enhanced.set(select, entry); return entry;
  }
  const syncAll = () => enhanced.forEach(entry => entry.sync());

  window.DFM_PICKER = { create, enhance, syncAll };

  // The 3D window's own lists. Colours: cores as in the miner's terminal, fluids as the tank gauges.
  function init() {
    const inspector = document.querySelector('#inspector');
    if (!inspector) return;
    const fluids = window.DFM_DATA?.tankFluids || {};
    const cores = { basic: '#52d9db', stabilized: '#c6a5ff' };
    const describers = {
      'core-select': value => (cores[value] ? { color: cores[value] } : { empty: true }),
      'tank-fluid-a': value => (fluids[value] ? { color: fluids[value].gauge } : { empty: true }),
      'tank-fluid-b': value => (fluids[value] ? { color: fluids[value].gauge } : { empty: true })
    };
    const scan = () => inspector.querySelectorAll('select').forEach(select => enhance(select, describers[select.id]));
    scan();
    let queued = false;
    new MutationObserver(records => {
      // Ignore the menus' own redraws, so drawing a menu never schedules another pass.
      if (queued || records.every(record => record.target.closest?.('.select-menu') || record.target.classList?.contains('select-menu'))) return;
      queued = true;
      queueMicrotask(() => { queued = false; scan(); syncAll(); });
    }).observe(inspector, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
    inspector.addEventListener('change', event => { if (event.target.matches?.('select')) syncAll(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
