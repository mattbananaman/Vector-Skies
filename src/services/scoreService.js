'use strict';

// Single Responsibility & Dependency Inversion:
// Hybrid high-score service — persists to browser localStorage everywhere (including GitHub Pages)
// and automatically syncs with the optional /api/scores SQLite backend when self-hosted!
(function (root) {
  const VS = (root.VectorSkies = root.VectorSkies || {});

  VS.createScoreService = ({
    storage = root.localStorage,
    storageKey = 'vector-skies.highscores.v1',
    apiBase = '/api/scores',
    fetchImpl = typeof root.fetch === 'function' ? root.fetch.bind(root) : null,
  } = {}) => {
    const highScores = Object.create(null);
    let backendAvailable = false;

    const loadLocal = () => {
      try {
        const raw = storage?.getItem?.(storageKey);
        const saved = raw ? JSON.parse(raw) : null;
        if (saved && typeof saved === 'object') {
          for (const [id, val] of Object.entries(saved)) {
            if (Number.isFinite(val) && val > 0) highScores[id] = Math.floor(val);
          }
        }
      } catch { /* ignore storage errors */ }
      return highScores;
    };

    const saveLocal = () => {
      try { storage?.setItem?.(storageKey, JSON.stringify(highScores)); } catch { /* ignore */ }
    };

    const syncFromBackend = async (onUpdate) => {
      if (!fetchImpl || root.location?.protocol === 'file:') return;
      try {
        const res = await fetchImpl(apiBase, { method: 'GET', headers: { Accept: 'application/json' } });
        if (!res.ok) return;
        const data = await res.json();
        backendAvailable = true;
        if (data?.bestByAircraft && typeof data.bestByAircraft === 'object') {
          let changed = false;
          for (const [id, val] of Object.entries(data.bestByAircraft)) {
            if (Number.isFinite(val) && val > (highScores[id] ?? 0)) {
              highScores[id] = Math.floor(val);
              changed = true;
            }
          }
          if (changed) {
            saveLocal();
            onUpdate?.();
          }
        }
      } catch {
        // Static hosting (GitHub Pages / offline): silently stay on localStorage
        backendAvailable = false;
      }
    };

    const getBest = id => highScores[id] ?? 0;

    const record = (aircraftId, value, meta = {}) => {
      const score = Math.floor(Number(value) || 0);
      if (score <= (highScores[aircraftId] ?? 0)) return false;
      highScores[aircraftId] = score;
      saveLocal();
      if (backendAvailable && fetchImpl) {
        fetchImpl(apiBase, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            aircraftId,
            score,
            difficulty: meta.difficulty || 'normal',
            wave: meta.wave || 1,
            pilotName: meta.pilotName || 'PILOT',
          }),
        }).catch(() => { /* ignore network errors */ });
      }
      return true;
    };

    loadLocal();

    return { loadLocal, syncFromBackend, getBest, record };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
