/* FNW Global Appearance Kit — Tema Visual (FNW / Escuro / Grafite / Claro), Paleta Pastel & Cor Livre, Fundo com Contraste Automático */
(function () {
  const STORE_KEY = "fnw_global_appearance_v1";
  const THEMES = {
    fnw:      { bg: "#0b1120", card: "#111827", card2: "#0f172a", border: "#1f2937", text: "#f8fafc", muted: "#94a3b8", accent: "#0ea5e9", isLight: false },
    dark:     { bg: "#05070d", card: "#0d1117", card2: "#161b22", border: "#262c36", text: "#f1f5f9", muted: "#8b949e", accent: "#38bdf8", isLight: false },
    graphite: { bg: "#181a1f", card: "#21242b", card2: "#282c34", border: "#353b47", text: "#f3f4f6", muted: "#9ca3af", accent: "#60a5fa", isLight: false },
    light:    { bg: "#f1f5f9", card: "#ffffff", card2: "#f8fafc", border: "#cbd5e1", text: "#0f172a", muted: "#475569", accent: "#2563eb", isLight: true }
  };
  const PASTELS = ["#7db8f5", "#7ec8a5", "#b29cf5", "#e5b57e", "#8fa0b5"];

  function hexToRgb(hex) {
    const h = String(hex || "").replace("#", "").trim();
    if (h.length !== 6) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function isLightColor(hex) {
    const rgb = hexToRgb(hex);
    if (!rgb) return false;
    const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    return lum > 0.58;
  }
  function shiftHex(hex, amt) {
    const rgb = hexToRgb(hex);
    if (!rgb) return hex;
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return "#" + rgb.map(v => clamp(v + amt).toString(16).padStart(2, "0")).join("");
  }

  function loadState() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (s && s.theme) return s;
    } catch {}
    return { theme: "fnw", accent: "", customBg: "" };
  }
  function saveState(st) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch {}
  }

  function injectBaseStyles() {
    if (document.getElementById("fnwThemeKitStyles")) return;
    const st = document.createElement("style");
    st.id = "fnwThemeKitStyles";
    st.textContent = `
      .fnw-ap-wrap { position: relative; display: inline-block; }
      .fnw-ap-menu {
        display: none; position: absolute; top: calc(100% + 6px); right: 0; width: 276px;
        background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1; border-radius: 14px;
        padding: 13px; box-shadow: 0 18px 40px rgba(2,6,23,.35); z-index: 9998; text-align: left;
      }
      .fnw-ap-menu.open { display: block; }
      .fnw-ap-lbl { font-size: 10.5px; font-weight: 800; letter-spacing: .05em; color: #475569; text-transform: uppercase; margin: 10px 0 6px; }
      .fnw-ap-lbl:first-child { margin-top: 0; }
      .fnw-ap-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .fnw-ap-tbtn {
        border: 1px solid #cbd5e1; background: #f8fafc; color: #0f172a; border-radius: 9px;
        padding: 7px 8px; font-size: 12px; font-weight: 700; cursor: pointer; transition: .15s;
      }
      .fnw-ap-tbtn.active { background: #475569; color: #ffffff; border-color: #475569; }
      .fnw-ap-swatches {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        border: 1px solid #e2e8f0; border-radius: 10px; padding: 7px 9px; background: #f8fafc;
      }
      .fnw-ap-dot {
        width: 24px; height: 24px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; padding: 0;
      }
      .fnw-ap-dot.active { border-color: #0f172a; transform: scale(1.1); }
      .fnw-ap-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        border: 1px solid #e2e8f0; border-radius: 10px; padding: 6px 9px; background: #f8fafc; font-size: 12px; color: #334155;
      }
      .fnw-ap-reset {
        border: 1px solid #cbd5e1; background: #ffffff; color: #0f172a; border-radius: 7px;
        padding: 4px 9px; font-size: 11px; font-weight: 700; cursor: pointer;
      }
      /* Overrides globais suaves guiados pelas variáveis --fnw-* */
      body.fnw-themed {
        background: var(--fnw-bg) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed header.topbar,
      body.fnw-themed .topbar,
      body.fnw-themed .panel,
      body.fnw-themed .card,
      body.fnw-themed .stage-wrap,
      body.fnw-themed .icp-bar,
      body.fnw-themed .empty-state {
        background: var(--fnw-card) !important;
        border-color: var(--fnw-border) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed .scene-card,
      body.fnw-themed .decisor-box,
      body.fnw-themed .dor-box,
      body.fnw-themed .detail-row,
      body.fnw-themed .teleprompter-live {
        background: var(--fnw-card2) !important;
        border-color: var(--fnw-border) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed .card-title,
      body.fnw-themed h1, body.fnw-themed h2, body.fnw-themed h3 {
        color: var(--fnw-text);
      }
      body.fnw-themed .card-sub,
      body.fnw-themed .expand-hint,
      body.fnw-themed label.lbl {
        color: var(--fnw-muted) !important;
      }
      body.fnw-themed[data-fnw-light="1"] input,
      body.fnw-themed[data-fnw-light="1"] select,
      body.fnw-themed[data-fnw-light="1"] textarea {
        background: #ffffff !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .btn:not(.btn-primary):not(.btn-success):not(.btn-rec):not(.btn-green) {
        background: #e2e8f0 !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .filter-pill {
        background: #e2e8f0 !important;
        color: #1e293b !important;
        border-color: #cbd5e1 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .filter-pill.active {
        background: var(--fnw-accent) !important;
        color: #ffffff !important;
      }
      body.fnw-themed .btn-primary,
      body.fnw-themed .btn-big-import {
        background: var(--fnw-accent) !important;
        border-color: var(--fnw-accent) !important;
      }
    `;
    document.head.appendChild(st);
  }

  function applyTheme(state) {
    const base = THEMES[state.theme] || THEMES.fnw;
    let bg = state.customBg || base.bg;
    const isLight = state.customBg ? isLightColor(state.customBg) : base.isLight;
    const card = state.customBg ? shiftHex(bg, isLight ? -8 : 14) : base.card;
    const card2 = state.customBg ? shiftHex(bg, isLight ? -14 : 24) : base.card2;
    const border = state.customBg ? shiftHex(bg, isLight ? -28 : 38) : base.border;
    const text = isLight ? "#0f172a" : "#f8fafc";
    const muted = isLight ? "#475569" : "#94a3b8";
    const accent = state.accent || base.accent;

    const root = document.documentElement.style;
    root.setProperty("--fnw-bg", bg);
    root.setProperty("--fnw-card", card);
    root.setProperty("--fnw-card2", card2);
    root.setProperty("--fnw-border", border);
    root.setProperty("--fnw-text", text);
    root.setProperty("--fnw-muted", muted);
    root.setProperty("--fnw-accent", accent);
    root.setProperty("--bg", bg);
    root.setProperty("--card", card);
    root.setProperty("--border", border);
    root.setProperty("--text", text);
    root.setProperty("--muted", muted);

    document.body.classList.add("fnw-themed");
    document.body.setAttribute("data-fnw-theme", state.theme);
    document.body.setAttribute("data-fnw-light", isLight ? "1" : "0");
    refreshMenus(state);
  }

  function refreshMenus(state) {
    document.querySelectorAll(".fnw-ap-tbtn").forEach(b => {
      b.classList.toggle("active", b.dataset.theme === state.theme);
    });
    document.querySelectorAll(".fnw-ap-dot").forEach(d => {
      d.classList.toggle("active", d.dataset.color === state.accent);
    });
    document.querySelectorAll(".fnw-ap-bgpicker").forEach(inp => {
      inp.value = state.customBg || (THEMES[state.theme] || THEMES.fnw).bg;
    });
    document.querySelectorAll(".fnw-ap-acpicker").forEach(inp => {
      inp.value = state.accent || (THEMES[state.theme] || THEMES.fnw).accent;
    });
  }

  function mount(selector) {
    injectBaseStyles();
    const host = typeof selector === "string" ? document.querySelector(selector) : selector;
    if (!host) return;
    const wrap = document.createElement("div");
    wrap.className = "fnw-ap-wrap";
    wrap.innerHTML = `
      <button type="button" class="btn fnw-ap-trigger">🎨 Aparência ▾</button>
      <div class="fnw-ap-menu">
        <div class="fnw-ap-lbl">Tema Visual</div>
        <div class="fnw-ap-grid">
          <button type="button" class="fnw-ap-tbtn" data-theme="fnw">FNW</button>
          <button type="button" class="fnw-ap-tbtn" data-theme="dark">Escuro</button>
          <button type="button" class="fnw-ap-tbtn" data-theme="graphite">Grafite</button>
          <button type="button" class="fnw-ap-tbtn" data-theme="light">Claro</button>
        </div>
        <div class="fnw-ap-lbl">Paleta Pastel &amp; Cor Livre</div>
        <div class="fnw-ap-swatches">
          ${PASTELS.map(c => `<button type="button" class="fnw-ap-dot" data-color="${c}" style="background:${c};" title="${c}"></button>`).join("")}
          <input type="color" class="fnw-ap-acpicker" title="Cor livre de destaque" style="width:28px;height:24px;padding:0;border:1px solid #cbd5e1;border-radius:6px;cursor:pointer;" />
        </div>
        <div class="fnw-ap-lbl">Cor do Fundo (Contraste Automático)</div>
        <div class="fnw-ap-row">
          <label style="display:flex;align-items:center;gap:7px;cursor:pointer;">
            <input type="color" class="fnw-ap-bgpicker" style="width:24px;height:22px;padding:0;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;" />
            <span>Fundo livre</span>
          </label>
          <button type="button" class="fnw-ap-reset">Padrão</button>
        </div>
      </div>
    `;
    host.appendChild(wrap);

    const trigger = wrap.querySelector(".fnw-ap-trigger");
    const menu = wrap.querySelector(".fnw-ap-menu");
    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      menu.classList.toggle("open");
    });
    document.addEventListener("click", (e) => {
      if (!wrap.contains(e.target)) menu.classList.remove("open");
    });

    wrap.querySelectorAll(".fnw-ap-tbtn").forEach(btn => {
      btn.addEventListener("click", () => {
        const st = loadState();
        st.theme = btn.dataset.theme;
        st.customBg = "";
        saveState(st);
        applyTheme(st);
      });
    });
    wrap.querySelectorAll(".fnw-ap-dot").forEach(dot => {
      dot.addEventListener("click", () => {
        const st = loadState();
        st.accent = dot.dataset.color;
        saveState(st);
        applyTheme(st);
      });
    });
    wrap.querySelector(".fnw-ap-acpicker").addEventListener("input", (e) => {
      const st = loadState();
      st.accent = e.target.value;
      saveState(st);
      applyTheme(st);
    });
    wrap.querySelector(".fnw-ap-bgpicker").addEventListener("input", (e) => {
      const st = loadState();
      st.customBg = e.target.value;
      saveState(st);
      applyTheme(st);
    });
    wrap.querySelector(".fnw-ap-reset").addEventListener("click", () => {
      const st = { theme: "fnw", accent: "", customBg: "" };
      saveState(st);
      applyTheme(st);
    });

    applyTheme(loadState());
  }

  window.addEventListener("storage", (e) => {
    if (e.key === STORE_KEY) applyTheme(loadState());
  });

  window.FNWThemeKit = { mount, apply: () => applyTheme(loadState()) };
})();
