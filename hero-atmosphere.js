/* Soft light behind the hero: slow bands in the mod's own colours, a glow behind the block and small glints that
   wake up near the cursor. One WebGL2 fragment shader, no libraries. It sits behind the hero content, pauses when
   the hero is off screen or the tab is hidden, and draws a single still frame when the visitor asks for less motion.
   Without WebGL2 nothing is added and the page keeps its plain background. */
(() => {
  'use strict';
  const hero = document.querySelector('.hero');
  if (!hero) return;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const VERTEX = `#version 300 es
  void main() {
    vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
    gl_Position = vec4(p, 0.0, 1.0);
  }`;
  const FRAGMENT = `#version 300 es
  precision highp float;
  out vec4 color;
  uniform vec2 size;        // drawing buffer, pixels
  uniform float scale;      // buffer pixels per CSS pixel
  uniform float time;
  uniform vec3 colorA;      // mod accent
  uniform vec3 colorB;      // mod secondary
  uniform vec2 focus;       // block centre, 0..1 (y up)
  uniform vec3 pointer;     // CSS px (y up), z = presence 0..1

  float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // Integer hash for the glints: the same arithmetic runs in JavaScript (glintAt), so the electric arcs can find
  // exactly where each glint is.
  uint ihash(uint x, uint y, uint z) {
    uint h = x * 1664525u + y * 1013904223u + z * 2654435761u;
    h ^= h >> 16; h *= 0x7feb352du; h ^= h >> 15; h *= 0x846ca68bu; h ^= h >> 16;
    return h;
  }
  float cellHash(vec2 id, uint salt) { return float(ihash(uint(id.x), uint(id.y), salt)) / 4294967295.0; }

  // Two slow, crossing ribbons of light.
  float ribbon(vec2 q, float t, float offset) {
    float wave = sin(q.x * 1.6 + t * 0.21 + offset + 1.4 * sin(q.x * 0.7 - t * 0.13 + offset));
    float centre = 0.18 * wave + 0.12 * sin(q.x * 3.1 + t * 0.17 + offset * 2.0);
    float d = abs(q.y - centre - offset * 0.12);
    return exp(-d * d * 22.0);
  }

  void main() {
    vec2 frag = gl_FragCoord.xy;
    vec2 uv = frag / size;
    float aspect = size.x / size.y;
    vec2 q = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);
    float t = time;

    float a = ribbon(q, t, 0.0);
    float b = ribbon(q * vec2(0.9, 1.1) + vec2(0.7, 0.0), t * 0.8, 1.9);
    vec2 toFocus = (uv - focus) * vec2(aspect, 1.0);
    float glow = exp(-dot(toFocus, toFocus) * 5.5);

    vec3 light = colorA * (a * 0.16 + glow * 0.14) + colorB * (b * 0.12 + glow * 0.07);

    // Cursor: a faint pool of light plus glints that only show up near it.
    vec2 css = frag / scale;
    vec2 toPointer = (css - pointer.xy) / 320.0;
    float near = exp(-dot(toPointer, toPointer)) * pointer.z;
    light += mix(colorA, colorB, 0.35) * near * 0.06;

    float cell = 26.0;
    vec2 id = floor(css / cell);
    float pick = cellHash(id, 1u);
    vec2 spot = 0.2 + 0.6 * vec2(cellHash(id, 2u), cellHash(id, 3u));
    // Square, pixel-like glints (Minecraft style): distance measured as the larger of the two axes, snapped to
    // whole CSS pixels, so each glint is a crisp little block with a fainter square halo.
    vec2 offset = floor(css) - floor((id + spot) * cell);
    float away = max(abs(offset.x + 0.5), abs(offset.y + 0.5));
    float side = pick > 0.93 ? 2.0 : 1.5;
    float twinkle = 0.5 + 0.5 * sin(t * (1.2 + pick * 2.4) + pick * 40.0);
    vec2 cellPos = (id + spot) * cell;
    vec2 toCell = (cellPos - pointer.xy) / 220.0;
    float wake = exp(-dot(toCell, toCell)) * pointer.z;
    float block = step(away, side) + step(away, side + 2.0) * 0.18;
    float glint = step(0.8, pick) * block * (0.1 + 0.9 * wake) * twinkle;
    light += mix(vec3(1.0), colorA, 0.45) * glint * 0.7;

    // Fade towards the top and bottom edges so the band blends into the page.
    float edge = smoothstep(0.0, 0.22, uv.y) * smoothstep(1.0, 0.7, uv.y);
    light *= edge;
    light += (hash(frag + t) - 0.5) / 255.0; // dither against banding
    float alpha = clamp(max(light.r, max(light.g, light.b)) * 1.6, 0.0, 1.0);
    color = vec4(light, alpha);
  }`;

  function compile(type, source) {
    const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (error) { console.warn('hero-atmosphere:', error); return; }
  gl.useProgram(program); gl.bindVertexArray(gl.createVertexArray());
  const uniform = name => gl.getUniformLocation(program, name);
  const u = { size: uniform('size'), scale: uniform('scale'), time: uniform('time'), colorA: uniform('colorA'), colorB: uniform('colorB'), focus: uniform('focus'), pointer: uniform('pointer') };

  // Colours come from the page's own palette (--accent and --violet), so each mod keeps its look.
  function rgb(value, fallback) {
    const probe = document.createElement('i'); probe.style.color = value || fallback; document.body.append(probe);
    const parts = getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(n => n / 255); probe.remove();
    return parts;
  }
  const root = getComputedStyle(document.body);
  gl.uniform3fv(u.colorA, rgb(root.getPropertyValue('--accent').trim(), '#52d9db'));
  gl.uniform3fv(u.colorB, rgb(root.getPropertyValue('--violet').trim(), '#9366de'));

  canvas.className = 'hero-atmosphere'; canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  let scale = 1, width = 0, height = 0, top = 0;
  function layout() {
    const box = hero.getBoundingClientRect();
    top = box.top + scrollY; width = document.documentElement.clientWidth; height = Math.round(box.height + 120);
    canvas.style.top = (top - 60) + 'px'; canvas.style.height = height + 'px';
    scale = Math.min(devicePixelRatio || 1, 1.5); // full CSS-pixel resolution keeps the square glints crisp
    canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u.size, canvas.width, canvas.height); gl.uniform1f(u.scale, scale);
    const model = hero.querySelector('.hero-model img, .hero-model, .hero-visual');
    const m = (model || hero).getBoundingClientRect(), c = canvas.getBoundingClientRect();
    gl.uniform2f(u.focus, (m.left + m.width / 2 - c.left) / Math.max(1, c.width), 1 - (m.top + m.height / 2 - c.top) / Math.max(1, c.height));
    draw(performance.now());
  }

  const pointer = { x: -9999, y: -9999, z: 0, target: 0 };
  addEventListener('pointermove', event => {
    if (event.pointerType === 'touch') return;
    const c = canvas.getBoundingClientRect();
    pointer.x = event.clientX - c.left; pointer.y = c.height - (event.clientY - c.top);
    pointer.target = event.clientY >= c.top && event.clientY <= c.bottom ? 1 : 0;
    wake();
  }, { passive: true });
  document.addEventListener('pointerleave', () => { pointer.target = 0; });

  const start = performance.now();
  function draw(now) {
    pointer.z += (pointer.target - pointer.z) * .08;
    gl.uniform1f(u.time, reduced.matches ? 12 : (now - start) / 1000);
    gl.uniform3f(u.pointer, pointer.x, pointer.y, reduced.matches ? 0 : pointer.z);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // About 30 frames per second is plenty for light this slow; nothing runs off screen or in a hidden tab.
  let visible = true, frame = 0, last = 0;
  function loop(now) {
    frame = 0;
    if (!visible || document.hidden || reduced.matches) return;
    if (now - last >= 32) { last = now; draw(now); }
    frame = requestAnimationFrame(loop);
  }
  function wake() { if (!frame && visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(loop); }
  new IntersectionObserver(entries => { visible = entries[0].isIntersecting; wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener?.('change', () => { draw(performance.now()); wake(); });
  new ResizeObserver(layout).observe(hero);
  addEventListener('load', layout);
  layout(); wake();
  requestAnimationFrame(() => canvas.classList.add('is-ready'));

  /* Dimensional Flux only: small electric arcs jump from the cursor to the nearest glints, since the mod is about
     sending energy. The glint positions come from the same integer hash as the shader, so each arc lands on a real
     glint. Pixel-snapped, short-lived and drawn on a 2D canvas above the light; off for touch and reduced motion. */
  if (document.body.dataset.mod !== 'flux') return;
  const CELL = 26, REACH = 170;
  function ihash(x, y, z) {
    let h = (Math.imul(x, 1664525) + Math.imul(y, 1013904223) + Math.imul(z, 2654435761 | 0)) >>> 0;
    h ^= h >>> 16; h = Math.imul(h, 0x7feb352d) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x846ca68b) >>> 0; h ^= h >>> 16;
    return h >>> 0;
  }
  const h01 = (x, y, z) => Math.fround(Math.fround(ihash(x, y, z)) / 4294967295);
  function glintAt(ix, iy) {
    if (ix < 0 || iy < 0 || h01(ix, iy, 1) < 0.8) return null;
    return { x: Math.floor((ix + 0.2 + 0.6 * h01(ix, iy, 2)) * CELL), y: Math.floor((iy + 0.2 + 0.6 * h01(ix, iy, 3)) * CELL), key: ix + ':' + iy };
  }
  function nearestGlints(px, py, count) {
    const found = [], r = Math.ceil(REACH / CELL), cx = Math.floor(px / CELL), cy = Math.floor(py / CELL);
    for (let iy = cy - r; iy <= cy + r; iy++) for (let ix = cx - r; ix <= cx + r; ix++) {
      const g = glintAt(ix, iy); if (!g) continue;
      const d = Math.hypot(g.x - px, g.y - py); if (d > 40 && d < REACH) found.push({ ...g, d });
    }
    // The nearest few, in a slightly random order, so the arcs hop between neighbouring glints.
    return found.sort((a, b) => a.d - b.d).slice(0, 4).sort(() => Math.random() - 0.5).slice(0, count);
  }

  const arcs = document.createElement('canvas'); arcs.className = 'hero-arcs'; arcs.setAttribute('aria-hidden', 'true');
  canvas.after(arcs);
  const ctx = arcs.getContext('2d');
  const accent = root.getPropertyValue('--accent').trim() || '#52d9db';
  const violet = '#b38cff'; // a lighter --violet, so the purple arcs read as bright as the blue ones
  let dpr = 1, cssW = 0, cssH = 0;
  function sizeArcs() {
    cssW = canvas.clientWidth; cssH = canvas.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2);
    arcs.style.top = canvas.style.top; arcs.style.height = canvas.style.height;
    arcs.width = Math.round(cssW * dpr); arcs.height = Math.round(cssH * dpr);
  }
  new ResizeObserver(sizeArcs).observe(canvas); sizeArcs();

  // A bolt: midpoint displacement from cursor to glint, snapped to whole pixels for a blocky look.
  function bolt(x1, y1, x2, y2, rough) {
    let points = [[x1, y1], [x2, y2]];
    for (let pass = 0; pass < 4; pass++) {
      const next = [points[0]];
      for (let i = 1; i < points.length; i++) {
        const [ax, ay] = points[i - 1], [bx, by] = points[i], len = Math.hypot(bx - ax, by - ay);
        const off = (Math.random() - 0.5) * len * rough;
        next.push([(ax + bx) / 2 + (-(by - ay) / (len || 1)) * off, (ay + by) / 2 + ((bx - ax) / (len || 1)) * off], points[i]);
      }
      points = next;
    }
    return points.map(([x, y]) => [Math.round(x), Math.round(y)]);
  }
  // The arcs stay inside the hero band: below the header line and above the strip that follows the hero.
  const header = document.querySelector('.site-header');
  const band = { top: 0, bottom: 0 };
  function measureBand() {
    const c = arcs.getBoundingClientRect(), h = hero.getBoundingClientRect();
    const next = hero.nextElementSibling?.getBoundingClientRect();
    band.top = Math.max(0, (header ? header.getBoundingClientRect().bottom : h.top) - c.top) + 6;
    band.bottom = Math.min(c.height, (next && next.top > h.top ? Math.min(h.bottom, next.top) : h.bottom) - c.top) - 6;
  }
  const inBand = y => y >= band.top && y <= band.bottom; // y measured from the top (2D canvas coordinates)
  const live = [];
  let lastSpawn = 0, lastMove = 0, arcFrame = 0;
  function spawn(now) {
    const targets = nearestGlints(pointer.x, pointer.y, 6).filter(g => inBand(cssH - g.y)).slice(0, Math.random() < 0.3 ? 2 : 1);
    // Mostly the mod's blue, now and then a purple arc (the title runs from blue to purple too).
    targets.forEach(g => { if (!live.some(a => a.key === g.key)) live.push({ key: g.key, x: g.x, y: cssH - g.y, born: now, life: 260 + Math.random() * 160, color: Math.random() < 0.3 ? violet : accent }); });
  }
  function stroke(points, width, style, alpha) {
    ctx.globalAlpha = alpha; ctx.strokeStyle = style; ctx.lineWidth = width; ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  }
  function arcLoop(now) {
    arcFrame = 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cssW, cssH);
    measureBand();
    const inside = pointer.target > 0 && !reduced.matches && inBand(cssH - pointer.y);
    if (inside && now - lastMove < 450 && now - lastSpawn > 110) { lastSpawn = now; spawn(now); }
    const cx = Math.round(pointer.x), cy = Math.round(cssH - pointer.y);
    ctx.save(); ctx.beginPath(); ctx.rect(0, band.top, cssW, Math.max(0, band.bottom - band.top)); ctx.clip();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'miter'; ctx.lineCap = 'square';
    for (let i = live.length - 1; i >= 0; i--) {
      const a = live[i], age = (now - a.born) / a.life;
      if (age >= 1 || !inside) { live.splice(i, 1); continue; }
      const fade = (1 - age) * (0.65 + Math.random() * 0.35); // flicker
      const points = bolt(cx, cy, a.x, a.y, 0.28);
      stroke(points, 4, a.color, 0.16 * fade);
      stroke(points, 2, a.color, 0.45 * fade);
      stroke(points, 1, '#ffffff', 0.85 * fade);
      if (Math.random() < 0.35) { const mid = points[Math.floor(points.length / 2)]; stroke(bolt(mid[0], mid[1], mid[0] + (Math.random() - 0.5) * 40, mid[1] + (Math.random() - 0.5) * 40, 0.4), 1, a.color, 0.5 * fade); }
      ctx.globalAlpha = fade; ctx.fillStyle = '#ffffff'; ctx.fillRect(a.x - 2, a.y - 2, 4, 4); // the glint lights up
      ctx.globalAlpha = 0.35 * fade; ctx.fillStyle = a.color; ctx.fillRect(a.x - 4, a.y - 4, 8, 8);
    }
    ctx.restore(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    if (live.length || (inside && now - lastMove < 450)) arcFrame = requestAnimationFrame(arcLoop);
  }
  addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || reduced.matches) return;
    lastMove = performance.now();
    if (!arcFrame) arcFrame = requestAnimationFrame(arcLoop);
  }, { passive: true });
})();
