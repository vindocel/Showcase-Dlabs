(() => {
  const isVersion = value => typeof value === 'string' && /^\d+\.\d+(?:\.\d+)*(?:[-_][a-z\d.-]+)?$/i.test(value);
  const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
  function compareVersions(a, b) {
    const x = a.split(/[._-]/), y = b.split(/[._-]/);
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const left = x[i] ?? '0', right = y[i] ?? '0';
      const order = /^\d+$/.test(left) && /^\d+$/.test(right) ? Number(left) - Number(right) : left.localeCompare(right, 'en', { numeric: true });
      if (order) return order;
    }
    return 0;
  }
  const versionsFor = file => [...new Set([...(Array.isArray(file?.versions) ? file.versions : []), file?.version].filter(isVersion))].sort((a, b) => compareVersions(b, a));
  function normalize(project, expectedId = window.DFM_PROJECT_CONFIG?.curseforgeProjectId || 1733017) {
    if (project?.id !== expectedId) throw new Error('Unexpected CFWidget project.');
    const files = Array.isArray(project.files) ? project.files : [];
    let latest = versionsFor(project.download).length ? project.download : null;
    if (!latest) {
      const available = files.filter(f => versionsFor(f).length && Number.isFinite(Date.parse(f.uploaded_at)));
      for (const type of ['release', 'beta', 'alpha']) {
        latest = available.filter(f => f.type === type).sort((a, b) => Date.parse(b.uploaded_at) - Date.parse(a.uploaded_at) || b.id - a.id)[0];
        if (latest) break;
      }
    }
    const newestVersions = versionsFor(latest);
    return {
      projectId: expectedId, source: 'cfwidget',
      latestMinecraftVersion: newestVersions[0] || null,
      minecraftVersions: [...new Set([...files.flatMap(versionsFor), ...newestVersions])].sort((a, b) => compareVersions(b, a)),
      downloads: count(project.downloads?.total),
      latestFile: latest ? { id: latest.id, name: latest.display || latest.name || '', publishedAt: latest.uploaded_at || null, releaseType: latest.type || null } : null,
    };
  }
  function normalizeCurseTools(response, expectedId) {
    const project = response?.data;
    if (project?.id !== expectedId) throw new Error('Unexpected CurseForge project.');
    const releaseTypes = { 1: 'release', 2: 'beta', 3: 'alpha' };
    const files = (Array.isArray(project.latestFiles) ? project.latestFiles : [])
      .filter(file => file?.modId === expectedId && file.isAvailable !== false && !file.isServerPack)
      .map(file => ({
        id: file.id, display: file.displayName, name: file.fileName, versions: file.gameVersions,
        uploaded_at: file.fileDate, type: releaseTypes[file.releaseType]
      }));
    const info = normalize({
      id: project.id, downloads: { total: project.downloadCount },
      download: files.find(file => file.id === project.mainFileId), files
    }, expectedId);
    info.source = 'curse.tools';
    return info;
  }
  function normalizeModrinth(project, expectedId) {
    if (!project || project.id !== expectedId) throw new Error('Unexpected Modrinth project.');
    return { projectId: expectedId, downloads: count(project.downloads) };
  }
  function totalDownloads(curseforge, modrinth) {
    const counts = [count(curseforge), count(modrinth)].filter(n => n !== null);
    return counts.length ? counts.reduce((sum, n) => sum + n, 0) : null;
  }
  window.DFM_CFWidget = { normalize, normalizeCurseTools, normalizeModrinth, totalDownloads, count, isVersion, compareVersions };
})();
