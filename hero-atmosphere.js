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
    vec2 f = fract(css / cell);
    float pick = hash(id);
    vec2 spot = 0.2 + 0.6 * vec2(hash(id + 7.1), hash(id + 3.7));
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
})();
