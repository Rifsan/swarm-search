(function (globalScope) {
  'use strict';

  const enginesMod =
    globalScope.SwarmSearchEngines ||
    (typeof require === 'function' ? require('./engines.js') : null);
  const intentMod =
    globalScope.SwarmSearchIntent ||
    (typeof require === 'function' ? require('./intent.js') : null);
  const i18nMod =
    globalScope.SwarmSearchI18n ||
    (typeof require === 'function' ? require('./i18n.js') : null);

  const LLM_PROVIDERS = {
    gemini: {
      id: 'gemini',
      name: 'Google Gemini',
      type: 'gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
      defaultModel: 'gemini-2.5-flash',
      keyPlaceholder: 'AIzaSy...',
    },
    openai: {
      id: 'openai',
      name: 'OpenAI',
      type: 'openai',
      endpoint: 'https://api.openai.com/v1/chat/completions',
      defaultModel: 'gpt-4o-mini',
      keyPlaceholder: 'sk-...',
    },
    openrouter: {
      id: 'openrouter',
      name: 'OpenRouter',
      type: 'openai',
      endpoint: 'https://openrouter.ai/api/v1/chat/completions',
      defaultModel: 'google/gemini-2.5-flash',
      keyPlaceholder: 'sk-or-v1-...',
    },
    groq: {
      id: 'groq',
      name: 'Groq',
      type: 'openai',
      endpoint: 'https://api.groq.com/openai/v1/chat/completions',
      defaultModel: 'llama-3.3-70b-versatile',
      keyPlaceholder: 'gsk_...',
    },
    perplexity: {
      id: 'perplexity',
      name: 'Perplexity Sonar',
      type: 'openai',
      endpoint: 'https://api.perplexity.ai/chat/completions',
      defaultModel: 'sonar',
      keyPlaceholder: 'pplx-...',
    },
    custom: {
      id: 'custom',
      name: 'Custom OpenAI-Compatible (Ollama / DeepSeek / dll.)',
      type: 'openai',
      endpoint: '',
      defaultModel: 'llama3.2',
      keyPlaceholder: 'Opsional untuk Ollama lokal',
    },
  };

  const SEARCH_API_PROVIDERS = {
    firecrawl: {
      id: 'firecrawl',
      name: 'Firecrawl Search & Scrape',
      endpoint: 'https://api.firecrawl.dev/v1/search',
      keyPlaceholder: 'fc-...',
    },
    tavily: {
      id: 'tavily',
      name: 'Tavily AI Search',
      endpoint: 'https://api.tavily.com/search',
      keyPlaceholder: 'tvly-...',
    },
  };

  const DEFAULT_AI_CONFIG = {
    aiRoutingEnabled: true,
    autoPilotEnabled: true,
    autoPilotMode: 'smart-brief', // 'smart-brief' | 'full-autopilot' | 'research-only'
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

  function validateAiEndpoint(urlStr) {
    if (typeof urlStr !== 'string' || !urlStr.trim()) {
      return { valid: false, error: 'Endpoint URL tidak boleh kosong.' };
    }
    let parsed;
    try {
      parsed = new URL(urlStr.trim());
    } catch (_) {
      return { valid: false, error: 'Format endpoint URL tidak valid.' };
    }
    if (parsed.protocol === 'https:') {
      return { valid: true, error: '' };
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return { valid: true, error: '' };
    }
    return {
      valid: false,
      error: 'Endpoint wajib menggunakan HTTPS (atau HTTP localhost/127.0.0.1 untuk server lokal).',
    };
  }

  function isSafeResultUrl(urlStr) {
    if (typeof urlStr !== 'string' || !urlStr.trim()) return false;
    try {
      const parsed = new URL(urlStr);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (_) {
      return false;
    }
  }

  function extractJsonObject(text) {
    if (typeof text !== 'string' || !text.trim()) return null;
    const trimmed = text.trim();

    // 1. Direct parse
    try {
      const direct = JSON.parse(trimmed);
      if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
        return direct;
      }
    } catch (_) {
      // Continue
    }

    // 2. Fenced code block ```json ... ```
    const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenceMatch && fenceMatch[1]) {
      try {
        const fenced = JSON.parse(fenceMatch[1].trim());
        if (fenced && typeof fenced === 'object' && !Array.isArray(fenced)) {
          return fenced;
        }
      } catch (_) {
        // Continue
      }
    }

    // 3. First outermost {...} slice
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        const sliced = JSON.parse(trimmed.slice(start, end + 1));
        if (sliced && typeof sliced === 'object' && !Array.isArray(sliced)) {
          return sliced;
        }
      } catch (_) {
        return null;
      }
    }

    return null;
  }

  function sanitizeAiConfigForContent(aiConfig) {
    const cfg = { ...DEFAULT_AI_CONFIG, ...(aiConfig || {}) };
    const hasLlmKey = Boolean(cfg.llmApiKey && String(cfg.llmApiKey).trim());
    const hasSearchKey = Boolean(cfg.searchApiKey && String(cfg.searchApiKey).trim());
    const hasCustomLocal =
      cfg.llmProvider === 'custom' &&
      validateAiEndpoint(cfg.llmCustomEndpoint).valid;

    return {
      hasLlmKey: hasLlmKey || hasCustomLocal,
      hasSearchKey,
      aiReady: hasLlmKey || hasSearchKey || hasCustomLocal,
      aiRoutingEnabled: cfg.aiRoutingEnabled !== false,
      autoPilotEnabled: cfg.autoPilotEnabled !== false,
      autoPilotMode: cfg.autoPilotMode || 'smart-brief',
      llmProvider: cfg.llmProvider || 'gemini',
      searchApiProvider: cfg.searchApiProvider || 'firecrawl',
    };
  }

  function resolveFetch(fetchImpl) {
    return typeof fetchImpl === 'function' ? fetchImpl : globalThis.fetch;
  }

  async function fetchWithTimeout(url, options, timeoutMs, fetchImpl) {
    const fn = resolveFetch(fetchImpl);
    if (typeof fn !== 'function') {
      throw new Error('fetch API tidak tersedia di lingkungan ini.');
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || 12000);
    try {
      return await fn(url, { ...options, signal: controller.signal });
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Permintaan AI melebihi batas waktu (timeout).');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async function callLlm(aiConfig, params, fetchImpl) {
    const cfg = { ...DEFAULT_AI_CONFIG, ...(aiConfig || {}) };
    const provider = LLM_PROVIDERS[cfg.llmProvider] || LLM_PROVIDERS.gemini;
    const model = (cfg.llmModel || provider.defaultModel || '').trim();
    const apiKey = (cfg.llmApiKey || '').trim();
    const opts = params || {};

    if (cfg.llmProvider !== 'custom' && !apiKey) {
      return { ok: false, text: '', error: `API token ${provider.name} belum diisi.` };
    }

    try {
      if (provider.type === 'gemini') {
        const endpoint = provider.endpoint.replace('{model}', encodeURIComponent(model));
        const body = {
          contents: [{ role: 'user', parts: [{ text: String(opts.userPrompt || '') }] }],
          generationConfig: {
            temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.2,
          },
        };
        if (opts.systemPrompt) {
          body.systemInstruction = { parts: [{ text: String(opts.systemPrompt) }] };
        }
        if (opts.jsonMode) {
          body.generationConfig.responseMimeType = 'application/json';
        }

        const res = await fetchWithTimeout(
          endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': apiKey,
            },
            body: JSON.stringify(body),
          },
          cfg.timeoutMs,
          fetchImpl
        );

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const msg =
            (data && data.error && data.error.message) ||
            `HTTP ${res.status} dari ${provider.name}`;
          return { ok: false, text: '', error: msg };
        }

        const text =
          data &&
          data.candidates &&
          data.candidates[0] &&
          data.candidates[0].content &&
          Array.isArray(data.candidates[0].content.parts)
            ? data.candidates[0].content.parts.map((p) => p.text || '').join('')
            : '';

        return { ok: Boolean(text), text: text.trim(), error: text ? '' : 'Respons Gemini kosong.' };
      }

      // OpenAI-compatible path (OpenAI, OpenRouter, Groq, Perplexity, Custom/Ollama)
      let endpoint = provider.endpoint;
      if (cfg.llmProvider === 'custom') {
        const check = validateAiEndpoint(cfg.llmCustomEndpoint);
        if (!check.valid) {
          return { ok: false, text: '', error: check.error };
        }
        endpoint = cfg.llmCustomEndpoint.trim();
      }

      const headers = { 'Content-Type': 'application/json' };
      if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
      }
      if (cfg.llmProvider === 'openrouter') {
        headers['HTTP-Referer'] = 'https://swarmsearch.local';
        headers['X-Title'] = 'SwarmSearch Extension';
      }

      const messages = [];
      if (opts.systemPrompt) {
        messages.push({ role: 'system', content: String(opts.systemPrompt) });
      }
      messages.push({ role: 'user', content: String(opts.userPrompt || '') });

      const body = {
        model,
        messages,
        temperature: typeof opts.temperature === 'number' ? opts.temperature : 0.2,
      };
      if (opts.jsonMode && cfg.llmProvider !== 'perplexity' && cfg.llmProvider !== 'custom') {
        body.response_format = { type: 'json_object' };
      }

      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers,
          body: JSON.stringify(body),
        },
        cfg.timeoutMs,
        fetchImpl
      );

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg =
          (data && data.error && (data.error.message || data.error)) ||
          `HTTP ${res.status} dari ${provider.name}`;
        return { ok: false, text: '', error: String(msg) };
      }

      const text =
        data &&
        data.choices &&
        data.choices[0] &&
        data.choices[0].message &&
        typeof data.choices[0].message.content === 'string'
          ? data.choices[0].message.content
          : '';

      return { ok: Boolean(text), text: text.trim(), error: text ? '' : `Respons ${provider.name} kosong.` };
    } catch (err) {
      return { ok: false, text: '', error: err && err.message ? err.message : String(err) };
    }
  }

  async function callSearchApi(aiConfig, query, fetchImpl, overrideLimit) {
    const cfg = { ...DEFAULT_AI_CONFIG, ...(aiConfig || {}) };
    const providerId = cfg.searchApiProvider === 'tavily' ? 'tavily' : 'firecrawl';
    const provider = SEARCH_API_PROVIDERS[providerId];
    const apiKey = (cfg.searchApiKey || '').trim();
    const limit = Number(overrideLimit || cfg.searchResultLimit || 5);

    if (!apiKey) {
      return {
        ok: false,
        provider: providerId,
        answer: '',
        results: [],
        error: `API token ${provider.name} belum diisi.`,
      };
    }

    try {
      if (providerId === 'firecrawl') {
        const body = { query: String(query || '').trim(), limit };
        if (cfg.firecrawlScrapeMarkdown) {
          body.scrapeOptions = { formats: ['markdown'] };
        }
        const res = await fetchWithTimeout(
          provider.endpoint,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify(body),
          },
          cfg.timeoutMs,
          fetchImpl
        );
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false) {
          const msg = data.error || data.message || `HTTP ${res.status} dari Firecrawl`;
          return { ok: false, provider: 'firecrawl', answer: '', results: [], error: String(msg) };
        }

        // Support both Firecrawl v1 (data: [...]) and v2 (data: { web: [...] })
        const rawItems = Array.isArray(data.data)
          ? data.data
          : data.data && Array.isArray(data.data.web)
            ? data.data.web
            : [];

        const results = rawItems
          .filter((item) => item && isSafeResultUrl(item.url))
          .slice(0, limit)
          .map((item) => ({
            title: String(item.title || item.url).trim(),
            url: String(item.url).trim(),
            snippet: String(item.description || item.snippet || '').trim(),
            markdown: typeof item.markdown === 'string' ? item.markdown.slice(0, 1200) : '',
          }));

        return { ok: true, provider: 'firecrawl', answer: '', results, error: '' };
      }

      // Tavily Search
      const res = await fetchWithTimeout(
        provider.endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            api_key: apiKey,
            query: String(query || '').trim(),
            search_depth: 'basic',
            max_results: limit,
            include_answer: true,
          }),
        },
        cfg.timeoutMs,
        fetchImpl
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const msg = data.detail || data.error || `HTTP ${res.status} dari Tavily`;
        return { ok: false, provider: 'tavily', answer: '', results: [], error: String(msg) };
      }

      const rawItems = Array.isArray(data.results) ? data.results : [];
      const results = rawItems
        .filter((item) => item && isSafeResultUrl(item.url))
        .slice(0, limit)
        .map((item) => ({
          title: String(item.title || item.url).trim(),
          url: String(item.url).trim(),
          snippet: String(item.content || item.snippet || '').trim(),
          markdown: '',
        }));

      return {
        ok: true,
        provider: 'tavily',
        answer: typeof data.answer === 'string' ? data.answer.trim() : '',
        results,
        error: '',
      };
    } catch (err) {
      return {
        ok: false,
        provider: providerId,
        answer: '',
        results: [],
        error: err && err.message ? err.message : String(err),
      };
    }
  }

  function getEnabledEngines(settings) {
    const fallback = enginesMod ? enginesMod.DEFAULT_ENGINES : [];
    const list =
      settings && Array.isArray(settings.engines) && settings.engines.length
        ? settings.engines
        : fallback;
    const enabled = list.filter((e) => e && e.enabled !== false);
    return enabled.length ? enabled : list;
  }

  function buildFallbackPlan(baseline, enabledEngines) {
    const swarmPlan = (baseline.suggestedSwarmIds || [])
      .filter((id) => enabledEngines.some((e) => e.id === id))
      .map((engineId) => ({ engineId, query: baseline.cleanQuery }));
    return {
      ...baseline,
      refinedQuery: baseline.cleanQuery,
      usedAi: false,
      aiError: '',
      shouldSwarm: Boolean(baseline.isExplicitSwarm),
      swarmPlan,
    };
  }

  async function aiAnalyzeAndOptimize(rawQuery, settings, fetchImpl) {
    const cfg = { ...DEFAULT_AI_CONFIG, ...(settings && settings.aiConfig) };
    const enabled = getEnabledEngines(settings);
    const baseline = intentMod
      ? intentMod.analyzeQuery(rawQuery, settings)
      : {
          cleanQuery: String(rawQuery || '').trim(),
          intentId: 'general',
          intentLabel: 'Umum / Web',
          recommendedEngineId: enabled[0] ? enabled[0].id : 'google',
          recommendedEngineName: enabled[0] ? enabled[0].name : 'Google',
          suggestedSwarmIds: enabled.slice(0, 3).map((e) => e.id),
          groupColor: 'blue',
          reason: 'Rekomendasi lokal.',
          isExplicitBang: false,
          isExplicitSwarm: false,
          isExplicitAutoPilot: false,
          confidence: 0.5,
        };

    const hasLlm =
      Boolean(cfg.llmApiKey && cfg.llmApiKey.trim()) ||
      (cfg.llmProvider === 'custom' && validateAiEndpoint(cfg.llmCustomEndpoint).valid);

    if (!cfg.aiRoutingEnabled || !hasLlm || baseline.isExplicitBang || !baseline.cleanQuery) {
      return buildFallbackPlan(baseline, enabled);
    }

    const catalog = enabled
      .map((e) => `- ${e.id}: ${e.name} (${e.strength || 'Search engine'})`)
      .join('\n');

    const targetLang = i18nMod
      ? i18nMod.languageNameForPrompt(settings && settings.language)
      : 'the same language as the user query';

    const systemPrompt = [
      'You are SwarmSearch, a smart search engine router and query optimizer.',
      'Choose the best search engine from the active engine list, refine the query for better accuracy without changing user intent, and propose a swarmPlan of 2-3 distinct engines.',
      `Write intentLabel and reason concisely in ${targetLang}.`,
      'Reply with valid JSON ONLY:',
      '{"intentLabel":"...","recommendedEngineId":"<id>","refinedQuery":"...","reason":"...","shouldSwarm":true/false,"swarmPlan":[{"engineId":"<id>","query":"..."}],"confidence":0.0-1.0}',
    ].join('\n');

    const userPrompt = `Query pengguna: "${baseline.cleanQuery}"\nDaftar engine tersedia:\n${catalog}`;

    const llmRes = await callLlm(
      cfg,
      { systemPrompt, userPrompt, jsonMode: true, temperature: 0.15 },
      fetchImpl
    );
    if (!llmRes.ok) {
      const fb = buildFallbackPlan(baseline, enabled);
      fb.aiError = llmRes.error;
      return fb;
    }

    const parsed = extractJsonObject(llmRes.text);
    if (!parsed) {
      const fb = buildFallbackPlan(baseline, enabled);
      fb.aiError = 'Format JSON dari AI tidak dapat dibaca.';
      return fb;
    }

    const enabledById = new Map(enabled.map((e) => [e.id, e]));
    const pickedId = enabledById.has(parsed.recommendedEngineId)
      ? parsed.recommendedEngineId
      : baseline.recommendedEngineId;
    const pickedEngine = enabledById.get(pickedId) || enabled[0];
    const refinedQuery =
      typeof parsed.refinedQuery === 'string' && parsed.refinedQuery.trim()
        ? parsed.refinedQuery.trim()
        : baseline.cleanQuery;

    const cleanPlan = [];
    const seen = new Set();
    if (Array.isArray(parsed.swarmPlan)) {
      for (const item of parsed.swarmPlan) {
        if (!item || !enabledById.has(item.engineId) || seen.has(item.engineId)) continue;
        seen.add(item.engineId);
        cleanPlan.push({
          engineId: item.engineId,
          query:
            typeof item.query === 'string' && item.query.trim()
              ? item.query.trim()
              : refinedQuery,
        });
        if (cleanPlan.length >= 4) break;
      }
    }
    if (!seen.has(pickedId)) {
      cleanPlan.unshift({ engineId: pickedId, query: refinedQuery });
    }
    if (cleanPlan.length < 2) {
      for (const id of baseline.suggestedSwarmIds || []) {
        if (!seen.has(id) && enabledById.has(id)) {
          seen.add(id);
          cleanPlan.push({ engineId: id, query: refinedQuery });
        }
        if (cleanPlan.length >= 3) break;
      }
    }

    return {
      ...baseline,
      intentLabel:
        typeof parsed.intentLabel === 'string' && parsed.intentLabel.trim()
          ? parsed.intentLabel.trim()
          : baseline.intentLabel,
      recommendedEngineId: pickedId,
      recommendedEngineName: pickedEngine ? pickedEngine.name : pickedId,
      refinedQuery,
      reason:
        typeof parsed.reason === 'string' && parsed.reason.trim()
          ? parsed.reason.trim()
          : baseline.reason,
      shouldSwarm: Boolean(parsed.shouldSwarm || baseline.isExplicitSwarm),
      suggestedSwarmIds: cleanPlan.map((p) => p.engineId),
      swarmPlan: cleanPlan,
      confidence:
        typeof parsed.confidence === 'number'
          ? Math.max(0, Math.min(1, parsed.confidence))
          : 0.9,
      usedAi: true,
      aiError: '',
    };
  }

  async function runAutoPilot(rawQuery, settings, fetchImpl) {
    const cfg = { ...DEFAULT_AI_CONFIG, ...(settings && settings.aiConfig) };
    const status = sanitizeAiConfigForContent(cfg);

    if (!status.hasLlmKey && !status.hasSearchKey) {
      return {
        ok: false,
        needsSetup: true,
        error: i18nMod
          ? i18nMod.t('aiNeedsSetup', settings && settings.language)
          : 'Add an API token (Firecrawl, Tavily, Gemini, OpenAI, etc.) in Settings -> AI & API Keys to enable AI Auto-Pilot.',
      };
    }

    const plan = await aiAnalyzeAndOptimize(rawQuery, settings, fetchImpl);
    const activeQuery = plan.refinedQuery || plan.cleanQuery;
    if (!activeQuery) {
      return { ok: false, needsSetup: false, error: 'Query pencarian kosong.' };
    }

    let searchRes = { ok: false, provider: cfg.searchApiProvider, answer: '', results: [], error: '' };
    if (status.hasSearchKey) {
      searchRes = await callSearchApi(cfg, activeQuery, fetchImpl);
    }

    const results = searchRes.ok ? searchRes.results : [];
    const warnings = [];
    if (plan.aiError) warnings.push(`Routing fallback: ${plan.aiError}`);
    if (status.hasSearchKey && !searchRes.ok && searchRes.error) {
      warnings.push(`Search API: ${searchRes.error}`);
    }

    // Case A: LLM is available -> synthesize structured Auto-Pilot brief
    if (status.hasLlmKey) {
      const sourceContext = results.length
        ? results
            .map(
              (r, i) =>
                `[${i + 1}] ${r.title}\nURL: ${r.url}\nRingkasan: ${r.snippet || '(kosong)'}${
                  r.markdown ? `\nCuplikan: ${r.markdown.slice(0, 450)}` : ''
                }`
            )
            .join('\n\n')
        : 'Tidak ada data web live (jawab berdasarkan penalaran terbaik dan sarankan verifikasi lewat sumber).';

      const targetLang = i18nMod
        ? i18nMod.languageNameForPrompt(settings && settings.language)
        : 'the same language as the user query';

      const systemPrompt = [
        'You are the AI Auto-Pilot assistant inside the SwarmSearch browser extension.',
        `Task: summarize the most accurate, concise answer in ${targetLang}, list key bullet points, pick the best URL if available, and suggest next follow-up queries.`,
        'Balas HANYA JSON valid dengan format:',
        '{"summary":"...","keyPoints":["...","..."],"bestUrl":"https://... atau string kosong","recommendedAction":"open_best_url|launch_swarm|open_engine|show_brief","followUps":["query lanjutan 1","query lanjutan 2"]}',
      ].join('\n');

      const userPrompt = `Query asli: "${plan.cleanQuery}"\nQuery teroptimasi: "${activeQuery}"\nEngine rekomendasi: ${plan.recommendedEngineName}\n\nSumber Web:\n${sourceContext}`;

      const synthRes = await callLlm(
        cfg,
        { systemPrompt, userPrompt, jsonMode: true, temperature: 0.2 },
        fetchImpl
      );

      if (synthRes.ok) {
        const parsed = extractJsonObject(synthRes.text) || {};
        const validUrls = new Set(results.map((r) => r.url));
        let bestUrl =
          typeof parsed.bestUrl === 'string' && isSafeResultUrl(parsed.bestUrl)
            ? parsed.bestUrl.trim()
            : '';
        if (bestUrl && validUrls.size > 0 && !validUrls.has(bestUrl)) {
          bestUrl = results[0].url;
        }
        if (!bestUrl && results.length > 0) {
          bestUrl = results[0].url;
        }

        const allowedActions = ['open_best_url', 'launch_swarm', 'open_engine', 'show_brief'];
        const recommendedAction = allowedActions.includes(parsed.recommendedAction)
          ? parsed.recommendedAction
          : bestUrl
            ? 'open_best_url'
            : plan.shouldSwarm
              ? 'launch_swarm'
              : 'open_engine';

        return {
          ok: true,
          query: plan.cleanQuery,
          refinedQuery: activeQuery,
          intentLabel: plan.intentLabel,
          recommendedEngineId: plan.recommendedEngineId,
          recommendedEngineName: plan.recommendedEngineName,
          swarmPlan: plan.swarmPlan || [],
          reason: plan.reason,
          summary:
            typeof parsed.summary === 'string' && parsed.summary.trim()
              ? parsed.summary.trim()
              : synthRes.text.slice(0, 600),
          keyPoints: Array.isArray(parsed.keyPoints)
            ? parsed.keyPoints.filter((p) => typeof p === 'string' && p.trim()).slice(0, 5)
            : [],
          bestUrl,
          recommendedAction,
          followUps: Array.isArray(parsed.followUps)
            ? parsed.followUps.filter((f) => typeof f === 'string' && f.trim()).slice(0, 3)
            : [],
          sources: results,
          usedLlm: true,
          usedSearchApi: searchRes.ok,
          searchProvider: searchRes.ok ? searchRes.provider : '',
          llmProvider: cfg.llmProvider,
          warnings,
          ts: Date.now(),
        };
      }

      warnings.push(`Sintesis AI: ${synthRes.error}`);
      // If Search API succeeded, fall through to Search-only brief!
      if (!searchRes.ok) {
        return {
          ok: false,
          needsSetup: false,
          error: synthRes.error || 'Gagal menjalankan AI Auto-Pilot.',
          warnings,
        };
      }
    }

    // Case B: Search API only (Firecrawl / Tavily) without LLM
    if (searchRes.ok) {
      const top = results[0];
      const summary =
        searchRes.answer ||
        (top
          ? `${top.title} — ${top.snippet || 'Klik sumber di bawah untuk membuka hasil terbaik.'}`
          : `Tidak ditemukan hasil web untuk "${activeQuery}".`);

      return {
        ok: true,
        query: plan.cleanQuery,
        refinedQuery: activeQuery,
        intentLabel: plan.intentLabel,
        recommendedEngineId: plan.recommendedEngineId,
        recommendedEngineName: plan.recommendedEngineName,
        swarmPlan: plan.swarmPlan || [],
        reason: plan.reason,
        summary,
        keyPoints: results.slice(0, 3).map((r) => `${r.title}: ${r.snippet || r.url}`.slice(0, 140)),
        bestUrl: top ? top.url : '',
        recommendedAction: top ? 'open_best_url' : 'open_engine',
        followUps: [],
        sources: results,
        usedLlm: false,
        usedSearchApi: true,
        searchProvider: searchRes.provider,
        llmProvider: '',
        warnings,
        ts: Date.now(),
      };
    }

    return {
      ok: false,
      needsSetup: false,
      error: searchRes.error || 'Search API gagal mengambil hasil.',
      warnings,
    };
  }

  async function testProviderConnection(kind, aiConfig, fetchImpl) {
    const start = Date.now();
    if (kind === 'search') {
      const res = await callSearchApi(aiConfig, 'example', fetchImpl, 1);
      const latencyMs = Date.now() - start;
      if (!res.ok) {
        return { ok: false, message: res.error || 'Koneksi gagal.', latencyMs };
      }
      return {
        ok: true,
        message: `Terhubung ke ${res.provider} (${res.results.length} hasil, ${latencyMs} ms).`,
        latencyMs,
      };
    }

    const res = await callLlm(
      aiConfig,
      {
        systemPrompt: 'Reply concisely.',
        userPrompt: 'Reply with OK',
        jsonMode: false,
        temperature: 0,
      },
      fetchImpl
    );
    const latencyMs = Date.now() - start;
    if (!res.ok) {
      return { ok: false, message: res.error || 'Koneksi gagal.', latencyMs };
    }
    return {
      ok: true,
      message: `Terhubung! Balasan: "${res.text.slice(0, 30)}" (${latencyMs} ms).`,
      latencyMs,
    };
  }

  const api = {
    LLM_PROVIDERS,
    SEARCH_API_PROVIDERS,
    DEFAULT_AI_CONFIG,
    validateAiEndpoint,
    extractJsonObject,
    sanitizeAiConfigForContent,
    callLlm,
    callSearchApi,
    aiAnalyzeAndOptimize,
    runAutoPilot,
    testProviderConnection,
  };

  globalScope.SwarmSearchAI = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
