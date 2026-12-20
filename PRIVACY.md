# Privacy Policy — SwarmSearch

**Last updated:** December 20, 2026

SwarmSearch is an open-source browser extension designed to keep your browsing preferences and API credentials strictly local on your device.

## English

### 1. Data Collection
- **No developer servers or tracking:** SwarmSearch does **not** operate any backend server, analytics service, advertising SDK, or telemetry collector.
- **Zero data sold or shared:** The developer never collects, views, sells, or shares your browsing history, search queries, or settings.

### 2. Local Storage
All settings, custom search engines, keyword routing rules, Swarm presets, recent search history, theme preferences, and optional Bring-Your-Own-Key (BYOK) API tokens are stored **exclusively inside your browser's local storage** (`chrome.storage.local` and `chrome.storage.session`).

### 3. API Tokens & Third-Party Services
- API token integration (Firecrawl, Tavily, Google Gemini, OpenAI, OpenRouter, Groq, Perplexity, or a user-specified OpenAI-compatible endpoint) is **100% optional**.
- When you configure a token and trigger AI Routing or AI Auto-Pilot, your browser sends your search query **directly** to the endpoint you selected using your own token.
- Raw API tokens are isolated inside the extension's trusted background/options/popup contexts and are **never** injected into or exposed to visited web pages (content scripts only receive non-sensitive enabled/disabled flags).

### 4. Permissions Explanation
- `storage`: Saves your preferences, custom engines, history, and optional API tokens locally.
- `tabs` & `tabGroups`: Switches search engines without retyping and groups Tab Swarm sessions neatly.
- `contextMenus`: Adds the right-click **SwarmSearch** menu for highlighted text.
- `activeTab`: Reads the active tab's query when triggered.
- `host_permissions` (`https://*/*`, `http://localhost/*`, `http://127.0.0.1/*`): Enables the floating switcher / command palette (`Alt+S`) across search pages and custom engines, and allows background API requests to your selected AI/search provider (including local Ollama).

### 5. Your Control
You can clear search history or reset/delete all locally stored data at any time from **SwarmSearch Options -> Tampilan & Keamanan**, or by uninstalling the extension.

---

## Bahasa Indonesia

### 1. Pengumpulan Data
- **Tanpa server pengembang & tanpa pelacakan:** SwarmSearch tidak memiliki server backend, analitik, iklan, maupun telemetri apa pun.
- **Data Anda tetap milik Anda:** Pengembang tidak pernah mengumpulkan, melihat, menjual, atau membagikan riwayat pencarian maupun pengaturan Anda.

### 2. Penyimpanan Lokal
Seluruh pengaturan, custom search engine, aturan kata kunci, preset Swarm, riwayat pencarian, tema, dan API token opsional disimpan **hanya secara lokal di browser Anda** (`chrome.storage.local` dan `chrome.storage.session`).

### 3. API Token & Layanan Pihak Ketiga
- Integrasi API token (Firecrawl, Tavily, Google Gemini, OpenAI, OpenRouter, Groq, Perplexity, atau endpoint kustom kompatibel OpenAI) bersifat **opsional**.
- Saat Anda menjalankan AI Routing atau AI Auto-Pilot, query dikirim **langsung** dari browser Anda ke provider yang Anda pilih menggunakan token Anda sendiri.
- Token API mentah **tidak pernah** dikirim atau diekspos ke halaman website yang Anda kunjungi.

### 4. Kendali Pengguna
Anda dapat menghapus riwayat pencarian, menghapus token, atau mereset semua data kapan saja melalui **Pengaturan -> Tampilan & Keamanan**, atau dengan menghapus instalasi ekstensi.

---

## Contact
For questions or privacy reports, please open an issue at the GitHub repository: https://github.com/Rifsan/swarm-search
