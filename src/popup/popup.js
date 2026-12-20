(function () {
  'use strict';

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
    switchModeHint: document.getElementById('switchModeHint'),
  };

  let settings = null;
  let activeTab = null;
  let detectedSearch = null;

  function hydrateStaticIcons() {
    els.brandLogo.innerHTML = Icons.svg('brand', 16);
    els.searchLeadingIcon.innerHTML = Icons.svg('search', 14);
    els.clearQueryBtn.innerHTML = Icons.svg('x', 13);
    els.safeSearchBtn.innerHTML = Icons.svg('shield', 14);
    els.optionsBtn.innerHTML = Icons.svg('sliders', 14);
    els.keepWinnerBtn.innerHTML = `${Icons.svg('check', 13)}<span>Simpan Tab Ini</span>`;
    els.closeSwarmBtn.innerHTML = `${Icons.svg('x', 13)}<span>Tutup</span>`;
    els.aiPilotBtn.innerHTML = `${Icons.svg('cpu', 13)}<span>Pilot</span>`;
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

  function updateThemeUI() {
    const pref = (settings && settings.theme) || 'system';
    Icons.applyTheme(document.documentElement, pref);
    els.themeToggleBtn.innerHTML = Icons.svg(Icons.themeIconName(pref), 14);
    els.themeToggleBtn.title = `Tema: ${Icons.themeLabel(pref)} (klik untuk ganti)`;
  }

  function updateAiStatusUI() {
    if (!els.aiStatusBtn || !AI) return;
    const status = AI.sanitizeAiConfigForContent(settings.aiConfig);
    if (status.aiReady) {
      els.aiStatusBtn.innerHTML = `${Icons.svg('cpu', 12)}<span>AI Aktif</span>`;
      els.aiStatusBtn.classList.add('ready');
      els.aiStatusBtn.title = `AI aktif (${status.hasLlmKey ? status.llmProvider : ''}${status.hasLlmKey && status.hasSearchKey ? ' + ' : ''}${status.hasSearchKey ? status.searchApiProvider : ''})`;
    } else {
      els.aiStatusBtn.innerHTML = `${Icons.svg('cpu', 12)}<span>Setup AI</span>`;
      els.aiStatusBtn.classList.remove('ready');
      els.aiStatusBtn.title = 'Masukkan API Token (Firecrawl / Tavily / Gemini / OpenAI)';
    }
  }

  function renderAiLoading(q) {
    els.aiResultPanel.classList.remove('hidden');
    els.aiResultPanel.innerHTML = `
      <div class="ai-loading">
        <div class="spinner"></div>
        <span>AI Auto-Pilot menganalisis "${escapeHtml(q)}"...</span>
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
          <span class="ai-panel-title">${Icons.svg('cpu', 13)}<span>AI Auto-Pilot</span></span>
          <button class="link-btn" id="aiCloseBtn">Tutup</button>
        </div>
        <div class="ai-summary">${escapeHtml(res.error || 'Gagal menjalankan AI Auto-Pilot.')}</div>
        ${res.needsSetup ? `<button class="btn-primary" id="aiOpenSetupBtn">Masukkan API Token</button>` : ''}
      `;
      document.getElementById('aiCloseBtn')?.addEventListener('click', () => els.aiResultPanel.classList.add('hidden'));
      document.getElementById('aiOpenSetupBtn')?.addEventListener('click', () => openOptions('ai'));
      return;
    }

    const sources = Array.isArray(res.sources) ? res.sources.slice(0, 4) : [];
    const refined =
      res.refinedQuery && res.refinedQuery.toLowerCase() !== String(res.query || '').toLowerCase()
        ? `<div class="ai-refined">Query dioptimalkan: <strong>${escapeHtml(res.refinedQuery)}</strong></div>`
        : '';

    els.aiResultPanel.innerHTML = `
      <div class="ai-panel-head">
        <span class="ai-panel-title">${Icons.svg('cpu', 13)}<span>AI Auto-Pilot${res.searchProvider ? ` - ${escapeHtml(res.searchProvider)}` : ''}</span></span>
        <button class="link-btn" id="aiCloseBtn">Tutup</button>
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
        <button class="btn-primary" id="aiOpenEngBtn">${Icons.svg('arrowUpRight', 12)}<span>${escapeHtml(res.recommendedEngineName || 'Buka')}</span></button>
        <button class="btn-secondary" id="aiSwarmBtn">${Icons.svg('layers', 12)}<span>Swarm</span></button>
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
    els.safeSearchBtn.title = on ? 'SafeSearch: Aktif' : 'SafeSearch: Nonaktif';
  }

  function updateFooterToggles() {
    els.floatingBarToggle.checked = Boolean(settings.showFloatingBar);
    els.newTabToggle.checked = Boolean(settings.openSwitchInNewTab);
    els.switchModeHint.textContent = settings.openSwitchInNewTab ? 'Tab baru' : 'Tab ini';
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
            ${isReco ? '<span class="reco-dot" title="Direkomendasikan"></span>' : ''}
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
            : item.mode === 'autopilot'
              ? 'ai'
              : item.mode === 'ai-auto'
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
      ? 'Buka Smart Swarm'
      : `Auto-Pick: ${analysis.recommendedEngineName}`;
    els.smartSwarmBtn.innerHTML = `${Icons.svg('layers', 12)}<span>${analysis.suggestedSwarmIds.length}</span>`;

    renderEngines(analysis);
  }

  async function init() {
    hydrateStaticIcons();
    settings = await Storage.loadSettings();
    updateThemeUI();

    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTab = tabs && tabs[0] ? tabs[0] : null;

    if (activeTab && activeTab.url) {
      detectedSearch = Engines.extractQueryFromUrl(activeTab.url, settings.engines);
      if (detectedSearch && detectedSearch.query) {
        els.queryInput.value = detectedSearch.query;
        els.activeTabTag.textContent = `Di: ${detectedSearch.engine.name}`;
        els.activeTabTag.classList.remove('hidden');
      }

      const swarmRes = await sendMsg({ type: 'GET_TAB_SWARM_STATUS', tabId: activeTab.id });
      if (swarmRes && swarmRes.inSwarm) {
        els.swarmActiveCard.classList.remove('hidden');
        els.swarmActiveTitle.textContent = `Swarm Aktif (${swarmRes.siblingCount} tab)`;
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
