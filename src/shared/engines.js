(function (globalScope) {
  'use strict';

  const DEFAULT_ENGINES = [
    {
      id: 'google',
      name: 'Google',
      shortName: 'G',
      bang: 'g',
      color: '#4285F4',
      searchUrl: 'https://www.google.com/search?q=%s',
      safeSearchParam: '&safe=active',
      hostPatterns: ['google.'],
      pathPrefixes: ['/search'],
      queryParams: ['q'],
      strength: 'Hasil web paling lengkap, berita lokal, peta, dan pencarian umum.',
      pinned: true,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'perplexity',
      name: 'Perplexity AI',
      shortName: 'P',
      bang: 'p',
      color: '#20B8CD',
      searchUrl: 'https://www.perplexity.ai/search?q=%s',
      safeSearchParam: '',
      hostPatterns: ['perplexity.ai'],
      pathPrefixes: ['/search'],
      queryParams: ['q'],
      strength: 'Ringkasan AI cepat lengkap dengan sumber & sitasi.',
      pinned: true,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'brave',
      name: 'Brave Search',
      shortName: 'Br',
      bang: 'b',
      color: '#FB542B',
      searchUrl: 'https://search.brave.com/search?q=%s',
      safeSearchParam: '&safesearch=strict',
      hostPatterns: ['search.brave.com'],
      pathPrefixes: ['/search'],
      queryParams: ['q'],
      strength: 'Indeks independen, cepat, minim iklan dan privasi tinggi.',
      pinned: true,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'duckduckgo',
      name: 'DuckDuckGo',
      shortName: 'DDG',
      bang: 'ddg',
      color: '#DE5833',
      searchUrl: 'https://duckduckgo.com/?q=%s',
      safeSearchParam: '&kp=1',
      hostPatterns: ['duckduckgo.com'],
      pathPrefixes: ['/'],
      queryParams: ['q'],
      strength: 'Pencarian privat tanpa pelacakan & bebas filter bubble.',
      pinned: true,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'youtube',
      name: 'YouTube',
      shortName: 'YT',
      bang: 'yt',
      color: '#FF0000',
      searchUrl: 'https://www.youtube.com/results?search_query=%s',
      safeSearchParam: '',
      hostPatterns: ['youtube.com', 'm.youtube.com'],
      pathPrefixes: ['/results'],
      queryParams: ['search_query'],
      strength: 'Tutorial video, demo visual, musik, podcast, dan review.',
      pinned: true,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'reddit',
      name: 'Reddit',
      shortName: 'Rd',
      bang: 'r',
      color: '#FF4500',
      searchUrl: 'https://www.reddit.com/search/?q=%s',
      safeSearchParam: '',
      hostPatterns: ['reddit.com', 'old.reddit.com'],
      pathPrefixes: ['/search'],
      queryParams: ['q'],
      strength: 'Ulasan jujur, pengalaman nyata, dan diskusi komunitas.',
      pinned: true,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'github',
      name: 'GitHub',
      shortName: 'GH',
      bang: 'gh',
      color: '#6E7681',
      searchUrl: 'https://github.com/search?q=%s&type=repositories',
      safeSearchParam: '',
      hostPatterns: ['github.com'],
      pathPrefixes: ['/search'],
      queryParams: ['q'],
      strength: 'Repository open-source, library, boilerplate, dan kode.',
      pinned: true,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'stackoverflow',
      name: 'Stack Overflow',
      shortName: 'SO',
      bang: 'so',
      color: '#F48024',
      searchUrl: 'https://stackoverflow.com/search?q=%s',
      safeSearchParam: '',
      hostPatterns: ['stackoverflow.com'],
      pathPrefixes: ['/search'],
      queryParams: ['q'],
      strength: 'Solusi error, debugging, snippet, dan Q&A programmer.',
      pinned: true,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'scholar',
      name: 'Google Scholar',
      shortName: 'Sc',
      bang: 'sc',
      color: '#3B82F6',
      searchUrl: 'https://scholar.google.com/scholar?q=%s',
      safeSearchParam: '',
      hostPatterns: ['scholar.google.'],
      pathPrefixes: ['/scholar'],
      queryParams: ['q'],
      strength: 'Jurnal ilmiah, paper akademik, skripsi, dan sitasi.',
      pinned: false,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'bing',
      name: 'Bing',
      shortName: 'Bi',
      bang: 'bi',
      color: '#008373',
      searchUrl: 'https://www.bing.com/search?q=%s',
      safeSearchParam: '&adlt=strict',
      hostPatterns: ['bing.com'],
      pathPrefixes: ['/search'],
      queryParams: ['q'],
      strength: 'Kuat untuk pencarian gambar, video, dan integrasi Copilot.',
      pinned: false,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'wikipedia',
      name: 'Wikipedia',
      shortName: 'W',
      bang: 'w',
      color: '#9CA3AF',
      searchUrl: 'https://en.wikipedia.org/w/index.php?search=%s',
      safeSearchParam: '',
      hostPatterns: ['wikipedia.org'],
      pathPrefixes: ['/w/index.php', '/wiki/'],
      queryParams: ['search'],
      strength: 'Referensi cepat biografi, sejarah, definisi, dan fakta.',
      pinned: false,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'startpage',
      name: 'Startpage',
      shortName: 'SP',
      bang: 'sp',
      color: '#6573FF',
      searchUrl: 'https://www.startpage.com/sp/search?query=%s',
      safeSearchParam: '',
      hostPatterns: ['startpage.com'],
      pathPrefixes: ['/sp/search', '/do/search'],
      queryParams: ['query', 'q'],
      strength: 'Kualitas hasil Google dengan perlindungan privasi penuh.',
      pinned: false,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'ecosia',
      name: 'Ecosia',
      shortName: 'Ec',
      bang: 'ec',
      color: '#36A852',
      searchUrl: 'https://www.ecosia.org/search?q=%s',
      safeSearchParam: '&safesearch=1',
      hostPatterns: ['ecosia.org'],
      pathPrefixes: ['/search'],
      queryParams: ['q'],
      strength: 'Pencarian ramah lingkungan yang mendanai penanaman pohon.',
      pinned: false,
      enabled: true,
      builtIn: true,
    },
    {
      id: 'yandex',
      name: 'Yandex',
      shortName: 'Ya',
      bang: 'ya',
      color: '#FC3F1D',
      searchUrl: 'https://yandex.com/search/?text=%s',
      safeSearchParam: '',
      hostPatterns: ['yandex.com', 'yandex.ru'],
      pathPrefixes: ['/search'],
      queryParams: ['text'],
      strength: 'Alternatif kuat untuk reverse image & sumber global berbeda.',
      pinned: false,
      enabled: true,
      builtIn: true,
    },
  ];

  const DEFAULT_SWARM_PRESETS = [
    {
      id: 'smart-auto',
      name: 'Auto Smart Swarm',
      description: 'Otomatis memilih kombinasi engine terbaik sesuai topik query.',
      dynamic: true,
      engineIds: [],
      color: 'purple',
      builtIn: true,
    },
    {
      id: 'all-round',
      name: 'All-Round Best',
      description: 'Kombinasi lengkap web, AI ringkasan, privasi, dan komunitas.',
      dynamic: false,
      engineIds: ['google', 'perplexity', 'brave', 'reddit'],
      color: 'blue',
      builtIn: true,
    },
    {
      id: 'coding',
      name: 'Dev & Coding',
      description: 'Repo, Q&A debugging, web docs, dan AI penjelasan kode.',
      dynamic: false,
      engineIds: ['github', 'stackoverflow', 'google', 'perplexity'],
      color: 'cyan',
      builtIn: true,
    },
    {
      id: 'research',
      name: 'Riset & Jurnal',
      description: 'Paper ilmiah, sintesis AI, ensiklopedia, dan hasil umum.',
      dynamic: false,
      engineIds: ['scholar', 'perplexity', 'wikipedia', 'google'],
      color: 'green',
      builtIn: true,
    },
    {
      id: 'privacy',
      name: 'Privacy Clean',
      description: 'Engine bebas tracking untuk perbandingan hasil netral.',
      dynamic: false,
      engineIds: ['brave', 'duckduckgo', 'startpage'],
      color: 'orange',
      builtIn: true,
    },
    {
      id: 'review',
      name: 'Review & Video',
      description: 'Demo video, opini jujur komunitas, dan perbandingan web.',
      dynamic: false,
      engineIds: ['youtube', 'reddit', 'google'],
      color: 'red',
      builtIn: true,
    },
  ];

  const TAB_GROUP_COLORS = [
    'grey',
    'blue',
    'red',
    'yellow',
    'green',
    'pink',
    'purple',
    'cyan',
    'orange',
  ];

  function isSafeUrl(urlStr) {
    if (typeof urlStr !== 'string' || !urlStr.trim()) return false;
    try {
      const parsed = new URL(urlStr);
      return parsed.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }

  function validateCustomEngineUrl(template) {
    if (typeof template !== 'string' || !template.trim()) {
      return { valid: false, error: 'URL template tidak boleh kosong.' };
    }
    const trimmed = template.trim();
    if (!trimmed.includes('%s')) {
      return { valid: false, error: 'URL template wajib mengandung %s sebagai posisi query.' };
    }
    const sample = trimmed.replace('%s', 'test');
    let parsed;
    try {
      parsed = new URL(sample);
    } catch (_) {
      return { valid: false, error: 'Format URL tidak valid.' };
    }
    if (parsed.protocol !== 'https:') {
      return { valid: false, error: 'Hanya URL HTTPS yang diizinkan demi keamanan.' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, error: 'Hostname URL tidak valid.' };
    }
    return { valid: true, error: '' };
  }

  function buildSearchUrl(engine, query, options) {
    if (!engine || !engine.searchUrl) return null;
    const opts = options || {};
    const cleanQuery = typeof query === 'string' ? query.trim() : '';
    const encoded = encodeURIComponent(cleanQuery);
    let finalUrl = engine.searchUrl.replace(/%s/g, encoded);

    if (opts.safeSearch && engine.safeSearchParam) {
      const rawParam = engine.safeSearchParam.replace(/^[?&]/, '');
      if (rawParam) {
        finalUrl += (finalUrl.includes('?') ? '&' : '?') + rawParam;
      }
    }

    return isSafeUrl(finalUrl) ? finalUrl : null;
  }

  function hostMatchesPattern(hostname, pattern) {
    const h = hostname.toLowerCase();
    const p = pattern.toLowerCase();
    if (p.endsWith('.')) {
      // Matches google.com, www.google.co.id, etc. (excludes scholar.google.com when handled carefully)
      return h === p.slice(0, -1) || h.includes('.' + p) || h.startsWith(p);
    }
    return h === p || h.endsWith('.' + p);
  }

  function isGoogleMainHost(hostname) {
    const h = hostname.toLowerCase();
    if (h.startsWith('scholar.')) return false;
    return /^(?:www\.)?google\.[a-z]{2,}(?:\.[a-z]{2,})?$/.test(h);
  }

  function parseTemplateSignature(searchUrl) {
    if (typeof searchUrl !== 'string' || !searchUrl.includes('%s')) return null;
    try {
      const token = '__SWARMSEARCH_QUERY_TOKEN__';
      const parsed = new URL(searchUrl.replace('%s', token));
      const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
      let paramKey = null;
      for (const [key, value] of parsed.searchParams.entries()) {
        if (value.includes(token)) {
          paramKey = key;
          break;
        }
      }
      return {
        host,
        pathname: parsed.pathname || '/',
        paramKey,
      };
    } catch (_) {
      return null;
    }
  }

  function extractQueryFromUrl(urlStr, engines) {
    if (typeof urlStr !== 'string' || !urlStr) return null;
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch (_) {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;

    const list = Array.isArray(engines) && engines.length ? engines : DEFAULT_ENGINES;
    const hostname = parsed.hostname.toLowerCase();
    const pathname = parsed.pathname || '/';

    // Prioritize specific subdomains (like scholar.google.*) BEFORE generic google.*
    const ordered = [...list].sort((a, b) => {
      const aScholar = a.id === 'scholar' ? -2 : a.id === 'google' ? 2 : 0;
      const bScholar = b.id === 'scholar' ? -2 : b.id === 'google' ? 2 : 0;
      if (aScholar !== bScholar) return aScholar - bScholar;
      if (!!a.builtIn !== !!b.builtIn) return a.builtIn ? -1 : 1;
      return 0;
    });

    for (const engine of ordered) {
      if (!engine || !engine.searchUrl) continue;

      if (engine.id === 'scholar') {
        if (!hostname.startsWith('scholar.google.')) continue;
        if (!pathname.startsWith('/scholar')) continue;
        const q = parsed.searchParams.get('q');
        if (q && q.trim()) return { engine, query: q.trim() };
        continue;
      }

      if (engine.id === 'google') {
        if (!isGoogleMainHost(hostname)) continue;
        if (!pathname.startsWith('/search')) continue;
        const q = parsed.searchParams.get('q');
        if (q && q.trim()) return { engine, query: q.trim() };
        continue;
      }

      if (Array.isArray(engine.hostPatterns) && engine.hostPatterns.length > 0) {
        const hostOk = engine.hostPatterns.some((pat) => hostMatchesPattern(hostname, pat));
        if (!hostOk) continue;

        const paths = Array.isArray(engine.pathPrefixes) ? engine.pathPrefixes : [];
        if (paths.length > 0) {
          const pathOk = paths.some((pref) =>
            pref === '/' ? pathname === '/' : pathname.startsWith(pref)
          );
          if (!pathOk) continue;
        }

        const params = Array.isArray(engine.queryParams) ? engine.queryParams : ['q'];
        for (const param of params) {
          const val = parsed.searchParams.get(param);
          if (val && val.trim()) {
            return { engine, query: val.trim() };
          }
        }
        continue;
      }

      // Custom engine matching via searchUrl signature
      const sig = parseTemplateSignature(engine.searchUrl);
      if (!sig) continue;
      const bareHost = hostname.replace(/^www\./, '');
      if (bareHost !== sig.host && !bareHost.endsWith('.' + sig.host)) continue;

      if (sig.paramKey) {
        const val = parsed.searchParams.get(sig.paramKey);
        if (val && val.trim()) {
          return { engine, query: val.trim() };
        }
      } else if (sig.pathname && sig.pathname !== '/') {
        const prefix = sig.pathname.split('__SWARMSEARCH_QUERY_TOKEN__')[0];
        if (prefix && pathname.startsWith(prefix)) {
          const rest = decodeURIComponent(pathname.slice(prefix.length)).replace(/\/+$/, '').trim();
          if (rest) return { engine, query: rest };
        }
      }
    }

    return null;
  }

  function getEngineById(engines, id) {
    const list = Array.isArray(engines) && engines.length ? engines : DEFAULT_ENGINES;
    return list.find((e) => e.id === id) || null;
  }

  const api = {
    DEFAULT_ENGINES,
    DEFAULT_SWARM_PRESETS,
    TAB_GROUP_COLORS,
    isSafeUrl,
    validateCustomEngineUrl,
    buildSearchUrl,
    extractQueryFromUrl,
    getEngineById,
  };

  globalScope.SwarmSearchEngines = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
