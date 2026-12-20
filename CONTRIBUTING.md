# Contributing to SwarmSearch

Thank you for your interest in contributing to SwarmSearch. Because the project has **zero external dependencies**, getting started takes less than a minute.

## Project Structure

```text
manifest.json            # Chrome/Edge Manifest V3 definition
assets/                  # Generated PNG extension icons (16, 48, 128)
scripts/
  generate-icons.js      # Procedural PNG icon generator (Node built-ins only)
  build-dist.js          # Builds clean runtime bundle in dist/SwarmSearch
src/
  background.js          # MV3 service worker (tabs, tabGroups, omnibox, AI calls)
  shared/
    engines.js           # Built-in search engines, URL builder & parser
    intent.js            # Local bilingual intent scoring & prefix routing
    ai.js                # BYOK AI providers (Firecrawl, Tavily, Gemini, OpenAI, etc.)
    icons.js             # Monochrome inline SVG icons & theme helpers
    storage.js           # Local storage defaults & safe migration helpers
  content/content.js     # Shadow DOM Floating Dock, Command Palette, AI Drawer
  popup/                 # Extension toolbar popup (HTML/CSS/JS)
  options/               # Full customization dashboard (HTML/CSS/JS)
tests/
  core.test.js           # Core engine, intent, manifest, theme & no-emoji checks
  ai.test.js             # Mocked Firecrawl, Tavily, LLM & Auto-Pilot tests
```

## Local Setup

1. Fork and clone the repository:
   ```bash
   git clone https://github.com/Rifsan/swarm-search.git
   cd swarm-search
   ```
2. Build the clean extension folder:
   ```bash
   node scripts/build-dist.js
   ```
3. Open `chrome://extensions` or `edge://extensions`, enable **Developer mode**, click **Load unpacked**, and select `dist/SwarmSearch`.

## Running Tests & Checks

Before opening a pull request, make sure all checks pass:

```bash
node --test tests/core.test.js tests/ai.test.js
node scripts/build-dist.js
```

## Guidelines

- **Zero dependencies:** Keep runtime and scripts using plain JavaScript and Node.js built-ins.
- **Classic script compatibility:** Modules in `src/shared/` attach to `globalThis.<Name>` and export via `module.exports` so they work in service workers, content scripts, extension pages, and Node tests.
- **Clean UI (no emoji slop):** Use inline SVG icons from `src/shared/icons.js` instead of emojis or pictorial unicode symbols inside `src/`. This is enforced automatically by `tests/core.test.js`.
- **Light & Dark mode:** New UI styles should use CSS custom properties for both `[data-theme="light"]` and `[data-theme="dark"]`.
- **Security:** Never expose raw API tokens (`llmApiKey`, `searchApiKey`) to content scripts. Always validate external URLs (`https:`, or `http://localhost` / `http://127.0.0.1` for local AI endpoints).
- **Focused PRs:** Keep pull requests small, clear, and covered by unit tests where applicable.

## Good Ways to Help

- Add new built-in search engines (Kagi, SearXNG, MDN, arXiv, Phind, etc.)
- Improve multi-language intent detection
- Add Firefox Manifest V3 support
- Improve keyboard navigation and accessibility
- Report bugs or suggest improvements via GitHub Issues
