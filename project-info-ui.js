(() => {
  const t=(key,vars)=>window.DFM_I18N.t(key,vars);
  const api = window.DFM_CFWidget;
  if (!api) return;
  const version = document.querySelector('#minecraft-version');
  const total = document.querySelector('#download-total');
  const config = window.DFM_PROJECT_CONFIG;
  const curseforgeId = config?.curseforgeProjectId || 1733017;
  const modrinthId = config?.modrinthProjectId;
  const counts = { curseforge: null, modrinth: null };
  const format = value => new Intl.NumberFormat(window.DFM_I18N?.locale || 'en-US').format(value);
  function renderCounts() {
    if (!total) return;
    const sum = api.totalDownloads(counts.curseforge, counts.modrinth);
    const text = sum === null ? '—' : format(sum), previous = String(total.textContent || '').trim();
    total.textContent = text;
    // A fresh total that differs from the one already shown gets a short pop (not on first paint).
    if (previous && previous !== '—' && previous !== text && total.classList) { total.classList.remove('count-updated'); void total.offsetWidth; total.classList.add('count-updated'); }
  }
  function applyCurseForge(info) {
    if (info?.projectId !== curseforgeId) return false;
    if (version && api.isVersion(info.latestMinecraftVersion)) {
      version.textContent = info.latestMinecraftVersion;
      version.title = t('ui.minecraft_versions',{versions:(Array.isArray(info.minecraftVersions)?info.minecraftVersions:[]).filter(api.isVersion).join(', ')});
    }
    const downloads = api.count(info.downloads);
    if (downloads !== null) counts.curseforge = downloads;
    renderCounts();
    return downloads !== null;
  }
  function applyModrinth(info) {
    if (info?.projectId !== modrinthId) return false;
    const downloads = api.count(info.downloads);
    if (downloads === null) return false;
    counts.modrinth = downloads;
    renderCounts();
    return true;
  }
  const snapshot = window.DFM_PROJECT_INFO;
  applyCurseForge(snapshot);
  renderCounts();
  async function request(url, retryQueued = false) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal });
      if (response.status === 202 && retryQueued) {
        await new Promise(resolve => setTimeout(resolve, 2500));
        return request(url, false);
      }
      if (response.status !== 200) throw new Error('Public data unavailable.');
      return await response.json();
    } finally { clearTimeout(timer); }
  }
  async function load(source, projectId, fetchInfo, apply) {
    const key = `dfm-public-${source}-${projectId}-v1`;
    const readCache = cacheKey => {
      try {
        const entry = JSON.parse(localStorage.getItem(cacheKey));
        if (entry?.info?.projectId === projectId && api.count(entry.info.downloads) !== null
          && Number.isFinite(entry.savedAt) && entry.savedAt <= Date.now()) return entry;
      } catch { /* Storage or its contents may be unavailable. */ }
      return null;
    };
    const cached = readCache(key);
    const isCurseForge = source === 'curseforge';
    const saved = cached || (isCurseForge ? readCache(`dfm-public-cfwidget-${projectId}-v1`) : null);
    if (saved && (!isCurseForge || !(saved.savedAt < Date.parse(snapshot?.updatedAt)))) {
      apply(saved.info);
      if (cached && Date.now() - cached.savedAt < 15 * 60 * 1000) return;
    }
    try {
      const info = await fetchInfo();
      if (apply(info)) {
        try { localStorage.setItem(key, JSON.stringify({ info, savedAt: Date.now() })); } catch {}
      }
    } catch { /* Keep cached or bundled data; one provider never blocks the other. */ }
  }
  async function fetchCurseForge() {
    let primary;
    try {
      primary = api.normalizeCurseTools(await request('https://api.curse.tools/v1/mods/' + curseforgeId), curseforgeId);
      if (primary.downloads !== null) return primary;
    } catch { /* Try the alternate provider on invalid data or request failure. */ }
    try {
      const alternate = api.normalize(await request('https://api.cfwidget.com/' + curseforgeId, true), curseforgeId);
      return alternate.downloads !== null || !primary?.latestMinecraftVersion ? alternate : primary;
    } catch {
      return primary;
    }
  }

  load('curseforge', curseforgeId, fetchCurseForge, applyCurseForge);
  if (typeof modrinthId === 'string' && /^[a-zA-Z0-9_-]+$/.test(modrinthId)) {
    load('modrinth', modrinthId, async () => api.normalizeModrinth(
      await request('https://api.modrinth.com/v2/project/' + encodeURIComponent(modrinthId)), modrinthId
    ), applyModrinth);
  }
})();
