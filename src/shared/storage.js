(function (globalScope) {
  'use strict';

  const enginesMod =
    globalScope.SwarmSearchEngines ||
    (typeof require === 'function' ? require('./engines.js') : null);
  const aiMod =
    globalScope.SwarmSearchAI ||
    (typeof require === 'function' ? require('./ai.js') : null);

  const FALLBACK_AI_CONFIG = {
    aiRoutingEnabled: true,
    smartAssistEnabled: true,
    autoPilotEnabled: true,
    autoPilotMode: 'smart-brief',
    llmProvider: 'gemini',
    llmApiKey: '',
    llmModel: 'gemini-2.5-flash',
    llmCustomEndpoint: '',
    searchApiProvider: 'firecrawl',
    searchApiKey: '',
    firecrawlScrapeMarkdown: false,
    searchResultLimit: 5,
    timeoutMs: 12000,
  };

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  const DEFAULT_SETTINGS = {
    engines: enginesMod ? clone(enginesMod.DEFAULT_ENGINES) : [],
    swarmPresets: enginesMod ? clone(enginesMod.DEFAULT_SWARM_PRESETS) : [],
    customRules: [],
    intentEngineMap: {},
    defaultEngineId: 'google',
    autoPickEnabled: true,
    safeSearch: false,
    showFloatingBar: true,
    floatingBarPosition: 'bottom-center',
    floatingBarCollapsed: false,
    openSwitchInNewTab: false,
    autoGroupSwarmTabs: true,
    autoClosePreviousSwarm: false,
    theme: 'system',
    language: 'auto',
    recentSearches: [],
    aiConfig: clone(aiMod && aiMod.DEFAULT_AI_CONFIG ? aiMod.DEFAULT_AI_CONFIG : FALLBACK_AI_CONFIG),
  };

  function mergeEngines(storedEngines) {
    const defaults = enginesMod ? clone(enginesMod.DEFAULT_ENGINES) : [];
    if (!Array.isArray(storedEngines) || storedEngines.length === 0) {
      return defaults;
    }

    const defaultById = new Map(defaults.map((e) => [e.id, e]));
    const seen = new Set();
    const merged = [];

    for (const item of storedEngines) {
      if (!item || !item.id || seen.has(item.id)) continue;
      seen.add(item.id);
      if (defaultById.has(item.id)) {
        const def = defaultById.get(item.id);
        merged.push({
          ...def,
          ...item,
          builtIn: true,
          // Preserve canonical built-in matching metadata
          hostPatterns: def.hostPatterns,
          pathPrefixes: def.pathPrefixes,
          queryParams: def.queryParams,
          safeSearchParam: def.safeSearchParam,
          searchUrl: def.searchUrl,
        });
      } else {
        merged.push({
          ...item,
          builtIn: false,
          enabled: item.enabled !== false,
          pinned: Boolean(item.pinned),
        });
      }
    }

    // Add any newly introduced built-in engines
    for (const def of defaults) {
      if (!seen.has(def.id)) {
        merged.push(def);
      }
    }

    return merged;
  }

  function stripLeadingSymbols(str) {
    return String(str || '').replace(/^[^\p{L}\p{N}]+/u, '').trim();
  }

  function mergePresets(storedPresets) {
    const defaults = enginesMod ? clone(enginesMod.DEFAULT_SWARM_PRESETS) : [];
    if (!Array.isArray(storedPresets) || storedPresets.length === 0) {
      return defaults;
    }

    const defaultById = new Map(defaults.map((d) => [d.id, d]));
    const seen = new Set();
    const merged = [];
    for (const p of storedPresets) {
      if (!p || !p.id || seen.has(p.id)) continue;
      seen.add(p.id);
      if (defaultById.has(p.id)) {
        merged.push({ ...defaultById.get(p.id), ...p, name: defaultById.get(p.id).name });
      } else {
        merged.push({ ...p, name: stripLeadingSymbols(p.name) || p.name });
      }
    }

    // Always ensure built-in smart-auto preset exists
    if (!seen.has('smart-auto')) {
      const smart = defaults.find((d) => d.id === 'smart-auto');
      if (smart) merged.unshift(smart);
    }
    return merged;
  }

  function mergeWithDefaults(raw) {
    const base = clone(DEFAULT_SETTINGS);
    if (!raw || typeof raw !== 'object') {
      return base;
    }

    const merged = {
      ...base,
      ...raw,
      engines: mergeEngines(raw.engines),
      swarmPresets: mergePresets(raw.swarmPresets),
      customRules: Array.isArray(raw.customRules) ? raw.customRules : [],
      intentEngineMap:
        raw.intentEngineMap && typeof raw.intentEngineMap === 'object'
          ? { ...raw.intentEngineMap }
          : {},
      recentSearches: Array.isArray(raw.recentSearches)
        ? raw.recentSearches.slice(0, 15)
        : [],
      aiConfig: {
        ...base.aiConfig,
        ...(raw.aiConfig && typeof raw.aiConfig === 'object' ? raw.aiConfig : {}),
      },
    };

    const validAiModes = ['smart-brief', 'full-autopilot', 'research-only'];
    if (!validAiModes.includes(merged.aiConfig.autoPilotMode)) {
      merged.aiConfig.autoPilotMode = 'smart-brief';
    }

    const validPositions = ['bottom-center', 'bottom-right', 'top-right'];
    if (!validPositions.includes(merged.floatingBarPosition)) {
      merged.floatingBarPosition = 'bottom-center';
    }

    const validThemes = ['system', 'light', 'dark'];
    if (!validThemes.includes(merged.theme)) {
      merged.theme = 'system';
    }

    const validLanguages = ['auto', 'en', 'id', 'zh', 'ja', 'ru'];
    if (!validLanguages.includes(merged.language)) {
      merged.language = 'auto';
    }

    return merged;
  }

  const STORAGE_KEY = 'swarmsearch_settings_v1';

  function hasChromeStorage() {
    return (
      typeof chrome !== 'undefined' &&
      chrome.storage &&
      chrome.storage.local
    );
  }

  async function loadSettings() {
    if (!hasChromeStorage()) {
      return mergeWithDefaults(null);
    }
    const result = await chrome.storage.local.get(STORAGE_KEY);
    return mergeWithDefaults(result ? result[STORAGE_KEY] : null);
  }

  async function saveSettings(partial) {
    const current = await loadSettings();
    const next = mergeWithDefaults({
      ...current,
      ...(partial || {}),
    });
    if (hasChromeStorage()) {
      await chrome.storage.local.set({ [STORAGE_KEY]: next });
    }
    return next;
  }

  async function resetSettings() {
    const fresh = mergeWithDefaults(null);
    if (hasChromeStorage()) {
      await chrome.storage.local.set({ [STORAGE_KEY]: fresh });
    }
    return fresh;
  }

  async function addRecentSearch(query, engineId, mode) {
    const clean = typeof query === 'string' ? query.trim() : '';
    if (!clean) return;
    const settings = await loadSettings();
    const entry = {
      query: clean,
      engineId: engineId || settings.defaultEngineId || 'google',
      mode: mode || 'search',
      ts: Date.now(),
    };
    const deduped = [
      entry,
      ...settings.recentSearches.filter(
        (item) =>
          !(
            item &&
            item.query &&
            item.query.toLowerCase() === clean.toLowerCase() &&
            item.mode === entry.mode
          )
      ),
    ].slice(0, 15);
    await saveSettings({ recentSearches: deduped });
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
  }

  function stripDangerousKeys(obj) {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      out[k] = v;
    }
    return out;
  }

  function createSettingsBackup(currentSettings) {
    const safe = mergeWithDefaults(currentSettings);
    if (safe.aiConfig && typeof safe.aiConfig === 'object') {
      delete safe.aiConfig.llmApiKey;
      delete safe.aiConfig.searchApiKey;
      delete safe.aiConfig.llmCustomEndpoint;
    }
    safe.recentSearches = [];
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      settings: safe,
    };
  }

  function parseSettingsBackup(rawJsonText, currentSettings) {
    let parsed;
    try {
      parsed = JSON.parse(String(rawJsonText || ''));
    } catch (_) {
      return { ok: false, error: 'Invalid JSON.' };
    }

    if (
      !isPlainObject(parsed) ||
      parsed.schemaVersion !== 1 ||
      !isPlainObject(parsed.settings)
    ) {
      return { ok: false, error: 'Invalid backup schema.' };
    }

    const current = mergeWithDefaults(currentSettings);
    const sanitized = stripDangerousKeys(parsed.settings);
    let droppedCustomEngines = 0;

    if (Array.isArray(sanitized.engines)) {
      const defaults = enginesMod ? clone(enginesMod.DEFAULT_ENGINES) : [];
      const defaultIds = new Set(defaults.map((e) => e.id));
      sanitized.engines = sanitized.engines.filter((item) => {
        if (!isPlainObject(item) || typeof item.id !== 'string' || !item.id.trim()) {
          return false;
        }
        if (defaultIds.has(item.id)) return true;
        if (enginesMod && typeof enginesMod.validateCustomEngineUrl === 'function') {
          const check = enginesMod.validateCustomEngineUrl(item.searchUrl);
          if (!check.valid) {
            droppedCustomEngines += 1;
            return false;
          }
        }
        return true;
      });
    }

    if (isPlainObject(sanitized.aiConfig)) {
      sanitized.aiConfig = stripDangerousKeys(sanitized.aiConfig);
    }

    const merged = mergeWithDefaults(sanitized);

    const validLlmProviders = ['gemini', 'openai', 'openrouter', 'groq', 'perplexity', '9router', 'custom'];
    if (!validLlmProviders.includes(merged.aiConfig.llmProvider)) {
      merged.aiConfig.llmProvider = current.aiConfig.llmProvider || 'gemini';
    }
    const validSearchProviders = ['firecrawl', 'tavily'];
    if (!validSearchProviders.includes(merged.aiConfig.searchApiProvider)) {
      merged.aiConfig.searchApiProvider = current.aiConfig.searchApiProvider || 'firecrawl';
    }

    // Never allow imported JSON to overwrite local API keys, custom endpoint, or search history
    merged.aiConfig.llmApiKey = current.aiConfig.llmApiKey || '';
    merged.aiConfig.searchApiKey = current.aiConfig.searchApiKey || '';
    merged.aiConfig.llmCustomEndpoint = current.aiConfig.llmCustomEndpoint || '';
    merged.recentSearches = current.recentSearches;

    return { ok: true, settings: merged, droppedCustomEngines };
  }

  const api = {
    STORAGE_KEY,
    DEFAULT_SETTINGS,
    mergeWithDefaults,
    createSettingsBackup,
    parseSettingsBackup,
    loadSettings,
    saveSettings,
    resetSettings,
    addRecentSearch,
  };

  globalScope.SwarmSearchStorage = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
