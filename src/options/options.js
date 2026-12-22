(function () {
  'use strict';

  const I18n = globalThis.SwarmSearchI18n;
  const Engines = globalThis.SwarmSearchEngines;
  const Intent = globalThis.SwarmSearchIntent;
  const Icons = globalThis.SwarmSearchIcons;
  const AI = globalThis.SwarmSearchAI;
  const Storage = globalThis.SwarmSearchStorage;

  let settings = null;
  let toastTimer = null;

  function tr(key, vars) {
    return I18n.t(key, settings ? settings.language : 'auto', vars);
  }

  function hydrateIcons() {
    document.getElementById('brandLogo').innerHTML = Icons.svg('brand', 18);
    document.querySelectorAll('[data-icon]').forEach((el) => {
      const name = el.getAttribute('data-icon');
      const size = el.closest('.theme-seg-btn') ? 12 : el.closest('.nav-btn') ? 15 : 14;
      el.innerHTML = Icons.svg(name, size);
    });
  }

  function populateLanguageSelectors() {
    const html = I18n.SUPPORTED_LANGUAGES.map(
      (l) => `<option value="${l.code}">${escapeHtml(l.label)}</option>`
    ).join('');
    document.getElementById('sidebarLangSelect').innerHTML = html;
    document.getElementById('languageSelect').innerHTML = html;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(text) {
    const toast = document.getElementById('toast');
    toast.textContent = text || tr('saved');
    toast.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.add('hidden'), 1800);
  }

  function applyThemeUI() {
    const pref = (settings && settings.theme) || 'system';
    Icons.applyTheme(document.documentElement, pref);
    document.querySelectorAll('.theme-seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-set-theme') === pref);
    });
    const sel = document.getElementById('themeSelect');
    if (sel) sel.value = pref;
  }

  function applyLanguageUI() {
    const lang = (settings && settings.language) || 'auto';
    I18n.applyI18nToDom(document, lang);
    document.getElementById('sidebarLangSelect').value = lang;
    document.getElementById('languageSelect').value = lang;
    document.title = `SwarmSearch - ${tr('settings')}`;
    document.querySelectorAll('[data-toggle-secret]').forEach((btn) => {
      const target = document.getElementById(btn.getAttribute('data-toggle-secret'));
      btn.textContent = target && target.type === 'text' ? tr('hide') : tr('show');
    });
  }

  async function updateSettings(partial, toastMsg) {
    settings = await Storage.saveSettings(partial);
    showToast(toastMsg || tr('saved'));
    renderAll();
  }

  function slugify(str) {
    return (
      String(str || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'custom'
    );
  }

  // --- Tabs ---
  function activateTab(target) {
    const valid = ['engines', 'autopick', 'ai', 'swarm', 'display'];
    if (!valid.includes(target)) return;
    document.querySelectorAll('.nav-btn').forEach((b) => {
      b.classList.toggle('active', b.getAttribute('data-tab') === target);
    });
    document.querySelectorAll('.tab-panel').forEach((p) => {
      p.classList.toggle('active', p.id === `tab-${target}`);
    });
  }

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.getAttribute('data-tab');
      activateTab(target);
      history.replaceState(null, '', `#${target}`);
    });
  });

  // Theme segmented switcher in sidebar
  document.querySelectorAll('.theme-seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('data-set-theme');
      updateSettings({ theme: next }, tr('toastThemeChanged', { theme: Icons.themeLabel(next) }));
    });
  });

  // Language selectors (sidebar + display tab)
  function onLanguageChange(newLang) {
    updateSettings(
      { language: newLang },
      I18n.t('toastLanguageChanged', newLang, { lang: I18n.languageLabel(newLang) })
    );
  }
  document.getElementById('sidebarLangSelect').addEventListener('change', (ev) => {
    onLanguageChange(ev.target.value);
  });
  document.getElementById('languageSelect').addEventListener('change', (ev) => {
    onLanguageChange(ev.target.value);
  });

  if (typeof window.matchMedia === 'function') {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (!settings || settings.theme === 'system') applyThemeUI();
    });
  }

  // --- TAB 1: Engines ---
  function renderEnginesList() {
    const container = document.getElementById('enginesList');
    container.innerHTML = settings.engines
      .map((eng) => {
        const isDefault = settings.defaultEngineId === eng.id;
        return `
          <div class="row-item">
            <div class="row-info">
              <div class="badge-dot" style="background:${escapeHtml(eng.color || '#2563eb')}">${escapeHtml(eng.shortName || eng.name.slice(0, 2))}</div>
              <div style="min-width:0">
                <div class="row-title">
                  <span>${escapeHtml(eng.name)}</span>
                  <span class="tag">@${escapeHtml(eng.bang || eng.id)}</span>
                  ${eng.builtIn ? '' : `<span class="tag custom">${escapeHtml(tr('custom'))}</span>`}
                  ${isDefault ? `<span class="tag default">${escapeHtml(tr('default'))}</span>` : ''}
                </div>
                <div class="row-sub" title="${escapeHtml(eng.searchUrl)}">${escapeHtml(eng.strength || eng.searchUrl)}</div>
              </div>
            </div>
            <div class="row-controls">
              <label class="mini-toggle">
                <input type="checkbox" class="switch-sm" data-act="pin" data-id="${escapeHtml(eng.id)}" ${eng.pinned ? 'checked' : ''} />
                <span>${escapeHtml(tr('pin'))}</span>
              </label>
              <label class="mini-toggle">
                <input type="checkbox" class="switch-sm" data-act="enable" data-id="${escapeHtml(eng.id)}" ${eng.enabled !== false ? 'checked' : ''} />
                <span>${escapeHtml(tr('active'))}</span>
              </label>
              ${
                isDefault
                  ? ''
                  : `<button class="btn-ghost" data-act="set-default" data-id="${escapeHtml(eng.id)}">${escapeHtml(tr('setDefault'))}</button>`
              }
              ${
                eng.builtIn
                  ? ''
                  : `<button class="btn-ghost-danger" data-act="delete-engine" data-id="${escapeHtml(eng.id)}">${escapeHtml(tr('delete'))}</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-act="pin"]').forEach((input) => {
      input.addEventListener('change', () => {
        const id = input.getAttribute('data-id');
        const next = settings.engines.map((e) =>
          e.id === id ? { ...e, pinned: input.checked } : e
        );
        updateSettings({ engines: next });
      });
    });

    container.querySelectorAll('[data-act="enable"]').forEach((input) => {
      input.addEventListener('change', () => {
        const id = input.getAttribute('data-id');
        const enabledCount = settings.engines.filter((e) => e.enabled !== false).length;
        if (!input.checked && enabledCount <= 1) {
          input.checked = true;
          showToast(tr('toastMinEngine'));
          return;
        }
        const next = settings.engines.map((e) =>
          e.id === id ? { ...e, enabled: input.checked } : e
        );
        updateSettings({ engines: next });
      });
    });

    container.querySelectorAll('[data-act="set-default"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const nextEngines = settings.engines.map((e) =>
          e.id === id ? { ...e, enabled: true } : e
        );
        updateSettings({ defaultEngineId: id, engines: nextEngines }, tr('toastDefaultUpdated'));
      });
    });

    container.querySelectorAll('[data-act="delete-engine"]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const nextEngines = settings.engines.filter((e) => e.id !== id);
        const partial = { engines: nextEngines };
        if (settings.defaultEngineId === id) {
          partial.defaultEngineId = nextEngines[0] ? nextEngines[0].id : 'google';
        }
        updateSettings(partial, tr('toastEngineDeleted'));
      });
    });
  }

  // Real-time custom URL validation
  const ceUrl = document.getElementById('ceUrl');
  const ceUrlStatus = document.getElementById('ceUrlStatus');
  ceUrl.addEventListener('input', () => {
    const val = ceUrl.value.trim();
    if (!val) {
      ceUrlStatus.textContent = tr('urlExampleHint');
      ceUrlStatus.className = 'field-hint';
      return;
    }
    const check = Engines.validateCustomEngineUrl(val);
    if (check.valid) {
      ceUrlStatus.textContent = tr('urlValidHint');
      ceUrlStatus.className = 'field-hint ok';
    } else {
      ceUrlStatus.textContent = check.error;
      ceUrlStatus.className = 'field-hint err';
    }
  });

  document.getElementById('customEngineForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = document.getElementById('ceName').value.trim();
    const shortName = document.getElementById('ceShort').value.trim() || name.slice(0, 2);
    const bang = slugify(document.getElementById('ceBang').value.trim()).slice(0, 12);
    const color = document.getElementById('ceColor').value || '#2563eb';
    const searchUrl = document.getElementById('ceUrl').value.trim();
    const strength = document.getElementById('ceStrength').value.trim();

    const check = Engines.validateCustomEngineUrl(searchUrl);
    if (!check.valid) {
      ceUrlStatus.textContent = check.error;
      ceUrlStatus.className = 'field-hint err';
      return;
    }

    let id = `custom-${slugify(name)}`;
    if (settings.engines.some((e) => e.id === id)) {
      id = `${id}-${Date.now().toString(36).slice(-4)}`;
    }

    const newEngine = {
      id,
      name,
      shortName,
      bang,
      color,
      searchUrl,
      safeSearchParam: '',
      strength: strength || `${tr('customEngineSub')}: ${name}`,
      pinned: true,
      enabled: true,
      builtIn: false,
    };

    ev.target.reset();
    document.getElementById('ceColor').value = '#2563eb';
    ceUrlStatus.textContent = tr('urlExampleHint');
    ceUrlStatus.className = 'field-hint';
    await updateSettings({ engines: [...settings.engines, newEngine] }, tr('toastEngineAdded'));
  });

  // --- TAB 2: Auto-Pick & Rules ---
  function renderIntentMap() {
    document.getElementById('autoPickToggle').checked = settings.autoPickEnabled !== false;
    const enabled = settings.engines.filter((e) => e.enabled !== false);
    const container = document.getElementById('intentMapList');

    container.innerHTML = Object.values(Intent.INTENT_META)
      .map((meta) => {
        const selectedId = settings.intentEngineMap[meta.id] || meta.defaultEngineId;
        const optionsHtml = enabled
          .map(
            (eng) =>
              `<option value="${escapeHtml(eng.id)}" ${eng.id === selectedId ? 'selected' : ''}>${escapeHtml(eng.name)}</option>`
          )
          .join('');
        return `
          <div class="row-item">
            <div class="row-info">
              <div style="min-width:0">
                <div class="row-title">${escapeHtml(I18n.intentLabel(meta.id, settings.language))}</div>
                <div class="row-sub">${escapeHtml(I18n.intentReason(meta.id, settings.language))}</div>
              </div>
            </div>
            <div class="row-controls">
              <select class="inline-select" data-intent-id="${escapeHtml(meta.id)}">${optionsHtml}</select>
            </div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('select[data-intent-id]').forEach((sel) => {
      sel.addEventListener('change', () => {
        const intentId = sel.getAttribute('data-intent-id');
        const nextMap = { ...settings.intentEngineMap, [intentId]: sel.value };
        updateSettings({ intentEngineMap: nextMap });
      });
    });

    document.getElementById('crEngine').innerHTML = enabled
      .map((e) => `<option value="${escapeHtml(e.id)}">${escapeHtml(e.name)}</option>`)
      .join('');
  }

  document.getElementById('autoPickToggle').addEventListener('change', (ev) => {
    updateSettings({ autoPickEnabled: ev.target.checked });
  });

  function renderCustomRules() {
    const container = document.getElementById('customRulesList');
    const rules = settings.customRules || [];
    if (!rules.length) {
      container.innerHTML = `<div class="empty-note">${escapeHtml(tr('noCustomRules'))}</div>`;
      return;
    }

    container.innerHTML = rules
      .map((rule) => {
        const eng = Engines.getEngineById(settings.engines, rule.engineId);
        const kws = Array.isArray(rule.keywords) ? rule.keywords.join(', ') : rule.keywords;
        return `
          <div class="row-item">
            <div class="row-info">
              <div style="min-width:0">
                <div class="row-title">
                  <span>${escapeHtml(rule.name)}</span>
                  <span class="tag custom">${escapeHtml(eng ? eng.name : rule.engineId)}</span>
                </div>
                <div class="row-sub">${escapeHtml(kws)}</div>
              </div>
            </div>
            <div class="row-controls">
              <button class="btn-ghost-danger" data-del-rule="${escapeHtml(rule.id)}">${escapeHtml(tr('delete'))}</button>
            </div>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('[data-del-rule]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-rule');
        updateSettings(
          { customRules: settings.customRules.filter((r) => r.id !== id) },
          tr('toastRuleDeleted')
        );
      });
    });
  }

  document.getElementById('customRuleForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = document.getElementById('crName').value.trim();
    const engineId = document.getElementById('crEngine').value;
    const rawKeywords = document.getElementById('crKeywords').value;
    const keywords = rawKeywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    if (!name || !keywords.length) return;

    const newRule = {
      id: `rule-${Date.now().toString(36)}`,
      name,
      engineId,
      keywords,
      enabled: true,
    };
    ev.target.reset();
    await updateSettings({ customRules: [newRule, ...settings.customRules] }, tr('toastRuleAdded'));
  });

  // --- TAB 3: AI & API Keys ---
  function renderAiTab() {
    const cfg = { ...AI.DEFAULT_AI_CONFIG, ...(settings.aiConfig || {}) };
    document.getElementById('aiRoutingToggle').checked = cfg.aiRoutingEnabled !== false;
    document.getElementById('smartAssistToggle').checked = cfg.smartAssistEnabled !== false;
    document.getElementById('autoPilotToggle').checked = cfg.autoPilotEnabled !== false;
    document.getElementById('autoPilotModeSelect').value = cfg.autoPilotMode || 'smart-brief';

    const spSelect = document.getElementById('searchApiProviderSelect');
    const spKey = document.getElementById('searchApiKeyInput');
    spSelect.value = cfg.searchApiProvider || 'firecrawl';
    spKey.value = cfg.searchApiKey || '';
    spKey.placeholder = (AI.SEARCH_API_PROVIDERS[spSelect.value] || {}).keyPlaceholder || '';
    document.getElementById('searchResultLimitSelect').value = String(cfg.searchResultLimit || 5);
    document.getElementById('firecrawlMarkdownToggle').checked = Boolean(cfg.firecrawlScrapeMarkdown);

    const llmSelect = document.getElementById('llmProviderSelect');
    const llmModel = document.getElementById('llmModelInput');
    const llmKey = document.getElementById('llmApiKeyInput');
    const customWrap = document.getElementById('customEndpointWrap');
    const customEndpoint = document.getElementById('llmCustomEndpointInput');

    llmSelect.value = cfg.llmProvider || 'gemini';
    const prov = AI.LLM_PROVIDERS[llmSelect.value] || AI.LLM_PROVIDERS.gemini;
    llmModel.value = cfg.llmModel || prov.defaultModel;
    llmModel.placeholder = prov.defaultModel;
    llmKey.value = cfg.llmApiKey || '';
    llmKey.placeholder = prov.keyPlaceholder || '';
    customEndpoint.value = cfg.llmCustomEndpoint || '';
    customEndpoint.placeholder =
      llmSelect.value === '9router'
        ? 'http://localhost:20128/v1/chat/completions'
        : 'http://localhost:11434/v1/chat/completions';
    customWrap.classList.toggle('hidden', !prov.allowsCustomEndpoint);
  }

  function readAiFormConfig() {
    return {
      ...(settings.aiConfig || {}),
      aiRoutingEnabled: document.getElementById('aiRoutingToggle').checked,
      smartAssistEnabled: document.getElementById('smartAssistToggle').checked,
      autoPilotEnabled: document.getElementById('autoPilotToggle').checked,
      autoPilotMode: document.getElementById('autoPilotModeSelect').value,
      searchApiProvider: document.getElementById('searchApiProviderSelect').value,
      searchApiKey: document.getElementById('searchApiKeyInput').value.trim(),
      searchResultLimit: Number(document.getElementById('searchResultLimitSelect').value) || 5,
      firecrawlScrapeMarkdown: document.getElementById('firecrawlMarkdownToggle').checked,
      llmProvider: document.getElementById('llmProviderSelect').value,
      llmModel: document.getElementById('llmModelInput').value.trim(),
      llmApiKey: document.getElementById('llmApiKeyInput').value.trim(),
      llmCustomEndpoint: document.getElementById('llmCustomEndpointInput').value.trim(),
    };
  }

  document.querySelectorAll('[data-toggle-secret]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-toggle-secret'));
      if (!target) return;
      const isPwd = target.type === 'password';
      target.type = isPwd ? 'text' : 'password';
      btn.textContent = isPwd ? tr('hide') : tr('show');
    });
  });

  document.getElementById('aiRoutingToggle').addEventListener('change', () => {
    updateSettings({ aiConfig: readAiFormConfig() });
  });
  document.getElementById('smartAssistToggle').addEventListener('change', () => {
    updateSettings({ aiConfig: readAiFormConfig() });
  });
  document.getElementById('autoPilotToggle').addEventListener('change', () => {
    updateSettings({ aiConfig: readAiFormConfig() });
  });
  document.getElementById('autoPilotModeSelect').addEventListener('change', () => {
    updateSettings({ aiConfig: readAiFormConfig() });
  });

  document.getElementById('searchApiProviderSelect').addEventListener('change', (ev) => {
    const prov = AI.SEARCH_API_PROVIDERS[ev.target.value] || {};
    document.getElementById('searchApiKeyInput').placeholder = prov.keyPlaceholder || '';
  });

  document.getElementById('llmProviderSelect').addEventListener('change', (ev) => {
    const prov = AI.LLM_PROVIDERS[ev.target.value] || AI.LLM_PROVIDERS.gemini;
    document.getElementById('llmModelInput').value = prov.defaultModel;
    document.getElementById('llmModelInput').placeholder = prov.defaultModel;
    document.getElementById('llmApiKeyInput').placeholder = prov.keyPlaceholder || '';
    const customEndpoint = document.getElementById('llmCustomEndpointInput');
    customEndpoint.placeholder =
      ev.target.value === '9router'
        ? 'http://localhost:20128/v1/chat/completions'
        : 'http://localhost:11434/v1/chat/completions';
    document.getElementById('customEndpointWrap').classList.toggle('hidden', !prov.allowsCustomEndpoint);
  });

  document.getElementById('saveSearchApiBtn').addEventListener('click', () => {
    updateSettings({ aiConfig: readAiFormConfig() }, tr('toastSearchSaved'));
  });

  document.getElementById('saveLlmApiBtn').addEventListener('click', () => {
    const draft = readAiFormConfig();
    if (
      draft.llmProvider === 'custom' ||
      (draft.llmProvider === '9router' && String(draft.llmCustomEndpoint || '').trim())
    ) {
      const check = AI.validateAiEndpoint(draft.llmCustomEndpoint);
      if (!check.valid) {
        const st = document.getElementById('llmTestStatus');
        st.textContent = check.error;
        st.className = 'field-hint err';
        return;
      }
    }
    updateSettings({ aiConfig: draft }, tr('toastLlmSaved'));
  });

  function sendTestRequest(kind, aiConfig) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'TEST_AI_CONNECTION', kind, aiConfig }, (res) => {
        if (chrome.runtime.lastError) {
          resolve({ ok: false, message: chrome.runtime.lastError.message });
          return;
        }
        resolve(res || { ok: false, message: 'No response.' });
      });
    });
  }

  document.getElementById('testSearchApiBtn').addEventListener('click', async () => {
    const statusEl = document.getElementById('searchTestStatus');
    statusEl.textContent = tr('testing');
    statusEl.className = 'field-hint';
    const res = await sendTestRequest('search', readAiFormConfig());
    statusEl.textContent = res.message;
    statusEl.className = res.ok ? 'field-hint ok' : 'field-hint err';
  });

  document.getElementById('testLlmApiBtn').addEventListener('click', async () => {
    const statusEl = document.getElementById('llmTestStatus');
    statusEl.textContent = tr('testing');
    statusEl.className = 'field-hint';
    const res = await sendTestRequest('llm', readAiFormConfig());
    statusEl.textContent = res.message;
    statusEl.className = res.ok ? 'field-hint ok' : 'field-hint err';
  });

  // --- TAB 4: Swarm Presets ---
  function renderSwarmTab() {
    document.getElementById('autoGroupToggle').checked = settings.autoGroupSwarmTabs !== false;
    document.getElementById('autoClosePrevToggle').checked = Boolean(settings.autoClosePreviousSwarm);

    document.getElementById('cpColor').innerHTML = Engines.TAB_GROUP_COLORS.map(
      (c) => `<option value="${c}">${c.charAt(0).toUpperCase() + c.slice(1)}</option>`
    ).join('');

    document.getElementById('cpEnginesPicker').innerHTML = settings.engines
      .filter((e) => e.enabled !== false)
      .map(
        (e) => `
        <label class="check-pill">
          <input type="checkbox" value="${escapeHtml(e.id)}" />
          <span>${escapeHtml(e.name)}</span>
        </label>
      `
      )
      .join('');

    const presetsList = document.getElementById('presetsList');
    presetsList.innerHTML = settings.swarmPresets
      .map((p) => {
        const names = p.dynamic
          ? tr('dynamicPresetDesc')
          : (p.engineIds || [])
              .map((id) => {
                const e = Engines.getEngineById(settings.engines, id);
                return e ? e.name : id;
              })
              .join(' / ');
        return `
          <div class="row-item">
            <div class="row-info">
              <div style="min-width:0">
                <div class="row-title">
                  <span>${escapeHtml(p.name)}</span>
                  <span class="tag">${escapeHtml(p.color || 'blue')}</span>
                  ${p.builtIn ? '' : `<span class="tag custom">${escapeHtml(tr('custom'))}</span>`}
                </div>
                <div class="row-sub">${escapeHtml(names)}</div>
              </div>
            </div>
            <div class="row-controls">
              ${
                p.builtIn
                  ? ''
                  : `<button class="btn-ghost-danger" data-del-preset="${escapeHtml(p.id)}">${escapeHtml(tr('delete'))}</button>`
              }
            </div>
          </div>
        `;
      })
      .join('');

    presetsList.querySelectorAll('[data-del-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-del-preset');
        updateSettings(
          { swarmPresets: settings.swarmPresets.filter((p) => p.id !== id) },
          tr('toastPresetDeleted')
        );
      });
    });
  }

  document.getElementById('autoGroupToggle').addEventListener('change', (ev) => {
    updateSettings({ autoGroupSwarmTabs: ev.target.checked });
  });

  document.getElementById('autoClosePrevToggle').addEventListener('change', (ev) => {
    updateSettings({ autoClosePreviousSwarm: ev.target.checked });
  });

  document.getElementById('customPresetForm').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = document.getElementById('cpName').value.trim();
    const color = document.getElementById('cpColor').value || 'blue';
    const description = document.getElementById('cpDesc').value.trim();
    const selected = Array.from(
      document.querySelectorAll('#cpEnginesPicker input:checked')
    ).map((i) => i.value);

    if (!name || selected.length < 2) {
      showToast(tr('toastPresetMin'));
      return;
    }

    const newPreset = {
      id: `preset-${Date.now().toString(36)}`,
      name,
      description: description || `${selected.length} tabs`,
      dynamic: false,
      engineIds: selected,
      color,
      builtIn: false,
    };
    ev.target.reset();
    await updateSettings(
      { swarmPresets: [...settings.swarmPresets, newPreset] },
      tr('toastPresetSaved')
    );
  });

  // --- TAB 5: Display & Security ---
  function renderDisplayTab() {
    document.getElementById('themeSelect').value = settings.theme || 'system';
    document.getElementById('floatingBarSetting').checked = settings.showFloatingBar !== false;
    document.getElementById('barPositionSelect').value =
      settings.floatingBarPosition || 'bottom-center';
    document.getElementById('openNewTabSetting').checked = Boolean(settings.openSwitchInNewTab);
    document.getElementById('safeSearchSetting').checked = Boolean(settings.safeSearch);
  }
  async function exportSettings() {
    const current = await Storage.loadSettings();
    const backupData = Storage.createSettingsBackup(current);
    const blob = new Blob(
      [JSON.stringify(backupData, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'swarmsearch-settings-backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(tr('toastSettingsExported'));
  }
  document.getElementById('exportSettingsBtn').addEventListener('click', exportSettings);

  document.getElementById('importSettingsBtn')
    .addEventListener('click', () => {
      document.getElementById('importSettingsFile').click();
    });
  document.getElementById('importSettingsFile')
    .addEventListener('change', async (event) => {
      const file = event.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const current = await Storage.loadSettings();
        const result = Storage.parseSettingsBackup(text, current);
        if (!result.ok) {
          showToast(tr('toastImportFailed'));
          return;
        }
        settings = await Storage.saveSettings(result.settings);
        renderAll();
        showToast(tr('toastSettingsImported'));
      } catch (_) {
        showToast(tr('toastImportFailed'));
      } finally {
        event.target.value = '';
      }
    });
    
  document.getElementById('themeSelect').addEventListener('change', (ev) => {
    updateSettings(
      { theme: ev.target.value },
      tr('toastThemeChanged', { theme: Icons.themeLabel(ev.target.value) })
    );
  });
  document.getElementById('floatingBarSetting').addEventListener('change', (ev) => {
    updateSettings({ showFloatingBar: ev.target.checked });
  });
  document.getElementById('barPositionSelect').addEventListener('change', (ev) => {
    updateSettings({ floatingBarPosition: ev.target.value });
  });
  document.getElementById('openNewTabSetting').addEventListener('change', (ev) => {
    updateSettings({ openSwitchInNewTab: ev.target.checked });
  });
  document.getElementById('safeSearchSetting').addEventListener('change', (ev) => {
    updateSettings({ safeSearch: ev.target.checked });
  });

  document.getElementById('clearHistoryBtn').addEventListener('click', () => {
    updateSettings({ recentSearches: [] }, tr('toastHistoryCleared'));
  });

  document.getElementById('resetAllBtn').addEventListener('click', async () => {
    if (!confirm(tr('confirmReset'))) return;
    settings = await Storage.resetSettings();
    renderAll();
    showToast(tr('toastResetDone'));
  });

  function renderAll() {
    applyThemeUI();
    applyLanguageUI();
    renderEnginesList();
    renderIntentMap();
    renderCustomRules();
    renderAiTab();
    renderSwarmTab();
    renderDisplayTab();
  }

  async function init() {
    hydrateIcons();
    populateLanguageSelectors();
    settings = await Storage.loadSettings();
    renderAll();
    const initialHash = (location.hash || '').replace(/^#/, '');
    if (initialHash) activateTab(initialHash);
  }

  init();
})();
