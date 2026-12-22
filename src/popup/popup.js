(function () {
  'use strict';

  const I18n = globalThis.SwarmSearchI18n;
  const Engines = globalThis.SwarmSearchEngines;
  const Intent = globalThis.SwarmSearchIntent;
  const Icons = globalThis.SwarmSearchIcons;
  const AI = globalThis.SwarmSearchAI;
  const Storage = globalThis.SwarmSearchStorage;

  const els = {
    brandLogo: document.getElementById('brandLogo'),
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    queryInput: document.getElementById('queryInput'),
    searchLeadingIcon: document.getElementById('searchLeadingIcon'),
    smartAssistBtn: document.getElementById('smartAssistBtn'),
    assistPanel: document.getElementById('assistPanel'),
    clearQueryBtn: document.getElementById('clearQueryBtn'),
    aiStatusBtn: document.getElementById('aiStatusBtn'),
    safeSearchBtn: document.getElementById('safeSearchBtn'),
    optionsBtn: document.getElementById('optionsBtn'),
    openOptionsLink: document.getElementById('openOptionsLink'),
    swarmActiveCard: document.getElementById('swarmActiveCard'),
    swarmActiveTitle: document.getElementById('swarmActiveTitle'),
    keepWinnerBtn: document.getElementById('keepWinnerBtn'),
    closeSwarmBtn: document.getElementById('closeSwarmBtn'),
    intentBadge: document.getElementById('intentBadge'),
    activeTabTag: document.getElementById('activeTabTag'),
    recoReason: document.getElementById('recoReason'),
    autoPickBtn: document.getElementById('autoPickBtn'),
    aiPilotBtn: document.getElementById('aiPilotBtn'),
    smartSwarmBtn: document.getElementById('smartSwarmBtn'),
    aiResultPanel: document.getElementById('aiResultPanel'),
    engineGrid: document.getElementById('engineGrid'),
    presetList: document.getElementById('presetList'),
    recentSection: document.getElementById('recentSection'),
    recentList: document.getElementById('recentList'),
    clearRecentBtn: document.getElementById('clearRecentBtn'),
    floatingBarToggle: document.getElementById('floatingBarToggle'),
    newTabToggle: document.getElementById('newTabToggle'),
    langQuickSelect: document.getElementById('langQuickSelect'),
    switchModeHint: document.getElementById('switchModeHint'),
  };

  let settings = null;
  let activeTab = null;
  let detectedSearch = null;
  let lastSwarmCount = 0;

  function tr(key, vars) {
    return I18n.t(key, settings ? settings.language : 'auto', vars);
  }

  function hydrateStaticIcons() {
    els.brandLogo.innerHTML = Icons.svg('brand', 16);
    els.searchLeadingIcon.innerHTML = Icons.svg('search', 14);
    els.smartAssistBtn.innerHTML = Icons.svg('wand', 13);
    els.clearQueryBtn.innerHTML = Icons.svg('x', 13);
    els.safeSearchBtn.innerHTML = Icons.svg('shield', 14);
    els.optionsBtn.innerHTML = Icons.svg('sliders', 14);
    els.keepWinnerBtn.innerHTML = `${Icons.svg('check', 13)}<span>${escapeHtml(tr('keepThisTab'))}</span>`;
    els.closeSwarmBtn.innerHTML = `${Icons.svg('x', 13)}<span>${escapeHtml(tr('close'))}</span>`;
    els.aiPilotBtn.innerHTML = `${Icons.svg('cpu', 13)}<span>${escapeHtml(tr('pilotBtn'))}</span>`;
  }

  function sendMsg(payload) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(payload, (res) => {
        if (chrome.runtime.lastError) {
          resolve(null);
          return;
        }
        resolve(res || null);
      });
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getQuery() {
    return els.queryInput.value.trim();
  }

  function applyLanguageUI() {
    const lang = (settings && settings.language) || 'auto';
    I18n.applyI18nToDom(document, lang);
    els.langQuickSelect.value = lang;
    hydrateStaticIcons();
    if (lastSwarmCount > 0) {
      els.swarmActiveTitle.textContent = tr('swarmActiveTitle', { count: lastSwarmCount });
    }
  }

  function updateThemeUI() {
    const pref = (settings && settings.theme) || 'system';
    Icons.applyTheme(document.documentElement, pref);
    els.themeToggleBtn.innerHTML = Icons.svg(Icons.themeIconName(pref), 14);
    els.themeToggleBtn.title = tr('themeTitle', { theme: Icons.themeLabel(pref) });
  }

  function updateAiStatusUI() {
    if (!els.aiStatusBtn || !AI) return;
    const status = AI.sanitizeAiConfigForContent(settings.aiConfig);
    if (status.aiReady) {
      els.aiStatusBtn.innerHTML = `${Icons.svg('cpu', 12)}<span>${escapeHtml(tr('aiActive'))}</span>`;
      els.aiStatusBtn.classList.add('ready');
    } else {
      els.aiStatusBtn.innerHTML = `${Icons.svg('cpu', 12)}<span>${escapeHtml(tr('setupAi'))}</span>`;
      els.aiStatusBtn.classList.remove('ready');
    }
  }

  function renderAiLoading(q) {
    els.aiResultPanel.classList.remove('hidden');
    els.aiResultPanel.innerHTML = `
      <div class="ai-loading">
        <div class="spinner"></div>
        <span>${escapeHtml(tr('aiAnalyzing', { query: q }))}</span>
      </div>
    `;
  }

  function renderAiResult(res) {
    if (!res) {
      els.aiResultPanel.classList.add('hidden');
      return;
    }
    els.aiResultPanel.classList.remove('hidden');
    if (!res.ok) {
      els.aiResultPanel.innerHTML = `
        <div class="ai-panel-head">
          <span class="ai-panel-title">${Icons.svg('cpu', 13)}<span>${escapeHtml(tr('aiAutoPilot'))}</span></span>
          <button class="link-btn" id="aiCloseBtn">${escapeHtml(tr('close'))}</button>
        </div>
        <div class="ai-summary">${escapeHtml(res.error || tr('aiErrorFallback'))}</div>
        ${res.needsSetup ? `<button class="btn-primary" id="aiOpenSetupBtn">${escapeHtml(tr('aiEnterToken'))}</button>` : ''}
      `;
      document.getElementById('aiCloseBtn')?.addEventListener('click', () => els.aiResultPanel.classList.add('hidden'));
      document.getElementById('aiOpenSetupBtn')?.addEventListener('click', () => openOptions('ai'));
      return;
    }

    const sources = Array.isArray(res.sources) ? res.sources.slice(0, 4) : [];
    const refined =
      res.refinedQuery && res.refinedQuery.toLowerCase() !== String(res.query || '').toLowerCase()
        ? `<div class="ai-refined">${escapeHtml(tr('aiRefinedQuery'))} <strong>${escapeHtml(res.refinedQuery)}</strong></div>`
        : '';

    els.aiResultPanel.innerHTML = `
      <div class="ai-panel-head">
        <span class="ai-panel-title">${Icons.svg('cpu', 13)}<span>${escapeHtml(tr('aiAutoPilot'))}${res.searchProvider ? ` - ${escapeHtml(res.searchProvider)}` : ''}</span></span>
        <button class="link-btn" id="aiCloseBtn">${escapeHtml(tr('close'))}</button>
      </div>
      ${refined}
      <div class="ai-summary">${escapeHtml(res.summary)}</div>
      ${
        sources.length
          ? `<div class="ai-sources">${sources
              .map(
                (s) =>
                  `<button class="ai-source-btn" data-url="${escapeHtml(s.url)}" title="${escapeHtml(s.url)}"><span>${escapeHtml(s.title)}</span>${Icons.svg('arrowUpRight', 12)}</button>`
              )
              .join('')}</div>`
          : ''
      }
      <div class="ai-panel-actions">
        <button class="btn-primary" id="aiOpenEngBtn">${Icons.svg('arrowUpRight', 12)}<span>${escapeHtml(res.recommendedEngineName || tr('settings'))}</span></button>
        <button class="btn-secondary" id="aiSwarmBtn">${Icons.svg('layers', 12)}<span>${escapeHtml(tr('swarmLabel'))}</span></button>
      </div>
    `;

    document.getElementById('aiCloseBtn')?.addEventListener('click', () => els.aiResultPanel.classList.add('hidden'));
    els.aiResultPanel.querySelectorAll('[data-url]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await sendMsg({ type: 'OPEN_URL_SAFE', url: btn.getAttribute('data-url') });
        window.close();
      });
    });
    document.getElementById('aiOpenEngBtn')?.addEventListener('click', async () => {
      await sendMsg({
        type: 'SWITCH_ENGINE',
        engineId: res.recommendedEngineId,
        query: res.refinedQuery || res.query,
        tabId: activeTab ? activeTab.id : undefined,
        newTab: true,
      });
      window.close();
    });
    document.getElementById('aiSwarmBtn')?.addEventListener('click', async () => {
      await sendMsg({
        type: 'LAUNCH_SWARM',
        query: res.refinedQuery || res.query,
        swarmPlan: res.swarmPlan,
        label: 'AI Swarm',
        color: 'purple',
        tabId: activeTab ? activeTab.id : undefined,
      });
      window.close();
    });
  }

  function updateSafeSearchUI() {
    const on = Boolean(settings && settings.safeSearch);
    els.safeSearchBtn.classList.toggle('active', on);
    els.safeSearchBtn.title = on ? tr('safeSearchOn') : tr('safeSearchOff');
  }

  function updateFooterToggles() {
    els.floatingBarToggle.checked = Boolean(settings.showFloatingBar);
    els.newTabToggle.checked = Boolean(settings.openSwitchInNewTab);
    els.switchModeHint.textContent = settings.openSwitchInNewTab ? tr('newTab') : tr('thisTab');
  }

  function renderEngines(analysis) {
    const enabled = settings.engines.filter((e) => e.enabled !== false);
    const activeId = detectedSearch && detectedSearch.engine ? detectedSearch.engine.id : '';

    els.engineGrid.innerHTML = enabled
      .map((eng) => {
        const isReco = eng.id === analysis.recommendedEngineId;
        const isActive = eng.id === activeId;
        const cls = ['engine-btn'];
        if (isReco) cls.push('recommended');
        if (isActive) cls.push('active');
        return `
          <button class="${cls.join(' ')}" data-engine-id="${escapeHtml(eng.id)}" title="${escapeHtml(eng.strength || eng.name)}">
            <span class="dot" style="background:${escapeHtml(eng.color || '#6366f1')}"></span>
            <span class="engine-name">${escapeHtml(eng.name)}</span>
            ${isReco ? `<span class="reco-dot" title="${escapeHtml(tr('best'))}"></span>` : ''}
          </button>
        `;
      })
      .join('');

    els.engineGrid.querySelectorAll('.engine-btn').forEach((btn) => {
      btn.addEventListener('click', async (ev) => {
        const q = getQuery();
        if (!q) {
          els.queryInput.focus();
          return;
        }
        const engineId = btn.getAttribute('data-engine-id');
        const forceNew =
          ev.ctrlKey || ev.metaKey
            ? true
            : !detectedSearch && !activeTab?.url?.startsWith('http');
        await sendMsg({
          type: 'SWITCH_ENGINE',
          engineId,
          query: q,
          tabId: activeTab ? activeTab.id : undefined,
          newTab: forceNew ? true : undefined,
        });
        window.close();
      });
    });
  }

  function renderPresets() {
    els.presetList.innerHTML = settings.swarmPresets
      .map(
        (p) => `
        <button class="preset-chip" data-preset-id="${escapeHtml(p.id)}" title="${escapeHtml(p.description || p.name)}">
          ${Icons.svg('layers', 11)}
          <span>${escapeHtml(p.name)}</span>
        </button>
      `
      )
      .join('');

    els.presetList.querySelectorAll('.preset-chip').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const q = getQuery();
        if (!q) {
          els.queryInput.focus();
          return;
        }
        const presetId = btn.getAttribute('data-preset-id');
        await sendMsg({
          type: 'LAUNCH_SWARM',
          query: q,
          presetId,
          tabId: activeTab ? activeTab.id : undefined,
        });
        window.close();
      });
    });
  }

  function renderRecent() {
    const list = Array.isArray(settings.recentSearches) ? settings.recentSearches : [];
    if (!list.length) {
      els.recentSection.classList.add('hidden');
      return;
    }
    els.recentSection.classList.remove('hidden');
    els.recentList.innerHTML = list
      .slice(0, 6)
      .map((item) => {
        const modeLabel =
          item.mode === 'swarm'
            ? 'swarm'
            : item.mode === 'autopilot' || item.mode === 'ai-auto'
              ? 'ai'
              : 'auto';
        return `
          <button class="recent-item" data-query="${escapeHtml(item.query)}">
            <span class="recent-q">${escapeHtml(item.query)}</span>
            <span class="recent-meta">${escapeHtml(item.engineId || '')} / ${modeLabel}</span>
          </button>
        `;
      })
      .join('');

    els.recentList.querySelectorAll('.recent-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        els.queryInput.value = btn.getAttribute('data-query') || '';
        refreshAnalysis();
        els.queryInput.focus();
      });
    });
  }

  function refreshAnalysis() {
    const q = getQuery();
    els.clearQueryBtn.classList.toggle('hidden', !q);
    const analysis = Intent.analyzeQuery(q, settings);

    els.intentBadge.innerHTML = `${Icons.svg('compass', 12)}<span>${escapeHtml(analysis.intentLabel)}</span>`;
    els.recoReason.textContent = analysis.reason;
    els.autoPickBtn.textContent = analysis.isExplicitSwarm
      ? tr('openSmartSwarm')
      : tr('autoPickBtn', { engine: analysis.recommendedEngineName });
    els.smartSwarmBtn.innerHTML = `${Icons.svg('layers', 12)}<span>${analysis.suggestedSwarmIds.length}</span>`;

    renderEngines(analysis);
  }

  async function init() {
    settings = await Storage.loadSettings();
    applyLanguageUI();
    updateThemeUI();

    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTab = tabs && tabs[0] ? tabs[0] : null;

    if (activeTab && activeTab.url) {
      detectedSearch = Engines.extractQueryFromUrl(activeTab.url, settings.engines);
      if (detectedSearch && detectedSearch.query) {
        els.queryInput.value = detectedSearch.query;
        els.activeTabTag.textContent = detectedSearch.engine.name;
        els.activeTabTag.classList.remove('hidden');
      }

      const swarmRes = await sendMsg({ type: 'GET_TAB_SWARM_STATUS', tabId: activeTab.id });
      if (swarmRes && swarmRes.inSwarm) {
        lastSwarmCount = swarmRes.siblingCount || 0;
        els.swarmActiveCard.classList.remove('hidden');
        els.swarmActiveTitle.textContent = tr('swarmActiveTitle', { count: lastSwarmCount });
      }
    }

    updateAiStatusUI();
    updateSafeSearchUI();
    updateFooterToggles();
    renderPresets();
    renderRecent();
    refreshAnalysis();
    els.queryInput.focus();
    els.queryInput.select();
  }

  // Event bindings
  els.themeToggleBtn.addEventListener('click', async () => {
    const next = Icons.nextTheme(settings.theme || 'system');
    settings = await Storage.saveSettings({ theme: next });
    updateThemeUI();
  });

  els.langQuickSelect.addEventListener('change', async () => {
    settings = await Storage.saveSettings({ language: els.langQuickSelect.value });
    applyLanguageUI();
    updateThemeUI();
    updateAiStatusUI();
    updateSafeSearchUI();
    updateFooterToggles();
    refreshAnalysis();
  });

  if (typeof window.matchMedia === 'function') {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (!settings || settings.theme === 'system') updateThemeUI();
    });
  }

  els.queryInput.addEventListener('input', refreshAnalysis);
  els.queryInput.addEventListener('keydown', async (ev) => {
    if (ev.key !== 'Enter') return;
    const q = getQuery();
    if (!q) return;
    ev.preventDefault();
    if (ev.shiftKey) {
      await sendMsg({
        type: 'LAUNCH_SWARM',
        query: q,
        presetId: 'smart-auto',
        tabId: activeTab ? activeTab.id : undefined,
      });
    } else {
      const openNew =
        ev.ctrlKey || ev.metaKey || !(activeTab && activeTab.url && activeTab.url.startsWith('http'));
      await sendMsg({
        type: 'SEARCH_AUTO_PICK',
        query: q,
        tabId: activeTab ? activeTab.id : undefined,
        newTab: openNew,
      });
    }
    window.close();
  });

  els.clearQueryBtn.addEventListener('click', () => {
    els.queryInput.value = '';
    refreshAnalysis();
    els.queryInput.focus();
  });

  els.autoPickBtn.addEventListener('click', async () => {
    const q = getQuery();
    if (!q) {
      els.queryInput.focus();
      return;
    }
    const openNew = !(activeTab && activeTab.url && activeTab.url.startsWith('http'));
    await sendMsg({
      type: 'SEARCH_AUTO_PICK',
      query: q,
      tabId: activeTab ? activeTab.id : undefined,
      newTab: openNew,
    });
    window.close();
  });

  function renderAssistLoading() {
    els.assistPanel.classList.remove('hidden');
    els.assistPanel.innerHTML = `
      <div class="assist-head">
        <span class="assist-title">${Icons.svg('wand', 12)}<span>${escapeHtml(tr('smartAssistLabel'))}</span></span>
        <button class="link-btn" id="assistCloseBtn">${escapeHtml(tr('close'))}</button>
      </div>
      <div class="assist-tip">${escapeHtml(tr('smartAssistLoading'))}</div>
    `;
    document.getElementById('assistCloseBtn')?.addEventListener('click', () => els.assistPanel.classList.add('hidden'));
  }

  function renderAssistResult(res) {
    els.assistPanel.classList.remove('hidden');
    if (!res || !res.ok) {
      els.assistPanel.innerHTML = `
        <div class="assist-head">
          <span class="assist-title">${Icons.svg('wand', 12)}<span>${escapeHtml(tr('smartAssistLabel'))}</span></span>
          <button class="link-btn" id="assistCloseBtn">${escapeHtml(tr('close'))}</button>
        </div>
        <div class="assist-tip">${escapeHtml((res && res.error) || tr('smartAssistEmptyQuery'))}</div>
      `;
      document.getElementById('assistCloseBtn')?.addEventListener('click', () => els.assistPanel.classList.add('hidden'));
      return;
    }

    const modeBadge = res.usedAi
      ? `${tr('smartAssistAiMode')} · ${res.provider}`
      : tr('smartAssistLocalMode');
    const suggestions = Array.isArray(res.suggestions) ? res.suggestions.slice(0, 3) : [];
    const tipHtml = res.coachingTip
      ? `<div class="assist-tip"><strong>${escapeHtml(tr('smartAssistTipLabel'))}:</strong> ${escapeHtml(res.coachingTip)}</div>`
      : '';
    const setupHtml = res.needsSetup
      ? `<div class="assist-warn">${escapeHtml(tr('smartAssistSetupHint'))} <button class="link-btn" id="assistSetupBtn">${escapeHtml(tr('settings'))}</button></div>`
      : res.warning
        ? `<div class="assist-warn">${escapeHtml(res.warning)}</div>`
        : '';

    els.assistPanel.innerHTML = `
      <div class="assist-head">
        <span class="assist-title">${Icons.svg('wand', 12)}<span>${escapeHtml(tr('smartAssistLabel'))}</span><span class="assist-badge">${escapeHtml(modeBadge)}</span></span>
        <button class="link-btn" id="assistCloseBtn">${escapeHtml(tr('close'))}</button>
      </div>
      <div class="assist-corrected">
        <span class="assist-corrected-text" title="${escapeHtml(res.correctedQuery)}">${escapeHtml(res.correctedQuery)}</span>
        <div class="assist-mini-actions">
          <button class="assist-mini-btn" id="assistApplyBtn">${escapeHtml(tr('smartAssistApply'))}</button>
          <button class="assist-mini-btn primary" id="assistSearchBtn">${escapeHtml(tr('smartAssistSearch'))}</button>
        </div>
      </div>
      ${
        suggestions.length
          ? `<div class="assist-chips">${suggestions
              .map(
                (s) =>
                  `<button class="assist-chip" data-suggest="${escapeHtml(s)}" title="${escapeHtml(s)}">${escapeHtml(s)}</button>`
              )
              .join('')}</div>`
          : ''
      }
      ${tipHtml}
      ${setupHtml}
    `;

    document.getElementById('assistCloseBtn')?.addEventListener('click', () => els.assistPanel.classList.add('hidden'));
    document.getElementById('assistSetupBtn')?.addEventListener('click', () => openOptions('ai'));
    document.getElementById('assistApplyBtn')?.addEventListener('click', () => {
      els.queryInput.value = res.correctedQuery;
      refreshAnalysis();
      els.queryInput.focus();
    });
    document.getElementById('assistSearchBtn')?.addEventListener('click', async () => {
      const openNew = !(activeTab && activeTab.url && activeTab.url.startsWith('http'));
      await sendMsg({
        type: 'SWITCH_ENGINE',
        engineId: res.recommendedEngineId,
        query: res.correctedQuery,
        tabId: activeTab ? activeTab.id : undefined,
        newTab: openNew ? true : undefined,
      });
      window.close();
    });
    els.assistPanel.querySelectorAll('.assist-chip').forEach((chip) => {
      chip.addEventListener('click', async (ev) => {
        const s = chip.getAttribute('data-suggest') || '';
        els.queryInput.value = s;
        refreshAnalysis();
        if (ev.ctrlKey || ev.metaKey) {
          await sendMsg({
            type: 'SWITCH_ENGINE',
            engineId: res.recommendedEngineId,
            query: s,
            tabId: activeTab ? activeTab.id : undefined,
            newTab: true,
          });
          window.close();
        } else {
          els.queryInput.focus();
        }
      });
    });
  }

  els.smartAssistBtn.addEventListener('click', async () => {
    const q = getQuery();
    if (!q) {
      renderAssistResult({ ok: false, error: tr('smartAssistEmptyQuery') });
      els.queryInput.focus();
      return;
    }
    renderAssistLoading();
    const res = await sendMsg({ type: 'RUN_SMART_ASSIST', query: q });
    renderAssistResult(res);
  });

  els.aiPilotBtn.addEventListener('click', async () => {
    const q = getQuery();
    if (!q) {
      els.queryInput.focus();
      return;
    }
    renderAiLoading(q);
    const res = await sendMsg({
      type: 'RUN_AUTO_PILOT',
      query: q,
      tabId: activeTab ? activeTab.id : undefined,
      invokedFrom: 'popup',
    });
    renderAiResult(res);
  });

  els.aiStatusBtn.addEventListener('click', () => openOptions('ai'));

  els.smartSwarmBtn.addEventListener('click', async () => {
    const q = getQuery();
    if (!q) {
      els.queryInput.focus();
      return;
    }
    await sendMsg({
      type: 'LAUNCH_SWARM',
      query: q,
      presetId: 'smart-auto',
      tabId: activeTab ? activeTab.id : undefined,
    });
    window.close();
  });

  els.safeSearchBtn.addEventListener('click', async () => {
    settings = await Storage.saveSettings({ safeSearch: !settings.safeSearch });
    updateSafeSearchUI();
  });

  els.floatingBarToggle.addEventListener('change', async () => {
    settings = await Storage.saveSettings({ showFloatingBar: els.floatingBarToggle.checked });
  });

  els.newTabToggle.addEventListener('change', async () => {
    settings = await Storage.saveSettings({ openSwitchInNewTab: els.newTabToggle.checked });
    updateFooterToggles();
  });

  els.clearRecentBtn.addEventListener('click', async () => {
    settings = await Storage.saveSettings({ recentSearches: [] });
    renderRecent();
  });

  els.keepWinnerBtn.addEventListener('click', async () => {
    if (!activeTab) return;
    await sendMsg({ type: 'KEEP_WINNER_TAB', tabId: activeTab.id });
    window.close();
  });

  els.closeSwarmBtn.addEventListener('click', async () => {
    if (!activeTab) return;
    await sendMsg({ type: 'CLOSE_SWARM', tabId: activeTab.id });
    window.close();
  });

  const openOptions = (hash) => {
    if (hash) {
      chrome.tabs.create({ url: chrome.runtime.getURL(`src/options/options.html#${hash}`), active: true });
    } else {
      chrome.runtime.openOptionsPage();
    }
    window.close();
  };
  els.optionsBtn.addEventListener('click', () => openOptions());
  els.openOptionsLink.addEventListener('click', () => openOptions());

  init();
})();
