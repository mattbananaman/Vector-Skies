'use strict';

// Single Responsibility & Dependency Inversion: Settings persistence & validation store.
(function (root) {
  const VS = (root.VectorSkies = root.VectorSkies || {});
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  VS.DEFAULT_SETTINGS = Object.freeze({
    quality: 'high',
    fov: 92,
    brightness: 100,
    shadows: true,
    weatherFx: true,
    mobileControls: 'auto',
    sensitivity: 1.32,
    invertY: false,
    sfx: true,
    music: true,
  });

  VS.createSettingsStore = (storage = root.localStorage, key = 'vector-skies.settings.v1') => {
    const state = { ...VS.DEFAULT_SETTINGS };

    const load = () => {
      try {
        const raw = storage?.getItem?.(key);
        const saved = raw ? JSON.parse(raw) : null;
        if (saved && typeof saved === 'object') {
          if (['low', 'medium', 'high'].includes(saved.quality)) state.quality = saved.quality;
          if (Number.isFinite(saved.fov)) state.fov = clamp(Math.round(saved.fov), 75, 105);
          if (Number.isFinite(saved.brightness)) state.brightness = clamp(Math.round(saved.brightness), 50, 150);
          if (typeof saved.shadows === 'boolean') state.shadows = saved.shadows;
          if (typeof saved.weatherFx === 'boolean') state.weatherFx = saved.weatherFx;
          if (['auto', 'on', 'off'].includes(saved.mobileControls)) state.mobileControls = saved.mobileControls;
          if (Number.isFinite(saved.sensitivity)) state.sensitivity = clamp(Number(saved.sensitivity), 0.6, 2.2);
          if (typeof saved.invertY === 'boolean') state.invertY = saved.invertY;
          if (typeof saved.sfx === 'boolean') state.sfx = saved.sfx;
          if (typeof saved.music === 'boolean') state.music = saved.music;
        }
      } catch { /* ignore storage errors */ }
      return state;
    };

    const save = () => {
      try { storage?.setItem?.(key, JSON.stringify(state)); } catch { /* ignore storage errors */ }
    };

    const reset = () => {
      Object.assign(state, VS.DEFAULT_SETTINGS);
      save();
      return state;
    };

    return { state, load, save, reset };
  };
})(typeof globalThis !== 'undefined' ? globalThis : window);
