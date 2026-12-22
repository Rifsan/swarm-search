'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const Engines = require('../src/shared/engines.js');
const Intent = require('../src/shared/intent.js');
const Storage = require('../src/shared/storage.js');

test('validateCustomEngineUrl validates HTTPS and %s placeholder', () => {
  assert.equal(Engines.validateCustomEngineUrl('https://www.tokopedia.com/search?q=%s').valid, true);
  assert.equal(Engines.validateCustomEngineUrl('http://example.com/search?q=%s').valid, false);
  assert.equal(Engines.validateCustomEngineUrl('javascript:alert(%s)').valid, false);
  assert.equal(Engines.validateCustomEngineUrl('https://example.com/search').valid, false);
  assert.equal(Engines.validateCustomEngineUrl('').valid, false);
});

test('buildSearchUrl encodes query and appends safeSearch parameter', () => {
  const google = Engines.getEngineById(Engines.DEFAULT_ENGINES, 'google');
  const url = Engines.buildSearchUrl(google, 'react hooks & state', { safeSearch: false });
  assert.equal(url, 'https://www.google.com/search?q=react%20hooks%20%26%20state');

  const safeUrl = Engines.buildSearchUrl(google, 'python tutorial', { safeSearch: true });
  assert.equal(safeUrl, 'https://www.google.com/search?q=python%20tutorial&safe=active');

  const brave = Engines.getEngineById(Engines.DEFAULT_ENGINES, 'brave');
  assert.equal(
    Engines.buildSearchUrl(brave, 'berita hari ini', { safeSearch: true }),
    'https://search.brave.com/search?q=berita%20hari%20ini&safesearch=strict'
  );
});

test('extractQueryFromUrl detects all major engines and custom engines accurately', () => {
  const customEngine = {
    id: 'custom-tokopedia',
    name: 'Tokopedia',
    searchUrl: 'https://www.tokopedia.com/search?q=%s',
    enabled: true,
    builtIn: false,
  };
  const engines = [...Engines.DEFAULT_ENGINES, customEngine];

  const cases = [
    ['https://www.google.com/search?q=halo+dunia', 'google', 'halo dunia'],
    ['https://www.google.co.id/search?q=kopi+susu', 'google', 'kopi susu'],
    // Critical: Google Scholar must NOT be shadowed by generic google.*
    ['https://scholar.google.com/scholar?q=machine+learning+skripsi', 'scholar', 'machine learning skripsi'],
    ['https://www.perplexity.ai/search?q=apa+itu+quantum+computing', 'perplexity', 'apa itu quantum computing'],
    ['https://search.brave.com/search?q=brave+privacy', 'brave', 'brave privacy'],
    ['https://duckduckgo.com/?q=zero+tracking&ia=web', 'duckduckgo', 'zero tracking'],
    ['https://www.youtube.com/results?search_query=tutorial+git', 'youtube', 'tutorial git'],
    ['https://github.com/search?q=nextjs+starter&type=repositories', 'github', 'nextjs starter'],
    ['https://stackoverflow.com/search?q=typeerror+undefined', 'stackoverflow', 'typeerror undefined'],
    ['https://www.reddit.com/search/?q=best+laptop+2026', 'reddit', 'best laptop 2026'],
    ['https://en.wikipedia.org/w/index.php?search=Majapahit', 'wikipedia', 'Majapahit'],
    ['https://www.bing.com/search?q=cuaca+jakarta', 'bing', 'cuaca jakarta'],
    ['https://www.startpage.com/sp/search?query=linux+kernel', 'startpage', 'linux kernel'],
    ['https://www.tokopedia.com/search?q=mechanical+keyboard', 'custom-tokopedia', 'mechanical keyboard'],
  ];

  for (const [url, expectedId, expectedQuery] of cases) {
    const res = Engines.extractQueryFromUrl(url, engines);
    assert.ok(res, `Expected match for ${url}`);
    assert.equal(res.engine.id, expectedId, `Wrong engine for ${url}`);
    assert.equal(res.query, expectedQuery, `Wrong query for ${url}`);
  }

  // Non-search pages must return null
  assert.equal(Engines.extractQueryFromUrl('https://www.google.com/', engines), null);
  assert.equal(Engines.extractQueryFromUrl('https://github.com/openai/openai-node', engines), null);
  assert.equal(Engines.extractQueryFromUrl('https://www.youtube.com/watch?v=abc123', engines), null);
  assert.equal(Engines.extractQueryFromUrl('chrome://extensions', engines), null);
});

test('analyzeQuery handles bilingual intent auto-pick', () => {
  const settings = Storage.mergeWithDefaults(null);

  assert.equal(Intent.analyzeQuery('github repo boilerplate nextjs', settings).recommendedEngineId, 'github');
  assert.equal(Intent.analyzeQuery('TypeError cannot read properties of undefined error', settings).recommendedEngineId, 'stackoverflow');
  assert.equal(Intent.analyzeQuery('jurnal penelitian skripsi AI et al', settings).recommendedEngineId, 'scholar');
  assert.equal(Intent.analyzeQuery('Jelaskan perbedaan SQL dan NoSQL untuk pemula?', settings).recommendedEngineId, 'perplexity');
  assert.equal(Intent.analyzeQuery('tutorial video dan lagu santai youtube', settings).recommendedEngineId, 'youtube');
  assert.equal(Intent.analyzeQuery('rekomendasi laptop terbaik vs macbook review reddit', settings).recommendedEngineId, 'reddit');
  assert.equal(Intent.analyzeQuery('sejarah dan biografi kerajaan majapahit wikipedia', settings).recommendedEngineId, 'wikipedia');
  assert.equal(Intent.analyzeQuery('pencarian privasi anonim tanpa iklan', settings).recommendedEngineId, 'brave');
  assert.equal(Intent.analyzeQuery('cuaca jakarta hari ini', settings).recommendedEngineId, 'google');
});

test('analyzeQuery supports @bang, !swarm, custom rules, intentEngineMap, and fallback', () => {
  const customSettings = Storage.mergeWithDefaults({
    customRules: [
      { id: 'r1', name: 'Belanja', engineId: 'brave', keywords: ['diskon', 'promo'], enabled: true },
    ],
    intentEngineMap: {
      video: 'google',
    },
  });

  // @bang override
  const bang = Intent.analyzeQuery('@gh react data grid', customSettings);
  assert.equal(bang.isExplicitBang, true);
  assert.equal(bang.recommendedEngineId, 'github');
  assert.equal(bang.cleanQuery, 'react data grid');

  // !swarm trigger
  const swarm = Intent.analyzeQuery('!swarm typescript error handling', customSettings);
  assert.equal(swarm.isExplicitSwarm, true);
  assert.equal(swarm.cleanQuery, 'typescript error handling');
  assert.ok(swarm.suggestedSwarmIds.length >= 2);

  // Custom rule priority beats general/video
  const ruleHit = Intent.analyzeQuery('promo diskon video kamera', customSettings);
  assert.equal(ruleHit.intentId, 'custom_rule');
  assert.equal(ruleHit.recommendedEngineId, 'brave');

  // intentEngineMap override
  const mapped = Intent.analyzeQuery('nonton trailer film baru', customSettings);
  assert.equal(mapped.intentId, 'video');
  assert.equal(mapped.recommendedEngineId, 'google');

  // Disabled engine safely falls back to defaultEngineId
  const disabledSettings = Storage.mergeWithDefaults({
    defaultEngineId: 'duckduckgo',
    engines: Engines.DEFAULT_ENGINES.map((e) =>
      e.id === 'github' ? { ...e, enabled: false } : e
    ),
  });
  const fallback = Intent.analyzeQuery('github repository awesome list', disabledSettings);
  assert.equal(fallback.recommendedEngineId, 'duckduckgo');
});

test('mergeWithDefaults preserves custom engines and rules while adding built-ins', () => {
  const merged = Storage.mergeWithDefaults({
    engines: [
      {
        id: 'custom-mdn',
        name: 'MDN',
        shortName: 'MDN',
        bang: 'mdn',
        color: '#111111',
        searchUrl: 'https://developer.mozilla.org/en-US/search?q=%s',
        pinned: true,
        enabled: true,
        builtIn: false,
      },
    ],
    customRules: [{ id: 'rule-1', name: 'Docs', engineId: 'custom-mdn', keywords: ['mdn'], enabled: true }],
    floatingBarPosition: 'invalid-pos',
  });

  assert.ok(merged.engines.some((e) => e.id === 'custom-mdn'));
  assert.ok(merged.engines.some((e) => e.id === 'google'));
  assert.ok(merged.engines.some((e) => e.id === 'scholar'));
  assert.equal(merged.customRules.length, 1);
  assert.equal(merged.floatingBarPosition, 'bottom-center');
});

test('manifest.json references existing files and icons are valid PNGs', () => {
  const manifestPath = path.join(ROOT, 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  assert.equal(manifest.manifest_version, 3);
  assert.ok(fs.existsSync(path.join(ROOT, manifest.background.service_worker)));
  assert.ok(fs.existsSync(path.join(ROOT, manifest.action.default_popup)));
  assert.ok(fs.existsSync(path.join(ROOT, manifest.options_ui.page)));

  for (const cs of manifest.content_scripts) {
    for (const jsFile of cs.js) {
      assert.ok(fs.existsSync(path.join(ROOT, jsFile)), `Missing content script: ${jsFile}`);
    }
  }

  const pngMagic = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  for (const [size, relPath] of Object.entries(manifest.icons)) {
    const full = path.join(ROOT, relPath);
    assert.ok(fs.existsSync(full), `Missing icon ${size}: ${relPath}`);
    const header = fs.readFileSync(full).subarray(0, 8);
    assert.ok(header.equals(pngMagic), `Invalid PNG signature for ${relPath}`);
  }
});

test('zero emojis or pictorial unicode symbols exist inside src/', () => {
  const emojiRe = /[\u2600-\u27BF]|[\uD83C-\uDBFF][\uDC00-\uDFFF]/u;
  const exts = new Set(['.js', '.html', '.css']);
  const hits = [];

  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (exts.has(path.extname(entry.name))) {
        const text = fs.readFileSync(full, 'utf8');
        const lines = text.split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (emojiRe.test(line)) {
            hits.push(`${path.relative(ROOT, full)}:${idx + 1} -> ${line.trim()}`);
          }
        });
      }
    }
  }

  walk(path.join(ROOT, 'src'));
  assert.deepEqual(hits, [], `Found emojis/symbols in src/:\n${hits.join('\n')}`);
});

test('icons module renders valid SVGs and storage handles theme + legacy emoji stripping', () => {
  const Icons = require('../src/shared/icons.js');
  const svgOut = Icons.svg('search', 16);
  assert.ok(svgOut.startsWith('<svg ') && svgOut.endsWith('</svg>'));
  assert.equal(Icons.nextTheme('system'), 'light');
  assert.equal(Icons.nextTheme('light'), 'dark');
  assert.equal(Icons.nextTheme('dark'), 'system');

  const mergedDefault = Storage.mergeWithDefaults({ theme: 'invalid' });
  assert.equal(mergedDefault.theme, 'system');

  const mergedDark = Storage.mergeWithDefaults({
    theme: 'dark',
    swarmPresets: [
      { id: 'coding', name: '\u{1F4BB} Dev & Coding', engineIds: ['github', 'stackoverflow'], color: 'cyan', builtIn: true },
      { id: 'custom-1', name: '\u26A1 Riset Cepat', engineIds: ['google', 'brave'], color: 'blue', builtIn: false },
    ],
  });
  assert.equal(mergedDark.theme, 'dark');
  assert.equal(mergedDark.swarmPresets.find((p) => p.id === 'coding').name, 'Dev & Coding');
  assert.equal(mergedDark.swarmPresets.find((p) => p.id === 'custom-1').name, 'Riset Cepat');
});

test('i18n covers all 5 languages (en, id, zh, ja, ru) with complete keys', () => {
  const I18n = require('../src/shared/i18n.js');
  const enKeys = Object.keys(I18n.MESSAGES.en);

  for (const locale of ['id', 'zh', 'ja', 'ru']) {
    const dict = I18n.MESSAGES[locale];
    assert.ok(dict, `Missing locale dictionary: ${locale}`);
    const missing = enKeys.filter((k) => typeof dict[k] !== 'string' || !dict[k].trim());
    assert.deepEqual(missing, [], `Locale ${locale} missing keys: ${missing.join(', ')}`);
  }

  assert.equal(I18n.resolveLanguage('zh'), 'zh');
  assert.equal(I18n.resolveLanguage('ja'), 'ja');
  assert.equal(I18n.resolveLanguage('ru'), 'ru');
  assert.equal(I18n.t('swarmActiveTitle', 'zh', { count: 4 }), '群组搜索进行中 (4 个标签页)');
  assert.equal(Storage.mergeWithDefaults({ language: 'invalid' }).language, 'auto');
  assert.equal(Storage.mergeWithDefaults({ language: 'ja' }).language, 'ja');
});

test('analyzeQuery detects Chinese, Japanese, and Russian intents accurately', () => {
  const zhSettings = Storage.mergeWithDefaults({ language: 'zh' });
  assert.equal(Intent.analyzeQuery('机器学习 学术 论文 期刊', zhSettings).recommendedEngineId, 'scholar');
  assert.equal(Intent.analyzeQuery('React 报错 调试 代码', zhSettings).recommendedEngineId, 'stackoverflow');
  assert.equal(Intent.analyzeQuery('什么是量子计算？', zhSettings).recommendedEngineId, 'perplexity');
  assert.equal(Intent.analyzeQuery('开源 源码 仓库', zhSettings).recommendedEngineId, 'github');

  const jaSettings = Storage.mergeWithDefaults({ language: 'ja' });
  assert.equal(Intent.analyzeQuery('機械学習 論文 学術', jaSettings).recommendedEngineId, 'scholar');
  assert.equal(Intent.analyzeQuery('JavaScript エラー デバッグ', jaSettings).recommendedEngineId, 'stackoverflow');
  assert.equal(Intent.analyzeQuery('React おすすめ レビュー 比較', jaSettings).recommendedEngineId, 'reddit');
  assert.equal(Intent.analyzeQuery('量子コンピュータ 動画', jaSettings).recommendedEngineId, 'youtube');

  const ruSettings = Storage.mergeWithDefaults({ language: 'ru' });
  assert.equal(Intent.analyzeQuery('научная статья исследование диссертация', ruSettings).recommendedEngineId, 'scholar');
  assert.equal(Intent.analyzeQuery('ошибка python отладка', ruSettings).recommendedEngineId, 'stackoverflow');
  assert.equal(Intent.analyzeQuery('что такое блокчейн объясни', ruSettings).recommendedEngineId, 'perplexity');
  assert.equal(Intent.analyzeQuery('приватность анонимно без рекламы', ruSettings).recommendedEngineId, 'brave');
});

test('analyzeQuery detects Spanish, French, and German intent signals across all categories', () => {
  const settings = Storage.mergeWithDefaults(null);
  const cases = [
  [
    "repositorio de código abierto",
    "coding_repo"
  ],
  [
    "dépôt de code source",
    "coding_repo"
  ],
  [
    "quelloffene softwarebibliothek",
    "coding_repo"
  ],
  [
    "depurar error de sintaxis",
    "coding_debug"
  ],
  [
    "déboguer une erreur de syntaxe",
    "coding_debug"
  ],
  [
    "syntaxfehler debuggen",
    "coding_debug"
  ],
  [
    "investigación científica y artículo científico",
    "academic"
  ],
  [
    "recherche scientifique article scientifique",
    "academic"
  ],
  [
    "wissenschaftliche forschung fachzeitschrift",
    "academic"
  ],
  [
    "tráiler videoclip canción",
    "video"
  ],
  [
    "bande-annonce clip vidéo chanson",
    "video"
  ],
  [
    "filmtrailer musikvideo lied",
    "video"
  ],
  [
    "reseña opiniones de usuarios comparación de productos",
    "community_review"
  ],
  [
    "avis des utilisateurs comparatif",
    "community_review"
  ],
  [
    "kundenbewertungen erfahrungsberichte produktvergleich",
    "community_review"
  ],
  [
    "biografía definición quién es",
    "reference"
  ],
  [
    "biographie définition qui est",
    "reference"
  ],
  [
    "biografie definition wer ist",
    "reference"
  ],
  [
    "privacidad sin rastreo sin anuncios",
    "privacy"
  ],
  [
    "vie privée sans suivi sans publicité",
    "privacy"
  ],
  [
    "datenschutz ohne tracking werbefrei",
    "privacy"
  ],
  [
    "qué es y cómo funciona la computación cuántica",
    "ai_explain"
  ],
  [
    "qu’est-ce que la blockchain comment fonctionne",
    "ai_explain"
  ],
  [
    "was ist maschinelles lernen wie funktioniert es",
    "ai_explain"
  ]
];

  for (const [query, expectedIntent] of cases) {
    assert.equal(
      Intent.analyzeQuery(query, settings).intentId,
      expectedIntent,
      `Unexpected intent for query: ${query}`
    );
  }
});

test('createSettingsBackup strips API keys, custom LLM endpoint, and search history', () => {
  const current = Storage.mergeWithDefaults({
    theme: 'dark',
    aiConfig: {
      llmProvider: 'custom',
      llmApiKey: 'sk-secret-llm',
      searchApiKey: 'fc-secret-search',
      llmCustomEndpoint: 'https://private.example.com/v1/chat/completions',
    },
    recentSearches: [{ query: 'private query', engineId: 'google', mode: 'search', ts: 1 }],
  });

  const backup = Storage.createSettingsBackup(current);
  assert.equal(backup.schemaVersion, 1);
  assert.equal(backup.settings.theme, 'dark');
  assert.equal('llmApiKey' in backup.settings.aiConfig, false);
  assert.equal('searchApiKey' in backup.settings.aiConfig, false);
  assert.equal('llmCustomEndpoint' in backup.settings.aiConfig, false);
  assert.deepEqual(backup.settings.recentSearches, []);
});

test('parseSettingsBackup preserves local secrets/endpoint/history and drops unsafe custom engines', () => {
  const current = Storage.mergeWithDefaults({
    aiConfig: {
      llmProvider: 'openai',
      llmApiKey: 'sk-keep-me',
      searchApiKey: 'fc-keep-me',
      llmCustomEndpoint: 'http://localhost:11434/v1/chat/completions',
    },
    recentSearches: [{ query: 'local history', engineId: 'google', mode: 'search', ts: 42 }],
  });

  const payload = JSON.stringify({
    schemaVersion: 1,
    settings: {
      theme: 'light',
      aiConfig: {
        llmProvider: 'invalid-provider',
        llmApiKey: 'sk-attacker',
        searchApiKey: 'fc-attacker',
        llmCustomEndpoint: 'https://evil.example.com/steal',
      },
      recentSearches: [{ query: 'injected', engineId: 'google', mode: 'search', ts: 99 }],
      engines: [
        { id: 'bad-js', name: 'BadJS', searchUrl: 'javascript:alert(%s)' },
        { id: 'bad-http', name: 'BadHTTP', searchUrl: 'http://insecure.example.com?q=%s' },
        { id: 'good-custom', name: 'GoodCustom', shortName: 'GC', bang: 'gc', searchUrl: 'https://example.com/search?q=%s' },
      ],
    },
  });

  const res = Storage.parseSettingsBackup(payload, current);
  assert.equal(res.ok, true);
  assert.equal(res.settings.theme, 'light');
  assert.equal(res.settings.aiConfig.llmApiKey, 'sk-keep-me');
  assert.equal(res.settings.aiConfig.searchApiKey, 'fc-keep-me');
  assert.equal(res.settings.aiConfig.llmCustomEndpoint, 'http://localhost:11434/v1/chat/completions');
  assert.equal(res.settings.aiConfig.llmProvider, 'openai');
  assert.equal(res.settings.recentSearches[0].query, 'local history');
  assert.equal(res.droppedCustomEngines, 2);
  assert.ok(res.settings.engines.some((e) => e.id === 'good-custom'));
  assert.ok(!res.settings.engines.some((e) => e.id === 'bad-js' || e.id === 'bad-http'));
});

test('parseSettingsBackup rejects malformed JSON, wrong schemaVersion, array settings, and null', () => {
  const current = Storage.mergeWithDefaults({ theme: 'dark' });
  const badInputs = [
    '{not valid json',
    'null',
    '[]',
    JSON.stringify({ schemaVersion: 2, settings: { theme: 'light' } }),
    JSON.stringify({ schemaVersion: 1, settings: ['not-an-object'] }),
    JSON.stringify({ schemaVersion: 1, settings: null }),
  ];

  for (const raw of badInputs) {
    const res = Storage.parseSettingsBackup(raw, current);
    assert.equal(res.ok, false, `Expected failure for: ${raw}`);
    assert.equal(current.theme, 'dark');
  }
});

test('background message guard allows extension pages (options.html) and blocks content scripts', () => {
  const bg = fs.readFileSync(path.join(ROOT, 'src/background.js'), 'utf8');
  assert.match(bg, /const isContentScript = Boolean\(senderTab && !isExtensionPage\);/);
  assert.match(bg, /case 'TEST_AI_CONNECTION':[\s\S]{0,120}if \(isContentScript\)/);
  assert.match(bg, /case 'RESET_SETTINGS':[\s\S]{0,120}if \(isContentScript\)/);
  assert.match(bg, /case 'GET_SETTINGS':[\s\S]{0,200}if \(isContentScript\)/);
});
