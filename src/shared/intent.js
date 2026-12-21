(function (globalScope) {
  'use strict';

  const enginesMod =
    globalScope.SwarmSearchEngines ||
    (typeof require === 'function' ? require('./engines.js') : null);
  const i18nMod =
    globalScope.SwarmSearchI18n ||
    (typeof require === 'function' ? require('./i18n.js') : null);

  const INTENT_META = {
    coding_repo: {
      id: 'coding_repo',
      label: 'Repo & Library',
      defaultEngineId: 'github',
      swarmIds: ['github', 'stackoverflow', 'google', 'perplexity'],
      groupColor: 'cyan',
      reason: 'Pencarian kode sumber, repository, atau package open-source.',
    },
    coding_debug: {
      id: 'coding_debug',
      label: 'Coding & Debug',
      defaultEngineId: 'stackoverflow',
      swarmIds: ['stackoverflow', 'github', 'perplexity', 'google'],
      groupColor: 'cyan',
      reason: 'Terdeteksi pertanyaan pemrograman, error, atau debugging teknis.',
    },
    academic: {
      id: 'academic',
      label: 'Riset & Jurnal',
      defaultEngineId: 'scholar',
      swarmIds: ['scholar', 'perplexity', 'wikipedia', 'google'],
      groupColor: 'green',
      reason: 'Topik akademik/ilmiah — paling kuat dicari lewat jurnal & sitasi.',
    },
    ai_explain: {
      id: 'ai_explain',
      label: 'Tanya & Ringkas AI',
      defaultEngineId: 'perplexity',
      swarmIds: ['perplexity', 'google', 'wikipedia'],
      groupColor: 'purple',
      reason: 'Pertanyaan kompleks atau penjelasan yang cocok diringkas dengan AI.',
    },
    video: {
      id: 'video',
      label: 'Video & Audio',
      defaultEngineId: 'youtube',
      swarmIds: ['youtube', 'google', 'reddit'],
      groupColor: 'red',
      reason: 'Lebih efektif dilihat sebagai video, demo visual, atau audio.',
    },
    community_review: {
      id: 'community_review',
      label: 'Review & Diskusi',
      defaultEngineId: 'reddit',
      swarmIds: ['reddit', 'youtube', 'google', 'perplexity'],
      groupColor: 'orange',
      reason: 'Mencari pengalaman nyata, opini jujur, atau perbandingan produk.',
    },
    reference: {
      id: 'reference',
      label: 'Referensi & Fakta',
      defaultEngineId: 'wikipedia',
      swarmIds: ['wikipedia', 'perplexity', 'google'],
      groupColor: 'grey',
      reason: 'Fakta cepat, sejarah, biografi, atau definisi ensiklopedia.',
    },
    privacy: {
      id: 'privacy',
      label: 'Privasi & Netral',
      defaultEngineId: 'brave',
      swarmIds: ['brave', 'duckduckgo', 'startpage'],
      groupColor: 'yellow',
      reason: 'Diarahkan ke indeks independen yang minim pelacakan.',
    },
    general: {
      id: 'general',
      label: 'Umum / Web',
      defaultEngineId: 'google',
      swarmIds: ['google', 'perplexity', 'brave'],
      groupColor: 'blue',
      reason: 'Pencarian umum — Google memberi cakupan web terlengkap.',
    },
  };

  const INTENT_SIGNALS = {
    coding_repo: [
      { term: 'github', w: 5 },
      { term: 'repository', w: 4 },
      { term: 'repo ', w: 4, regex: /\brepo\b/i },
      { term: 'open source', w: 4 },
      { term: 'library', w: 3 },
      { term: 'package', w: 2.5 },
      { term: 'npm', w: 4, regex: /\bnpm\b/i },
      { term: 'pip ', w: 4, regex: /\bpip\s+install\b|\bpip\b/i },
      { term: 'cargo', w: 3.5, regex: /\bcargo\b/i },
      { term: 'crate', w: 3.5, regex: /\bcrate\b/i },
      { term: 'plugin', w: 2.5 },
      { term: 'sdk', w: 3, regex: /\bsdk\b/i },
      { term: 'boilerplate', w: 4 },
      { term: 'starter template', w: 3.5 },
      { term: 'source code', w: 3.5 },
      { term: '开源', w: 4.5 },
      { term: '源码', w: 4.5 },
      { term: '仓库', w: 4 },
      { term: 'ライブラリ', w: 4 },
      { term: 'リポジトリ', w: 4.5 },
      { term: 'ソースコード', w: 4.5 },
      { term: 'репозиторий', w: 4.5 },
      { term: 'библиотека', w: 3.5 },
      { term: 'исходный код', w: 4.5 },
      { term: 'repositorio', w: 4.5 }, { term: 'código abierto', w: 5 }, { term: 'código fuente', w: 4.5 },
      { term: 'dépôt', w: 4.5 }, { term: 'code source', w: 4.5 }, { term: 'bibliothèque logicielle', w: 4.5 },
      { term: 'quellcode', w: 4.5 }, { term: 'quelloffen', w: 5 }, { term: 'softwarebibliothek', w: 4.5 },
    ],
    coding_debug: [
      { term: '报错', w: 4.5 },
      { term: '错误', w: 3.5 },
      { term: '代码', w: 3.5 },
      { term: '调试', w: 4 },
      { term: 'エラー', w: 4.5 },
      { term: 'デバッグ', w: 4.5 },
      { term: 'バグ', w: 3.5 },
      { term: 'ошибка', w: 4.5 },
      { term: 'исключение', w: 4 },
      { term: 'отладка', w: 4 },
      { term: 'баг', w: 3.5 },
      { term: 'stackoverflow', w: 6 },
      { term: 'stack trace', w: 5 },
      { term: 'traceback', w: 5 },
      { term: 'typeerror', w: 5 },
      { term: 'syntaxerror', w: 5 },
      { term: 'referenceerror', w: 5 },
      { term: 'nullpointer', w: 5 },
      { term: 'exception', w: 4 },
      { term: 'exit code', w: 4 },
      { term: 'error', w: 3.5, regex: /\berror\b/i },
      { term: 'bug', w: 2.5, regex: /\bbug\b/i },
      { term: 'fix', w: 2, regex: /\bfix\b/i },
      { term: 'solusi error', w: 4.5 },
      { term: 'regex', w: 4, regex: /\bregex\b/i },
      { term: 'sql', w: 3, regex: /\bsql\b/i },
      { term: 'python', w: 2.5, regex: /\bpython\b/i },
      { term: 'javascript', w: 2.5, regex: /\bjavascript\b|\bjs\b/i },
      { term: 'typescript', w: 2.5, regex: /\btypescript\b|\bts\b/i },
      { term: 'react', w: 2.5, regex: /\breact\b/i },
      { term: 'nextjs', w: 3, regex: /\bnext\.?js\b/i },
      { term: 'flutter', w: 2.5, regex: /\bflutter\b/i },
      { term: 'docker', w: 3, regex: /\bdocker\b/i },
      { term: 'git', w: 2.5, regex: /\bgit\s+(commit|push|pull|rebase|merge|checkout|reset)\b/i },
      { term: 'css', w: 2.5, regex: /\bcss\b/i },
      { term: 'html', w: 2.5, regex: /\bhtml\b/i },
      { term: 'laravel', w: 3, regex: /\blaravel\b/i },
      { term: 'golang', w: 3, regex: /\bgolang\b/i },
      { term: 'rust', w: 2.5, regex: /\brust\b/i },
      { term: 'c++', w: 3 },
      { term: 'kode', w: 2.5, regex: /\bkode\b/i },
      { term: 'coding', w: 3.5 },
      { term: 'koding', w: 3.5 },
      { term: 'api', w: 2, regex: /\bapi\b/i },
      { term: 'json', w: 2.5, regex: /\bjson\b/i },
      { term: 'depurar', w: 4.5 }, { term: 'error de sintaxis', w: 5 }, { term: 'fallo de programación', w: 5 },
      { term: 'déboguer', w: 4.5 }, { term: 'erreur de syntaxe', w: 5 }, { term: 'bogue', w: 4 },
      { term: 'debuggen', w: 4.5 }, { term: 'syntaxfehler', w: 5 }, { term: 'programmierfehler', w: 5 },
    ],
    academic: [
      { term: 'google scholar', w: 6 },
      { term: 'scholar', w: 4, regex: /\bscholar\b/i },
      { term: 'jurnal', w: 5 },
      { term: 'journal', w: 4.5 },
      { term: 'skripsi', w: 5 },
      { term: 'tesis', w: 5, regex: /\btesis\b/i },
      { term: 'disertasi', w: 5 },
      { term: 'penelitian', w: 4.5 },
      { term: 'paper', w: 4, regex: /\bpaper\b/i },
      { term: 'arxiv', w: 5 },
      { term: 'ieee', w: 5, regex: /\bieee\b/i },
      { term: 'pubmed', w: 5 },
      { term: 'doi', w: 4, regex: /\bdoi\b/i },
      { term: 'sitasi', w: 4.5 },
      { term: 'citation', w: 4.5 },
      { term: 'abstrak', w: 4 },
      { term: 'literature review', w: 5 },
      { term: 'et al', w: 4, regex: /\bet al\.?\b/i },
      { term: 'metodologi', w: 4 },
      { term: 'pdf penelitian', w: 5 },
      { term: '论文', w: 5 },
      { term: '期刊', w: 4.5 },
      { term: '文献', w: 4.5 },
      { term: '学术', w: 4.5 },
      { term: '論文', w: 5 },
      { term: '学術', w: 4.5 },
      { term: '研究', w: 3.8 },
      { term: 'статья', w: 3.5 },
      { term: 'исследование', w: 4.5 },
      { term: 'научная', w: 4.5 },
      { term: 'диссертация', w: 5 },
      { term: 'artículo científico', w: 5 }, { term: 'investigación científica', w: 5 }, { term: 'revista científica', w: 4.5 },
      { term: 'article scientifique', w: 5 }, { term: 'recherche scientifique', w: 5 }, { term: 'revue scientifique', w: 4.5 },
      { term: 'wissenschaftliche forschung', w: 5 }, { term: 'wissenschaftlicher artikel', w: 5 }, { term: 'fachzeitschrift', w: 4.5 },
    ],
    video: [
      { term: '视频', w: 4.5 },
      { term: '教程', w: 3.5 },
      { term: '预告片', w: 4.5 },
      { term: '歌曲', w: 4 },
      { term: '動画', w: 4.5 },
      { term: '配信', w: 3.8 },
      { term: '音楽', w: 3.8 },
      { term: 'видео', w: 4.5 },
      { term: 'трейлер', w: 4.5 },
      { term: 'подкаст', w: 4 },
      { term: 'музыка', w: 3.8 },
      { term: 'youtube', w: 6 },
      { term: 'yt', w: 4, regex: /\byt\b/i },
      { term: 'video', w: 4, regex: /\bvideo\b/i },
      { term: 'trailer', w: 5 },
      { term: 'gameplay', w: 5 },
      { term: 'walkthrough', w: 5 },
      { term: 'vlog', w: 4.5, regex: /\bvlog\b/i },
      { term: 'podcast', w: 4 },
      { term: 'lirik', w: 4.5 },
      { term: 'lagu', w: 4.5 },
      { term: 'music', w: 3.5, regex: /\bmusic\b/i },
      { term: 'unboxing', w: 4.5 },
      { term: 'nonton', w: 4 },
      { term: 'live stream', w: 4 },
      { term: 'tutorial video', w: 5.5 },
      { term: 'mv', w: 3, regex: /\bmv\b/i },
      { term: 'vídeo', w: 4.5 }, { term: 'tráiler', w: 5 }, { term: 'canción', w: 4.5 }, { term: 'videoclip', w: 4.5 },
      { term: 'vidéo', w: 4.5 }, { term: 'bande-annonce', w: 5 }, { term: 'chanson', w: 4.5 }, { term: 'clip vidéo', w: 4.5 },
      { term: 'filmtrailer', w: 5 }, { term: 'musikvideo', w: 5 }, { term: 'lied', w: 4.5 }, { term: 'hörbuch', w: 4.5 },
    ],
    community_review: [
      { term: 'reddit', w: 6 },
      { term: 'review', w: 3.5, regex: /\breview\b/i },
      { term: 'ulasan', w: 4 },
      { term: 'worth it', w: 4.5 },
      { term: 'rekomendasi', w: 4 },
      { term: 'rekomen', w: 3.5 },
      { term: 'terbaik', w: 3.2 },
      { term: 'best', w: 2.8, regex: /\bbest\b/i },
      { term: 'vs', w: 3.5, regex: /\bvs\.?\b/i },
      { term: 'versus', w: 3.5 },
      { term: 'pengalaman', w: 3.5 },
      { term: 'pendapat', w: 3.5 },
      { term: 'opinion', w: 3.5 },
      { term: 'forum', w: 3.5, regex: /\bforum\b/i },
      { term: 'diskusi', w: 3.5 },
      { term: 'alternatif', w: 3 },
      { term: 'alternative', w: 3 },
      { term: 'tier list', w: 4 },
      { term: 'dibanding', w: 3 },
      { term: '评测', w: 4.5 },
      { term: '测评', w: 4.5 },
      { term: '推荐', w: 3.5 },
      { term: '对比', w: 4 },
      { term: '值得买', w: 4.5 },
      { term: 'レビュー', w: 4.5 },
      { term: 'おすすめ', w: 3.8 },
      { term: '比較', w: 4 },
      { term: '評判', w: 4 },
      { term: 'отзыв', w: 4.5 },
      { term: 'обзор', w: 4 },
      { term: 'лучший', w: 3.5 },
      { term: 'сравнение', w: 4 },
      { term: 'reseña', w: 4.5 }, { term: 'opiniones de usuarios', w: 5 }, { term: 'comparación de productos', w: 5 },
      { term: 'avis des utilisateurs', w: 5 }, { term: 'comparatif', w: 4.5 }, { term: 'retour d’expérience', w: 5 },
      { term: 'kundenbewertungen', w: 5 }, { term: 'erfahrungsberichte', w: 5 }, { term: 'produktvergleich', w: 5 },
    ],
    reference: [
      { term: '百科', w: 5 },
      { term: '历史', w: 4.5 },
      { term: '定义', w: 4 },
      { term: '是谁', w: 4.5 },
      { term: '歴史', w: 4.5 },
      { term: '定義', w: 4 },
      { term: 'ウィキペディア', w: 6 },
      { term: 'википедия', w: 6 },
      { term: 'история', w: 4.5 },
      { term: 'биография', w: 4.5 },
      { term: 'определение', w: 4 },
      { term: 'wikipedia', w: 6 },
      { term: 'wiki', w: 4.5, regex: /\bwiki\b/i },
      { term: 'biografi', w: 4.5 },
      { term: 'biography', w: 4.5 },
      { term: 'sejarah', w: 4.5 },
      { term: 'history of', w: 4.5 },
      { term: 'definisi', w: 4 },
      { term: 'definition', w: 4 },
      { term: 'ibu kota', w: 4.5 },
      { term: 'capital of', w: 4.5 },
      { term: 'populasi', w: 4 },
      { term: 'siapa itu', w: 4.5 },
      { term: 'who is', w: 4.5 },
      { term: 'biografía', w: 4.5 }, { term: 'definición', w: 4 }, { term: 'quién es', w: 4.5 }, { term: 'historia de', w: 4 },
      { term: 'biographie', w: 4.5 }, { term: 'définition', w: 4 }, { term: 'qui est', w: 4.5 }, { term: 'histoire de', w: 4 },
      { term: 'biografie', w: 4.5 }, { term: 'definition', w: 4 }, { term: 'wer ist', w: 4.5 }, { term: 'geschichte von', w: 4 },
    ],
    privacy: [
      { term: 'privasi', w: 4.5 },
      { term: 'privacy', w: 4.5 },
      { term: 'anonim', w: 4.5 },
      { term: 'anonymous', w: 4.5 },
      { term: 'tanpa iklan', w: 4.5 },
      { term: 'no track', w: 4.5 },
      { term: 'unbiased', w: 4 },
      { term: 'osint', w: 4.5 },
      { term: 'tor', w: 3.5, regex: /\btor\b/i },
      { term: 'vpn', w: 3.5, regex: /\bvpn\b/i },
      { term: '隐私', w: 4.5 },
      { term: '匿名', w: 4.5 },
      { term: '无广告', w: 4.5 },
      { term: 'プライバシー', w: 4.5 },
      { term: '匿名検索', w: 5 },
      { term: 'приватность', w: 4.5 },
      { term: 'анонимно', w: 4.5 },
      { term: 'без рекламы', w: 4.5 },
      { term: 'privacidad', w: 4.5 }, { term: 'sin rastreo', w: 5 }, { term: 'sin anuncios', w: 4.5 }, { term: 'navegación anónima', w: 5 },
      { term: 'vie privée', w: 4.5 }, { term: 'sans suivi', w: 5 }, { term: 'sans publicité', w: 4.5 }, { term: 'navigation anonyme', w: 5 },
      { term: 'datenschutz', w: 5 }, { term: 'ohne tracking', w: 5 }, { term: 'werbefrei', w: 4.5 }, { term: 'anonymes surfen', w: 5 },
    ],
    ai_explain: [
      { term: '什么是', w: 4.5 },
      { term: '区别', w: 4 },
      { term: '为什么', w: 3.8 },
      { term: '如何', w: 3.5 },
      { term: '解释', w: 4.5 },
      { term: '总结', w: 4.5 },
      { term: 'とは', w: 4 },
      { term: '違い', w: 4.5 },
      { term: 'なぜ', w: 3.8 },
      { term: '解説', w: 4.5 },
      { term: 'まとめ', w: 4 },
      { term: 'что такое', w: 4.5 },
      { term: 'почему', w: 3.8 },
      { term: 'объясни', w: 4.5 },
      { term: 'разница между', w: 4.5 },
      { term: 'apa itu', w: 4 },
      { term: 'apa perbedaan', w: 4.5 },
      { term: 'bagaimana cara', w: 3.5 },
      { term: 'cara kerja', w: 4 },
      { term: 'jelaskan', w: 4.5 },
      { term: 'kenapa', w: 3.2 },
      { term: 'mengapa', w: 3.5 },
      { term: 'bandingkan', w: 4 },
      { term: 'ringkasan', w: 4.5 },
      { term: 'how to', w: 2.8 },
      { term: 'how does', w: 4 },
      { term: 'why does', w: 4 },
      { term: 'what is', w: 4 },
      { term: 'difference between', w: 4.5 },
      { term: 'explain', w: 4.5 },
      { term: 'summarize', w: 4.5 },
      { term: 'compare', w: 3.5 },
      { term: 'qué es', w: 4.5 }, { term: 'cómo funciona', w: 4.5 }, { term: 'explica', w: 4 }, { term: 'diferencia entre', w: 4.5 },
      { term: 'qu’est-ce que', w: 4.5 }, { term: 'comment fonctionne', w: 4.5 }, { term: 'explique', w: 4 }, { term: 'différence entre', w: 4.5 },
      { term: 'was ist', w: 4.5 }, { term: 'wie funktioniert', w: 4.5 }, { term: 'erkläre', w: 4 }, { term: 'unterschied zwischen', w: 4.5 },
    ],
  };

  function getEnabledEngines(settings) {
    const fallback = enginesMod ? enginesMod.DEFAULT_ENGINES : [];
    const list = settings && Array.isArray(settings.engines) && settings.engines.length
      ? settings.engines
      : fallback;
    const enabled = list.filter((e) => e && e.enabled !== false);
    return enabled.length ? enabled : list;
  }

  function resolveEnabledEngineId(preferredId, settings) {
    const enabled = getEnabledEngines(settings);
    const enabledIds = new Set(enabled.map((e) => e.id));
    if (preferredId && enabledIds.has(preferredId)) return preferredId;

    const defId = settings && settings.defaultEngineId;
    if (defId && enabledIds.has(defId)) return defId;

    return enabled[0] ? enabled[0].id : 'google';
  }

  function resolveSwarmIds(candidateIds, primaryId, settings) {
    const enabled = getEnabledEngines(settings);
    const enabledIds = new Set(enabled.map((e) => e.id));
    const result = [];
    const add = (id) => {
      if (id && enabledIds.has(id) && !result.includes(id)) {
        result.push(id);
      }
    };

    add(primaryId);
    if (Array.isArray(candidateIds)) {
      for (const id of candidateIds) {
        if (result.length >= 4) break;
        add(id);
      }
    }
    if (result.length < 2) {
      for (const e of enabled) {
        if (result.length >= 3) break;
        add(e.id);
      }
    }
    return result;
  }

  function analyzeQuery(rawQuery, settings) {
    const cfg = settings || {};
    const allEngines =
      Array.isArray(cfg.engines) && cfg.engines.length
        ? cfg.engines
        : enginesMod
          ? enginesMod.DEFAULT_ENGINES
          : [];
    const enabledEngines = getEnabledEngines(cfg);

    let cleanQuery = typeof rawQuery === 'string' ? rawQuery.trim() : '';
    let isExplicitSwarm = false;
    let isExplicitAutoPilot = false;
    let isExplicitBang = false;

    // 1. Detect !ai / !pilot prefix (explicit AI Auto-Pilot trigger)
    const aiMatch = cleanQuery.match(/^!(?:ai|pilot)\s+([\s\S]+)$/i);
    if (aiMatch) {
      isExplicitAutoPilot = true;
      cleanQuery = aiMatch[1].trim();
    }

    // 1b. Detect !swarm / !s prefix
    const swarmMatch = cleanQuery.match(/^!(?:swarm|s)\s+([\s\S]+)$/i);
    if (swarmMatch) {
      isExplicitSwarm = true;
      cleanQuery = swarmMatch[1].trim();
    }

    // 2. Detect @bang or @engineId prefix (e.g. "@gh react" or "@perplexity quantum")
    const bangMatch = cleanQuery.match(/^@([a-z0-9_-]+)\s+([\s\S]+)$/i);
    if (bangMatch) {
      const token = bangMatch[1].toLowerCase();
      const rest = bangMatch[2].trim();
      const matched = allEngines.find(
        (e) =>
          (e.bang && e.bang.toLowerCase() === token) ||
          (e.id && e.id.toLowerCase() === token)
      );
      if (matched) {
        isExplicitBang = true;
        const resolvedId = resolveEnabledEngineId(matched.id, cfg);
        const targetEngine =
          allEngines.find((e) => e.id === resolvedId) || matched;
        const swarmIds = resolveSwarmIds(
          [resolvedId, 'google', 'perplexity', 'brave'],
          resolvedId,
          cfg
        );
        return {
          cleanQuery: rest,
          intentId: 'explicit_bang',
          intentLabel: `Manual @${matched.bang || matched.id}`,
          recommendedEngineId: resolvedId,
          recommendedEngineName: targetEngine.name,
          suggestedSwarmIds: swarmIds,
          groupColor: 'blue',
          reason: i18nMod
            ? i18nMod.t('reasonManualBang', cfg.language, { bang: matched.bang || matched.id })
            : `Selected directly via @${matched.bang || matched.id}.`,
          isExplicitBang,
          isExplicitSwarm,
          isExplicitAutoPilot,
          confidence: 1,
        };
      }
    }

    // Normalize typographic apostrophes in both queries and signal terms so
    // curly- and straight-keyboard input produce identical intent matches.
    const normalizeApostrophes = (value) =>
      String(value).replace(/[\\u2018\\u2019\\u02BC\\uFF07]/g, "'");
    const lower = normalizeApostrophes(cleanQuery).toLowerCase();

    // 3. Check custom keyword routing rules (highest non-bang priority)
    if (cleanQuery && Array.isArray(cfg.customRules)) {
      for (const rule of cfg.customRules) {
        if (!rule || rule.enabled === false) continue;
        const keywords = Array.isArray(rule.keywords)
          ? rule.keywords
          : String(rule.keywords || '')
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean);
        const hit = keywords.find((kw) => {
          const k = normalizeApostrophes(kw).toLowerCase();
          return k && lower.includes(k);
        });
        if (hit) {
          const resolvedId = resolveEnabledEngineId(rule.engineId, cfg);
          const targetEngine = allEngines.find((e) => e.id === resolvedId);
          const swarmIds = resolveSwarmIds(
            [resolvedId, 'google', 'perplexity', 'brave'],
            resolvedId,
            cfg
          );
          return {
            cleanQuery,
            intentId: 'custom_rule',
            intentLabel: rule.name || 'Custom Rule',
            recommendedEngineId: resolvedId,
            recommendedEngineName: targetEngine ? targetEngine.name : resolvedId,
            suggestedSwarmIds: swarmIds,
            groupColor: 'pink',
            reason: i18nMod
              ? i18nMod.t('reasonCustomRule', cfg.language, { keyword: hit })
              : `Matched custom rule "${hit}".`,
            isExplicitBang,
            isExplicitSwarm,
            isExplicitAutoPilot,
            confidence: 0.98,
          };
        }
      }
    }

    // 4. Score bilingual intent signals
    let bestIntentId = 'general';
    let bestScore = 0;

    if (cleanQuery) {
      const scores = {};
      for (const [intentId, signals] of Object.entries(INTENT_SIGNALS)) {
        let score = 0;
        for (const sig of signals) {
          if (sig.regex) {
            if (sig.regex.test(lower)) score += sig.w;
          } else if (lower.includes(normalizeApostrophes(sig.term).toLowerCase())) {
            score += sig.w;
          }
        }
        scores[intentId] = score;
      }

      // Code punctuation boost for debugging/coding
      if (/=>|::|\(\)|\b[a-z]+\.[a-z]+\(/i.test(cleanQuery)) {
        scores.coding_debug = (scores.coding_debug || 0) + 3.5;
      }

      // Long natural-language question boost for AI explain
      const wordCount = cleanQuery.split(/\s+/).filter(Boolean).length;
      if (cleanQuery.endsWith('?') || cleanQuery.endsWith('？')) {
        scores.ai_explain = (scores.ai_explain || 0) + 2.5;
      }
      if (wordCount >= 7) {
        scores.ai_explain = (scores.ai_explain || 0) + 2.2;
      }

      for (const [intentId, score] of Object.entries(scores)) {
        if (score > bestScore) {
          bestScore = score;
          bestIntentId = intentId;
        }
      }
    }

    if (bestScore < 2.2) {
      bestIntentId = 'general';
    }

    const meta = INTENT_META[bestIntentId] || INTENT_META.general;
    const autoPickOn = cfg.autoPickEnabled !== false;
    const userOverride =
      cfg.intentEngineMap && cfg.intentEngineMap[bestIntentId];

    const preferredEngineId = autoPickOn
      ? userOverride || meta.defaultEngineId
      : cfg.defaultEngineId || 'google';

    const resolvedId = resolveEnabledEngineId(preferredEngineId, cfg);
    const targetEngine =
      enabledEngines.find((e) => e.id === resolvedId) ||
      allEngines.find((e) => e.id === resolvedId);

    const swarmIds = resolveSwarmIds(meta.swarmIds, resolvedId, cfg);
    const confidence =
      bestIntentId === 'general' ? 0.5 : Math.min(0.96, 0.55 + bestScore * 0.08);

    const localizedLabel = i18nMod
      ? i18nMod.intentLabel(bestIntentId, cfg.language)
      : meta.label;
    const localizedReason = i18nMod
      ? i18nMod.intentReason(bestIntentId, cfg.language)
      : meta.reason;

    const reason = !autoPickOn
      ? i18nMod
        ? i18nMod.t('reasonAutoPickOff', cfg.language)
        : 'Auto-Pick is off - using your default search engine.'
      : userOverride
        ? i18nMod
          ? i18nMod.t('reasonUserMapped', cfg.language, { label: localizedLabel })
          : `Custom mapped by you for ${localizedLabel}.`
        : localizedReason;

    return {
      cleanQuery,
      intentId: bestIntentId,
      intentLabel: localizedLabel,
      recommendedEngineId: resolvedId,
      recommendedEngineName: targetEngine ? targetEngine.name : resolvedId,
      suggestedSwarmIds: swarmIds,
      groupColor: meta.groupColor,
      reason,
      isExplicitBang,
      isExplicitSwarm,
      isExplicitAutoPilot,
      confidence: Number(confidence.toFixed(2)),
    };
  }

  const api = {
    INTENT_META,
    analyzeQuery,
  };

  globalScope.SwarmSearchIntent = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
