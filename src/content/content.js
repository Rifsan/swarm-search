(function () {
  'use strict';

  if (window.__SWARMSEARCH_CONTENT_INITIALIZED__) return;
  window.__SWARMSEARCH_CONTENT_INITIALIZED__ = true;

  const I18n = globalThis.SwarmSearchI18n;
  const Engines = globalThis.SwarmSearchEngines;
  const Intent = globalThis.SwarmSearchIntent;
  const Icons = globalThis.SwarmSearchIcons;
  const Storage = globalThis.SwarmSearchStorage;
  if (!I18n || !Engines || !Intent || !Icons || !Storage) return;

  function tr(key, vars) {
    return I18n.t(key, settings ? settings.language : 'auto', vars);
  }

  const HOST_ID = 'swarmsearch-extension-root';

  let hostEl = null;
  let shadow = null;
  let barContainer = null;
  let modalContainer = null;
  let drawerContainer = null;

  let settings = null;
  let currentDetected = null;
  let swarmStatus = { inSwarm: false, siblingCount: 0, query: '' };
  let lastUrl = location.href;
  let openDropdown = null; // 'more' | 'swarm' | null
  let modalOpen = false;
  let modalQuery = '';
  let drawerState = null; // null | { status: 'loading', query } | { status: 'result', result }

  function safeSendMessage(payload) {
    return new Promise((resolve) => {
      try {
        if (!chrome || !chrome.runtime || !chrome.runtime.id) {
          resolve(null);
          return;
        }
        chrome.runtime.sendMessage(payload, (response) => {
          if (chrome.runtime.lastError) {
            resolve(null);
            return;
          }
          resolve(response || null);
        });
      } catch (_) {
        resolve(null);
      }
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function syncTheme() {
    if (!hostEl) return;
    Icons.applyTheme(hostEl, settings ? settings.theme : 'system');
  }

  function buildStyles() {
    return `
      :host {
        all: initial;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", system-ui, sans-serif;
        --font: -apple-system, BlinkMacSystemFont, "Segoe UI", "Inter", system-ui, sans-serif;
        --mono: ui-monospace, SFMono-Regular, "Cascadia Code", Consolas, monospace;
        --radius-sm: 6px;
        --radius-md: 10px;
        --radius-lg: 14px;
        --radius-xl: 16px;
        --accent: #2563eb;
        --accent-soft: rgba(37, 99, 235, 0.10);
        --accent-border: rgba(37, 99, 235, 0.34);
        --accent-text: #1d4ed8;
        --success: #16a34a;
        --success-soft: rgba(22, 163, 74, 0.10);
        --success-border: rgba(22, 163, 74, 0.30);
        --success-text: #15803d;
        --warn-soft: rgba(217, 119, 6, 0.10);
        --warn-border: rgba(217, 119, 6, 0.28);
        --warn-text: #b45309;
      }

      :host([data-theme="light"]) {
        color-scheme: light;
        --bg: rgba(255, 255, 255, 0.88);
        --bg-solid: #ffffff;
        --surface: #f4f4f5;
        --surface-hover: #e4e4e7;
        --border: rgba(24, 24, 27, 0.10);
        --border-strong: rgba(24, 24, 27, 0.18);
        --text: #09090b;
        --text-secondary: #52525b;
        --text-muted: #71717a;
        --btn-primary-bg: #18181b;
        --btn-primary-fg: #fafafa;
        --btn-primary-hover: #27272a;
        --backdrop: rgba(9, 9, 11, 0.32);
        --shadow: 0 12px 32px rgba(0, 0, 0, 0.10), 0 1px 2px rgba(0, 0, 0, 0.06);
        --shadow-lg: 0 24px 60px rgba(0, 0, 0, 0.16), 0 1px 3px rgba(0, 0, 0, 0.08);
      }

      :host([data-theme="dark"]) {
        color-scheme: dark;
        --bg: rgba(17, 17, 19, 0.88);
        --bg-solid: #111113;
        --surface: rgba(39, 39, 42, 0.72);
        --surface-hover: rgba(63, 63, 70, 0.80);
        --border: rgba(255, 255, 255, 0.10);
        --border-strong: rgba(255, 255, 255, 0.18);
        --text: #fafafa;
        --text-secondary: #a1a1aa;
        --text-muted: #71717a;
        --btn-primary-bg: #fafafa;
        --btn-primary-fg: #09090b;
        --btn-primary-hover: #e4e4e7;
        --accent: #3b82f6;
        --accent-soft: rgba(59, 130, 246, 0.14);
        --accent-border: rgba(59, 130, 246, 0.40);
        --accent-text: #93c5fd;
        --success-soft: rgba(34, 197, 94, 0.14);
        --success-border: rgba(34, 197, 94, 0.34);
        --success-text: #86efac;
        --warn-soft: rgba(245, 158, 11, 0.14);
        --warn-border: rgba(245, 158, 11, 0.32);
        --warn-text: #fcd34d;
        --backdrop: rgba(0, 0, 0, 0.56);
        --shadow: 0 14px 36px rgba(0, 0, 0, 0.46), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
        --shadow-lg: 0 28px 72px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.05) inset;
      }

      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      svg {
        display: block;
        flex-shrink: 0;
      }

      button {
        font-family: var(--font);
      }

      /* Floating Dock Switcher Bar */
      .ss-bar-wrap {
        position: fixed;
        z-index: 2147483645;
        display: flex;
        flex-direction: column;
        gap: 6px;
        pointer-events: none;
        font-family: var(--font);
      }

      .ss-bar-wrap.pos-bottom-center {
        bottom: 16px;
        left: 50%;
        transform: translateX(-50%);
        align-items: center;
      }

      .ss-bar-wrap.pos-bottom-right {
        bottom: 16px;
        right: 16px;
        align-items: flex-end;
      }

      .ss-bar-wrap.pos-top-right {
        top: 16px;
        right: 16px;
        align-items: flex-end;
      }

      .ss-bar {
        pointer-events: auto;
        display: flex;
        align-items: center;
        gap: 4px;
        max-width: calc(100vw - 24px);
        padding: 5px 6px;
        border-radius: var(--radius-lg);
        background: var(--bg);
        border: 1px solid var(--border);
        box-shadow: var(--shadow);
        backdrop-filter: blur(20px) saturate(180%);
        -webkit-backdrop-filter: blur(20px) saturate(180%);
        color: var(--text);
        font-size: 12px;
        line-height: 1;
        flex-wrap: nowrap;
        position: relative;
      }

      .ss-bar-collapsed {
        pointer-events: auto;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 7px 12px;
        border-radius: var(--radius-md);
        background: var(--btn-primary-bg);
        color: var(--btn-primary-fg);
        border: 1px solid var(--border);
        box-shadow: var(--shadow);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: opacity 140ms ease, transform 140ms ease;
      }

      .ss-bar-collapsed:hover {
        transform: translateY(-1px);
        opacity: 0.92;
      }

      .ss-intent-badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 28px;
        padding: 0 9px;
        border-radius: 9px;
        background: var(--surface);
        border: 1px solid var(--border);
        color: var(--text-secondary);
        font-size: 11px;
        font-weight: 600;
        white-space: nowrap;
        cursor: default;
        flex-shrink: 0;
      }

      .ss-divider {
        width: 1px;
        height: 18px;
        background: var(--border);
        margin: 0 2px;
        flex-shrink: 0;
      }

      .ss-engines-scroll {
        display: flex;
        align-items: center;
        gap: 3px;
        overflow-x: auto;
        scrollbar-width: none;
        max-width: 50vw;
      }

      .ss-engines-scroll::-webkit-scrollbar {
        display: none;
      }

      .ss-pill {
        position: relative;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 28px;
        padding: 0 9px;
        border-radius: 9px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-secondary);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
        flex-shrink: 0;
      }

      .ss-pill:hover {
        background: var(--surface-hover);
        color: var(--text);
      }

      .ss-pill.active {
        background: var(--surface);
        border-color: var(--border-strong);
        color: var(--text);
      }

      .ss-pill.recommended {
        background: var(--accent-soft);
        border-color: var(--accent-border);
        color: var(--accent-text);
      }

      .ss-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        flex-shrink: 0;
      }

      .ss-reco-tag {
        width: 5px;
        height: 5px;
        border-radius: 999px;
        background: var(--accent);
        flex-shrink: 0;
      }

      .ss-icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: 9px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-secondary);
        cursor: pointer;
        transition: background 140ms ease, color 140ms ease;
        flex-shrink: 0;
      }

      .ss-icon-btn:hover {
        background: var(--surface-hover);
        color: var(--text);
      }

      .ss-swarm-group {
        display: inline-flex;
        align-items: center;
        border-radius: 9px;
        overflow: hidden;
        border: 1px solid var(--border-strong);
        background: var(--surface);
        flex-shrink: 0;
      }

      .ss-swarm-main,
      .ss-swarm-caret {
        border: none;
        background: transparent;
        color: var(--text);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        height: 26px;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        transition: background 140ms ease;
      }

      .ss-swarm-main {
        padding: 0 9px;
      }

      .ss-swarm-caret {
        padding: 0 6px;
        border-left: 1px solid var(--border);
        color: var(--text-secondary);
      }

      .ss-swarm-main:hover,
      .ss-swarm-caret:hover {
        background: var(--surface-hover);
      }

      .ss-ai-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 28px;
        padding: 0 10px;
        border-radius: 9px;
        border: 1px solid transparent;
        background: var(--btn-primary-bg);
        color: var(--btn-primary-fg);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        transition: background 140ms ease;
      }

      .ss-ai-btn:hover {
        background: var(--btn-primary-hover);
      }

      .ss-winner-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        height: 28px;
        padding: 0 10px;
        border-radius: 9px;
        border: 1px solid var(--success-border);
        background: var(--success-soft);
        color: var(--success-text);
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        flex-shrink: 0;
        transition: opacity 140ms ease;
      }

      .ss-winner-btn:hover {
        opacity: 0.85;
      }

      /* Popover Menus */
      .ss-dropdown-wrap {
        position: relative;
        display: inline-flex;
      }

      .ss-popover {
        pointer-events: auto;
        position: absolute;
        bottom: calc(100% + 10px);
        right: 0;
        min-width: 228px;
        max-width: 280px;
        max-height: 300px;
        overflow-y: auto;
        padding: 6px;
        border-radius: var(--radius-md);
        background: var(--bg-solid);
        border: 1px solid var(--border-strong);
        box-shadow: var(--shadow-lg);
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .ss-bar-wrap.pos-top-right .ss-popover {
        bottom: auto;
        top: calc(100% + 10px);
      }

      .ss-popover-title {
        font-size: 10.5px;
        font-weight: 600;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: var(--text-muted);
        padding: 5px 8px 4px;
      }

      .ss-menu-item {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        padding: 7px 8px;
        border: none;
        border-radius: var(--radius-sm);
        background: transparent;
        color: var(--text);
        font-size: 12px;
        font-weight: 500;
        text-align: left;
        cursor: pointer;
        transition: background 120ms ease;
      }

      .ss-menu-item:hover {
        background: var(--surface);
      }

      .ss-menu-item-sub {
        display: block;
        font-size: 11px;
        color: var(--text-muted);
        margin-top: 2px;
      }

      /* Quick Command Palette Modal (Alt+S) */
      .ss-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 2147483647;
        background: var(--backdrop);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding-top: 12vh;
      }

      .ss-modal {
        width: min(620px, calc(100vw - 28px));
        border-radius: var(--radius-xl);
        background: var(--bg-solid);
        border: 1px solid var(--border-strong);
        box-shadow: var(--shadow-lg);
        color: var(--text);
        overflow: hidden;
      }

      .ss-modal-top {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 13px 16px;
        border-bottom: 1px solid var(--border);
      }

      .ss-modal-logo {
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: var(--btn-primary-bg);
        color: var(--btn-primary-fg);
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .ss-modal-input {
        flex: 1;
        border: none;
        outline: none;
        background: transparent;
        color: var(--text);
        font-size: 14.5px;
        font-weight: 500;
        font-family: var(--font);
      }

      .ss-modal-input::placeholder {
        color: var(--text-muted);
      }

      .ss-modal-close {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text-secondary);
        border-radius: var(--radius-sm);
        padding: 4px 8px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        transition: background 120ms ease, color 120ms ease;
      }

      .ss-modal-close:hover {
        background: var(--surface-hover);
        color: var(--text);
      }

      .ss-modal-body {
        padding: 12px 16px 14px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .ss-modal-reco {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-radius: var(--radius-md);
        background: var(--surface);
        border: 1px solid var(--border);
      }

      .ss-modal-reco-info {
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }

      .ss-modal-reco-title {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12.5px;
        font-weight: 600;
        color: var(--text);
      }

      .ss-modal-reco-sub {
        font-size: 11.5px;
        color: var(--text-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .ss-modal-actions {
        display: flex;
        gap: 6px;
        flex-shrink: 0;
      }

      .ss-btn-primary,
      .ss-btn-secondary,
      .ss-btn-ai {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        border-radius: 8px;
        padding: 7px 11px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
      }

      .ss-btn-primary {
        border: 1px solid transparent;
        background: var(--btn-primary-bg);
        color: var(--btn-primary-fg);
      }

      .ss-btn-primary:hover {
        background: var(--btn-primary-hover);
      }

      .ss-btn-ai {
        border: 1px solid var(--accent-border);
        background: var(--accent-soft);
        color: var(--accent-text);
      }

      .ss-btn-ai:hover {
        opacity: 0.88;
      }

      .ss-btn-secondary {
        border: 1px solid var(--border-strong);
        background: var(--bg-solid);
        color: var(--text);
      }

      .ss-btn-secondary:hover {
        background: var(--surface);
      }

      .ss-assist-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        border: 1px solid var(--border-strong);
        background: var(--surface);
        color: var(--accent-text);
        border-radius: 7px;
        padding: 4px 8px;
        font-size: 11px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
      }

      .ss-assist-btn:hover {
        border-color: var(--accent-border);
        background: var(--accent-soft);
      }

      .ss-assist-box {
        padding: 9px 11px;
        border-radius: 10px;
        border: 1px solid var(--accent-border);
        background: var(--surface);
        display: flex;
        flex-direction: column;
        gap: 7px;
        font-size: 11.5px;
      }

      .ss-assist-box.hidden {
        display: none;
      }

      .ss-assist-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .ss-assist-title {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-weight: 600;
        color: var(--text);
      }

      .ss-assist-badge {
        font-size: 10px;
        font-weight: 600;
        color: var(--text-secondary);
        background: var(--bg-solid);
        border: 1px solid var(--border);
        border-radius: 999px;
        padding: 1px 6px;
      }

      .ss-assist-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
      }

      .ss-assist-query {
        flex: 1;
        min-width: 0;
        font-weight: 600;
        color: var(--text);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .ss-assist-tip {
        color: var(--text-secondary);
        font-size: 11px;
        line-height: 1.38;
      }

      .ss-modal-section-label {
        font-size: 10.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-muted);
        margin-bottom: 6px;
      }

      .ss-chip-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .ss-modal-chip {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 8px;
        border: 1px solid var(--border);
        background: var(--surface);
        color: var(--text);
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
        transition: background 120ms ease, border-color 120ms ease;
      }

      .ss-modal-chip:hover {
        background: var(--surface-hover);
        border-color: var(--border-strong);
      }

      .ss-modal-chip.reco {
        border-color: var(--accent-border);
        background: var(--accent-soft);
        color: var(--accent-text);
        font-weight: 600;
      }

      .ss-modal-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 9px 16px;
        border-top: 1px solid var(--border);
        background: var(--surface);
        font-size: 11px;
        color: var(--text-muted);
      }

      kbd {
        display: inline-block;
        padding: 1px 5px;
        border-radius: 4px;
        background: var(--bg-solid);
        border: 1px solid var(--border-strong);
        color: var(--text-secondary);
        font-size: 10px;
        font-family: var(--mono);
      }

      /* AI Auto-Pilot Side Drawer */
      .ss-drawer {
        position: fixed;
        top: 18px;
        right: 18px;
        z-index: 2147483646;
        width: min(392px, calc(100vw - 28px));
        max-height: 78vh;
        display: flex;
        flex-direction: column;
        border-radius: var(--radius-xl);
        background: var(--bg-solid);
        border: 1px solid var(--border-strong);
        box-shadow: var(--shadow-lg);
        color: var(--text);
        overflow: hidden;
      }

      .ss-drawer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 12px 14px;
        border-bottom: 1px solid var(--border);
        background: var(--surface);
      }

      .ss-drawer-title {
        font-size: 12.5px;
        font-weight: 600;
        display: flex;
        align-items: center;
        gap: 7px;
      }

      .ss-drawer-body {
        padding: 13px 14px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 11px;
        font-size: 12.5px;
        line-height: 1.5;
      }

      .ss-drawer-pills {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }

      .ss-meta-pill {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 3px 8px;
        border-radius: 999px;
        background: var(--surface);
        border: 1px solid var(--border);
        color: var(--text-secondary);
        font-size: 10.5px;
        font-weight: 600;
      }

      .ss-meta-pill.accent {
        background: var(--accent-soft);
        border-color: var(--accent-border);
        color: var(--accent-text);
      }

      .ss-refined-box {
        padding: 7px 10px;
        border-radius: 8px;
        background: var(--surface);
        border: 1px solid var(--border);
        font-size: 11.5px;
        color: var(--text-secondary);
      }

      .ss-refined-box strong {
        color: var(--text);
      }

      .ss-summary-text {
        color: var(--text);
        font-size: 12.5px;
      }

      .ss-points-list {
        margin-left: 16px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        color: var(--text-secondary);
        font-size: 12px;
      }

      .ss-source-card {
        display: flex;
        flex-direction: column;
        gap: 3px;
        padding: 8px 10px;
        border-radius: 9px;
        background: var(--surface);
        border: 1px solid var(--border);
        color: var(--text);
        text-decoration: none;
        cursor: pointer;
        text-align: left;
        transition: border-color 120ms ease, background 120ms ease;
      }

      .ss-source-card:hover {
        border-color: var(--border-strong);
        background: var(--surface-hover);
      }

      .ss-source-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        font-size: 11.8px;
        font-weight: 600;
        color: var(--text);
      }

      .ss-source-snippet {
        font-size: 11px;
        color: var(--text-secondary);
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
      }

      .ss-drawer-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        padding: 10px 14px;
        border-top: 1px solid var(--border);
        background: var(--surface);
      }

      .ss-spinner {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        border: 2px solid var(--border-strong);
        border-top-color: var(--accent);
        animation: ss-spin 0.7s linear infinite;
        flex-shrink: 0;
      }

      @keyframes ss-spin {
        to { transform: rotate(360deg); }
      }

      .ss-loading-row {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 2px;
        color: var(--text);
      }

      .ss-warning-note {
        padding: 7px 9px;
        border-radius: 8px;
        background: var(--warn-soft);
        border: 1px solid var(--warn-border);
        color: var(--warn-text);
        font-size: 11px;
      }
    `;
  }

  function ensureMounted() {
    if (hostEl && document.documentElement.contains(hostEl)) return;
    hostEl = document.getElementById(HOST_ID);
    if (!hostEl) {
      hostEl = document.createElement('div');
      hostEl.id = HOST_ID;
      document.documentElement.appendChild(hostEl);
    }
    if (!hostEl.shadowRoot) {
      shadow = hostEl.attachShadow({ mode: 'open' });
      const style = document.createElement('style');
      style.textContent = buildStyles();
      shadow.appendChild(style);

      barContainer = document.createElement('div');
      modalContainer = document.createElement('div');
      drawerContainer = document.createElement('div');
      shadow.appendChild(barContainer);
      shadow.appendChild(modalContainer);
      shadow.appendChild(drawerContainer);
    } else {
      shadow = hostEl.shadowRoot;
    }
    syncTheme();
  }

  function renderFloatingBar() {
    if (!barContainer || !settings) return;
    syncTheme();

    if (!settings.showFloatingBar || !currentDetected || !currentDetected.query) {
      barContainer.innerHTML = '';
      return;
    }

    const posClass = `pos-${settings.floatingBarPosition || 'bottom-center'}`;
    const enabledEngines = settings.engines.filter((e) => e.enabled !== false);
    const activeEngineId = currentDetected.engine ? currentDetected.engine.id : '';
    const analysis = Intent.analyzeQuery(currentDetected.query, settings);

    if (settings.floatingBarCollapsed) {
      barContainer.innerHTML = `
        <div class="ss-bar-wrap ${posClass}">
          <button class="ss-bar-collapsed" data-action="expand" title="${escapeHtml(tr('showBar'))}">
            ${Icons.svg('search', 13)}
            <span>${escapeHtml(tr('switchLabel'))}</span>
          </button>
        </div>
      `;
      bindBarEvents();
      return;
    }

    const pinned = enabledEngines.filter((e) => e.pinned);
    const shownEngines = pinned.length > 0 ? pinned : enabledEngines.slice(0, 7);
    const shownIds = new Set(shownEngines.map((e) => e.id));
    const activeEng = enabledEngines.find((e) => e.id === activeEngineId);
    if (activeEng && !shownIds.has(activeEng.id)) {
      shownEngines.unshift(activeEng);
      shownIds.add(activeEng.id);
    }

    const overflowEngines = enabledEngines.filter((e) => !shownIds.has(e.id));

    const pillsHtml = shownEngines
      .map((eng) => {
        const isActive = eng.id === activeEngineId;
        const isReco = eng.id === analysis.recommendedEngineId && !isActive;
        const cls = ['ss-pill'];
        if (isActive) cls.push('active');
        if (isReco) cls.push('recommended');
        const label = eng.shortName || eng.name.slice(0, 2);
        const title = isReco
          ? tr('recoTitleTooltip', { engine: eng.name })
          : tr('switchTooltip', { engine: eng.name });
        return `
          <button class="${cls.join(' ')}" data-action="switch" data-engine-id="${escapeHtml(eng.id)}" title="${escapeHtml(title)}">
            <span class="ss-dot" style="background:${escapeHtml(eng.color || '#6366f1')}"></span>
            <span>${escapeHtml(label)}</span>
            ${isReco ? `<span class="ss-reco-tag" title="${escapeHtml(tr('best'))}"></span>` : ''}
          </button>
        `;
      })
      .join('');

    const morePopoverHtml =
      openDropdown === 'more' && overflowEngines.length > 0
        ? `
        <div class="ss-popover">
          <div class="ss-popover-title">${escapeHtml(tr('otherEngines'))}</div>
          ${overflowEngines
            .map(
              (eng) => `
            <button class="ss-menu-item" data-action="switch" data-engine-id="${escapeHtml(eng.id)}">
              <span class="ss-dot" style="background:${escapeHtml(eng.color || '#6366f1')}"></span>
              <span>
                ${escapeHtml(eng.name)}${eng.id === analysis.recommendedEngineId ? ` (${escapeHtml(tr('best'))})` : ''}
                <span class="ss-menu-item-sub">${escapeHtml(eng.strength || tr('customEngineSub'))}</span>
              </span>
            </button>
          `
            )
            .join('')}
        </div>
      `
        : '';

    const swarmPopoverHtml =
      openDropdown === 'swarm'
        ? `
        <div class="ss-popover">
          <div class="ss-popover-title">${escapeHtml(tr('swarmPresets'))}</div>
          ${settings.swarmPresets
            .map(
              (p) => `
            <button class="ss-menu-item" data-action="swarm-preset" data-preset-id="${escapeHtml(p.id)}">
              ${Icons.svg('layers', 13)}
              <span>
                ${escapeHtml(p.name)}
                <span class="ss-menu-item-sub">${escapeHtml(p.description || `${(p.engineIds || []).length} tab`)}</span>
              </span>
            </button>
          `
            )
            .join('')}
        </div>
      `
        : '';

    const winnerHtml = swarmStatus.inSwarm
      ? `<button class="ss-winner-btn" data-action="keep-winner" title="${escapeHtml(tr('swarmActiveSub'))}">${Icons.svg('check', 13)}<span>${escapeHtml(tr('keepTab'))}</span></button>`
      : '';

    barContainer.innerHTML = `
      <div class="ss-bar-wrap ${posClass}">
        <div class="ss-bar" role="toolbar" aria-label="SwarmSearch Switcher">
          <div class="ss-intent-badge" title="${escapeHtml(analysis.reason)}">
            ${Icons.svg('compass', 13)}
            <span>${escapeHtml(analysis.intentLabel)}</span>
          </div>
          <div class="ss-divider"></div>
          <div class="ss-engines-scroll">
            ${pillsHtml}
          </div>
          ${
            overflowEngines.length > 0
              ? `
            <div class="ss-dropdown-wrap">
              <button class="ss-icon-btn" data-action="toggle-more" title="${escapeHtml(tr('otherEngines'))}">${Icons.svg('plus', 14)}</button>
              ${morePopoverHtml}
            </div>
          `
              : ''
          }
          <div class="ss-divider"></div>
          <div class="ss-dropdown-wrap">
            <div class="ss-swarm-group">
              <button class="ss-swarm-main" data-action="swarm-smart" title="${escapeHtml(tr('swarmLabel'))} (${escapeHtml(analysis.suggestedSwarmIds.length)})">
                ${Icons.svg('layers', 13)}
                <span>${escapeHtml(tr('swarmLabel'))}</span>
              </button>
              <button class="ss-swarm-caret" data-action="toggle-swarm-menu" title="${escapeHtml(tr('swarmPresets'))}">${Icons.svg('chevronDown', 12)}</button>
            </div>
            ${swarmPopoverHtml}
          </div>
          <button class="ss-ai-btn" data-action="ai-pilot" title="${escapeHtml(tr('aiAutoPilot'))} (Alt+Shift+A)">
            ${Icons.svg('cpu', 13)}
            <span>${escapeHtml(tr('aiPilotLabel'))}</span>
          </button>
          ${winnerHtml}
          <button class="ss-icon-btn" data-action="open-options" title="${escapeHtml(tr('settings'))}">${Icons.svg('sliders', 13)}</button>
          <button class="ss-icon-btn" data-action="collapse" title="${escapeHtml(tr('collapseBar'))}">${Icons.svg('minus', 13)}</button>
        </div>
      </div>
    `;

    bindBarEvents();
  }

  function bindBarEvents() {
    const buttons = barContainer.querySelectorAll('[data-action]');
    buttons.forEach((btn) => {
      btn.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        const action = btn.getAttribute('data-action');
        if (action === 'switch') {
          const engineId = btn.getAttribute('data-engine-id');
          openDropdown = null;
          await safeSendMessage({
            type: 'SWITCH_ENGINE',
            engineId,
            query: currentDetected.query,
            newTab: ev.ctrlKey || ev.metaKey ? true : undefined,
          });
          renderFloatingBar();
        } else if (action === 'swarm-smart') {
          openDropdown = null;
          await safeSendMessage({
            type: 'LAUNCH_SWARM',
            query: currentDetected.query,
            presetId: 'smart-auto',
          });
          renderFloatingBar();
        } else if (action === 'swarm-preset') {
          const presetId = btn.getAttribute('data-preset-id');
          openDropdown = null;
          await safeSendMessage({
            type: 'LAUNCH_SWARM',
            query: currentDetected.query,
            presetId,
          });
          renderFloatingBar();
        } else if (action === 'ai-pilot') {
          openDropdown = null;
          renderFloatingBar();
          triggerAutoPilotFromContent(currentDetected.query);
        } else if (action === 'toggle-more') {
          openDropdown = openDropdown === 'more' ? null : 'more';
          renderFloatingBar();
        } else if (action === 'toggle-swarm-menu') {
          openDropdown = openDropdown === 'swarm' ? null : 'swarm';
          renderFloatingBar();
        } else if (action === 'keep-winner') {
          await safeSendMessage({ type: 'KEEP_WINNER_TAB' });
          swarmStatus = { inSwarm: false, siblingCount: 0, query: '' };
          renderFloatingBar();
        } else if (action === 'open-options') {
          await safeSendMessage({ type: 'OPEN_OPTIONS' });
        } else if (action === 'collapse') {
          openDropdown = null;
          settings = { ...settings, floatingBarCollapsed: true };
          renderFloatingBar();
          await safeSendMessage({
            type: 'SAVE_SETTINGS',
            partial: { floatingBarCollapsed: true },
          });
        } else if (action === 'expand') {
          settings = { ...settings, floatingBarCollapsed: false };
          renderFloatingBar();
          await safeSendMessage({
            type: 'SAVE_SETTINGS',
            partial: { floatingBarCollapsed: false },
          });
        }
      });

      btn.addEventListener('auxclick', async (ev) => {
        if (ev.button === 1 && btn.getAttribute('data-action') === 'switch') {
          ev.preventDefault();
          ev.stopPropagation();
          const engineId = btn.getAttribute('data-engine-id');
          await safeSendMessage({
            type: 'SWITCH_ENGINE',
            engineId,
            query: currentDetected.query,
            newTab: true,
          });
        }
      });
    });
  }

  function closeModal() {
    modalOpen = false;
    if (modalContainer) modalContainer.innerHTML = '';
  }

  function updateModalPreview(analysis) {
    const titleEl = modalContainer.querySelector('#ss-reco-title');
    const subEl = modalContainer.querySelector('#ss-reco-sub');
    const primaryBtn = modalContainer.querySelector('#ss-modal-auto-btn');
    const swarmBtn = modalContainer.querySelector('#ss-modal-swarm-btn');
    if (titleEl) {
      titleEl.innerHTML = `${Icons.svg('compass', 13)}<span>${escapeHtml(analysis.intentLabel)} - ${escapeHtml(analysis.recommendedEngineName)}</span>`;
    }
    if (subEl) {
      subEl.textContent = analysis.reason;
    }
    if (primaryBtn) {
      primaryBtn.textContent = analysis.isExplicitSwarm
        ? tr('openSmartSwarm')
        : tr('searchOnEngine', { engine: analysis.recommendedEngineName });
    }
    if (swarmBtn) {
      swarmBtn.innerHTML = `${Icons.svg('layers', 13)}<span>${escapeHtml(tr('swarmLabel'))} (${analysis.suggestedSwarmIds.length})</span>`;
    }

    const chips = modalContainer.querySelectorAll('.ss-modal-chip[data-engine-id]');
    chips.forEach((chip) => {
      const id = chip.getAttribute('data-engine-id');
      chip.classList.toggle('reco', id === analysis.recommendedEngineId);
    });
  }

  function renderModal() {
    if (!modalContainer || !settings) return;
    syncTheme();
    if (!modalOpen) {
      modalContainer.innerHTML = '';
      return;
    }

    const enabledEngines = settings.engines.filter((e) => e.enabled !== false);
    const analysis = Intent.analyzeQuery(modalQuery, settings);

    modalContainer.innerHTML = `
      <div class="ss-modal-backdrop" id="ss-backdrop">
        <div class="ss-modal" role="dialog" aria-modal="true" aria-label="SwarmSearch Quick Search">
          <div class="ss-modal-top">
            <div class="ss-modal-logo">${Icons.svg('brand', 15)}</div>
            <input
              id="ss-modal-input"
              class="ss-modal-input"
              type="text"
              placeholder="${escapeHtml(tr('modalPlaceholder'))}"
              value="${escapeHtml(modalQuery)}"
              autocomplete="off"
              spellcheck="false"
            />
            <button class="ss-assist-btn" id="ss-modal-assist-btn" title="${escapeHtml(tr('smartAssistTitle'))}">${Icons.svg('wand', 12)}<span>${escapeHtml(tr('smartAssistLabel'))}</span></button>
            <button class="ss-modal-close" id="ss-modal-close">Esc</button>
          </div>
          <div class="ss-modal-body">
            <div class="ss-assist-box hidden" id="ss-modal-assist-box"></div>
            <div class="ss-modal-reco">
              <div class="ss-modal-reco-info">
                <div class="ss-modal-reco-title" id="ss-reco-title">${Icons.svg('compass', 13)}<span>${escapeHtml(analysis.intentLabel)} - ${escapeHtml(analysis.recommendedEngineName)}</span></div>
                <div class="ss-modal-reco-sub" id="ss-reco-sub">${escapeHtml(analysis.reason)}</div>
              </div>
              <div class="ss-modal-actions">
                <button class="ss-btn-primary" id="ss-modal-auto-btn">${escapeHtml(tr('searchOnEngine', { engine: analysis.recommendedEngineName }))}</button>
                <button class="ss-btn-ai" id="ss-modal-ai-btn">${Icons.svg('cpu', 13)}<span>${escapeHtml(tr('aiPilotLabel'))}</span></button>
                <button class="ss-btn-secondary" id="ss-modal-swarm-btn">${Icons.svg('layers', 13)}<span>${escapeHtml(tr('swarmLabel'))} (${analysis.suggestedSwarmIds.length})</span></button>
              </div>
            </div>
            <div>
              <div class="ss-modal-section-label">${escapeHtml(tr('searchEngineSection'))}</div>
              <div class="ss-chip-grid">
                ${enabledEngines
                  .map(
                    (eng) => `
                  <button class="ss-modal-chip ${eng.id === analysis.recommendedEngineId ? 'reco' : ''}" data-engine-id="${escapeHtml(eng.id)}">
                    <span class="ss-dot" style="background:${escapeHtml(eng.color || '#6366f1')}"></span>
                    ${escapeHtml(eng.name)}
                  </button>
                `
                  )
                  .join('')}
              </div>
            </div>
            <div>
              <div class="ss-modal-section-label">${escapeHtml(tr('swarmPresets'))}</div>
              <div class="ss-chip-grid">
                ${settings.swarmPresets
                  .map(
                    (p) => `
                  <button class="ss-modal-chip" data-preset-id="${escapeHtml(p.id)}">${Icons.svg('layers', 12)}<span>${escapeHtml(p.name)}</span></button>
                `
                  )
                  .join('')}
              </div>
            </div>
          </div>
          <div class="ss-modal-footer">
            <span>${escapeHtml(tr('modalFooterHint'))}</span>
            <span><kbd>Alt+S</kbd></span>
          </div>
        </div>
      </div>
    `;

    const input = modalContainer.querySelector('#ss-modal-input');
    const backdrop = modalContainer.querySelector('#ss-backdrop');
    const closeBtn = modalContainer.querySelector('#ss-modal-close');
    const assistBtn = modalContainer.querySelector('#ss-modal-assist-btn');
    const assistBox = modalContainer.querySelector('#ss-modal-assist-box');
    const autoBtn = modalContainer.querySelector('#ss-modal-auto-btn');
    const aiBtn = modalContainer.querySelector('#ss-modal-ai-btn');
    const swarmBtn = modalContainer.querySelector('#ss-modal-swarm-btn');

    if (input) {
      input.focus();
      input.select();
      let debounceTimer = null;
      input.addEventListener('input', () => {
        modalQuery = input.value;
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          updateModalPreview(Intent.analyzeQuery(modalQuery, settings));
        }, 60);
      });

      input.addEventListener('keydown', async (ev) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          closeModal();
          return;
        }
        if (ev.key === 'Enter') {
          ev.preventDefault();
          const q = input.value.trim();
          if (!q) return;
          if (ev.shiftKey) {
            closeModal();
            await safeSendMessage({ type: 'LAUNCH_SWARM', query: q, presetId: 'smart-auto' });
          } else {
            closeModal();
            await safeSendMessage({
              type: 'SEARCH_AUTO_PICK',
              query: q,
              newTab: ev.ctrlKey || ev.metaKey,
            });
          }
        }
      });
    }

    if (backdrop) {
      backdrop.addEventListener('click', (ev) => {
        if (ev.target === backdrop) closeModal();
      });
    }
    closeBtn?.addEventListener('click', closeModal);
    assistBtn?.addEventListener('click', async () => {
      const q = (input ? input.value : modalQuery).trim();
      if (!assistBox) return;
      if (!q) {
        assistBox.classList.remove('hidden');
        assistBox.innerHTML = `<div class="ss-assist-tip">${escapeHtml(tr('smartAssistEmptyQuery'))}</div>`;
        input?.focus();
        return;
      }
      assistBox.classList.remove('hidden');
      assistBox.innerHTML = `<div class="ss-assist-tip">${escapeHtml(tr('smartAssistLoading'))}</div>`;
      const res = await safeSendMessage({ type: 'RUN_SMART_ASSIST', query: q });
      if (!res || !res.ok) {
        assistBox.innerHTML = `<div class="ss-assist-tip">${escapeHtml((res && res.error) || tr('smartAssistEmptyQuery'))}</div>`;
        return;
      }
      const modeBadge = res.usedAi
        ? `${tr('smartAssistAiMode')} · ${res.provider}`
        : tr('smartAssistLocalMode');
      const chipsHtml = (Array.isArray(res.suggestions) ? res.suggestions.slice(0, 3) : [])
        .map(
          (s) =>
            `<button class="ss-modal-chip" data-assist-suggest="${escapeHtml(s)}" title="${escapeHtml(s)}">${escapeHtml(s)}</button>`
        )
        .join('');
      assistBox.innerHTML = `
        <div class="ss-assist-head">
          <span class="ss-assist-title">${Icons.svg('wand', 12)}<span>${escapeHtml(tr('smartAssistLabel'))}</span><span class="ss-assist-badge">${escapeHtml(modeBadge)}</span></span>
          <button class="ss-modal-close" id="ss-assist-dismiss">${escapeHtml(tr('close'))}</button>
        </div>
        <div class="ss-assist-row">
          <span class="ss-assist-query" title="${escapeHtml(res.correctedQuery)}">${escapeHtml(res.correctedQuery)}</span>
          <div class="ss-modal-actions">
            <button class="ss-btn-secondary" id="ss-assist-apply">${escapeHtml(tr('smartAssistApply'))}</button>
            <button class="ss-btn-primary" id="ss-assist-go">${escapeHtml(tr('smartAssistSearch'))}</button>
          </div>
        </div>
        ${chipsHtml ? `<div class="ss-chip-grid">${chipsHtml}</div>` : ''}
        ${res.coachingTip ? `<div class="ss-assist-tip"><strong>${escapeHtml(tr('smartAssistTipLabel'))}:</strong> ${escapeHtml(res.coachingTip)}</div>` : ''}
      `;
      assistBox.querySelector('#ss-assist-dismiss')?.addEventListener('click', () => assistBox.classList.add('hidden'));
      assistBox.querySelector('#ss-assist-apply')?.addEventListener('click', () => {
        if (input) {
          input.value = res.correctedQuery;
          modalQuery = res.correctedQuery;
          updateModalPreview(Intent.analyzeQuery(modalQuery, settings));
          input.focus();
        }
      });
      assistBox.querySelector('#ss-assist-go')?.addEventListener('click', async () => {
        closeModal();
        await safeSendMessage({
          type: 'SWITCH_ENGINE',
          engineId: res.recommendedEngineId,
          query: res.correctedQuery,
        });
      });
      assistBox.querySelectorAll('[data-assist-suggest]').forEach((chip) => {
        chip.addEventListener('click', () => {
          const s = chip.getAttribute('data-assist-suggest') || '';
          if (input) {
            input.value = s;
            modalQuery = s;
            updateModalPreview(Intent.analyzeQuery(modalQuery, settings));
            input.focus();
          }
        });
      });
    });
    autoBtn?.addEventListener('click', async () => {
      const q = (input ? input.value : modalQuery).trim();
      if (!q) return;
      closeModal();
      await safeSendMessage({ type: 'SEARCH_AUTO_PICK', query: q });
    });
    aiBtn?.addEventListener('click', async () => {
      const q = (input ? input.value : modalQuery).trim();
      if (!q) return;
      closeModal();
      triggerAutoPilotFromContent(q);
    });
    swarmBtn?.addEventListener('click', async () => {
      const q = (input ? input.value : modalQuery).trim();
      if (!q) return;
      closeModal();
      await safeSendMessage({ type: 'LAUNCH_SWARM', query: q, presetId: 'smart-auto' });
    });

    modalContainer.querySelectorAll('.ss-modal-chip[data-engine-id]').forEach((chip) => {
      chip.addEventListener('click', async (ev) => {
        const q = (input ? input.value : modalQuery).trim();
        if (!q) return;
        const engineId = chip.getAttribute('data-engine-id');
        closeModal();
        await safeSendMessage({
          type: 'SWITCH_ENGINE',
          engineId,
          query: q,
          newTab: ev.ctrlKey || ev.metaKey ? true : undefined,
        });
      });
    });

    modalContainer.querySelectorAll('.ss-modal-chip[data-preset-id]').forEach((chip) => {
      chip.addEventListener('click', async () => {
        const q = (input ? input.value : modalQuery).trim();
        if (!q) return;
        const presetId = chip.getAttribute('data-preset-id');
        closeModal();
        await safeSendMessage({ type: 'LAUNCH_SWARM', query: q, presetId });
      });
    });
  }

  async function triggerAutoPilotFromContent(query) {
    const q = String(query || '').trim();
    if (!q) return;
    drawerState = { status: 'loading', query: q };
    renderDrawer();
    const res = await safeSendMessage({
      type: 'RUN_AUTO_PILOT',
      query: q,
      invokedFrom: 'content',
    });
    if (res) {
      drawerState = { status: 'result', result: res };
    } else {
      drawerState = {
        status: 'result',
        result: { ok: false, error: tr('drawerNoWorker') },
      };
    }
    renderDrawer();
  }

  function closeDrawer() {
    drawerState = null;
    if (drawerContainer) drawerContainer.innerHTML = '';
  }

  function renderDrawer() {
    if (!drawerContainer) return;
    ensureMounted();
    if (!drawerState) {
      drawerContainer.innerHTML = '';
      return;
    }

    if (drawerState.status === 'loading') {
      drawerContainer.innerHTML = `
        <div class="ss-drawer" role="dialog" aria-label="AI Auto-Pilot">
          <div class="ss-drawer-head">
            <div class="ss-drawer-title">${Icons.svg('cpu', 14)}<span>${escapeHtml(tr('aiAutoPilot'))}</span></div>
            <button class="ss-icon-btn" id="ss-drawer-close" aria-label="${escapeHtml(tr('close'))}">${Icons.svg('x', 14)}</button>
          </div>
          <div class="ss-drawer-body">
            <div class="ss-loading-row">
              <div class="ss-spinner"></div>
              <div>
                <strong>${escapeHtml(tr('drawerLoadingTitle'))}</strong>
                <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">"${escapeHtml(drawerState.query)}"</div>
              </div>
            </div>
          </div>
        </div>
      `;
      drawerContainer.querySelector('#ss-drawer-close')?.addEventListener('click', closeDrawer);
      return;
    }

    const r = drawerState.result || {};
    if (!r.ok) {
      const setupBtn = r.needsSetup
        ? `<button class="ss-btn-primary" id="ss-drawer-setup-btn">${Icons.svg('sliders', 13)}<span>${escapeHtml(tr('aiEnterToken'))}</span></button>`
        : '';
      drawerContainer.innerHTML = `
        <div class="ss-drawer" role="dialog" aria-label="${escapeHtml(tr('aiAutoPilot'))}">
          <div class="ss-drawer-head">
            <div class="ss-drawer-title">${Icons.svg('cpu', 14)}<span>${escapeHtml(tr('aiAutoPilot'))}</span></div>
            <button class="ss-icon-btn" id="ss-drawer-close" aria-label="${escapeHtml(tr('close'))}">${Icons.svg('x', 14)}</button>
          </div>
          <div class="ss-drawer-body">
            <div class="ss-summary-text">${escapeHtml(r.error || tr('aiErrorFallback'))}</div>
          </div>
          <div class="ss-drawer-actions">
            ${setupBtn}
            <button class="ss-btn-secondary" id="ss-drawer-dismiss">${escapeHtml(tr('close'))}</button>
          </div>
        </div>
      `;
      drawerContainer.querySelector('#ss-drawer-close')?.addEventListener('click', closeDrawer);
      drawerContainer.querySelector('#ss-drawer-dismiss')?.addEventListener('click', closeDrawer);
      drawerContainer.querySelector('#ss-drawer-setup-btn')?.addEventListener('click', () => {
        safeSendMessage({ type: 'OPEN_OPTIONS', hash: 'ai' });
        closeDrawer();
      });
      return;
    }

    const pills = [];
    if (r.intentLabel) pills.push(`<span class="ss-meta-pill">${Icons.svg('compass', 11)}<span>${escapeHtml(r.intentLabel)}</span></span>`);
    if (r.usedLlm) pills.push(`<span class="ss-meta-pill accent">${Icons.svg('cpu', 11)}<span>${escapeHtml(r.llmProvider || 'LLM')}</span></span>`);
    if (r.usedSearchApi) pills.push(`<span class="ss-meta-pill">${Icons.svg('globe', 11)}<span>${escapeHtml(r.searchProvider === 'firecrawl' ? 'Firecrawl' : 'Tavily')}</span></span>`);

    const refinedHtml =
      r.refinedQuery && r.refinedQuery.toLowerCase() !== String(r.query || '').toLowerCase()
        ? `<div class="ss-refined-box">${escapeHtml(tr('aiRefinedQuery'))} <strong>${escapeHtml(r.refinedQuery)}</strong></div>`
        : '';

    const pointsHtml =
      Array.isArray(r.keyPoints) && r.keyPoints.length
        ? `<ul class="ss-points-list">${r.keyPoints.map((pt) => `<li>${escapeHtml(pt)}</li>`).join('')}</ul>`
        : '';

    const sources = Array.isArray(r.sources) ? r.sources : [];
    const sourcesHtml = sources.length
      ? `
        <div>
          <div class="ss-modal-section-label">${escapeHtml(tr('drawerSources', { count: sources.length }))}</div>
          <div style="display:flex;flex-direction:column;gap:5px;">
            ${sources
              .map(
                (src) => `
              <button class="ss-source-card" data-open-url="${escapeHtml(src.url)}">
                <span class="ss-source-title">
                  <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(src.title)}</span>
                  ${Icons.svg('arrowUpRight', 12)}
                </span>
                <span class="ss-source-snippet">${escapeHtml(src.snippet || src.url)}</span>
              </button>
            `
              )
              .join('')}
          </div>
        </div>
      `
      : '';

    const followUpsHtml =
      Array.isArray(r.followUps) && r.followUps.length
        ? `
        <div>
          <div class="ss-modal-section-label">${escapeHtml(tr('drawerFollowUps'))}</div>
          <div class="ss-chip-grid">
            ${r.followUps
              .map(
                (fq) => `<button class="ss-modal-chip" data-followup="${escapeHtml(fq)}">${Icons.svg('cornerDownRight', 12)}<span>${escapeHtml(fq)}</span></button>`
              )
              .join('')}
          </div>
        </div>
      `
        : '';

    const warningsHtml =
      Array.isArray(r.warnings) && r.warnings.length
        ? `<div class="ss-warning-note">${escapeHtml(r.warnings[0])}</div>`
        : '';

    drawerContainer.innerHTML = `
      <div class="ss-drawer" role="dialog" aria-label="AI Auto-Pilot Result">
        <div class="ss-drawer-head">
          <div class="ss-drawer-title">${Icons.svg('cpu', 14)}<span>${escapeHtml(tr('aiAutoPilot'))}</span></div>
          <button class="ss-icon-btn" id="ss-drawer-close" aria-label="${escapeHtml(tr('close'))}">${Icons.svg('x', 14)}</button>
        </div>
        <div class="ss-drawer-body">
          <div class="ss-drawer-pills">${pills.join('')}</div>
          ${refinedHtml}
          <div class="ss-summary-text">${escapeHtml(r.summary)}</div>
          ${pointsHtml}
          ${warningsHtml}
          ${sourcesHtml}
          ${followUpsHtml}
        </div>
        <div class="ss-drawer-actions">
          <button class="ss-btn-primary" id="ss-drawer-open-engine">${Icons.svg('arrowUpRight', 13)}<span>${escapeHtml(r.recommendedEngineName || tr('settings'))}</span></button>
          <button class="ss-btn-secondary" id="ss-drawer-ai-swarm">${Icons.svg('layers', 13)}<span>${escapeHtml(tr('drawerAiSwarm'))}</span></button>
          ${sources.length >= 2 ? `<button class="ss-btn-secondary" id="ss-drawer-open-sources">${Icons.svg('folder', 13)}<span>${escapeHtml(tr('drawerGroupSources'))}</span></button>` : ''}
        </div>
      </div>
    `;

    drawerContainer.querySelector('#ss-drawer-close')?.addEventListener('click', closeDrawer);
    drawerContainer.querySelector('#ss-drawer-open-engine')?.addEventListener('click', () => {
      safeSendMessage({
        type: 'SWITCH_ENGINE',
        engineId: r.recommendedEngineId,
        query: r.refinedQuery || r.query,
        newTab: true,
      });
    });
    drawerContainer.querySelector('#ss-drawer-ai-swarm')?.addEventListener('click', () => {
      safeSendMessage({
        type: 'LAUNCH_SWARM',
        query: r.refinedQuery || r.query,
        swarmPlan: r.swarmPlan,
        label: 'AI Swarm',
        color: 'purple',
      });
    });
    drawerContainer.querySelector('#ss-drawer-open-sources')?.addEventListener('click', () => {
      safeSendMessage({
        type: 'OPEN_SOURCES_SWARM',
        urls: sources.map((s) => s.url),
        query: r.query,
      });
    });
    drawerContainer.querySelectorAll('[data-open-url]').forEach((btn) => {
      btn.addEventListener('click', () => {
        safeSendMessage({ type: 'OPEN_URL_SAFE', url: btn.getAttribute('data-open-url') });
      });
    });
    drawerContainer.querySelectorAll('[data-followup]').forEach((btn) => {
      btn.addEventListener('click', () => {
        triggerAutoPilotFromContent(btn.getAttribute('data-followup'));
      });
    });
  }

  async function refreshState() {
    ensureMounted();
    const res = await safeSendMessage({ type: 'GET_SETTINGS' });
    if (res && res.settings) {
      settings = res.settings;
    } else if (!settings) {
      settings = Storage.mergeWithDefaults(null);
    }

    syncTheme();
    currentDetected = Engines.extractQueryFromUrl(location.href, settings.engines);

    if (currentDetected) {
      const statusRes = await safeSendMessage({ type: 'GET_TAB_SWARM_STATUS' });
      if (statusRes && statusRes.ok) {
        swarmStatus = {
          inSwarm: Boolean(statusRes.inSwarm),
          siblingCount: statusRes.siblingCount || 0,
          query: statusRes.query || '',
        };
      }
    } else {
      swarmStatus = { inSwarm: false, siblingCount: 0, query: '' };
    }

    renderFloatingBar();
  }

  function handleUrlChange() {
    if (location.href === lastUrl) return;
    lastUrl = location.href;
    openDropdown = null;
    refreshState();
  }

  // Listen for runtime messages
  try {
    chrome.runtime.onMessage.addListener((message) => {
      if (!message) return;
      if (message.type === 'TOGGLE_QUICK_MODAL') {
        ensureMounted();
        if (modalOpen) {
          closeModal();
          return;
        }
        const selected = window.getSelection ? window.getSelection().toString().trim() : '';
        modalQuery = selected || (currentDetected ? currentDetected.query : '');
        modalOpen = true;
        if (!settings) {
          refreshState().then(() => renderModal());
        } else {
          renderModal();
        }
      } else if (message.type === 'AUTOPILOT_STATUS' && message.status === 'loading') {
        drawerState = { status: 'loading', query: message.query || '' };
        renderDrawer();
      } else if (message.type === 'AUTOPILOT_RESULT' && message.result) {
        drawerState = { status: 'result', result: message.result };
        renderDrawer();
      }
    });
  } catch (_) {
    // Ignore
  }

  // Sync settings and theme live across tabs
  try {
    chrome.storage.onChanged.addListener((changes, areaName) => {
      if (areaName === 'local' && changes[Storage.STORAGE_KEY]) {
        refreshState();
      }
    });
  } catch (_) {
    // Ignore
  }

  // Follow OS theme changes when theme is set to 'system'
  try {
    if (typeof window.matchMedia === 'function') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const onSchemeChange = () => {
        if (!settings || settings.theme === 'system') syncTheme();
      };
      if (typeof mq.addEventListener === 'function') {
        mq.addEventListener('change', onSchemeChange);
      }
    }
  } catch (_) {
    // Ignore
  }

  document.addEventListener('click', (ev) => {
    if (!openDropdown) return;
    if (hostEl && ev.composedPath && ev.composedPath().includes(hostEl)) return;
    openDropdown = null;
    renderFloatingBar();
  });

  window.addEventListener('popstate', handleUrlChange);
  window.addEventListener('hashchange', handleUrlChange);
  setInterval(handleUrlChange, 700);

  refreshState();
})();
