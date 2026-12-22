'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const AI = require('../src/shared/ai.js');
const Intent = require('../src/shared/intent.js');
const Storage = require('../src/shared/storage.js');

function mockJsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
  };
}

test('validateAiEndpoint allows HTTPS and localhost HTTP only', () => {
  assert.equal(AI.validateAiEndpoint('https://api.openai.com/v1/chat/completions').valid, true);
  assert.equal(AI.validateAiEndpoint('http://localhost:11434/v1/chat/completions').valid, true);
  assert.equal(AI.validateAiEndpoint('http://127.0.0.1:8000/v1/chat/completions').valid, true);
  assert.equal(AI.validateAiEndpoint('http://evil.example.com/v1/chat/completions').valid, false);
  assert.equal(AI.validateAiEndpoint('javascript:alert(1)').valid, false);
  assert.equal(AI.validateAiEndpoint('').valid, false);
});

test('extractJsonObject parses direct, fenced, and prose-wrapped JSON', () => {
  assert.deepEqual(AI.extractJsonObject('{"ok":true,"n":1}'), { ok: true, n: 1 });
  assert.deepEqual(
    AI.extractJsonObject('```json\n{"recommendedEngineId":"github"}\n```'),
    { recommendedEngineId: 'github' }
  );
  assert.deepEqual(
    AI.extractJsonObject('Berikut hasilnya:\n{"summary":"halo"}\nSemoga membantu.'),
    { summary: 'halo' }
  );
  assert.equal(AI.extractJsonObject('not json at all'), null);
});

test('sanitizeAiConfigForContent strips raw API keys completely', () => {
  const safe = AI.sanitizeAiConfigForContent({
    llmProvider: 'openai',
    llmApiKey: 'sk-super-secret',
    searchApiProvider: 'firecrawl',
    searchApiKey: 'fc-super-secret',
    autoPilotMode: 'full-autopilot',
  });
  assert.equal(safe.hasLlmKey, true);
  assert.equal(safe.hasSearchKey, true);
  assert.equal(safe.aiReady, true);
  assert.equal(safe.autoPilotMode, 'full-autopilot');
  assert.equal('llmApiKey' in safe, false);
  assert.equal('searchApiKey' in safe, false);
});

test('callSearchApi supports Firecrawl v2 (with v1 fallback) and Tavily', async () => {
  // Firecrawl v2 data.web shape (default /v2/search)
  const fcV2 = await AI.callSearchApi(
    { searchApiProvider: 'firecrawl', searchApiKey: 'fc-key', searchResultLimit: 3 },
    'firecrawl',
    async (url, opts) => {
      assert.equal(url, 'https://api.firecrawl.dev/v2/search');
      assert.equal(opts.headers.Authorization, 'Bearer fc-key');
      return mockJsonResponse({
        success: true,
        data: {
          web: [
            { title: 'Firecrawl', url: 'https://www.firecrawl.dev', description: 'Web API' },
            { title: 'Bad URL', url: 'javascript:alert(1)', description: 'Filtered' },
          ],
        },
      });
    }
  );
  assert.equal(fcV2.ok, true);
  assert.equal(fcV2.provider, 'firecrawl');
  assert.equal(fcV2.results.length, 1);
  assert.equal(fcV2.results[0].title, 'Firecrawl');

  // Firecrawl fallback to /v1/search when /v2/search returns 404
  const seenUrls = [];
  const fcFallback = await AI.callSearchApi(
    { searchApiProvider: 'firecrawl', searchApiKey: 'fc-key', searchResultLimit: 3 },
    'vite vs webpack',
    async (url) => {
      seenUrls.push(url);
      if (url.endsWith('/v2/search')) {
        return mockJsonResponse({ error: 'Not found' }, 404);
      }
      return mockJsonResponse({
        success: true,
        data: [{ title: 'Vite Docs', url: 'https://vite.dev', description: 'Fast build tool' }],
      });
    }
  );
  assert.equal(fcFallback.ok, true);
  assert.deepEqual(seenUrls, ['https://api.firecrawl.dev/v2/search', 'https://api.firecrawl.dev/v1/search']);
  assert.equal(fcFallback.results[0].url, 'https://vite.dev');

  // Tavily
  const tv = await AI.callSearchApi(
    { searchApiProvider: 'tavily', searchApiKey: 'tvly-key' },
    'nodejs',
    async (url) => {
      assert.equal(url, 'https://api.tavily.com/search');
      return mockJsonResponse({
        answer: 'Node.js is a JS runtime.',
        results: [{ title: 'Node.js', url: 'https://nodejs.org', content: 'Runtime' }],
      });
    }
  );
  assert.equal(tv.ok, true);
  assert.equal(tv.provider, 'tavily');
  assert.equal(tv.answer, 'Node.js is a JS runtime.');
});

test('callLlm handles Gemini and OpenAI-compatible responses', async () => {
  const gem = await AI.callLlm(
    { llmProvider: 'gemini', llmApiKey: 'gem-key', llmModel: 'gemini-2.5-flash' },
    { userPrompt: 'Hi', jsonMode: true },
    async (url, opts) => {
      assert.ok(url.includes('gemini-2.5-flash:generateContent'));
      assert.equal(opts.headers['x-goog-api-key'], 'gem-key');
      return mockJsonResponse({
        candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
      });
    }
  );
  assert.equal(gem.ok, true);
  assert.equal(gem.text, '{"ok":true}');

  const oai = await AI.callLlm(
    { llmProvider: 'openai', llmApiKey: 'sk-key', llmModel: 'gpt-4o-mini' },
    { userPrompt: 'Hi', jsonMode: true },
    async (url, opts) => {
      assert.equal(url, 'https://api.openai.com/v1/chat/completions');
      assert.equal(opts.headers.Authorization, 'Bearer sk-key');
      return mockJsonResponse({
        choices: [{ message: { content: '{"hello":"world"}' } }],
      });
    }
  );
  assert.equal(oai.ok, true);
  assert.equal(oai.text, '{"hello":"world"}');
});

test('aiAnalyzeAndOptimize boosts routing accuracy and falls back safely on error', async () => {
  const settings = Storage.mergeWithDefaults({
    aiConfig: { aiRoutingEnabled: true, llmProvider: 'gemini', llmApiKey: 'gem-key' },
  });

  const optimized = await AI.aiAnalyzeAndOptimize(
    'cara bikin tabel responsif react yg ringan',
    settings,
    async () =>
      mockJsonResponse({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    intentLabel: 'Library React',
                    recommendedEngineId: 'github',
                    refinedQuery: 'react responsive data table lightweight',
                    reason: 'Mencari library tabel ringan paling efektif lewat GitHub.',
                    shouldSwarm: true,
                    swarmPlan: [
                      { engineId: 'github', query: 'react responsive table lightweight' },
                      { engineId: 'stackoverflow', query: 'react lightweight responsive table' },
                    ],
                    confidence: 0.94,
                  }),
                },
              ],
            },
          },
        ],
      })
  );
  assert.equal(optimized.usedAi, true);
  assert.equal(optimized.recommendedEngineId, 'github');
  assert.equal(optimized.refinedQuery, 'react responsive data table lightweight');
  assert.equal(optimized.swarmPlan.length, 2);

  // Network error must fall back cleanly to local intent engine
  const fallback = await AI.aiAnalyzeAndOptimize(
    'jurnal penelitian skripsi AI',
    settings,
    async () => mockJsonResponse({ error: { message: 'Quota exceeded' } }, 429)
  );
  assert.equal(fallback.usedAi, false);
  assert.equal(fallback.recommendedEngineId, 'scholar');
  assert.ok(fallback.aiError.includes('Quota exceeded'));
});

test('runAutoPilot handles Firecrawl+LLM, Firecrawl-only, LLM-only, and no-key setup state', async () => {
  // 1. No keys -> needsSetup
  const noKey = await AI.runAutoPilot('test', Storage.mergeWithDefaults(null));
  assert.equal(noKey.ok, false);
  assert.equal(noKey.needsSetup, true);

  // 2. Firecrawl + LLM
  const bothSettings = Storage.mergeWithDefaults({
    aiConfig: {
      aiRoutingEnabled: true,
      llmProvider: 'openai',
      llmApiKey: 'sk-key',
      searchApiProvider: 'firecrawl',
      searchApiKey: 'fc-key',
    },
  });
  let llmCallCount = 0;
  const bothRes = await AI.runAutoPilot('rust web framework', bothSettings, async (url) => {
    if (url.includes('firecrawl')) {
      return mockJsonResponse({
        success: true,
        data: [{ title: 'Axum', url: 'https://github.com/tokio-rs/axum', description: 'Fast Rust web framework' }],
      });
    }
    llmCallCount++;
    if (llmCallCount === 1) {
      return mockJsonResponse({
        choices: [
          {
            message: {
              content: JSON.stringify({
                intentLabel: 'Repo Rust',
                recommendedEngineId: 'github',
                refinedQuery: 'rust web framework axum actix',
                reason: 'Cocok dicari di GitHub.',
                shouldSwarm: false,
                swarmPlan: [{ engineId: 'github', query: 'rust web framework' }],
                confidence: 0.9,
              }),
            },
          },
        ],
      });
    }
    return mockJsonResponse({
      choices: [
        {
          message: {
            content: JSON.stringify({
              summary: 'Axum adalah framework web Rust populer dari tim Tokio.',
              keyPoints: ['Berbasis Tokio & Hyper', 'Performa tinggi'],
              bestUrl: 'https://github.com/tokio-rs/axum',
              recommendedAction: 'open_best_url',
              followUps: ['axum vs actix web'],
            }),
          },
        },
      ],
    });
  });
  assert.equal(bothRes.ok, true);
  assert.equal(bothRes.usedLlm, true);
  assert.equal(bothRes.usedSearchApi, true);
  assert.equal(bothRes.searchProvider, 'firecrawl');
  assert.equal(bothRes.bestUrl, 'https://github.com/tokio-rs/axum');

  // 3. Firecrawl only (no LLM key)
  const fcOnlySettings = Storage.mergeWithDefaults({
    aiConfig: { searchApiProvider: 'firecrawl', searchApiKey: 'fc-key', llmApiKey: '' },
  });
  const fcOnly = await AI.runAutoPilot('axum rust', fcOnlySettings, async () =>
    mockJsonResponse({
      success: true,
      data: [{ title: 'Axum Repo', url: 'https://github.com/tokio-rs/axum', description: 'Tokio web framework' }],
    })
  );
  assert.equal(fcOnly.ok, true);
  assert.equal(fcOnly.usedLlm, false);
  assert.equal(fcOnly.usedSearchApi, true);
  assert.equal(fcOnly.bestUrl, 'https://github.com/tokio-rs/axum');

  // 4. LLM only (no Search API key)
  const llmOnlySettings = Storage.mergeWithDefaults({
    aiConfig: { llmProvider: 'openai', llmApiKey: 'sk-key', searchApiKey: '' },
  });
  const llmOnly = await AI.runAutoPilot('apa itu jwt', llmOnlySettings, async () =>
    mockJsonResponse({
      choices: [
        {
          message: {
            content: JSON.stringify({
              summary: 'JWT adalah standar token ringkas untuk autentikasi.',
              recommendedEngineId: 'perplexity',
              refinedQuery: 'penjelasan jwt authentication',
              recommendedAction: 'show_brief',
            }),
          },
        },
      ],
    })
  );
  assert.equal(llmOnly.ok, true);
  assert.equal(llmOnly.usedLlm, true);
  assert.equal(llmOnly.usedSearchApi, false);
});

test('testProviderConnection reports success and errors accurately', async () => {
  const okSearch = await AI.testProviderConnection(
    'search',
    { searchApiProvider: 'firecrawl', searchApiKey: 'fc-key' },
    async () =>
      mockJsonResponse({
        success: true,
        data: [{ title: 'Example', url: 'https://example.com', description: 'Example' }],
      })
  );
  assert.equal(okSearch.ok, true);

  const badLlm = await AI.testProviderConnection(
    'llm',
    { llmProvider: 'openai', llmApiKey: 'bad' },
    async () => mockJsonResponse({ error: { message: 'Invalid API key' } }, 401)
  );
  assert.equal(badLlm.ok, false);
  assert.ok(badLlm.message.includes('Invalid API key'));
});

test('intent recognizes !ai and !pilot explicit triggers', () => {
  const settings = Storage.mergeWithDefaults(null);
  const a1 = Intent.analyzeQuery('!ai perbandingan vite vs webpack', settings);
  assert.equal(a1.isExplicitAutoPilot, true);
  assert.equal(a1.cleanQuery, 'perbandingan vite vs webpack');

  const a2 = Intent.analyzeQuery('!pilot error cors di express', settings);
  assert.equal(a2.isExplicitAutoPilot, true);
  assert.equal(a2.cleanQuery, 'error cors di express');
});

test('9router provider works with default localhost:20128 endpoint, optional key, and custom override', async () => {
  const sanitized = AI.sanitizeAiConfigForContent({ llmProvider: '9router', llmApiKey: '' });
  assert.equal(sanitized.hasLlmKey, true);
  assert.equal(sanitized.aiReady, true);
  assert.equal(sanitized.smartAssistEnabled, true);

  let seenUrl = '';
  let seenAuth = '';
  let seenBody = null;
  const defRes = await AI.callLlm(
    { llmProvider: '9router', llmApiKey: '', llmModel: 'auto' },
    { systemPrompt: 'sys', userPrompt: 'hi', jsonMode: true },
    async (url, opts) => {
      seenUrl = url;
      seenAuth = opts.headers.Authorization;
      seenBody = JSON.parse(opts.body);
      return mockJsonResponse({ choices: [{ message: { content: 'OK' } }] });
    }
  );
  assert.equal(defRes.ok, true);
  assert.equal(seenUrl, 'http://localhost:20128/v1/chat/completions');
  assert.equal(seenAuth, 'Bearer sk_9router');
  assert.equal('response_format' in seenBody, false);

  let overrideUrl = '';
  await AI.callLlm(
    {
      llmProvider: '9router',
      llmApiKey: 'sk-custom-9r',
      llmCustomEndpoint: 'https://router.example.com/v1/chat/completions',
    },
    { userPrompt: 'hi' },
    async (url, opts) => {
      overrideUrl = url;
      assert.equal(opts.headers.Authorization, 'Bearer sk-custom-9r');
      return mockJsonResponse({ choices: [{ message: { content: 'OK' } }] });
    }
  );
  assert.equal(overrideUrl, 'https://router.example.com/v1/chat/completions');
});

test('buildLocalSearchAssist fixes typos, strips filler words, and suggests up to 3 operators', () => {
  const settings = Storage.mergeWithDefaults({ language: 'id' });
  const res = AI.buildLocalSearchAssist('tolong carikan tutorila pyton githb', settings);
  assert.equal(res.correctedQuery, 'tutorial python github');
  assert.ok(res.suggestions.length >= 2 && res.suggestions.length <= 3);
  assert.ok(res.suggestions[0].includes('tutorial python github'));
  assert.ok(res.coachingTip.length > 10);
});

test('runSmartAssist supports 9router JSON response, graceful fallback on error, and local mode without keys', async () => {
  const noKey = Storage.mergeWithDefaults({ aiConfig: { llmProvider: 'openai', llmApiKey: '' } });
  const localRes = await AI.runSmartAssist('serach pyton eror', noKey);
  assert.equal(localRes.ok, true);
  assert.equal(localRes.usedAi, false);
  assert.equal(localRes.needsSetup, true);
  assert.equal(localRes.correctedQuery, 'search python error');

  const routerSettings = Storage.mergeWithDefaults({
    language: 'en',
    aiConfig: { llmProvider: '9router', llmApiKey: '', llmModel: 'auto' },
  });
  const aiRes = await AI.runSmartAssist('rust async runtime', routerSettings, async () =>
    mockJsonResponse({
      choices: [
        {
          message: {
            content: JSON.stringify({
              correctedQuery: 'rust async runtime tokio comparison',
              suggestions: [
                'rust async runtime tokio vs smol',
                'site:github.com tokio-rs tokio',
                'rust async runtime benchmark 2026',
              ],
              coachingTip: 'Add crate names or "benchmark" to compare real throughput.',
              operators: ['site:github.com'],
              recommendedEngineId: 'github',
            }),
          },
        },
      ],
    })
  );
  assert.equal(aiRes.ok, true);
  assert.equal(aiRes.usedAi, true);
  assert.equal(aiRes.provider, '9router');
  assert.equal(aiRes.recommendedEngineId, 'github');
  assert.equal(aiRes.suggestions.length, 3);

  const errFallback = await AI.runSmartAssist('serach pyton', routerSettings, async () => {
    throw new Error('ECONNREFUSED');
  });
  assert.equal(errFallback.ok, true);
  assert.equal(errFallback.usedAi, false);
  assert.equal(errFallback.needsSetup, false);
  assert.ok(errFallback.warning.includes('ECONNREFUSED'));
});

test('Storage.parseSettingsBackup accepts llmProvider 9router', () => {
  const current = Storage.mergeWithDefaults(null);
  const raw = JSON.stringify({
    schemaVersion: 1,
    settings: { aiConfig: { llmProvider: '9router', smartAssistEnabled: true } },
  });
  const parsed = Storage.parseSettingsBackup(raw, current);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.settings.aiConfig.llmProvider, '9router');
  assert.equal(parsed.settings.aiConfig.smartAssistEnabled, true);
});

test('normalizeChatCompletionsEndpoint appends /v1/chat/completions for bare 9Router base URLs', async () => {
  assert.equal(
    AI.normalizeChatCompletionsEndpoint('http://localhost:20128'),
    'http://localhost:20128/v1/chat/completions'
  );
  assert.equal(
    AI.normalizeChatCompletionsEndpoint('http://localhost:20128/'),
    'http://localhost:20128/v1/chat/completions'
  );
  assert.equal(
    AI.normalizeChatCompletionsEndpoint('http://localhost:20128/v1'),
    'http://localhost:20128/v1/chat/completions'
  );
  assert.equal(
    AI.normalizeChatCompletionsEndpoint('http://localhost:20128/custom/path'),
    'http://localhost:20128/custom/path'
  );

  let postedUrl = '';
  const res = await AI.callLlm(
    { llmProvider: '9router', llmCustomEndpoint: 'http://localhost:20128', llmModel: 'auto' },
    { userPrompt: 'OK' },
    async (url) => {
      postedUrl = url;
      return mockJsonResponse({ choices: [{ message: { content: 'OK' } }] });
    }
  );
  assert.equal(res.ok, true);
  assert.equal(postedUrl, 'http://localhost:20128/v1/chat/completions');
});
