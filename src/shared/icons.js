(function (globalScope) {
  'use strict';

  const ICON_PATHS = {
    brand:
      '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.2 4.2"/><circle cx="11" cy="11" r="1.75" fill="currentColor" stroke="none"/>',
    search:
      '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    compass:
      '<circle cx="12" cy="12" r="9"/><polygon points="15.8 8.2 14.1 14.1 8.2 15.8 9.9 9.9 15.8 8.2"/>',
    layers:
      '<polygon points="12 3 21 8 12 13 3 8 12 3"/><polyline points="3 13 12 18 21 13"/><polyline points="3 17.5 12 22.5 21 17.5"/>',
    cpu:
      '<rect x="6" y="6" width="12" height="12" rx="2"/><rect x="10" y="10" width="4" height="4"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    sliders:
      '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/>',
    shield:
      '<path d="M12 3l7 3v5c0 5-3.2 8.7-7 10-3.8-1.3-7-5-7-10V6l7-3z"/>',
    sun:
      '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    moon:
      '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a7.5 7.5 0 1 0 11 11z"/>',
    monitor:
      '<rect x="3" y="4" width="18" height="12" rx="2"/><line x1="8" y1="20" x2="16" y2="20"/><line x1="12" y1="16" x2="12" y2="20"/>',
    check:
      '<polyline points="20 6 9 17 4 12"/>',
    x:
      '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    plus:
      '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    minus:
      '<line x1="5" y1="12" x2="19" y2="12"/>',
    chevronDown:
      '<polyline points="6 9 12 15 18 9"/>',
    arrowUpRight:
      '<line x1="7" y1="17" x2="17" y2="7"/><polyline points="8 7 17 7 17 16"/>',
    cornerDownRight:
      '<polyline points="15 10 20 15 15 20"/><path d="M4 4v7a4 4 0 0 0 4 4h12"/>',
    plug:
      '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M7 8h10v4a5 5 0 0 1-10 0V8z"/>',
    lock:
      '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    eye:
      '<path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.75"/>',
    eyeOff:
      '<path d="M3 3l18 18"/><path d="M10.58 10.58A2 2 0 0 0 12 14a2 2 0 0 0 1.42-.58"/><path d="M9.88 5.09A9.77 9.77 0 0 1 12 4.9c6.5 0 10 7.1 10 7.1a16.8 16.8 0 0 1-3.17 4.21"/><path d="M6.61 6.61C3.92 8.43 2 12 2 12s3.5 7.1 10 7.1a9.8 9.8 0 0 0 3.39-.6"/>',
    trash:
      '<polyline points="3 6 5 6 21 6"/><path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    award:
      '<circle cx="12" cy="9" r="5"/><path d="M8.5 13.5L7 21l5-2.5L17 21l-1.5-7.5"/>',
    globe:
      '<circle cx="12" cy="12" r="9"/><line x1="3" y1="12" x2="21" y2="12"/><path d="M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18"/>',
    folder:
      '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>',
    wand:
      '<path d="M15 4l5 5-11 11-5-5L15 4z"/><path d="M12 7l5 5"/><path d="M5 3v2M3 5h2M19 15v2M17 17h2"/>',
  };

  function svg(name, size, className) {
    const body = ICON_PATHS[name] || ICON_PATHS.search;
    const s = Number(size) || 14;
    const cls = className ? ` class="${className}"` : '';
    return `<svg${cls} width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function resolveTheme(pref) {
    if (pref === 'light' || pref === 'dark') return pref;
    try {
      if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-color-scheme: dark)').matches
      ) {
        return 'dark';
      }
    } catch (_) {
      // Default to light if matchMedia unavailable
    }
    return 'light';
  }

  function applyTheme(targetEl, pref) {
    const resolved = resolveTheme(pref);
    if (targetEl && typeof targetEl.setAttribute === 'function') {
      targetEl.setAttribute('data-theme', resolved);
    }
    return resolved;
  }

  function nextTheme(current) {
    if (current === 'system') return 'light';
    if (current === 'light') return 'dark';
    return 'system';
  }

  function themeLabel(pref) {
    if (pref === 'light') return 'Light';
    if (pref === 'dark') return 'Dark';
    return 'System';
  }

  function themeIconName(pref) {
    if (pref === 'light') return 'sun';
    if (pref === 'dark') return 'moon';
    return 'monitor';
  }

  const api = {
    ICON_PATHS,
    svg,
    resolveTheme,
    applyTheme,
    nextTheme,
    themeLabel,
    themeIconName,
  };

  globalScope.SwarmSearchIcons = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
