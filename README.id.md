# SwarmSearch - Smart Auto-Pick & Search Switcher

[English README](README.md) | [Contributing](CONTRIBUTING.md) | [Privacy Policy](PRIVACY.md) | [Releases](https://github.com/Rifsan/swarm-search/releases)

Ekstensi browser (Chrome / Edge / Brave / Chromium - Manifest V3) dengan antarmuka modern minimalis (dukungan **System / Light / Dark Mode** dan ikon SVG monokrom).

## Fitur Utama

1. **Auto-Pick Search Engine Terbaik**
   - Mendeteksi maksud pencarian (Bahasa Indonesia & Inggris) secara otomatis dan memilih engine yang paling relevan: GitHub, Stack Overflow, Google Scholar, Perplexity AI, YouTube, Reddit, Wikipedia, Brave Search, atau Google.
   - Mendukung pemetaan ulang kategori intent dan **aturan kata kunci kustom** dengan prioritas tertinggi.

2. **Floating Switcher Bar (Ganti Search Tanpa Ketik Ulang)**
   - Muncul otomatis di halaman hasil pencarian 14 engine bawaan dan custom engine Anda.
   - Klik sekali untuk berpindah search engine dengan query yang sama (`Ctrl+Klik` / klik tengah untuk tab baru).
   - Dapat diperkecil menjadi tombol ringkas `Switch`, dipindah posisinya, atau dimatikan kapan saja.

3. **Auto Tab Swarm & Tab Grouping**
   - Buka 2-4 search engine terbaik sekaligus dalam satu **Tab Group berwarna** dengan label query otomatis.
   - 6 preset bawaan (`Auto Smart Swarm`, `All-Round Best`, `Dev & Coding`, `Riset & Jurnal`, `Privacy Clean`, `Review & Video`) plus dukungan preset kustom.
   - Tombol **`Simpan Tab`** pada bar Swarm untuk menyimpan tab pemenang dan menutup tab lainnya dalam satu klik.

4. **AI-Powered Routing, Search Smart Assistance & AI Auto-Pilot (BYO API Token / 9Router)**
   - **Search Smart Assistance (tombol `Assist` di Popup & Palette `Alt+S`):** Membantu memperbaiki typo & kata pengisi, menyarankan hingga 3 query lebih akurat (lengkap dengan operator seperti `site:` / kutip / tahun), dan memberi tips singkat cara mencari dalam bahasa aktif Anda (tetap berfungsi lokal meski API key belum diisi).
   - Masukkan API token atau hubungkan **9Router** Anda sendiri di **Pengaturan -> AI & API Keys**:
     - **Web Search / Crawler API**: Firecrawl Search & Scrape (opsional markdown) atau Tavily.
     - **AI Brain / LLM API**: Google Gemini, OpenAI, OpenRouter, Groq, Perplexity Sonar, **9Router** (`http://localhost:20128/v1/chat/completions`), atau Custom OpenAI-Compatible (Ollama lokal / DeepSeek).
   - Mendukung 3 mode: **Smart Brief** (ringkasan & sumber di drawer), **Full Auto-Pilot**, dan **Research Only**.
   - Tombol **Test Koneksi** tersedia untuk memverifikasi token secara langsung.
   - Semua token disimpan lokal di `chrome.storage.local` dan tidak pernah dikirim ke halaman website yang dikunjungi.

5. **Tema System / Light / Dark & Multi-Bahasa (5 Bahasa)**
   - Ganti tema langsung dari ikon tema di Popup atau switcher `Auto | Light | Dark` di halaman Pengaturan.
   - Mendukung penuh antarmuka dan deteksi intent dalam **Auto (Browser), Bahasa Indonesia, English, 中文 (简体), 日本語, dan Русский**.
   - Sinkron otomatis ke Popup, Pengaturan, Floating Switcher Bar, Quick Command Palette (`Alt+S`), dan AI Auto-Pilot Drawer.

6. **Pintasan Cepat**
   - `Alt + S`: Quick Search Command Palette (otomatis mengisi teks yang diblok).
   - `Alt + Shift + S`: Luncurkan Smart Tab Swarm untuk pencarian aktif.
   - `Alt + Shift + A`: Jalankan AI Auto-Pilot untuk pencarian aktif.
   - `sw <query>`: Omnibox di address bar.
   - `@gh / @p / @yt`: Paksa engine tertentu langsung.
   - `!ai <query>` / `!swarm <query>`: Picu AI Auto-Pilot atau Tab Swarm langsung.

## Cara Memasang (Chrome / Edge / Brave)

1. Unduh `SwarmSearch-v1.3.0.zip` dari [GitHub Releases](https://github.com/Rifsan/swarm-search/releases) lalu ekstrak (atau clone repo lalu jalankan `node scripts/build-dist.js`).
2. Buka `chrome://extensions` atau `edge://extensions`.
3. Aktifkan **Developer mode**.
4. Klik **Load unpacked** (atau drag & drop folder hasil ekstrak / `dist\SwarmSearch` ke halaman ekstensi).
5. Sematkan ikon **SwarmSearch** ke toolbar browser.

## Rebuild & Pengujian

```powershell
node scripts/generate-icons.js
node scripts/build-dist.js
node --test tests/core.test.js tests/ai.test.js
```

## Dukung Pengembangan

SwarmSearch gratis dan open-source. Jika bermanfaat dan Anda ingin mendukung pengembangan lebih lanjut, Anda bisa memberi donasi sukarela melalui [PayPal](https://www.paypal.com/qrcodes/p2pqrc/EDLXZFCC9PFAN) atau [Saweria](https://saweria.co/Rifsanzero).

## Privasi, Lisensi & Disclaimer

- **Privacy Policy:** Lihat [PRIVACY.md](PRIVACY.md). Semua pengaturan dan API token disimpan lokal di browser Anda tanpa server pengembang atau pelacakan.
- **Lisensi:** Dirilis di bawah [MIT License](LICENSE).
- **Disclaimer:** SwarmSearch adalah proyek open-source independen dan tidak berafiliasi dengan Google, Microsoft/Bing, Brave, DuckDuckGo, Perplexity, GitHub, Stack Overflow, Reddit, YouTube, Wikipedia, Firecrawl, Tavily, OpenAI, maupun penyedia pihak ketiga lainnya.
