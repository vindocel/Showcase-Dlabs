/* Skeleton and reveal for the heavy pictures (catalog thumbnails and the hero block). While a picture loads its frame
   shows a soft pulsing placeholder; once it is decoded the placeholder fades out and the picture fades in, un-blurring.
   Pictures that are already in the cache appear at once, without the effect. The class on <html> is only set here, so
   without JavaScript every picture shows normally. */
(() => {
  'use strict';
  const SELECTOR = '.asset-thumb img, .hero-model img';
  document.documentElement.classList.add('reveal-images');
  function settle(img) {
    if (img.dataset.reveal) return;
    const frame = img.closest('.asset-thumb, .hero-model');
    if (img.complete && img.naturalWidth) { img.dataset.reveal = 'instant'; frame?.classList.add('is-loaded'); return; }
    img.dataset.reveal = 'waiting'; frame?.classList.add('is-loading');
    const done = () => {
      img.dataset.reveal = 'shown';
      requestAnimationFrame(() => { frame?.classList.remove('is-loading'); frame?.classList.add('is-loaded'); });
    };
    const ready = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(done);
    img.addEventListener('load', ready, { once: true });
    img.addEventListener('error', done, { once: true });
  }
  const scan = root => root.querySelectorAll?.(SELECTOR).forEach(settle);
  scan(document);
  new MutationObserver(records => records.forEach(record => record.addedNodes.forEach(node => {
    if (node.nodeType !== 1) return;
    if (node.matches(SELECTOR)) settle(node); else scan(node);
  }))).observe(document.documentElement, { childList: true, subtree: true });
})();
