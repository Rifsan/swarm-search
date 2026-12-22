'use strict';

importScripts('shared/i18n.js', 'shared/engines.js', 'shared/intent.js', 'shared/ai.js', 'shared/storage.js');

const I18n = globalThis.SwarmSearchI18n;
const Engines = globalThis.SwarmSearchEngines;
const Intent = globalThis.SwarmSearchIntent;
const AI = globalThis.SwarmSearchAI;
const Storage = globalThis.SwarmSearchStorage;

const SESSION_SWARMS_KEY = 'activeSwarms';
const SESSION_AUTOPILOT_KEY = 'lastAutoPilot';
let memorySwarms = [];
let memoryLastAutoPilot = null;

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isSafeHttpUrl(urlStr) {
  if (typeof urlStr !== 'string' || !urlStr.trim()) return false;
  try {
    const u = new URL(urlStr);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch (_) {
    return false;
  }
}

function getEngineOrFallback(engines, engineId, defaultEngineId) {
  return (
    Engines.getEngineById(engines, engineId) ||
    Engines.getEngineById(engines, defaultEngineId) ||
    engines.find((e) => e.enabled !== false) ||
    engines[0]
  );
}

async function getActiveSwarms() {
  try {
    if (chrome.storage && chrome.storage.session) {
      const res = await chrome.storage.session.get(SESSION_SWARMS_KEY);
      if (Array.isArray(res[SESSION_SWARMS_KEY])) {
        memorySwarms = res[SESSION_SWARMS_KEY];
        return memorySwarms;
      }
    }
  } catch (_) {
    // Fallback to in-memory
  }
  return memorySwarms;
}

async function setActiveSwarms(list) {
  memorySwarms = Array.isArray(list) ? list.slice(-20) : [];
  try {
    if (chrome.storage && chrome.storage.session) {
      await chrome.storage.session.set({ [SESSION_SWARMS_KEY]: memorySwarms });
    }
  } catch (_) {
    // Ignore session storage errors
  }
}

async function getLastAutoPilot() {
  try {
    if (chrome.storage && chrome.storage.session) {
      const res = await chrome.storage.session.get(SESSION_AUTOPILOT_KEY);
      if (res && res[SESSION_AUTOPILOT_KEY]) {
        memoryLastAutoPilot = res[SESSION_AUTOPILOT_KEY];
        return memoryLastAutoPilot;
      }
    }
  } catch (_) {
    // Fallback
  }
  return memoryLastAutoPilot;
}

async function setLastAutoPilot(result) {
  memoryLastAutoPilot = result || null;
  try {
    if (chrome.storage && chrome.storage.session) {
      await chrome.storage.session.set({ [SESSION_AUTOPILOT_KEY]: memoryLastAutoPilot });
    }
  } catch (_) {
    // Ignore
  }
}

async function sendTabMessageSafe(tabId, payload) {
  if (typeof tabId !== 'number') return false;
  try {
    await chrome.tabs.sendMessage(tabId, payload);
    return true;
  } catch (_) {
    return false;
  }
}

async function registerContextMenus() {
  if (!chrome.contextMenus) return;
  const settings = await Storage.loadSettings();

  await new Promise((resolve) => chrome.contextMenus.removeAll(() => resolve()));

  const parentId = 'swarmsearch-root';
  chrome.contextMenus.create({
    id: parentId,
    title: 'SwarmSearch: "%s"',
    contexts: ['selection'],
  });

  const lang = settings.language;
  chrome.contextMenus.create({
    id: 'ss-auto-pick',
    parentId,
    title: I18n.t('ctxAutoPick', lang),
    contexts: ['selection'],
  });

  chrome.contextMenus.create({
    id: 'ss-ai-pilot',
    parentId,
    title: I18n.t('ctxAiPilot', lang),
    contexts: ['selection'],
  });

  chrome.contextMenus.create({
    id: 'ss-smart-swarm',
    parentId,
    title: I18n.t('ctxSmartSwarm', lang),
    contexts: ['selection'],
  });

  chrome.contextMenus.create({
    id: 'ss-sep-1',
    parentId,
    type: 'separator',
    contexts: ['selection'],
  });

  const topEngines = settings.engines.filter((e) => e.enabled !== false).slice(0, 8);
  for (const engine of topEngines) {
    chrome.contextMenus.create({
      id: `ss-engine:${engine.id}`,
      parentId,
      title: I18n.t('ctxSearchOn', lang, { engine: engine.name }),
      contexts: ['selection'],
    });
  }
}

async function openSearchUrl(url, options) {
  if (!Engines.isSafeUrl(url)) return null;
  const opts = options || {};
  if (opts.newTab) {
    const createProps = { url, active: opts.active !== false };
    if (typeof opts.windowId === 'number') createProps.windowId = opts.windowId;
    if (typeof opts.index === 'number') createProps.index = opts.index;
    return chrome.tabs.create(createProps);
  }
  if (typeof opts.tabId === 'number') {
    return chrome.tabs.update(opts.tabId, { url });
  }
  return chrome.tabs.create({ url, active: true });
}

async function handleAutoPickSearch(rawQuery, sourceTab, options) {
  const settings = await Storage.loadSettings();
  const baseAnalysis = Intent.analyzeQuery(rawQuery, settings);
  if (!baseAnalysis.cleanQuery) {
    return { ok: false, error: 'Query kosong.' };
  }

  if (baseAnalysis.isExplicitAutoPilot) {
    return handleRunAutoPilot({
      query: baseAnalysis.cleanQuery,
      sourceTab,
      invokedFrom: 'query',
    });
  }

  if (baseAnalysis.isExplicitSwarm) {
    return handleLaunchSwarm({
      query: baseAnalysis.cleanQuery,
      sourceTab,
      presetId: 'smart-auto',
    });
  }

  // Upgrade routing accuracy with AI when LLM key is configured
  const aiStatus = AI.sanitizeAiConfigForContent(settings.aiConfig);
  const analysis =
    aiStatus.aiRoutingEnabled && aiStatus.hasLlmKey && !baseAnalysis.isExplicitBang
      ? await AI.aiAnalyzeAndOptimize(baseAnalysis.cleanQuery, settings)
      : { ...baseAnalysis, refinedQuery: baseAnalysis.cleanQuery };

  const finalQuery = analysis.refinedQuery || analysis.cleanQuery;
  const engine = getEngineOrFallback(
    settings.engines,
    analysis.recommendedEngineId,
    settings.defaultEngineId
  );
  const url = Engines.buildSearchUrl(engine, finalQuery, {
    safeSearch: settings.safeSearch,
  });
  if (!url) {
    return { ok: false, error: 'Gagal membangun URL pencarian.' };
  }

  const opts = options || {};
  const tab = await openSearchUrl(url, {
    newTab: Boolean(opts.newTab),
    tabId: sourceTab ? sourceTab.id : undefined,
    windowId: sourceTab ? sourceTab.windowId : undefined,
    index: sourceTab && typeof sourceTab.index === 'number' ? sourceTab.index + 1 : undefined,
    active: true,
  });

  await Storage.addRecentSearch(finalQuery, engine.id, analysis.usedAi ? 'ai-auto' : 'auto');
  return { ok: true, analysis, engine, url, tabId: tab ? tab.id : null };
}

async function handleSwitchEngine(engineId, rawQuery, sourceTab, options) {
  const settings = await Storage.loadSettings();
  const query = typeof rawQuery === 'string' ? rawQuery.trim() : '';
  if (!query) {
    return { ok: false, error: 'Query kosong.' };
  }

  const engine = getEngineOrFallback(
    settings.engines,
    engineId,
    settings.defaultEngineId
  );
  const url = Engines.buildSearchUrl(engine, query, {
    safeSearch: settings.safeSearch,
  });
  if (!url) {
    return { ok: false, error: 'URL search engine tidak valid.' };
  }

  const opts = options || {};
  const openNew =
    typeof opts.newTab === 'boolean' ? opts.newTab : Boolean(settings.openSwitchInNewTab);

  const tab = await openSearchUrl(url, {
    newTab: openNew,
    tabId: sourceTab ? sourceTab.id : undefined,
    windowId: sourceTab ? sourceTab.windowId : undefined,
    index: sourceTab && typeof sourceTab.index === 'number' ? sourceTab.index + 1 : undefined,
    active: true,
  });

  await Storage.addRecentSearch(query, engine.id, 'switch');
  return { ok: true, engine, url, tabId: tab ? tab.id : null };
}

async function closeSwarmTabIds(tabIds) {
  const ids = Array.isArray(tabIds) ? tabIds.filter((id) => typeof id === 'number') : [];
  if (!ids.length) return;
  try {
    await chrome.tabs.remove(ids);
  } catch (_) {
    for (const id of ids) {
      try {
        await chrome.tabs.remove(id);
      } catch (__) {
        // Ignore already closed tab
      }
    }
  }
}

async function handleLaunchSwarm(params) {
  const settings = await Storage.loadSettings();
  const analysis = Intent.analyzeQuery(params.query || '', settings);
  const query = analysis.cleanQuery;
  const hasSwarmPlan = Array.isArray(params.swarmPlan) && params.swarmPlan.length > 0;
  if (!query && !hasSwarmPlan) {
    return { ok: false, error: 'Query kosong untuk Tab Swarm.' };
  }

  let plannedItems = [];
  let groupColor = analysis.groupColor || 'blue';
  let labelPrefix = analysis.intentLabel || 'Swarm';

  if (hasSwarmPlan) {
    plannedItems = params.swarmPlan;
    labelPrefix = params.label || 'AI Swarm';
    groupColor = params.color || 'purple';
  } else {
    let engineIds = [];
    if (Array.isArray(params.engineIds) && params.engineIds.length > 0) {
      engineIds = params.engineIds;
      labelPrefix = params.label || 'Custom Swarm';
    } else if (params.presetId && params.presetId !== 'smart-auto') {
      const preset = settings.swarmPresets.find((p) => p.id === params.presetId);
      if (preset && Array.isArray(preset.engineIds) && preset.engineIds.length > 0) {
        engineIds = preset.engineIds;
        groupColor = preset.color || groupColor;
        labelPrefix = preset.name.replace(/^[^\w\s]+\s*/u, '').trim() || preset.name;
      }
    }

    if (!engineIds.length) {
      engineIds = analysis.suggestedSwarmIds || ['google', 'perplexity', 'brave'];
    }
    plannedItems = engineIds.map((engineId) => ({ engineId, query }));
  }

  const enabledMap = new Map(
    settings.engines.filter((e) => e.enabled !== false).map((e) => [e.id, e])
  );
  const targets = [];
  const seen = new Set();
  for (const item of plannedItems) {
    if (!item || seen.has(item.engineId)) continue;
    const eng = enabledMap.get(item.engineId);
    const q = (item.query || query || '').trim();
    if (eng && q) {
      seen.add(eng.id);
      targets.push({ engine: eng, query: q });
    }
  }
  if (!targets.length) {
    const fallback = getEngineOrFallback(settings.engines, settings.defaultEngineId, 'google');
    if (fallback && query) targets.push({ engine: fallback, query });
  }

  let swarms = await getActiveSwarms();
  if (settings.autoClosePreviousSwarm && swarms.length > 0) {
    const prev = swarms[swarms.length - 1];
    await closeSwarmTabIds(prev.tabIds);
    swarms = swarms.slice(0, -1);
    await setActiveSwarms(swarms);
  }

  const sourceTab = params.sourceTab || null;
  const windowId = sourceTab && typeof sourceTab.windowId === 'number' ? sourceTab.windowId : undefined;
  const baseIndex =
    sourceTab && typeof sourceTab.index === 'number' ? sourceTab.index + 1 : undefined;

  const createdTabs = [];
  for (let i = 0; i < targets.length; i++) {
    const { engine, query: itemQuery } = targets[i];
    const url = Engines.buildSearchUrl(engine, itemQuery, {
      safeSearch: settings.safeSearch,
    });
    if (!url) continue;

    const createProps = { url, active: i === 0 };
    if (typeof windowId === 'number') createProps.windowId = windowId;
    if (typeof baseIndex === 'number') createProps.index = baseIndex + i;

    try {
      const tab = await chrome.tabs.create(createProps);
      if (tab && typeof tab.id === 'number') {
        createdTabs.push(tab);
      }
    } catch (_) {
      // Ignore individual tab creation error
    }
  }

  const tabIds = createdTabs.map((t) => t.id);
  let groupId = null;
  const titleQuery = query || (targets[0] ? targets[0].query : 'Swarm');

  if (settings.autoGroupSwarmTabs && tabIds.length > 0 && chrome.tabs.group) {
    try {
      const groupOpts = { tabIds };
      if (typeof windowId === 'number') {
        groupOpts.createProperties = { windowId };
      }
      groupId = await chrome.tabs.group(groupOpts);
      if (chrome.tabGroups && typeof groupId === 'number') {
        const shortQ = titleQuery.length > 22 ? titleQuery.slice(0, 22).trim() + '…' : titleQuery;
        const validColor = Engines.TAB_GROUP_COLORS.includes(groupColor)
          ? groupColor
          : 'blue';
        await chrome.tabGroups.update(groupId, {
          title: `Swarm: ${shortQ}`,
          color: validColor,
          collapsed: false,
        });
      }
    } catch (_) {
      groupId = null;
    }
  }

  if (tabIds.length > 0) {
    const updated = await getActiveSwarms();
    updated.push({
      groupId,
      tabIds,
      query: titleQuery,
      intentLabel: labelPrefix,
      createdAt: Date.now(),
    });
    await setActiveSwarms(updated);
    await Storage.addRecentSearch(titleQuery, targets[0].engine.id, 'swarm');
  }

  return {
    ok: tabIds.length > 0,
    groupId,
    tabIds,
    query: titleQuery,
    intentLabel: labelPrefix,
    engines: targets.map((t) => ({ id: t.engine.id, name: t.engine.name })),
  };
}

async function handleOpenSourcesSwarm(urls, query, sourceTab) {
  const safeUrls = (Array.isArray(urls) ? urls : [])
    .filter((u) => isSafeHttpUrl(u))
    .slice(0, 6);
  if (!safeUrls.length) return { ok: false, error: 'Tidak ada URL sumber valid.' };

  const settings = await Storage.loadSettings();
  const windowId = sourceTab && typeof sourceTab.windowId === 'number' ? sourceTab.windowId : undefined;
  const baseIndex =
    sourceTab && typeof sourceTab.index === 'number' ? sourceTab.index + 1 : undefined;

  const createdTabs = [];
  for (let i = 0; i < safeUrls.length; i++) {
    const createProps = { url: safeUrls[i], active: i === 0 };
    if (typeof windowId === 'number') createProps.windowId = windowId;
    if (typeof baseIndex === 'number') createProps.index = baseIndex + i;
    try {
      const tab = await chrome.tabs.create(createProps);
      if (tab && typeof tab.id === 'number') createdTabs.push(tab);
    } catch (_) {
      // Ignore
    }
  }

  const tabIds = createdTabs.map((t) => t.id);
  let groupId = null;
  if (settings.autoGroupSwarmTabs && tabIds.length > 0 && chrome.tabs.group) {
    try {
      const groupOpts = { tabIds };
      if (typeof windowId === 'number') groupOpts.createProperties = { windowId };
      groupId = await chrome.tabs.group(groupOpts);
      if (chrome.tabGroups && typeof groupId === 'number') {
        const cleanQ = String(query || 'AI').trim();
        const shortQ = cleanQ.length > 18 ? cleanQ.slice(0, 18).trim() + '…' : cleanQ;
        await chrome.tabGroups.update(groupId, {
          title: `AI Sources: ${shortQ}`,
          color: 'purple',
          collapsed: false,
        });
      }
    } catch (_) {
      groupId = null;
    }
  }

  if (tabIds.length > 0) {
    const swarms = await getActiveSwarms();
    swarms.push({
      groupId,
      tabIds,
      query: String(query || 'AI Sources'),
      intentLabel: 'AI Sources',
      createdAt: Date.now(),
    });
    await setActiveSwarms(swarms);
  }

  return { ok: tabIds.length > 0, groupId, tabIds };
}

async function handleRunAutoPilot({ query, sourceTab, invokedFrom }) {
  const settings = await Storage.loadSettings();
  const cleanQ = String(query || '').trim();
  if (!cleanQ) {
    return { ok: false, error: 'Query kosong untuk AI Auto-Pilot.' };
  }

  const tabId = sourceTab && typeof sourceTab.id === 'number' ? sourceTab.id : null;
  const drawerReachable = await sendTabMessageSafe(tabId, {
    type: 'AUTOPILOT_STATUS',
    status: 'loading',
    query: cleanQ,
  });

  const result = await AI.runAutoPilot(cleanQ, settings);
  await setLastAutoPilot(result);

  if (result.ok) {
    await Storage.addRecentSearch(
      result.refinedQuery || result.query || cleanQ,
      result.recommendedEngineId || settings.defaultEngineId,
      'autopilot'
    );

    const mode = (settings.aiConfig && settings.aiConfig.autoPilotMode) || 'smart-brief';
    if (mode === 'full-autopilot') {
      if (result.bestUrl && result.recommendedAction === 'open_best_url' && isSafeHttpUrl(result.bestUrl)) {
        await chrome.tabs.create({ url: result.bestUrl, active: true });
      } else if (
        result.recommendedAction === 'launch_swarm' &&
        Array.isArray(result.swarmPlan) &&
        result.swarmPlan.length >= 2
      ) {
        await handleLaunchSwarm({
          query: result.refinedQuery || result.query,
          swarmPlan: result.swarmPlan,
          label: 'AI Auto-Pilot',
          color: 'purple',
          sourceTab,
        });
      } else {
        await handleSwitchEngine(
          result.recommendedEngineId,
          result.refinedQuery || result.query,
          sourceTab,
          { newTab: true }
        );
      }
    } else if (mode === 'smart-brief' && (invokedFrom === 'omnibox' || !drawerReachable) && invokedFrom !== 'popup') {
      // Ensure user still gets immediate visible output if no content script drawer is active
      if (result.bestUrl && isSafeHttpUrl(result.bestUrl)) {
        await chrome.tabs.create({ url: result.bestUrl, active: true });
      } else {
        await handleSwitchEngine(
          result.recommendedEngineId,
          result.refinedQuery || result.query,
          sourceTab,
          { newTab: true }
        );
      }
    }
  }

  await sendTabMessageSafe(tabId, {
    type: 'AUTOPILOT_RESULT',
    result,
  });

  return result;
}

async function getTabSwarmStatus(tabId) {
  if (typeof tabId !== 'number') {
    return { inSwarm: false, groupId: null, siblingCount: 0, query: '' };
  }
  const swarms = await getActiveSwarms();
  const match = swarms.find((s) => Array.isArray(s.tabIds) && s.tabIds.includes(tabId));
  if (!match) {
    return { inSwarm: false, groupId: null, siblingCount: 0, query: '' };
  }
  return {
    inSwarm: true,
    groupId: match.groupId,
    siblingCount: match.tabIds.length,
    query: match.query || '',
    intentLabel: match.intentLabel || 'Swarm',
  };
}

async function handleKeepWinnerTab(tabId) {
  if (typeof tabId !== 'number') return { ok: false };
  const swarms = await getActiveSwarms();
  const idx = swarms.findIndex((s) => Array.isArray(s.tabIds) && s.tabIds.includes(tabId));
  if (idx === -1) return { ok: false, error: 'Tab tidak berada di sesi Swarm aktif.' };

  const swarm = swarms[idx];
  const others = swarm.tabIds.filter((id) => id !== tabId);

  swarms.splice(idx, 1);
  await setActiveSwarms(swarms);

  await closeSwarmTabIds(others);
  try {
    if (chrome.tabs.ungroup) {
      await chrome.tabs.ungroup(tabId);
    }
  } catch (_) {
    // Ignore if already ungrouped
  }
  try {
    await chrome.tabs.update(tabId, { active: true });
  } catch (_) {
    // Ignore
  }
  return { ok: true, closedCount: others.length };
}

async function handleCloseSwarm(tabId) {
  if (typeof tabId !== 'number') return { ok: false };
  const swarms = await getActiveSwarms();
  const idx = swarms.findIndex((s) => Array.isArray(s.tabIds) && s.tabIds.includes(tabId));
  if (idx === -1) return { ok: false };

  const swarm = swarms[idx];
  swarms.splice(idx, 1);
  await setActiveSwarms(swarms);

  await closeSwarmTabIds(swarm.tabIds);
  return { ok: true, closedCount: swarm.tabIds.length };
}

// --- Lifecycle & Browser Events ---

chrome.runtime.onInstalled.addListener(() => {
  registerContextMenus().catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  registerContextMenus().catch(() => {});
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[Storage.STORAGE_KEY]) {
    registerContextMenus().catch(() => {});
  }
});

chrome.tabs.onRemoved.addListener(async (removedTabId) => {
  const swarms = await getActiveSwarms();
  let changed = false;
  const next = [];
  for (const s of swarms) {
    if (Array.isArray(s.tabIds) && s.tabIds.includes(removedTabId)) {
      changed = true;
      const remaining = s.tabIds.filter((id) => id !== removedTabId);
      if (remaining.length > 0) {
        next.push({ ...s, tabIds: remaining });
      }
    } else {
      next.push(s);
    }
  }
  if (changed) {
    await setActiveSwarms(next);
  }
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const text = info && info.selectionText ? info.selectionText.trim() : '';
  if (!text) return;

  if (info.menuItemId === 'ss-auto-pick') {
    await handleAutoPickSearch(text, tab, { newTab: true });
  } else if (info.menuItemId === 'ss-ai-pilot') {
    await handleRunAutoPilot({ query: text, sourceTab: tab, invokedFrom: 'contextMenu' });
  } else if (info.menuItemId === 'ss-smart-swarm') {
    await handleLaunchSwarm({ query: text, sourceTab: tab, presetId: 'smart-auto' });
  } else if (String(info.menuItemId).startsWith('ss-engine:')) {
    const engineId = String(info.menuItemId).slice('ss-engine:'.length);
    await handleSwitchEngine(engineId, text, tab, { newTab: true });
  }
});

chrome.omnibox.onInputChanged.addListener(async (text, suggest) => {
  const query = String(text || '').trim();
  if (!query) return;

  const settings = await Storage.loadSettings();
  const analysis = Intent.analyzeQuery(query, settings);
  const aiStatus = AI.sanitizeAiConfigForContent(settings.aiConfig);
  const safeQuery = escapeXml(analysis.cleanQuery);
  const safeLabel = escapeXml(analysis.intentLabel);
  const safeEngine = escapeXml(analysis.recommendedEngineName);

  const lang = settings.language;
  const suggestions = [
    {
      content: `!auto:${analysis.cleanQuery}`,
      description: I18n.t('omniAutoPick', lang, {
        engine: `<match>${safeEngine}</match>`,
        label: safeLabel,
        query: safeQuery,
      }),
    },
    {
      content: `!ai:${analysis.cleanQuery}`,
      description: I18n.t('omniAiPilot', lang, {
        setup: aiStatus.aiReady ? '' : I18n.t('omniSetupHint', lang),
        query: safeQuery,
      }),
    },
    {
      content: `!swarm:${analysis.cleanQuery}`,
      description: I18n.t('omniSwarm', lang, {
        count: analysis.suggestedSwarmIds.length,
        query: safeQuery,
      }),
    },
  ];

  const extras = settings.engines
    .filter((e) => e.enabled !== false && e.id !== analysis.recommendedEngineId)
    .slice(0, 2);

  for (const eng of extras) {
    suggestions.push({
      content: `@id:${eng.id}:${analysis.cleanQuery}`,
      description: I18n.t('omniSearchOn', lang, {
        engine: `<match>${escapeXml(eng.name)}</match>`,
        query: safeQuery,
      }),
    });
  }

  suggest(suggestions);
});

chrome.omnibox.onInputEntered.addListener(async (text, disposition) => {
  const input = String(text || '').trim();
  if (!input) return;

  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const openNewTab = disposition === 'newForegroundTab' || disposition === 'newBackgroundTab';

  if (input.startsWith('!ai:')) {
    const q = input.slice('!ai:'.length).trim();
    await handleRunAutoPilot({ query: q, sourceTab: activeTab, invokedFrom: 'omnibox' });
    return;
  }

  if (input.startsWith('!swarm:')) {
    const q = input.slice('!swarm:'.length).trim();
    await handleLaunchSwarm({ query: q, sourceTab: activeTab, presetId: 'smart-auto' });
    return;
  }

  if (input.startsWith('@id:')) {
    const rest = input.slice('@id:'.length);
    const sep = rest.indexOf(':');
    if (sep > 0) {
      const engineId = rest.slice(0, sep);
      const q = rest.slice(sep + 1).trim();
      await handleSwitchEngine(engineId, q, activeTab, { newTab: openNewTab });
      return;
    }
  }

  if (input.startsWith('!auto:')) {
    const q = input.slice('!auto:'.length).trim();
    await handleAutoPickSearch(q, activeTab, { newTab: openNewTab });
    return;
  }

  await handleAutoPickSearch(input, activeTab, { newTab: openNewTab });
});

chrome.commands.onCommand.addListener(async (command) => {
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!activeTab) return;

  if (command === 'open-quick-search') {
    const sent = await sendTabMessageSafe(activeTab.id, { type: 'TOGGLE_QUICK_MODAL' });
    if (!sent) {
      try {
        await chrome.action.openPopup();
      } catch (_) {
        // Ignore if unsupported
      }
    }
  } else if (command === 'trigger-swarm') {
    const settings = await Storage.loadSettings();
    const detected = Engines.extractQueryFromUrl(activeTab.url || '', settings.engines);
    if (detected && detected.query) {
      await handleLaunchSwarm({
        query: detected.query,
        sourceTab: activeTab,
        presetId: 'smart-auto',
      });
    } else {
      await sendTabMessageSafe(activeTab.id, { type: 'TOGGLE_QUICK_MODAL' });
    }
  } else if (command === 'trigger-autopilot') {
    const settings = await Storage.loadSettings();
    const detected = Engines.extractQueryFromUrl(activeTab.url || '', settings.engines);
    if (detected && detected.query) {
      await handleRunAutoPilot({
        query: detected.query,
        sourceTab: activeTab,
        invokedFrom: 'command',
      });
    } else {
      await sendTabMessageSafe(activeTab.id, { type: 'TOGGLE_QUICK_MODAL' });
    }
  }
});

// --- Message Router ---

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      const msg = message || {};
      const senderTab = sender && sender.tab ? sender.tab : null;
      const extOriginPrefix = chrome.runtime.getURL('');
      const isExtensionPage =
        Boolean(sender && sender.id === chrome.runtime.id) &&
        (!sender.url || sender.url.startsWith(extOriginPrefix));
      const isContentScript = Boolean(senderTab && !isExtensionPage);

      switch (msg.type) {
        case 'GET_SETTINGS': {
          const settings = await Storage.loadSettings();
          // Security: NEVER expose raw API tokens to content scripts!
          if (isContentScript) {
            sendResponse({
              ok: true,
              settings: {
                ...settings,
                aiConfig: AI.sanitizeAiConfigForContent(settings.aiConfig),
              },
            });
            return;
          }
          sendResponse({ ok: true, settings });
          return;
        }
        case 'SAVE_SETTINGS': {
          const partial = msg.partial || {};
          // Prevent content scripts from overwriting API keys directly
          if (isContentScript && partial.aiConfig) {
            delete partial.aiConfig;
          }
          const settings = await Storage.saveSettings(partial);
          sendResponse({
            ok: true,
            settings: isContentScript
              ? { ...settings, aiConfig: AI.sanitizeAiConfigForContent(settings.aiConfig) }
              : settings,
          });
          return;
        }
        case 'RESET_SETTINGS': {
          if (isContentScript) {
            sendResponse({ ok: false, error: 'Akses ditolak.' });
            return;
          }
          const settings = await Storage.resetSettings();
          sendResponse({ ok: true, settings });
          return;
        }
        case 'ANALYZE_QUERY': {
          const settings = await Storage.loadSettings();
          const analysis = Intent.analyzeQuery(msg.query || '', settings);
          sendResponse({ ok: true, analysis });
          return;
        }
        case 'SEARCH_AUTO_PICK': {
          const targetTab = msg.tabId
            ? await chrome.tabs.get(msg.tabId).catch(() => senderTab)
            : senderTab;
          const res = await handleAutoPickSearch(msg.query, targetTab, {
            newTab: Boolean(msg.newTab),
          });
          sendResponse(res);
          return;
        }
        case 'SWITCH_ENGINE': {
          const targetTab = msg.tabId
            ? await chrome.tabs.get(msg.tabId).catch(() => senderTab)
            : senderTab;
          const res = await handleSwitchEngine(msg.engineId, msg.query, targetTab, {
            newTab: msg.newTab,
          });
          sendResponse(res);
          return;
        }
        case 'LAUNCH_SWARM': {
          const targetTab = msg.tabId
            ? await chrome.tabs.get(msg.tabId).catch(() => senderTab)
            : senderTab;
          const res = await handleLaunchSwarm({
            query: msg.query,
            presetId: msg.presetId,
            engineIds: msg.engineIds,
            swarmPlan: msg.swarmPlan,
            label: msg.label,
            color: msg.color,
            sourceTab: targetTab,
          });
          sendResponse(res);
          return;
        }
        case 'RUN_AUTO_PILOT': {
          const targetTab = msg.tabId
            ? await chrome.tabs.get(msg.tabId).catch(() => senderTab)
            : senderTab;
          const res = await handleRunAutoPilot({
            query: msg.query,
            sourceTab: targetTab,
            invokedFrom: msg.invokedFrom || (senderTab ? 'content' : 'popup'),
          });
          sendResponse(res);
          return;
        }
        case 'RUN_SMART_ASSIST': {
          const settings = await Storage.loadSettings();
          const res = await AI.runSmartAssist(msg.query || '', settings);
          sendResponse(res);
          return;
        }
        case 'GET_LAST_AUTOPILOT': {
          const last = await getLastAutoPilot();
          sendResponse({ ok: true, result: last });
          return;
        }
        case 'TEST_AI_CONNECTION': {
          if (isContentScript) {
            sendResponse({ ok: false, message: 'Akses ditolak.' });
            return;
          }
          const res = await AI.testProviderConnection(msg.kind, msg.aiConfig || {});
          sendResponse(res);
          return;
        }
        case 'OPEN_URL_SAFE': {
          if (!isSafeHttpUrl(msg.url)) {
            sendResponse({ ok: false, error: 'URL tidak valid.' });
            return;
          }
          const tab = await chrome.tabs.create({ url: msg.url, active: true });
          sendResponse({ ok: true, tabId: tab ? tab.id : null });
          return;
        }
        case 'OPEN_SOURCES_SWARM': {
          const targetTab = msg.tabId
            ? await chrome.tabs.get(msg.tabId).catch(() => senderTab)
            : senderTab;
          const res = await handleOpenSourcesSwarm(msg.urls, msg.query, targetTab);
          sendResponse(res);
          return;
        }
        case 'GET_TAB_SWARM_STATUS': {
          const tabId = typeof msg.tabId === 'number' ? msg.tabId : senderTab ? senderTab.id : null;
          const status = await getTabSwarmStatus(tabId);
          sendResponse({ ok: true, ...status });
          return;
        }
        case 'KEEP_WINNER_TAB': {
          const tabId = typeof msg.tabId === 'number' ? msg.tabId : senderTab ? senderTab.id : null;
          const res = await handleKeepWinnerTab(tabId);
          sendResponse(res);
          return;
        }
        case 'CLOSE_SWARM': {
          const tabId = typeof msg.tabId === 'number' ? msg.tabId : senderTab ? senderTab.id : null;
          const res = await handleCloseSwarm(tabId);
          sendResponse(res);
          return;
        }
        case 'OPEN_OPTIONS': {
          const hash = typeof msg.hash === 'string' && msg.hash ? `#${msg.hash.replace(/^#/, '')}` : '';
          const url = chrome.runtime.getURL(`src/options/options.html${hash}`);
          await chrome.tabs.create({ url, active: true });
          sendResponse({ ok: true });
          return;
        }
        default:
          sendResponse({ ok: false, error: 'Tipe pesan tidak dikenal.' });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err && err.message ? err.message : String(err) });
    }
  })();

  return true;
});
