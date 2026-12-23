# SwarmSearch

[![CI](https://github.com/Rifsan/swarm-search/actions/workflows/ci.yml/badge.svg)](https://github.com/Rifsan/swarm-search/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-18181b.svg)](manifest.json)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-16a34a.svg)](#development)

**Smart auto-pick search routing, instant one-click search switching without retyping, Tab Swarm grouping, and Bring-Your-Own-Key (BYOK) AI Auto-Pilot** for Chrome, Microsoft Edge, Brave, and Chromium browsers.

[Bahasa Indonesia](README.id.md) | [Contributing](CONTRIBUTING.md) | [Privacy Policy](PRIVACY.md) | [Releases](https://github.com/Rifsan/swarm-search/releases)

> **Demo & Screenshots:** *Add a 15-second GIF demo or Light/Dark screenshots here to showcase the Floating Switcher Dock, Command Palette (`Alt+S`), Tab Swarm grouping, and AI Auto-Pilot Drawer.*

---

## Why SwarmSearch?

Every search engine has a different strength: Google excels at broad web results, GitHub at repositories, Stack Overflow at debugging, Google Scholar at academic papers, Reddit at honest reviews, YouTube at visual walkthroughs, Brave at private independent results, and Perplexity at synthesized answers.

SwarmSearch eliminates tab juggling and retyping — with **zero runtime dependencies**, **100% local storage**, and a clean **System / Light / Dark** interface.

## Features

- **Auto-Pick Best Search Engine** — Detects query intent locally across **5 languages (English, Indonesian, Simplified Chinese, Japanese, Russian)** and routes to the strongest engine. Supports custom keyword routing rules and per-category overrides.
- **Instant Floating Search Switcher** — Isolated Shadow DOM dock on search result pages across 14 built-in engines (Google, Scholar, Perplexity, Brave, DuckDuckGo, YouTube, Reddit, GitHub, Stack Overflow, Bing, Wikipedia, Startpage, Ecosia, Yandex) plus your own custom HTTPS engines. Switch engines with one click without retyping (`Ctrl+Click` or middle-click for a new tab).
- **Tab Swarm & Auto Tab Grouping** — Open 2–4 complementary engines at once inside a single color-coded Tab Group. Includes 6 built-in presets, custom presets, and a one-click **`Simpan Tab`** action to keep the winning tab and close the rest.
- **BYOK AI Routing, Search Smart Assistance & AI Auto-Pilot (Optional)** — Plug in your own API token or local **9Router** proxy:
  - **Search Smart Assistance (`Assist` button in Popup & `Alt+S` Palette):** Fixes typos, removes filler words, proposes up to 3 sharper queries with search operators, and shows concise search coaching tips in your active UI language (works locally even before an API key is configured).
  - **Web Search / Crawler API:** Firecrawl Search & Scrape (optional markdown) or Tavily AI Search.
  - **AI Brain / LLM API:** Google Gemini, OpenAI, OpenRouter, Groq, Perplexity Sonar, **9Router** (`http://localhost:20128/v1/chat/completions`), or any custom OpenAI-compatible endpoint (including local Ollama).
  - Supports **Smart Brief** (side drawer summary + verified sources), **Full Auto-Pilot**, and **Research Only** modes. Raw tokens stay strictly inside `chrome.storage.local` and are never exposed to visited web pages.
- **Minimal Modern UI (System / Light / Dark + 5 Languages)** — Monochrome inline SVG icons, hairline borders, frosted glass surfaces, live OS theme sync, and instant UI switching between **Auto / English / Bahasa Indonesia / 中文 (简体) / 日本語 / Русский** across Popup, Options, Floating Dock, Command Palette, and AI Drawer.

## Shortcuts

| Shortcut / Prefix | Action |
| --- | --- |
| `Alt + S` | Open Quick Search Command Palette on any web page (auto-fills highlighted text) |
| `Alt + Shift + S` | Launch Smart Tab Swarm for the active search page |
| `Alt + Shift + A` | Run AI Auto-Pilot for the active search page |
| `sw <query>` | Address bar (Omnibox) auto-pick & swarm suggestions |
| `@gh` / `@p` / `@yt` | Force a specific engine directly (e.g. `@gh react table`) |
| `!ai <query>` / `!pilot <query>` | Trigger AI Auto-Pilot directly |
| `!swarm <query>` | Trigger Smart Tab Swarm directly |
| Right-click text | Search highlighted text via **SwarmSearch** context menu |

## Install

### Option A: Download Release (Fastest)
1. Download `SwarmSearch-v1.3.0.zip` from [GitHub Releases](https://github.com/Rifsan/swarm-search/releases).
2. Extract the zip file.
3. Open `chrome://extensions` (Chrome) or `edge://extensions` (Edge) and enable **Developer mode**.
4. Click **Load unpacked** and select the extracted folder containing `manifest.json`.
5. Pin **SwarmSearch** from the toolbar extensions menu.

### Option B: Build From Source
```bash
git clone https://github.com/Rifsan/swarm-search.git
cd swarm-search
node scripts/build-dist.js
```
Then load `dist/SwarmSearch` as an unpacked extension.

## Development

SwarmSearch uses **zero external dependencies** — only Node.js built-ins and standard Manifest V3 browser APIs.

```bash
# Run automated unit tests (intent, URL parsing, AI mocks, security, no-emoji check)
node --test tests/core.test.js tests/ai.test.js

# Regenerate procedural PNG icons
node scripts/generate-icons.js

# Build clean store/unpacked bundle into dist/SwarmSearch
node scripts/build-dist.js
```

Contributions are very welcome! Check out [CONTRIBUTING.md](CONTRIBUTING.md) and our [`good first issue`](https://github.com/Rifsan/swarm-search/labels/good%20first%20issue) list.

## Support

SwarmSearch is free and open-source. If you find it useful and want to support ongoing maintenance, you can leave an optional tip via [PayPal](https://www.paypal.com/qrcodes/p2pqrc/EDLXZFCC9PFAN) or [Saweria](https://saweria.co/Rifsanzero).

## Privacy, License & Disclaimer

- **Privacy Policy:** See [PRIVACY.md](PRIVACY.md). No developer backend, no analytics, no tracking.
- **License:** [MIT License](LICENSE) — Copyright (c) 2026 Rifsan Zero.
- **Disclaimer:** SwarmSearch is an independent open-source project and is not affiliated with Google, Microsoft/Bing, Brave, DuckDuckGo, Perplexity, GitHub, Stack Overflow, Reddit, YouTube, Wikipedia, Firecrawl, Tavily, OpenAI, or any third-party provider.

## Contributors

- [@Rifsan](https://github.com/Rifsan) — Author & Maintainer
- [@b4its](https://github.com/b4its) — Contributor
