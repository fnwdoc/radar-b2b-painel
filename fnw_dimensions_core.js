/* FNW Dimensions OS — Core SDK
 * Conecta qualquer Dimensão (Portal Multi-Foco ou Standalone em dimensions/<slug>.html)
 * à Matriz FNW (Licenciamento em Nuvem, FNWThemeKit, FNWIAKit, WhatsApp, Cobrança & Pix).
 */
(function () {
  const DIMENSIONS_OS_VERSION = "2.0";
  const LICENSE_API = "https://script.google.com/macros/s/AKfycby2_Ac3uSksuJCybRcX1djvKyD2c86oX44hwrG2kNYdYNcP5giT-grBu5u8tvpz6_nU/exec";
  const CRED_STORAGE_KEY = "fnw_radar_b2b_license_cred_v1";
  const ADMIN_CRED_STORAGE_KEY = "fnw_cockpit_admin_cred_v1";
  const ACTIVE_DIM_KEY = "fnw_dimensions_active_slug_v1";
  const FNW_LOGO_URL = "https://d1yei2z3i6k35z.cloudfront.net/3119789/69971d1031628_FNWNEWLogo_26.png";

  let _registryCache = null;
  let _activeLicense = null;
  let _activeSlug = "vendas";
  let _memCreds = null;
  const _memStore = {};
  const _isEmbedded = (() => {
    try { return window.parent && window.parent !== window; } catch { return true; }
  })();

  function _postToHost(payload) {
    if (!_isEmbedded) return false;
    try {
      window.parent.postMessage(payload, "*");
      return true;
    } catch { return false; }
  }

  function withCredsUrl(rawUrl) {
    const s = String(rawUrl || "").trim();
    if (!s || /^javascript:|^mailto:|^tel:|^blob:|^data:/i.test(s)) return s;
    const creds = (_activeLicense && _activeLicense.key && _activeLicense.email)
      ? { key: _activeLicense.key, email: _activeLicense.email }
      : getSavedCreds();
    if (!creds || !creds.key || !creds.email) return s;
    try {
      const u = new URL(s, window.location.href);
      if (u.origin !== window.location.origin) return s;
      if (!u.searchParams.get("email")) u.searchParams.set("email", creds.email);
      if (!u.searchParams.get("key")) u.searchParams.set("key", creds.key);
      return u.toString();
    } catch { return s; }
  }

  // Sandbox-safe non-blocking themed modals (works inside Antigravity iframes where prompt/confirm are blocked)
  function _ensureDialogStyles() {
    if (document.getElementById("fnwDimDialogStyle")) return;
    const st = document.createElement("style");
    st.id = "fnwDimDialogStyle";
    st.textContent = `
      .fnw-dlg-bg{position:fixed;inset:0;z-index:999998;background:rgba(2,6,23,.72);display:flex;align-items:center;justify-content:center;padding:16px;}
      .fnw-dlg-box{width:100%;max-width:420px;background:var(--fnw-card,#0f172a);color:var(--fnw-text,#f8fafc);border:1px solid var(--fnw-border,#334155);border-radius:12px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,.5);font-family:inherit;}
      .fnw-dlg-msg{font-size:13px;font-weight:700;margin:0 0 10px;line-height:1.45;}
      .fnw-dlg-inp{width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid var(--fnw-input-border,#475569);background:var(--fnw-input-bg,#070e1d);color:var(--fnw-input-text,#f8fafc);font-size:13px;outline:none;margin-bottom:12px;}
      .fnw-dlg-inp:focus{border-color:var(--fnw-accent,#0ea5e9);}
      .fnw-dlg-acts{display:flex;justify-content:flex-end;gap:8px;}
      .fnw-dlg-btn{padding:7px 13px;border-radius:8px;font-size:12px;font-weight:700;cursor:pointer;border:1px solid var(--fnw-border,#334155);background:var(--fnw-card2,#1e293b);color:var(--fnw-text,#f8fafc);}
      .fnw-dlg-btn.pri{background:var(--fnw-accent,#0ea5e9);border-color:var(--fnw-accent,#0ea5e9);color:var(--fnw-accent-fg,#fff);}
    `;
    document.head.appendChild(st);
  }

  function uiPrompt(message, defaultVal = "") {
    return new Promise((resolve) => {
      _ensureDialogStyles();
      const bg = document.createElement("div");
      bg.className = "fnw-dlg-bg";
      bg.innerHTML = `
        <div class="fnw-dlg-box">
          <div class="fnw-dlg-msg"></div>
          <input type="text" class="fnw-dlg-inp" />
          <div class="fnw-dlg-acts">
            <button type="button" class="fnw-dlg-btn" data-act="cancel">Cancelar</button>
            <button type="button" class="fnw-dlg-btn pri" data-act="ok">Confirmar</button>
          </div>
        </div>
      `;
      bg.querySelector(".fnw-dlg-msg").textContent = String(message || "");
      const inp = bg.querySelector(".fnw-dlg-inp");
      inp.value = String(defaultVal ?? "");
      const done = (val) => { bg.remove(); resolve(val); };
      bg.querySelector("[data-act='cancel']").addEventListener("click", () => done(null));
      bg.querySelector("[data-act='ok']").addEventListener("click", () => done(inp.value));
      bg.addEventListener("click", (e) => { if (e.target === bg) done(null); });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); done(inp.value); }
        if (e.key === "Escape") { e.preventDefault(); done(null); }
      });
      document.body.appendChild(bg);
      setTimeout(() => { inp.focus(); inp.select(); }, 20);
    });
  }

  function uiConfirm(message) {
    return new Promise((resolve) => {
      _ensureDialogStyles();
      const bg = document.createElement("div");
      bg.className = "fnw-dlg-bg";
      bg.innerHTML = `
        <div class="fnw-dlg-box">
          <div class="fnw-dlg-msg"></div>
          <div class="fnw-dlg-acts">
            <button type="button" class="fnw-dlg-btn" data-act="cancel">Cancelar</button>
            <button type="button" class="fnw-dlg-btn pri" data-act="ok">Confirmar</button>
          </div>
        </div>
      `;
      bg.querySelector(".fnw-dlg-msg").textContent = String(message || "");
      const done = (val) => { bg.remove(); resolve(val); };
      bg.querySelector("[data-act='cancel']").addEventListener("click", () => done(false));
      bg.querySelector("[data-act='ok']").addEventListener("click", () => done(true));
      bg.addEventListener("click", (e) => { if (e.target === bg) done(false); });
      document.body.appendChild(bg);
      setTimeout(() => bg.querySelector("[data-act='ok']")?.focus(), 20);
    });
  }

  function openExternal(url) {
    const clean = String(url || "").trim();
    if (!clean) return;
    if (_isEmbedded) {
      _postToHost({ type: "fnw-open-external", url: clean });
      return;
    }
    const w = window.open(clean, "_blank", "noopener,noreferrer");
    if (!w) _postToHost({ type: "fnw-open-external", url: clean });
  }

  function openLocal(uri) {
    const clean = String(uri || "").trim();
    if (!clean) return;
    if (_isEmbedded) {
      _postToHost({ type: "fnw-open-local", uri: clean });
      return;
    }
    const a = document.createElement("a");
    a.href = clean;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 200);
  }

  function downloadTextFile(filename, content, mimeType) {
    const safeName = String(filename || "export.json").replace(/[^a-zA-Z0-9._-]/g, "_");
    const text = String(content ?? "");
    if (_isEmbedded) {
      _postToHost({ type: "fnw-save-file", filename: safeName, content: text });
      showRecallToast(`💾 Salvando "${safeName}" na pasta Downloads...`);
      return;
    }
    const blob = new Blob([text], { type: mimeType || "application/json;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = safeName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 400);
  }

  // Embedded Antigravity iframe compatibility bridge (alert -> toast, blocked window.open -> postMessage, disk storage hydration)
  if (_isEmbedded) {
    try {
      window.alert = (msg) => showRecallToast(String(msg || ""));
    } catch {}
    try {
      const _origOpen = window.open.bind(window);
      window.open = function (url, target, features) {
        const clean = String(url || "").trim();
        if (clean && /^fnwlaunch:\/\//i.test(clean)) {
          _postToHost({ type: "fnw-open-local", uri: clean });
          return null;
        }
        try {
          const w = _origOpen(url, target, features);
          if (w) return w;
        } catch {}
        if (clean && /^https?:\/\//i.test(clean)) {
          _postToHost({ type: "fnw-open-external", url: clean });
        }
        return null;
      };
    } catch {}
    window.addEventListener("message", (ev) => {
      if (!ev.data) return;
      if (ev.data.type === "fnw-save-file-result") {
        if (ev.data.ok) {
          showRecallToast(`✅ Salvo em Downloads: ${ev.data.filename || ""}`);
        } else {
          showRecallToast(`⚠️ Erro ao exportar: ${ev.data.error || "falha ao gravar arquivo."}`);
        }
        return;
      }
      if (ev.data.type !== "fnw-dim-storage-hydrate" || !ev.data.items) return;
      const items = ev.data.items;
      Object.keys(items).forEach((k) => {
        _memStore[k] = items[k];
        try { localStorage.setItem(k, items[k]); } catch {}
      });
    });
    _postToHost({ type: "fnw-dim-ready", pathname: window.location.pathname });
  }

  function isInSubdir() {
    return /\/dimensions\//i.test(window.location.pathname || "");
  }
  function rootPrefix() {
    return isInSubdir() ? "../" : "";
  }
  function resolveUrl(relPath) {
    if (!relPath) return rootPrefix() + "index.html";
    if (/^https?:\/\//i.test(relPath)) return relPath;
    const clean = relPath.replace(/^\.?\//, "");
    if (isInSubdir() && clean.startsWith("dimensions/")) {
      return clean.replace(/^dimensions\//, "");
    }
    return rootPrefix() + clean;
  }

  function getSavedCreds(slugOverride) {
    const slug = String(slugOverride || _activeSlug || "").toLowerCase();
    const p = new URLSearchParams(window.location.search);
    const qKey = (p.get("key") || "").trim();
    const qEmail = (p.get("email") || "").trim();
    if (qKey && qEmail) {
      _memCreds = { key: qKey, email: qEmail };
      return _memCreds;
    }
    if (slug === "cockpit-admin") {
      try {
        const adm = JSON.parse(localStorage.getItem(ADMIN_CRED_STORAGE_KEY) || "null");
        if (adm && adm.key && adm.email) {
          return { key: String(adm.key).trim(), email: String(adm.email).trim() };
        }
      } catch {}
    }
    try {
      const saved = JSON.parse(localStorage.getItem(CRED_STORAGE_KEY) || "null");
      if (saved && saved.key && saved.email) {
        return { key: String(saved.key).trim(), email: String(saved.email).trim() };
      }
    } catch {}
    if (_memCreds && _memCreds.key && _memCreds.email) return _memCreds;
    return null;
  }

  function saveCreds(key, email, slugOverride) {
    const slug = String(slugOverride || _activeSlug || "").toLowerCase();
    const cleanKey = String(key || "").trim();
    const cleanEmail = String(email || "").trim();
    if (cleanKey && cleanEmail) _memCreds = { key: cleanKey, email: cleanEmail };
    const payload = JSON.stringify({ key: cleanKey, email: cleanEmail });
    try {
      if (slug === "cockpit-admin") {
        localStorage.setItem(ADMIN_CRED_STORAGE_KEY, payload);
        if (!localStorage.getItem(CRED_STORAGE_KEY)) {
          localStorage.setItem(CRED_STORAGE_KEY, payload);
        }
      } else {
        localStorage.setItem(CRED_STORAGE_KEY, payload);
      }
    } catch {}
  }

  function extractAddonList(lic) {
    if (!lic) return [];
    const toArr = (v) => Array.isArray(v) ? v : String(v || "").split(",");
    const raw = []
      .concat(toArr(lic.addons))
      .concat(toArr(lic.addons_free))
      .concat(toArr(lic.addons_paid));
    return raw.map(s => String(s || "").trim().toLowerCase()).filter(Boolean);
  }

  function hasAddon(lic, slug) {
    const list = extractAddonList(lic);
    const s = String(slug || "").trim().toLowerCase();
    if (!s) return true;
    if (list.includes("whitelabel") || list.includes("whitelabel-enterprise") || list.includes("all") || list.includes("*")) return true;
    return list.includes(s);
  }

  function isMasterAccount(lic) {
    try {
      const creds = getSavedCreds() || { key: "", email: "" };
      if (/freenat\.doc@gmail\.com/i.test(creds.email || "") || /^FNW-CRM-01310$/i.test(creds.key || "")) return true;
      if (lic && (/freenat\.doc@gmail\.com/i.test(lic.email || "") || /^FNW-CRM-01310$/i.test(lic.key || lic.chave || ""))) return true;
    } catch {}
    return false;
  }

  function isAdminAccount(lic) {
    try {
      if (isMasterAccount(lic)) return true;
      if (!lic) return false;
      if (lic.is_admin === true) return true;
      if (String(lic.operador_perfil || lic.perfil || "").trim().toLowerCase() === "admin") return true;
    } catch {}
    return false;
  }

  function hasDimensionAccess(lic, dimSlug, requiredAddon) {
    const s = String(dimSlug || "").trim().toLowerCase();
    if (!s || s === "vendas" || s === "fnw-vendas") return true;
    if (!lic) return false;
    // Cockpit Operacional é ESTRITAMENTE exclusivo para contas com perfil ADMIN (aba Operadores ou Master FNW)
    if (s === "cockpit-admin") {
      return isAdminAccount(lic);
    }
    if (isMasterAccount(lic) || isAdminAccount(lic)) return true;
    const list = extractAddonList(lic);
    if (list.includes("whitelabel") || list.includes("whitelabel-enterprise") || list.includes("all") || list.includes("*")) return true;
    if (requiredAddon && list.includes(String(requiredAddon).toLowerCase())) return true;
    if (list.includes("dim:" + s) || list.includes(s) || list.includes("dimensions")) return true;
    return false;
  }

  async function validateLicense(key, email, customApiUrl) {
    const api = customApiUrl || LICENSE_API;
    const url = `${api}?key=${encodeURIComponent(key)}&email=${encodeURIComponent(email)}`;
    const res = await fetch(url, { method: "GET" });
    const data = await res.json();
    const isOk = Boolean(data && (data.valid === true || data.ok === true));
    if (!isOk) {
      throw new Error((data && (data.error || data.message)) || "Licença inválida ou inativa.");
    }
    const lic = Object.assign({}, data.licenca || data.license || data);
    lic.key = lic.key || lic.chave || key;
    lic.email = lic.email || email;
    lic.cliente = lic.cliente || data.cliente || "Licenciado";
    lic.addons = Array.isArray(lic.addons) ? lic.addons : (Array.isArray(data.addons) ? data.addons : []);
    lic.addons_free = Array.isArray(lic.addons_free) ? lic.addons_free : (Array.isArray(data.addons_free) ? data.addons_free : []);
    lic.addons_paid = Array.isArray(lic.addons_paid) ? lic.addons_paid : (Array.isArray(data.addons_paid) ? data.addons_paid : []);
    lic.operador_perfil = String(data.operador_perfil || lic.operador_perfil || "").trim().toLowerCase();
    lic.is_admin = Boolean(data.is_admin === true || lic.is_admin === true || lic.operador_perfil === "admin");
    _activeLicense = lic;
    return lic;
  }

  async function loadRegistry(force) {
    if (_registryCache && !force) return _registryCache;
    try {
      const url = resolveUrl("dimensions/registry.json") + "?v=" + Date.now();
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        if (json && Array.isArray(json.dimensions)) {
          _registryCache = json;
          return _registryCache;
        }
      }
    } catch {}
    _registryCache = {
      version: "1.0.0",
      dimensions: [
        { slug: "vendas", name: "Vendas (Radar B2B)", icon: "🎯", mode: "portal", status: "active", addon: "", url: "index.html", desc: "Captação, Qualificação, Abordagem, Proposta e CRM B2B." },
        { slug: "gestao", name: "Gestão & BI", icon: "📊", mode: "portal", status: "active", addon: "assistente-executivo", url: "assistente_executivo.html", desc: "Briefing Matinal IA, KPIs CAC/LTV e Chief of Staff." }
      ]
    };
    return _registryCache;
  }

  function storageNamespace(slug, key) {
    const licKey = (_activeLicense && (_activeLicense.key || _activeLicense.chave) || "anon").toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const dim = String(slug || _activeSlug || "core").toLowerCase().replace(/[^a-z0-9_-]/g, "");
    return `fnw_dim_${dim}_${licKey}_${key}`;
  }

  function saveLocal(slug, key, value) {
    const ns = storageNamespace(slug, key);
    const raw = JSON.stringify(value);
    _memStore[ns] = raw;
    try { localStorage.setItem(ns, raw); } catch {}
    _postToHost({ type: "fnw-dim-storage-set", key: ns, value: raw });
  }

  function loadLocal(slug, key, fallback) {
    const ns = storageNamespace(slug, key);
    try {
      const raw = localStorage.getItem(ns);
      if (raw !== null && raw !== undefined) return JSON.parse(raw);
    } catch {}
    if (_memStore[ns] !== undefined) {
      try { return JSON.parse(_memStore[ns]); } catch {}
    }
    return fallback;
  }

  async function callIA(prompt, opts) {
    if (window.FNWIAKit && typeof window.FNWIAKit.call === "function") {
      return await window.FNWIAKit.call(prompt, opts || {});
    }
    throw new Error("FNWIAKit não carregado nesta página. Inclua fnw_theme_kit.js.");
  }

  function openWhatsApp(numero, mensagem) {
    const wRaw = String(numero || "").replace(/\D/g, "");
    const w = wRaw ? (wRaw.startsWith("55") || wRaw.length > 11 ? wRaw : "55" + wRaw) : "";
    const url = w
      ? `https://api.whatsapp.com/send?phone=${w}&text=${encodeURIComponent(mensagem || "")}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(mensagem || "")}`;
    const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") || window.innerWidth <= 820;
    if (isMobile) {
      window.location.href = url;
      return;
    }
    const winW = 420;
    const availH = window.screen.availHeight || 800;
    const availW = window.screen.availWidth || 1366;
    const winH = Math.min(680, Math.max(500, Math.floor(availH * 0.82)));
    const win = window.open(url, "fnw_dim_whats", `popup=yes,width=${winW},height=${winH},left=${Math.max(0, availW - winW - 16)},top=${Math.max(24, Math.floor((availH - winH) / 2))},resizable=yes,scrollbars=yes`);
    if (!win) window.open(url, "_blank");
  }

  function openPix(params) {
    const p = new URLSearchParams(Object.assign({}, params || {}, { v: String(Date.now()) }));
    const url = resolveUrl("cobranca_fnw.html") + "?" + p.toString();
    window.open(url, "fnwCobrancaPix", "width=1240,height=820,resizable=yes,scrollbars=yes");
  }

  function injectSwitcherStyles() {
    if (document.getElementById("fnw-dim-styles")) return;
    const st = document.createElement("style");
    st.id = "fnw-dim-styles";
    st.textContent = `
      .fnw-dim-wrap { position: relative; display: inline-flex; align-items: center; }
      .fnw-dim-btn {
        display: inline-flex; align-items: center; gap: 6px; padding: 6px 11px; border-radius: 999px;
        border: 1px solid var(--fnw-accent, #0ea5e9); background: var(--fnw-card2, #0f172a);
        color: var(--fnw-text, #f8fafc); font-size: 12px; font-weight: 700; cursor: pointer;
        font-family: inherit; white-space: nowrap; transition: filter .15s ease;
      }
      .fnw-dim-btn:hover { filter: brightness(1.12); }
      .fnw-dim-menu {
        display: none; position: absolute; top: calc(100% + 6px); left: 0; min-width: 280px; z-index: 9999;
        background: var(--fnw-card, #111827); border: 1px solid var(--fnw-border, #334155);
        border-radius: 12px; padding: 8px; box-shadow: 0 18px 40px rgba(0,0,0,.45);
      }
      .fnw-dim-menu.open { display: block; }
      .fnw-dim-menu-hdr {
        font-size: 10.5px; text-transform: uppercase; letter-spacing: .05em; font-weight: 800;
        color: var(--fnw-muted, #94a3b8); padding: 4px 8px 6px; border-bottom: 1px solid var(--fnw-border, #334155);
        margin-bottom: 6px;
      }
      .fnw-dim-item {
        display: flex; align-items: flex-start; justify-content: space-between; gap: 8px;
        width: 100%; text-align: left; padding: 8px 9px; border-radius: 8px; border: 1px solid transparent;
        background: transparent; color: var(--fnw-text, #f8fafc); cursor: pointer; font-family: inherit;
      }
      .fnw-dim-item:hover { background: var(--fnw-card2, #0f172a); border-color: var(--fnw-border, #334155); }
      .fnw-dim-item.active { border-color: var(--fnw-accent, #0ea5e9); background: rgba(14,165,233,.12); }
      .fnw-dim-item.locked { opacity: .68; }
      .fnw-dim-item-title { font-size: 12.5px; font-weight: 700; display: block; }
      .fnw-dim-item-desc { font-size: 11px; color: var(--fnw-muted, #94a3b8); display: block; margin-top: 2px; line-height: 1.3; }
      .fnw-dim-badge {
        font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 999px; white-space: nowrap;
        border: 1px solid var(--fnw-border, #334155); color: var(--fnw-muted, #94a3b8);
      }
      .fnw-dim-badge.ok { border-color: #10b981; color: #10b981; }
      .fnw-dim-gate-backdrop {
        position: fixed; inset: 0; z-index: 99999; display: flex; align-items: center; justify-content: center;
        background: rgba(5, 7, 13, .84); backdrop-filter: blur(6px); padding: 16px;
      }
      .fnw-dim-gate-card {
        width: 100%; max-width: 440px; border-radius: 16px; padding: 22px;
        background: var(--fnw-card, #111827); border: 1px solid var(--fnw-border, #334155);
        color: var(--fnw-text, #f8fafc); box-shadow: 0 24px 60px rgba(0,0,0,.55);
      }
      .fnw-dim-gate-card input {
        width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 8px; margin-top: 4px; margin-bottom: 10px;
        background: var(--fnw-input-bg, #070e1d); color: var(--fnw-input-text, #f8fafc);
        border: 1px solid var(--fnw-input-border, #3b4f6e); font-size: 13px;
      }
      .fnw-dim-gate-card button {
        width: 100%; padding: 10px 14px; border-radius: 9px; border: none; font-weight: 700; cursor: pointer;
        background: var(--fnw-accent, #0ea5e9); color: #fff; font-size: 13.5px;
      }
    `;
    document.head.appendChild(st);
  }

  async function mountPortalSwitcher(mountSelector, opts) {
    injectSwitcherStyles();
    const host = typeof mountSelector === "string" ? document.querySelector(mountSelector) : mountSelector;
    if (!host) return;
    const cfg = opts || {};
    const currentSlug = cfg.currentSlug || _activeSlug || "vendas";
    const lic = cfg.license || _activeLicense;
    const reg = await loadRegistry();

    const SHOW_OPT_KEY = "fnw_dim_show_optionals_v1";
    const isShowOptionals = () => {
      try { return localStorage.getItem(SHOW_OPT_KEY) === "1"; } catch { return false; }
    };

    const allList = (reg.dimensions || []).filter(d => d.status !== "hidden");
    const activeObj = allList.find(d => d.slug === currentSlug) || allList[0] || { icon: "🌀", name: "Dimensions" };

    host.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "fnw-dim-wrap";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fnw-dim-btn";
    btn.innerHTML = `<span>🌀</span><span>${activeObj.icon || ""} ${activeObj.name}</span><span style="opacity:.7">▾</span>`;

    const menu = document.createElement("div");
    menu.className = "fnw-dim-menu";

    const renderMenuItems = () => {
      const showOpt = isShowOptionals();
      menu.innerHTML = `<div class="fnw-dim-menu-hdr" style="display:flex;justify-content:space-between;align-items:center;"><span>🌀 DIMENSIONS OS — Trocar Dimensão</span><span style="font-size:10px;opacity:.75;padding:1px 6px;border-radius:99px;border:1px solid var(--fnw-border,#334155);">v${DIMENSIONS_OS_VERSION}</span></div>`;

      // Separa dimensões liberadas na chave vs opcionais universais (nunca expõe dimensões "exclusive" de outros clientes!)
      const unlockedList = [];
      const optionalPublicList = [];
      allList.forEach(d => {
        const unlocked = d.status === "active" && ((d.slug === "vendas" || d.slug === "fnw-vendas") ? true : (lic ? hasDimensionAccess(lic, d.slug, d.addon) : false));
        const isActive = d.slug === currentSlug;
        if (unlocked || isActive) {
          unlockedList.push({ d, unlocked, isActive });
        } else if (d.visibility !== "exclusive") {
          optionalPublicList.push({ d, unlocked: false, isActive: false });
        }
      });

      const visibleEntries = showOpt ? unlockedList.concat(optionalPublicList) : unlockedList;

      visibleEntries.forEach(({ d, unlocked, isActive }) => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "fnw-dim-item" + (isActive ? " active" : "") + (!unlocked ? " locked" : "");
        const badgeTxt = isActive ? "Ativa" : (d.status === "blueprint" ? "Em breve" : (unlocked ? "Abrir" : "🔒 Opcional"));
        item.innerHTML = `
          <span>
            <span class="fnw-dim-item-title">${d.icon || "🌀"} ${d.name}</span>
            <span class="fnw-dim-item-desc">${d.desc || ""}</span>
          </span>
          <span class="fnw-dim-badge ${isActive || unlocked ? "ok" : ""}">${badgeTxt}</span>
        `;
        item.addEventListener("click", () => {
          menu.classList.remove("open");
          if (isActive) return;
          if (d.status === "blueprint") {
            if (typeof cfg.onLocked === "function") cfg.onLocked(d);
            else alert(`A Dimensão "${d.name}" está em preparação no Dimensions OS. Em breve disponível para ativação!`);
            return;
          }
          if (!unlocked) {
            if (typeof cfg.onLocked === "function") cfg.onLocked(d);
            else alert(`🔒 A Dimensão "${d.name}" é opcional e ainda não está ativa na sua chave. Solicite liberação pelo Compositor de Oferta / equipe FNW.`);
            return;
          }
          try { localStorage.setItem(ACTIVE_DIM_KEY, d.slug); } catch {}
          if (typeof cfg.onSwitch === "function") {
            cfg.onSwitch(d);
            return;
          }
          const target = resolveUrl(d.url);
          try { sessionStorage.setItem("fnw_dim_os_last_slug", d.slug); } catch {}
          playDimensionPortalIntro(d.slug, reg, "switch", `${d.icon || "🌀"} ${d.name}`, 1000, () => {
            window.location.href = target;
          });
        });
        menu.appendChild(item);
      });

      if (optionalPublicList.length > 0) {
        const foot = document.createElement("label");
        foot.style.cssText = "display:flex;align-items:center;gap:6px;padding:7px 9px 4px;margin-top:4px;border-top:1px dashed var(--fnw-border,#334155);font-size:11px;color:var(--fnw-muted,#94a3b8);cursor:pointer;user-select:none;";
        foot.innerHTML = `<input type="checkbox" ${showOpt ? "checked" : ""} style="width:auto;margin:0;" /> <span>Mostrar opcionais da Suíte (${optionalPublicList.length})</span>`;
        foot.addEventListener("click", (ev) => ev.stopPropagation());
        foot.querySelector("input").addEventListener("change", (ev) => {
          try { localStorage.setItem(SHOW_OPT_KEY, ev.target.checked ? "1" : "0"); } catch {}
          renderMenuItems();
        });
        menu.appendChild(foot);
      }

      // Barra exclusiva de Governança (SOMENTE contas ADMIN — invisível para demais perfis)
      const isGov = isAdminAccount(lic);
      if (isGov) {
        const govBox = document.createElement("div");
        govBox.style.cssText = "margin-top:6px;padding:7px 8px;border-top:1px solid var(--fnw-border,#334155);border-radius:8px;background:var(--fnw-card2,#0f172a);";
        govBox.innerHTML = `
          <div style="font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:var(--fnw-accent,#0ea5e9);margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;">
            <span>🧭 Governança (Admin)</span>
            <span style="opacity:.7;font-weight:700;">Alt+C</span>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="fnw-gov-cockpit-btn" style="flex:1;padding:6px 8px;border-radius:7px;border:1px solid var(--fnw-accent,#0ea5e9);background:var(--fnw-accent,#0ea5e9);color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">🎛️ Cockpit</button>
            <button type="button" class="fnw-gov-licgen-btn" style="flex:1;padding:6px 8px;border-radius:7px;border:1px solid var(--fnw-border,#334155);background:var(--fnw-in-bg,#0b1120);color:var(--fnw-in-text,#f8fafc);font-size:11.5px;font-weight:800;cursor:pointer;">➕ LicGen</button>
          </div>
        `;
        govBox.querySelector(".fnw-gov-cockpit-btn").addEventListener("click", (ev) => {
          ev.stopPropagation();
          menu.classList.remove("open");
          if (currentSlug === "cockpit-admin") return;
          openCockpitWithPortal(reg);
        });
        govBox.querySelector(".fnw-gov-licgen-btn").addEventListener("click", (ev) => {
          ev.stopPropagation();
          menu.classList.remove("open");
          window.open(resolveUrl("gerador_licencas_fnw.html"), "_blank");
        });
        menu.appendChild(govBox);
      }

      // Botão universal para voltar à Landing Page oficial (LP) em 1 clique
      const lpUrlRel = currentSlug === "mms-integra" ? "lp_saude_integrativa.html" : "demo_lp_v2.html";
      const lpBtn = document.createElement("button");
      lpBtn.type = "button";
      lpBtn.className = "fnw-dim-item";
      lpBtn.style.cssText = "margin-top:4px;border-top:1px solid var(--fnw-border,#334155);padding-top:8px;";
      lpBtn.innerHTML = `
        <span>
          <span class="fnw-dim-item-title">🌐 Página Inicial (LP)</span>
          <span class="fnw-dim-item-desc">${currentSlug === "mms-integra" ? "Landing Page Saúde Integrativa" : "Landing Page Dimensions OS"}</span>
        </span>
        <span class="fnw-dim-badge">LP</span>
      `;
      lpBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        menu.classList.remove("open");
        const dest = resolveUrl(lpUrlRel);
        playDimensionPortalIntro("lp-home", reg, "switch", "🌐 Página Inicial (LP)", 1000, () => {
          window.location.href = dest;
        });
      });
      menu.appendChild(lpBtn);

      // Botão universal em todas as Dimensões para trocar de Licença / Conta em 1 clique
      const switchLicBtn = document.createElement("button");
      switchLicBtn.type = "button";
      switchLicBtn.className = "fnw-dim-item";
      switchLicBtn.style.cssText = "margin-top:4px;border-top:1px solid var(--fnw-border,#334155);padding-top:8px;";
      const curClient = (lic && lic.cliente) ? lic.cliente : "Sem conta";
      switchLicBtn.innerHTML = `
        <span>
          <span class="fnw-dim-item-title">🔑 Trocar Licença / Conta</span>
          <span class="fnw-dim-item-desc">Ativa: ${curClient}</span>
        </span>
        <span class="fnw-dim-badge">Trocar</span>
      `;
      switchLicBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        menu.classList.remove("open");
        showLicenseGate({
          slug: currentSlug,
          showDimensionHub: true,
          reason: ""
        }).then(() => {
          window.location.reload();
        });
      });
      menu.appendChild(switchLicBtn);
    };

    renderMenuItems();

    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      menu.classList.toggle("open");
    });
    document.addEventListener("click", () => menu.classList.remove("open"));

    wrap.appendChild(btn);
    wrap.appendChild(menu);
    host.appendChild(wrap);
  }

  function showLicenseGate(opts) {
    injectSwitcherStyles();
    return new Promise((resolve) => {
      const old = document.getElementById("fnwDimGateBackdrop");
      if (old) old.remove();
      const backdrop = document.createElement("div");
      backdrop.id = "fnwDimGateBackdrop";
      backdrop.className = "fnw-dim-gate-backdrop";
      const saved = getSavedCreds() || { key: "", email: "" };
      backdrop.innerHTML = `
        <div class="fnw-dim-gate-card" id="fnwDimGateCard">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;">
            <img src="${FNW_LOGO_URL}" alt="FNW" style="height:32px;object-fit:contain;border-radius:6px;background:#fff;padding:2px;" />
            <div>
              <div style="font-size:16px;font-weight:900;line-height:1.15;">Dimensions OS</div>
              <div style="font-size:11.5px;color:var(--fnw-muted,#94a3b8);font-weight:600;">Acesso Licenciado • v${DIMENSIONS_OS_VERSION}</div>
            </div>
          </div>
          ${opts.reason ? `<div style="padding:8px 10px;border-radius:8px;background:rgba(245,158,11,.12);border:1px solid #f59e0b;font-size:12px;margin-bottom:12px;">${opts.reason}</div>` : ""}
          <div id="fnwDimGateFormStep">
            <div id="fnwDimAdminQuickBar" style="display:none;margin-bottom:12px;padding:9px 10px;border-radius:9px;border:1px dashed var(--fnw-accent,#0ea5e9);background:var(--fnw-card2,#0f172a);">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:6px;flex-wrap:wrap;">
                <span style="font-size:11px;font-weight:800;color:var(--fnw-accent,#0ea5e9);">🧭 Governança (Admin / Franqueado)</span>
                <div style="display:flex;gap:5px;">
                  <button type="button" id="fnwDimAdminCockpitBtn" style="width:auto;padding:4px 8px;font-size:11px;border-radius:7px;background:var(--fnw-accent,#0ea5e9);color:#fff;border:1px solid var(--fnw-accent,#0ea5e9);">🎛️ Cockpit</button>
                  <button type="button" id="fnwDimAdminNewBtn" style="width:auto;padding:4px 8px;font-size:11px;border-radius:7px;background:var(--fnw-card,#111827);color:var(--fnw-text,#f8fafc);border:1px solid var(--fnw-border,#334155);">➕ LicGen</button>
                </div>
              </div>
              <div style="display:flex;gap:6px;align-items:center;">
                <select id="fnwDimAdminSelect" style="flex:1;padding:6px 8px;border-radius:7px;font-size:11.5px;background:var(--fnw-input-bg,#070e1d);color:var(--fnw-input-text,#f8fafc);border:1px solid var(--fnw-input-border,#3b4f6e);">
                  <option value="">🔍 Clique em Buscar para listar licenças da planilha...</option>
                </select>
                <button type="button" id="fnwDimAdminFetchBtn" style="width:auto;padding:6px 10px;font-size:11.5px;border-radius:7px;white-space:nowrap;">🔍 Buscar</button>
              </div>
            </div>
            <label style="font-size:12px;font-weight:700;">E-mail da Licença</label>
            <input id="fnwDimEmail" type="email" value="${saved.email}" placeholder="seu@email.com" />
            <label style="font-size:12px;font-weight:700;">Chave de Licença</label>
            <div style="position:relative;display:flex;align-items:center;">
              <input id="fnwDimKey" type="password" value="${saved.key}" placeholder="FNW-XXXX-XXXX" autocomplete="off" style="padding-right:38px;" />
              <button type="button" id="fnwDimKeyEye" title="Mostrar / ocultar chave" style="position:absolute;right:6px;top:6px;width:auto;margin:0;padding:4px 7px;background:transparent;border:none;color:var(--fnw-muted,#64748b);font-size:14px;cursor:pointer;line-height:1;">👁️</button>
            </div>
            <div id="fnwDimGateErr" style="font-size:12px;color:#f87171;min-height:16px;margin-bottom:8px;"></div>
            <button id="fnwDimGateBtn" type="button">Entrar no Portal</button>
            <div style="margin-top:12px;text-align:center;">
              <a href="#" id="fnwDimBackLink" style="font-size:12px;color:var(--fnw-accent,#0ea5e9);text-decoration:none;font-weight:700;">← Voltar para a página anterior</a>
            </div>
          </div>
          <div id="fnwDimGateHubStep" style="display:none;"></div>
        </div>
      `;
      document.body.appendChild(backdrop);

      const goBackWithPortal = (ev) => {
        ev.preventDefault();
        backdrop.remove();
        const dest = (document.referrer && document.referrer !== window.location.href) ? null : resolveUrl("demo_lp_v2.html");
        playDimensionPortalIntro("lp-demo", null, "switch", "↩️ Retornando...", 1000, () => {
          if (dest) window.location.href = dest;
          else window.history.back();
        });
      };
      const backLink = backdrop.querySelector("#fnwDimBackLink");
      if (backLink) backLink.addEventListener("click", goBackWithPortal);
      const eyeBtn = backdrop.querySelector("#fnwDimKeyEye");
      if (eyeBtn) {
        eyeBtn.addEventListener("click", () => {
          const inp = backdrop.querySelector("#fnwDimKey");
          if (!inp) return;
          const show = inp.type === "password";
          inp.type = show ? "text" : "password";
          eyeBtn.textContent = show ? "🙈" : "👁️";
        });
      }

      // Barra exclusiva do Admin (invisível para contas sem perfil ADMIN)
      try {
        let opToken = (localStorage.getItem("fnw_wormhole_operator_token") || "").trim();
        const isMasterAcc = isMasterAccount(_activeLicense) || /freenat\.doc@gmail\.com/i.test(saved.email || "") || /^FNW-CRM-01310$/i.test(saved.key || "");
        const isAdmAcc = isAdminAccount(_activeLicense) || isMasterAcc;
        const admBar = backdrop.querySelector("#fnwDimAdminQuickBar");
        if (isAdmAcc && admBar) {
          admBar.style.display = "block";
          const sel = backdrop.querySelector("#fnwDimAdminSelect");
          const btnFetch = backdrop.querySelector("#fnwDimAdminFetchBtn");
          const btnNew = backdrop.querySelector("#fnwDimAdminNewBtn");
          const btnCockpit = backdrop.querySelector("#fnwDimAdminCockpitBtn");
          if (btnCockpit) {
            btnCockpit.addEventListener("click", () => {
              backdrop.remove();
              openCockpitWithPortal(null);
            });
          }
          let admCache = [];
          const carregarLicsAdmin = async () => {
            if (!btnFetch || !sel) return;
            if (!opToken) {
              const t = (prompt("Informe seu Token Operador FNW (salva 1 única vez neste navegador):") || "").trim();
              if (!t) return;
              opToken = t;
              try { localStorage.setItem("fnw_wormhole_operator_token", t); } catch {}
            }
            btnFetch.disabled = true;
            btnFetch.textContent = "⏳...";
            try {
              const r = await fetch(LICENSE_API, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: JSON.stringify({ action: "listar_licencas", token: opToken, limit: 60 })
              }).then(x => x.json());
              admCache = Array.isArray(r.licencas) ? r.licencas : [];
              sel.innerHTML = `<option value="">⚡ Selecione uma licença (${admCache.length})...</option>` +
                admCache.map((l, idx) => `<option value="${idx}">🔑 ${l.cliente || l.email} (${l.chave}) • ${l.status || ""}</option>`).join("");
            } catch {
              sel.innerHTML = `<option value="">⚠️ Erro ao consultar planilha</option>`;
            }
            btnFetch.disabled = false;
            btnFetch.textContent = "🔍 Buscar";
          };
          btnFetch?.addEventListener("click", carregarLicsAdmin);
          sel?.addEventListener("change", () => {
            const idx = sel.value;
            if (idx === "" || !admCache[Number(idx)]) return;
            const chosen = admCache[Number(idx)];
            const emEl = backdrop.querySelector("#fnwDimEmail");
            const kyEl = backdrop.querySelector("#fnwDimKey");
            if (emEl) emEl.value = chosen.email || "";
            if (kyEl) kyEl.value = chosen.chave || "";
          });
          btnNew?.addEventListener("click", () => {
            window.open(resolveUrl("gerador_licencas_fnw.html"), "fnwLicGenAdmin", "width=1180,height=840,resizable=yes,scrollbars=yes");
          });
        }
      } catch {}

      const btn = backdrop.querySelector("#fnwDimGateBtn");
      const err = backdrop.querySelector("#fnwDimGateErr");
      btn.addEventListener("click", async () => {
        const email = backdrop.querySelector("#fnwDimEmail").value.trim();
        const key = backdrop.querySelector("#fnwDimKey").value.trim();
        if (!email || !key) { err.textContent = "Preencha e-mail e chave de licença."; return; }
        btn.disabled = true;
        btn.textContent = "Validando na nuvem...";
        err.textContent = "";
        try {
          const lic = await validateLicense(key, email, opts.customApiUrl);
          const targetSlug = opts.slug || _activeSlug;
          if (!opts.showDimensionHub && !hasDimensionAccess(lic, targetSlug, opts.requiredAddon)) {
            throw new Error(
              targetSlug === "cockpit-admin"
                ? "🔒 Acesso negado: somente contas com perfil ADMIN (aba Operadores) podem acessar o Cockpit."
                : `🔒 A Dimensão "${targetSlug}" não está liberada para a chave ${key}.`
            );
          }
          saveCreds(key, email, targetSlug);
          // Se veio pelo Portal de Acesso (?login=1) ou se a chave tiver múltiplas dimensões, mostra o Hub Modal de Dimensões disponíveis!
          const reg = await loadRegistry();
          const avail = (reg.dimensions || []).filter(d =>
            d.status === "active" && ((d.slug === "vendas" || d.slug === "fnw-vendas") ? true : hasDimensionAccess(lic, d.slug, d.addon))
          );
          const showHub = !!opts.showDimensionHub && avail.length > 0;
          if (showHub) {
            const formStep = backdrop.querySelector("#fnwDimGateFormStep");
            const hubStep = backdrop.querySelector("#fnwDimGateHubStep");
            const card = backdrop.querySelector("#fnwDimGateCard");
            if (card) card.style.maxWidth = "520px";
            if (formStep) formStep.style.display = "none";
            if (hubStep) {
              hubStep.style.display = "block";
              hubStep.innerHTML = `
                <div style="font-size:12.5px;margin-bottom:10px;color:var(--fnw-muted,#94a3b8);">
                  Bem-vindo(a), <strong style="color:var(--fnw-text,#f8fafc);">${lic.cliente || email}</strong>! Escolha a Dimensão disponível na sua chave:
                </div>
                <div style="display:flex;flex-direction:column;gap:7px;max-height:52vh;overflow-y:auto;padding-right:2px;">
                  ${avail.map(d => `
                    <button type="button" class="fnw-dim-hub-pick" data-slug="${d.slug}" data-url="${d.url}" style="width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;text-align:left;padding:10px 12px;border-radius:10px;border:1px solid var(--fnw-border,#334155);background:var(--fnw-card2,#0f172a);color:var(--fnw-text,#f8fafc);cursor:pointer;">
                      <span>
                        <strong style="display:block;font-size:13px;">${d.icon || "🌀"} ${d.name}</strong>
                        <span style="display:block;font-size:11px;color:var(--fnw-muted,#94a3b8);margin-top:2px;">${d.desc || ""}</span>
                      </span>
                      <span style="font-size:11.5px;font-weight:800;color:var(--fnw-accent,#0ea5e9);white-space:nowrap;">Entrar →</span>
                    </button>
                  `).join("")}
                </div>
                <div style="margin-top:12px;text-align:center;">
                  <a href="#" id="fnwDimHubBack" style="font-size:12px;color:var(--fnw-accent,#0ea5e9);text-decoration:none;font-weight:700;">← Voltar para a página anterior</a>
                </div>
              `;
              hubStep.querySelector("#fnwDimHubBack")?.addEventListener("click", goBackWithPortal);
              hubStep.querySelectorAll(".fnw-dim-hub-pick").forEach(b => {
                b.addEventListener("click", () => {
                  const chosenSlug = b.getAttribute("data-slug");
                  const chosenUrl = b.getAttribute("data-url");
                  const chosenObj = avail.find(x => x.slug === chosenSlug);
                  const chosenLabel = chosenObj ? `${chosenObj.icon || "🌀"} ${chosenObj.name}` : chosenSlug;
                  try {
                    localStorage.setItem(ACTIVE_DIM_KEY, chosenSlug);
                    sessionStorage.setItem("fnw_dim_os_last_slug", chosenSlug);
                  } catch {}
                  backdrop.remove();
                  if (chosenSlug === opts.slug) {
                    try {
                      const u = new URL(window.location.href);
                      u.searchParams.delete("login");
                      window.history.replaceState(null, "", u.pathname + (u.searchParams.toString() ? "?" + u.searchParams.toString() : ""));
                    } catch {}
                    playDimensionPortalIntro(chosenSlug, reg, "switch", chosenLabel, 1000);
                    resolve(lic);
                  } else {
                    playDimensionPortalIntro(chosenSlug, reg, "switch", chosenLabel, 1000, () => {
                      window.location.href = resolveUrl(chosenUrl);
                    });
                  }
                });
              });
            }
            return;
          }
          if (!hasDimensionAccess(lic, opts.slug, opts.requiredAddon)) {
            err.textContent = `Sua licença está ativa, mas a Dimensão "${opts.slug}" não está liberada nela.`;
            btn.disabled = false;
            btn.textContent = "Entrar no Portal";
            return;
          }
          backdrop.remove();
          resolve(lic);
        } catch (e) {
          err.textContent = e.message || "Falha ao validar licença.";
          btn.disabled = false;
          btn.textContent = "Entrar no Portal";
        }
      });
    });
  }

  function injectPortalIntroStyles() {
    if (document.getElementById("fnwPortalIntroCss")) return;
    const st = document.createElement("style");
    st.id = "fnwPortalIntroCss";
    st.textContent = `
      @keyframes fnwPortalSpinCW { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @keyframes fnwPortalSpinCCW { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
      @keyframes fnwRingDive {
        0%   { transform: translate(-50%,-50%) scale(0.14) rotate(0deg); opacity: 0; }
        12%  { opacity: .95; }
        72%  { opacity: .88; }
        92%  { opacity: .45; }
        100% { transform: translate(-50%,-50%) scale(10.5) rotate(120deg); opacity: 0; }
      }
      @keyframes fnwLogoApproach {
        0%   { transform: scale(0.06); opacity: 0; filter: blur(6px); }
        18%  { opacity: .55; filter: blur(2px); }
        58%  { transform: scale(1.06); opacity: 1; filter: blur(0px); }
        66%  { transform: scale(1); opacity: 1; box-shadow: 0 0 85px rgba(56,189,248,.92), inset 0 0 34px rgba(56,189,248,.45); }
        100% { transform: scale(1); opacity: 1; box-shadow: 0 0 64px rgba(14,165,233,.65), inset 0 0 28px rgba(56,189,248,.3); }
      }
      @keyframes fnwTitleRackFocus {
        0%   { filter: blur(26px); opacity: 0; transform: scale(0.12); letter-spacing: .34em; }
        22%  { filter: blur(16px); opacity: .55; transform: scale(0.45); }
        60%  { filter: blur(2px); opacity: .96; transform: scale(1.04); }
        67%  { filter: blur(0px); opacity: 1; transform: scale(1); letter-spacing: .13em; }
        100% { filter: blur(0px); opacity: 1; transform: scale(1); letter-spacing: .13em; }
      }
      @keyframes fnwPortalFadeIn { from { opacity: 0; transform: translateY(12px) scale(.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes fnwPortalBar { from { width: 0%; } to { width: 100%; } }
      .fnw-portal-veil {
        position: fixed; inset: 0; z-index: 999999;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        background: radial-gradient(circle at 50% 42%, #0e284d 0%, #050b18 54%, #02040a 100%);
        color: #f8fafc !important; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
        overflow: hidden;
        transition: opacity .6s cubic-bezier(.4,0,.2,1), transform .6s cubic-bezier(.4,0,.2,1), filter .6s ease;
      }
      .fnw-portal-veil.closing { opacity: 0; transform: scale(1.75); filter: blur(6px); pointer-events: none; }
      .fnw-portal-center {
        position: relative; width: 260px; height: 260px;
        display: flex; align-items: center; justify-content: center;
        margin-bottom: 24px;
      }
      .fnw-portal-dive {
        position: absolute; top: 50%; left: 50%;
        width: 240px; height: 240px; border-radius: 50%;
        pointer-events: none;
        filter: blur(8px);
        animation: fnwRingDive 2.7s cubic-bezier(.22,.08,.35,1) infinite;
      }
      .fnw-portal-dive.d1 { border: 2.5px solid #38bdf8; box-shadow: 0 0 32px rgba(56,189,248,.55), inset 0 0 22px rgba(56,189,248,.22); animation-delay: 0s; }
      .fnw-portal-dive.d2 { border: 2px dashed rgba(16,185,129,.88); box-shadow: 0 0 26px rgba(16,185,129,.42); animation-delay: -0.45s; }
      .fnw-portal-dive.d3 { border: 2px solid rgba(167,139,250,.8); box-shadow: 0 0 28px rgba(167,139,250,.4); animation-delay: -0.9s; }
      .fnw-portal-dive.d4 { border: 2px solid rgba(56,189,248,.75); box-shadow: 0 0 30px rgba(56,189,248,.45); animation-delay: -1.35s; }
      .fnw-portal-dive.d5 { border: 2px dashed rgba(52,211,153,.82); box-shadow: 0 0 24px rgba(16,185,129,.35); animation-delay: -1.8s; }
      .fnw-portal-dive.d6 { border: 1.5px solid rgba(125,211,252,.7); box-shadow: 0 0 24px rgba(56,189,248,.35); animation-delay: -2.25s; }
      .fnw-portal-core {
        position: relative; z-index: 5;
        width: 164px; height: 164px; border-radius: 50%;
        background: radial-gradient(circle, rgba(56,189,248,.3) 0%, rgba(10,18,34,.96) 72%);
        border: 1.5px solid rgba(125,211,252,.65);
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 0 64px rgba(14,165,233,.65), inset 0 0 28px rgba(56,189,248,.3);
      }
      .fnw-portal-core img { display: block; margin: 0 auto; height: 92px; width: auto; max-width: 132px; object-fit: contain; filter: drop-shadow(0 0 18px rgba(56,189,248,.75)); }
      .fnw-portal-kicker {
        position: relative; z-index: 6;
        font-size: 13px; font-weight: 800; letter-spacing: .3em; text-transform: uppercase;
        color: #ffffff !important; margin-bottom: 8px; animation: fnwPortalFadeIn .5s ease both;
        text-shadow: 0 2px 16px rgba(0,0,0,.98);
      }
      .fnw-portal-title {
        position: relative; z-index: 6;
        font-size: clamp(32px, 5vw, 50px); font-weight: 900; letter-spacing: .13em; line-height: 1.1;
        color: #7dd3fc !important;
        text-shadow: 0 4px 26px rgba(0,0,0,.98), 0 0 32px rgba(56,189,248,.85), 0 0 56px rgba(14,165,233,.45);
        padding: 6px 22px; border-radius: 14px;
        background: rgba(2, 6, 23, .62); border: 1px solid rgba(56,189,248,.28); backdrop-filter: blur(6px);
        margin: 0 0 10px; text-align: center; animation: fnwPortalFadeIn .65s ease both;
      }
      .fnw-portal-sub {
        position: relative; z-index: 6;
        font-size: 15px; font-weight: 600; color: #f1f5f9 !important; margin-bottom: 18px;
        text-shadow: 0 2px 14px rgba(0,0,0,.98);
        text-align: center; animation: fnwPortalFadeIn .8s ease both;
      }
      .fnw-portal-bar-wrap {
        width: min(320px, 76vw); height: 4px; border-radius: 99px;
        background: rgba(148,163,184,.2); overflow: hidden; margin-bottom: 10px;
      }
      .fnw-portal-bar-fill {
        height: 100%; border-radius: 99px;
        background: linear-gradient(90deg, #0ea5e9, #10b981, #a78bfa);
        animation-name: fnwPortalBar; animation-timing-function: linear; animation-fill-mode: forwards;
      }
      .fnw-portal-phase { font-size: 11.5px; color: #94a3b8; letter-spacing: .03em; min-height: 16px; }
      .fnw-portal-skip {
        position: absolute; top: 18px; right: 20px;
        padding: 6px 12px; border-radius: 999px; border: 1px solid rgba(148,163,184,.35);
        background: rgba(15,23,42,.6); color: #cbd5e1; font-size: 11.5px; font-weight: 700;
        cursor: pointer; backdrop-filter: blur(6px);
      }
      .fnw-portal-skip:hover { border-color: #38bdf8; color: #fff; }
    `;
    document.head.appendChild(st);
  }

  function playDimensionPortalIntro(slug, registry, forceMode, customLabel, customDurationMs, onDone) {
    try {
      if (window.self !== window.top && !forceMode) return;
    } catch { return; }

    const params = new URLSearchParams(window.location.search || "");
    if (params.get("login") === "1" && !forceMode) return;
    const forceParam = params.get("vinheta");
    let booted = false;
    let lastSlug = "";
    try {
      booted = sessionStorage.getItem("fnw_dim_os_booted") === "1";
      lastSlug = sessionStorage.getItem("fnw_dim_os_last_slug") || "";
    } catch {}

    let mode = forceMode || "";
    if (!mode) {
      if (forceParam === "1" || forceParam === "boot") mode = "boot";
      else if (forceParam === "switch") mode = "switch";
      else if (!booted) mode = "boot";
      else if (lastSlug && lastSlug !== slug) mode = "switch";
      else return; // Recarregou a mesma Dimensão na mesma sessão — sem atrasar
    }

    try {
      sessionStorage.setItem("fnw_dim_os_booted", "1");
      sessionStorage.setItem("fnw_dim_os_last_slug", slug || "vendas");
    } catch {}

    injectPortalIntroStyles();
    const old = document.getElementById("fnwPortalVeil");
    if (old) old.remove();

    const durationMs = (typeof customDurationMs === "number" && customDurationMs > 0)
      ? customDurationMs
      : (mode === "boot" ? 6000 : 2500);
    const dims = (registry && Array.isArray(registry.dimensions)) ? registry.dimensions : [];
    const dimObj = dims.find(d => d.slug === slug);
    const dimLabel = customLabel || (dimObj ? `${dimObj.icon || "🌀"} ${dimObj.name}` : (slug || "FNW Dimensions OS"));

    const veil = document.createElement("div");
    veil.id = "fnwPortalVeil";
    veil.className = "fnw-portal-veil";
    veil.innerHTML = `
      <button type="button" class="fnw-portal-skip" id="fnwPortalSkipBtn">Pular ✕</button>
      <div class="fnw-portal-center">
        <div class="fnw-portal-dive d1"></div>
        <div class="fnw-portal-dive d2"></div>
        <div class="fnw-portal-dive d3"></div>
        <div class="fnw-portal-dive d4"></div>
        <div class="fnw-portal-dive d5"></div>
        <div class="fnw-portal-dive d6"></div>
        <div class="fnw-portal-core" style="animation: fnwLogoApproach ${durationMs}ms cubic-bezier(.16,.84,.44,1) forwards;">
          <img src="${FNW_LOGO_URL}" alt="FNW" />
        </div>
      </div>
      <div class="fnw-portal-kicker">SUITE COMERCIAL • v${DIMENSIONS_OS_VERSION}</div>
      <div class="fnw-portal-title" style="animation: fnwTitleRackFocus ${durationMs}ms cubic-bezier(.16,.84,.44,1) forwards;">DIMENSIONS OS</div>
      <div class="fnw-portal-sub">Entrando em <strong>${dimLabel}</strong></div>
      <div class="fnw-portal-bar-wrap">
        <div class="fnw-portal-bar-fill" style="animation-duration:${durationMs}ms;"></div>
      </div>
      <div class="fnw-portal-phase" id="fnwPortalPhase">${mode === "boot" ? "Ativando núcleo dimensional..." : "Sincronizando ferramentas & contexto..."}</div>
      <div style="position:absolute;bottom:16px;font-size:10.5px;letter-spacing:.18em;color:rgba(148,163,184,.55);text-transform:uppercase;">FNW DIMENSIONS OS • v${DIMENSIONS_OS_VERSION}</div>
    `;
    document.body.appendChild(veil);

    const phaseEl = veil.querySelector("#fnwPortalPhase");
    const phaseSteps = (mode === "boot" && phaseEl)
      ? [
          { at: 1700, text: "Conectando IA compartilhada & Radar B2B..." },
          { at: 3500, text: `Carregando ${dimLabel}...` },
          { at: 5000, text: "Portal estabilizado — Bem-vindo!" }
        ]
      : [];

    let finished = false;
    let paused = false;
    let elapsedMs = 0;
    let startedAt = Date.now();
    let closeTimer = null;
    let phaseTimers = [];

    const clearAllTimers = () => {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      phaseTimers.forEach(t => clearTimeout(t));
      phaseTimers = [];
    };

    const scheduleRemaining = () => {
      clearAllTimers();
      startedAt = Date.now();
      const rem = Math.max(80, durationMs - elapsedMs);
      closeTimer = setTimeout(closeVeil, rem);
      phaseSteps.forEach(st => {
        const d = st.at - elapsedMs;
        if (d > 0) phaseTimers.push(setTimeout(() => { if (phaseEl) phaseEl.textContent = st.text; }, d));
      });
    };

    const togglePause = () => {
      if (finished) return;
      if (!paused) {
        paused = true;
        elapsedMs += (Date.now() - startedAt);
        clearAllTimers();
        veil.classList.add("paused");
      } else {
        paused = false;
        veil.classList.remove("paused");
        scheduleRemaining();
      }
    };

    const onKeyDown = (e) => {
      if (finished) return;
      if (e.code === "Space" || e.key === " ") {
        e.preventDefault();
        togglePause();
      }
    };

    const closeVeil = () => {
      if (finished) return;
      finished = true;
      clearAllTimers();
      window.removeEventListener("keydown", onKeyDown, true);
      if (typeof onDone === "function") {
        veil.classList.remove("paused");
        veil.classList.add("closing");
        setTimeout(() => { onDone(); }, 320);
        return;
      }
      if (!veil.parentNode) return;
      veil.classList.remove("paused");
      veil.classList.add("closing");
      setTimeout(() => { if (veil.parentNode) veil.remove(); }, 550);
    };

    veil.querySelector("#fnwPortalSkipBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      closeVeil();
    });
    veil.addEventListener("click", (e) => {
      if (e.target && e.target.closest && e.target.closest("#fnwPortalSkipBtn")) return;
      togglePause();
    });
    window.addEventListener("keydown", onKeyDown, true);
    scheduleRemaining();
  }

  function isAdminOrFranchisee(lic) {
    return isAdminAccount(lic);
  }

  function openCockpitWithPortal(reg) {
    try {
      localStorage.setItem(ACTIVE_DIM_KEY, "cockpit-admin");
      sessionStorage.setItem("fnw_dim_os_last_slug", "cockpit-admin");
    } catch {}
    const target = resolveUrl("cockpit.html");
    playDimensionPortalIntro("cockpit-admin", reg, "switch", "🎛️ Cockpit de Governança", 1000, () => {
      window.location.href = target;
    });
  }

  // Atalho discreto global Alt+C para Admin / Franqueado abrir o Cockpit de qualquer tela
  if (!window.__fnwAltCBound) {
    window.__fnwAltCBound = true;
    window.addEventListener("keydown", (e) => {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (String(e.key || "").toLowerCase() !== "c") return;
      const tag = (document.activeElement && document.activeElement.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (!isAdminOrFranchisee(_activeLicense)) return;
      if (_activeSlug === "cockpit-admin") return;
      e.preventDefault();
      loadRegistry().then(reg => openCockpitWithPortal(reg));
    });
  }

  function cleanUrlNoise() {
    try {
      const u = new URL(window.location.href);
      if (u.searchParams.has("v") && /^\d{10,}$/.test(u.searchParams.get("v") || "")) {
        u.searchParams.delete("v");
        const nextUrl = u.pathname + (u.searchParams.toString() ? "?" + u.searchParams.toString() : "") + (u.hash || "");
        window.history.replaceState(null, "", nextUrl);
      }
    } catch {}
  }

  // =========================================================================
  // FNW RECALL SYSTEM (CENAS / SNAPSHOTS DE VISUALIZAÇÃO EM 1 CLIQUE)
  // =========================================================================
  const PENDING_RECALL_SESSION_KEY = "fnw_dim_pending_recall_v1";

  function recallStoreKey() {
    const k = (_activeLicense && _activeLicense.key) ? String(_activeLicense.key).toUpperCase() : "GLOBAL";
    return `fnw_dim_recalls_v1::${k}`;
  }

  function listRecalls() {
    const k = recallStoreKey();
    try {
      const raw = localStorage.getItem(k);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr;
      }
    } catch {}
    if (_memStore[k]) {
      try {
        const arr = JSON.parse(_memStore[k]);
        if (Array.isArray(arr)) return arr;
      } catch {}
    }
    return [];
  }

  function saveRecallsList(arr) {
    const k = recallStoreKey();
    const raw = JSON.stringify(arr || []);
    _memStore[k] = raw;
    try { localStorage.setItem(k, raw); } catch {}
    _postToHost({ type: "fnw-dim-storage-set", key: k, value: raw });
  }

  function captureRecallSnapshot(name) {
    let visorState = null;
    try {
      if (typeof window.getVisorStateSnapshot === "function") {
        visorState = window.getVisorStateSnapshot();
      } else {
        visorState = loadLocal(_activeSlug, "visorState", null);
      }
    } catch {}

    const shell = document.querySelector(".dim-shell, .mms-shell");
    const leftDrawer = document.querySelector("aside.dim-drawer, aside.mms-drawer");
    const rightPanel = document.querySelector("aside.dim-right, aside.mms-right");
    const visorWrap = document.getElementById("dimVisorWrap") || document.getElementById("mmsVisorWrap") || document.querySelector(".visor-frame-wrap");
    const resSearchEl = document.getElementById("resSearch");
    const activeLeftFilterBtn = document.querySelector("#fResAll.active-f, #fResEco.active-f, #fResWeb.active-f, #fResPos.active-f, #fResLocal.active-f");
    const accStates = {};
    try {
      document.querySelectorAll("details.dim-acc[data-acc-key]").forEach(det => {
        accStates[det.getAttribute("data-acc-key")] = !!det.open;
      });
    } catch {}

    const csShell = shell ? getComputedStyle(shell) : null;
    const layout = shell ? {
      leftCollapsed: shell.classList.contains("left-collapsed"),
      rightCollapsed: shell.classList.contains("right-collapsed"),
      colLeft: (shell.style.getPropertyValue("--col-left") || (csShell && csShell.getPropertyValue("--col-left")) || "").trim(),
      colRight: (shell.style.getPropertyValue("--col-right") || (csShell && csShell.getPropertyValue("--col-right")) || "").trim(),
      leftHeight: leftDrawer ? (leftDrawer.style.height || "") : "",
      rightHeight: rightPanel ? (rightPanel.style.height || "") : "",
      visorHeight: visorWrap ? (visorWrap.style.height || "") : "",
      leftFilterId: activeLeftFilterBtn ? activeLeftFilterBtn.id : "",
      leftSearch: resSearchEl ? String(resSearchEl.value || "") : "",
      hideVisorUrl: document.body.classList.contains("fnw-visor-hide-url"),
      hideTopChrome: document.body.classList.contains("fnw-visor-hide-top"),
      accordions: accStates
    } : {
      hideVisorUrl: document.body.classList.contains("fnw-visor-hide-url"),
      hideTopChrome: document.body.classList.contains("fnw-visor-hide-top"),
      accordions: accStates
    };

    let appearance = null;
    try {
      const rawApp = localStorage.getItem("fnw_global_appearance_v1");
      if (rawApp) appearance = JSON.parse(rawApp);
    } catch {}

    return {
      schema: "fnw-recall-v1",
      id: "rc_" + Date.now(),
      name: String(name || ("Recall " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }))).trim(),
      savedAt: new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }),
      slug: _activeSlug || "vendas",
      pathname: window.location.pathname || "",
      hash: window.location.hash || "",
      visorState,
      layout,
      appearance
    };
  }

  function encodeRecallParam(snap) {
    try {
      const bytes = new TextEncoder().encode(JSON.stringify(snap));
      let bin = "";
      bytes.forEach(b => bin += String.fromCharCode(b));
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch { return ""; }
  }

  function decodeRecallParam(str) {
    try {
      let b64 = String(str || "").replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch { return null; }
  }

  function showRecallToast(msg) {
    if (typeof window.showToast === "function") {
      window.showToast(msg);
      return;
    }
    let t = document.getElementById("fnwRecallToast");
    if (!t) {
      t = document.createElement("div");
      t.id = "fnwRecallToast";
      t.style.cssText = "position:fixed;bottom:18px;right:18px;z-index:999999;padding:10px 15px;border-radius:10px;background:#0f172a;color:#f8fafc;border:1px solid #38bdf8;font-size:12.5px;font-weight:700;box-shadow:0 12px 30px rgba(0,0,0,.45);transition:opacity .25s;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t._tm);
    t._tm = setTimeout(() => { t.style.opacity = "0"; }, 2800);
  }

  async function applyRecallSnapshot(snap) {
    if (!snap || typeof snap !== "object") return false;
    // Se for de outra Dimensão, grava pendente e navega para lá
    if (snap.slug && _activeSlug && snap.slug !== _activeSlug) {
      try { sessionStorage.setItem(PENDING_RECALL_SESSION_KEY, JSON.stringify(snap)); } catch {}
      try {
        const reg = await loadRegistry();
        const dim = (reg.dimensions || []).find(d => d.slug === snap.slug);
        if (dim && dim.url) {
          window.location.href = resolveUrl(dim.url);
          return true;
        }
      } catch {}
    }

    // 1. Aparência / Tema
    if (snap.appearance) {
      try {
        localStorage.setItem("fnw_global_appearance_v1", JSON.stringify(snap.appearance));
        if (window.FNWThemeKit && typeof window.FNWThemeKit.apply === "function") {
          window.FNWThemeKit.apply(snap.appearance);
        }
      } catch {}
    }

    // 2. Layout (.dim-shell / .mms-shell + Coluna 1 + Visor + Coluna 3 + accordions)
    const shell = document.querySelector(".dim-shell, .mms-shell");
    const leftDrawer = document.querySelector("aside.dim-drawer, aside.mms-drawer");
    const rightPanel = document.querySelector("aside.dim-right, aside.mms-right");
    const visorWrap = document.getElementById("dimVisorWrap") || document.getElementById("mmsVisorWrap") || document.querySelector(".visor-frame-wrap");
    if (shell && snap.layout) {
      const lCol = !!snap.layout.leftCollapsed;
      const rCol = !!snap.layout.rightCollapsed;
      shell.classList.toggle("left-collapsed", lCol);
      shell.classList.toggle("right-collapsed", rCol);
      const btnL = document.getElementById("btnToggleDimDrawer") || document.getElementById("btnToggleMmsDrawer");
      if (btnL) btnL.textContent = lCol ? "◧ Abrir Ferramentas" : "◧ Ferramentas";
      const btnR = document.getElementById("btnToggleDimRight") || document.getElementById("btnToggleMmsRight");
      if (btnR) btnR.textContent = rCol ? "◨ Abrir Col. 3" : "◨ Painel Direito";

      if (snap.layout.colLeft) shell.style.setProperty("--col-left", snap.layout.colLeft);
      if (snap.layout.colRight) {
        shell.style.setProperty("--col-right", snap.layout.colRight);
        if (typeof window._syncCol3PresetBtns === "function") {
          window._syncCol3PresetBtns(parseInt(snap.layout.colRight, 10) || 360);
        }
      }
      if (leftDrawer && typeof snap.layout.leftHeight === "string") leftDrawer.style.height = snap.layout.leftHeight;
      if (rightPanel && typeof snap.layout.rightHeight === "string") rightPanel.style.height = snap.layout.rightHeight;
      if (visorWrap && typeof snap.layout.visorHeight === "string") visorWrap.style.height = snap.layout.visorHeight;

      // Sincroniza também as medidas salvas das colunas/alturas para não perder ao recarregar
      try {
        const colKey = "fnw_dim_cols_" + (_activeSlug || "default");
        const curCols = JSON.parse(localStorage.getItem(colKey) || "{}");
        const lw = parseInt(snap.layout.colLeft, 10);
        const rw = parseInt(snap.layout.colRight, 10);
        const lh = parseInt(snap.layout.leftHeight, 10);
        const rh = parseInt(snap.layout.rightHeight, 10);
        if (lw >= 200) curCols.left = lw;
        if (rw >= 240) curCols.right = rw;
        if (lh >= 360) curCols.leftH = lh;
        if (rh >= 360) curCols.rightH = rh;
        localStorage.setItem(colKey, JSON.stringify(curCols));
      } catch {}

      // Restaura busca e filtro da Coluna 1 (Ferramentas & Acessos)
      const resSearchEl = document.getElementById("resSearch");
      if (resSearchEl && typeof snap.layout.leftSearch === "string") {
        resSearchEl.value = snap.layout.leftSearch;
      }
      if (snap.layout.leftFilterId) {
        const filterMap = { fResAll: "ALL", fResEco: "ECO", fResWeb: "WEB", fResPos: "POS", fResLocal: "LOCAL" };
        if (typeof window.setResFilter === "function" && filterMap[snap.layout.leftFilterId]) {
          window.setResFilter(filterMap[snap.layout.leftFilterId]);
        } else if (typeof window.renderResources === "function") {
          window.renderResources();
        }
      } else if (resSearchEl && typeof snap.layout.leftSearch === "string" && typeof window.renderResources === "function") {
        window.renderResources();
      }
      setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
    }
    if (snap.layout) {
      if (typeof snap.layout.hideVisorUrl === "boolean") setVisorChromeState("url", snap.layout.hideVisorUrl);
      if (typeof snap.layout.hideTopChrome === "boolean") setVisorChromeState("top", snap.layout.hideTopChrome);
    }
    if (snap.layout && snap.layout.accordions) {
      Object.keys(snap.layout.accordions).forEach(k => {
        const det = document.querySelector(`details.dim-acc[data-acc-key="${k}"]`);
        if (det) {
          if (snap.layout.accordions[k]) det.setAttribute("open", "");
          else det.removeAttribute("open");
          try { localStorage.setItem("fnw_dim_acc_" + k, snap.layout.accordions[k] ? "1" : "0"); } catch {}
        }
      });
    }

    // 3. Visor Integrado + Painel Direito
    if (snap.visorState) {
      try { saveLocal(_activeSlug, "visorState", snap.visorState); } catch {}
      if (typeof window.restoreVisorState === "function") {
        setTimeout(() => {
          try { window.restoreVisorState(snap.visorState); } catch {}
        }, 120);
      } else if (snap.visorState.col3Url && typeof window.abrirNaColuna3 === "function") {
        window.abrirNaColuna3(snap.visorState.col3Url);
      }
    }

    // 4. Hash / seção (se houver)
    if (snap.hash) {
      try { window.location.hash = snap.hash; } catch {}
    }

    showRecallToast(`📌 Recall "${snap.name || "Cena"}" restaurado!`);
    return true;
  }

  function mountRecallWidget(hostEl) {
    if (!hostEl) return;
    if (hostEl.querySelector("#fnwRecallWrap")) return;
    const wrap = document.createElement("span");
    wrap.id = "fnwRecallWrap";
    wrap.style.cssText = "position:relative;display:inline-flex;align-items:center;margin-left:6px;";
    wrap.innerHTML = `
      <button type="button" id="fnwRecallBtn" class="btn sec sm" style="padding:6px 10px;font-size:12px;font-weight:700;border-radius:999px;cursor:pointer;border:1px solid var(--fnw-border,#334155);background:var(--fnw-card2,#1e293b);color:var(--fnw-text,#f8fafc);" title="Salvar ou restaurar o estado exato da tela atual (Recall)">📌 Recall ▾</button>
      <div id="fnwRecallMenu" style="display:none;position:fixed;min-width:300px;max-width:92vw;max-height:76vh;overflow-y:auto;background:var(--fnw-card,#0f172a);color:var(--fnw-text,#f8fafc);border:1.5px solid var(--fnw-border,#334155);border-radius:12px;padding:10px;box-shadow:0 18px 42px rgba(0,0,0,.48);z-index:99995;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <strong style="font-size:12.5px;">📌 Recall de Visualização</strong>
          <button type="button" id="fnwRecallSaveBtn" style="padding:5px 10px;border-radius:8px;border:none;background:var(--fnw-accent,#0284c7);color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">+ Salvar Atual</button>
        </div>
        <div id="fnwRecallSaveForm" style="display:none;gap:6px;margin-bottom:8px;align-items:center;">
          <input type="text" id="fnwRecallNameInp" placeholder="Nome do Recall (ex: Operação MMS)" style="flex:1;padding:6px 8px;border-radius:7px;border:1px solid var(--fnw-input-border,#475569);background:var(--fnw-input-bg,#070e1d);color:var(--fnw-input-text,#f8fafc);font-size:12px;" />
          <button type="button" id="fnwRecallConfirmSave" style="padding:6px 10px;border-radius:7px;border:none;background:var(--fnw-accent,#0284c7);color:#fff;font-size:11.5px;font-weight:800;cursor:pointer;">Salvar</button>
        </div>
        <div id="fnwRecallList" style="display:flex;flex-direction:column;gap:6px;margin-bottom:8px;"></div>
        <div style="display:flex;gap:6px;padding-top:8px;border-top:1px solid var(--fnw-border,#334155);">
          <button type="button" id="fnwRecallExportBtn" style="flex:1;padding:5px 8px;border-radius:7px;border:1px solid var(--fnw-border,#334155);background:transparent;color:inherit;font-size:11px;font-weight:700;cursor:pointer;">⬇️ Exportar JSON</button>
          <button type="button" id="fnwRecallImportBtn" style="flex:1;padding:5px 8px;border-radius:7px;border:1px solid var(--fnw-border,#334155);background:transparent;color:inherit;font-size:11px;font-weight:700;cursor:pointer;">📂 Importar JSON</button>
          <input type="file" id="fnwRecallFileInp" accept=".json,application/json" style="display:none;" />
        </div>
      </div>
    `;
    hostEl.appendChild(wrap);

    const btn = wrap.querySelector("#fnwRecallBtn");
    const menu = wrap.querySelector("#fnwRecallMenu");
    const listEl = wrap.querySelector("#fnwRecallList");

    function renderRecallMenu() {
      const items = listRecalls();
      if (!items.length) {
        listEl.innerHTML = `<div style="font-size:11.5px;color:var(--fnw-muted,#94a3b8);padding:8px 4px;line-height:1.4;">Nenhum Recall salvo ainda. Clique em <strong>+ Salvar Atual</strong> para congelar abas, painéis e tema desta tela.</div>`;
        return;
      }
      listEl.innerHTML = items.map(it => {
        const tCount = (it.visorState && Array.isArray(it.visorState.tabs)) ? it.visorState.tabs.length : 0;
        const meta = `${it.slug || "dim"} • ${tCount} aba(s) • ${it.savedAt || ""}`;
        return `
          <div style="display:flex;align-items:center;gap:5px;padding:6px 8px;border-radius:9px;border:1px solid var(--fnw-border,#334155);background:var(--fnw-card2,rgba(15,23,42,.3));">
            <button type="button" class="fnw-rc-open" data-id="${it.id}" style="flex:1;text-align:left;background:none;border:none;color:inherit;cursor:pointer;padding:0;">
              <strong style="display:block;font-size:12px;">📌 ${String(it.name || "Recall").replace(/</g, "&lt;")}</strong>
              <span style="display:block;font-size:10.5px;color:var(--fnw-muted,#94a3b8);">${meta}</span>
            </button>
            <button type="button" class="fnw-rc-upd" data-id="${it.id}" title="Atualizar com tela atual" style="padding:4px 6px;border-radius:6px;border:1px solid var(--fnw-border,#334155);background:transparent;color:inherit;font-size:11px;cursor:pointer;">🔄</button>
            <button type="button" class="fnw-rc-link" data-id="${it.id}" title="Copiar link direto de Recall" style="padding:4px 6px;border-radius:6px;border:1px solid var(--fnw-border,#334155);background:transparent;color:inherit;font-size:11px;cursor:pointer;">🔗</button>
            <button type="button" class="fnw-rc-del" data-id="${it.id}" title="Remover Recall" style="padding:4px 6px;border-radius:6px;border:1px solid rgba(248,113,113,.4);background:transparent;color:#f87171;font-size:11px;cursor:pointer;">✕</button>
          </div>
        `;
      }).join("");

      listEl.querySelectorAll(".fnw-rc-open").forEach(b => b.addEventListener("click", () => {
        const it = listRecalls().find(x => x.id === b.dataset.id);
        menu.style.display = "none";
        if (it) applyRecallSnapshot(it);
      }));
      listEl.querySelectorAll(".fnw-rc-upd").forEach(b => b.addEventListener("click", () => {
        const items = listRecalls();
        const idx = items.findIndex(x => x.id === b.dataset.id);
        if (idx >= 0) {
          const updated = captureRecallSnapshot(items[idx].name);
          updated.id = items[idx].id;
          items[idx] = updated;
          saveRecallsList(items);
          renderRecallMenu();
          showRecallToast(`🔄 Recall "${updated.name}" atualizado!`);
        }
      }));
      listEl.querySelectorAll(".fnw-rc-link").forEach(b => b.addEventListener("click", () => {
        const it = listRecalls().find(x => x.id === b.dataset.id);
        if (!it) return;
        const enc = encodeRecallParam(it);
        const base = window.location.origin + window.location.pathname;
        const url = `${base}?recall=${enc}`;
        navigator.clipboard?.writeText(url).catch(() => {});
        showRecallToast(`🔗 Link de Recall "${it.name}" copiado!`);
      }));
      listEl.querySelectorAll(".fnw-rc-del").forEach(b => b.addEventListener("click", () => {
        const items = listRecalls().filter(x => x.id !== b.dataset.id);
        saveRecallsList(items);
        renderRecallMenu();
      }));
    }

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = menu.style.display !== "block";
      menu.style.display = willOpen ? "block" : "none";
      if (willOpen) {
        renderRecallMenu();
        const z = parseFloat(document.documentElement.style.zoom || "1") || 1;
        const r = btn.getBoundingClientRect();
        const vw = (document.documentElement.clientWidth || window.innerWidth || 1200) / z;
        const left = Math.max(10, Math.min(r.left / z, vw - 318));
        menu.style.top = ((r.bottom / z) + 6) + "px";
        menu.style.left = left + "px";
      }
    });

    const saveForm = wrap.querySelector("#fnwRecallSaveForm");
    const nameInp = wrap.querySelector("#fnwRecallNameInp");
    const doSaveRecall = () => {
      const nome = String(nameInp.value || "").trim() || ("Recall " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
      const snap = captureRecallSnapshot(nome);
      const items = listRecalls();
      items.unshift(snap);
      saveRecallsList(items.slice(0, 25));
      nameInp.value = "";
      saveForm.style.display = "none";
      renderRecallMenu();
      showRecallToast(`📌 Recall "${snap.name}" salvo!`);
    };

    wrap.querySelector("#fnwRecallSaveBtn").addEventListener("click", (e) => {
      e.stopPropagation();
      const open = saveForm.style.display !== "flex";
      saveForm.style.display = open ? "flex" : "none";
      if (open) {
        nameInp.value = "";
        setTimeout(() => nameInp.focus(), 20);
      }
    });
    wrap.querySelector("#fnwRecallConfirmSave").addEventListener("click", (e) => {
      e.stopPropagation();
      doSaveRecall();
    });
    nameInp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); doSaveRecall(); }
      if (e.key === "Escape") { e.preventDefault(); saveForm.style.display = "none"; }
    });

    wrap.querySelector("#fnwRecallExportBtn").addEventListener("click", () => {
      const items = listRecalls();
      const jsonStr = JSON.stringify({ schema: "fnw-recalls-pack-v1", exportedAt: new Date().toISOString(), recalls: items }, null, 2);
      downloadTextFile(`fnw_recalls_${_activeSlug || "os"}.json`, jsonStr, "application/json;charset=utf-8");
    });

    const fileInp = wrap.querySelector("#fnwRecallFileInp");
    wrap.querySelector("#fnwRecallImportBtn").addEventListener("click", () => fileInp.click());
    fileInp.addEventListener("change", (ev) => {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target.result || "{}");
          const incoming = Array.isArray(parsed.recalls) ? parsed.recalls : (parsed.schema === "fnw-recall-v1" ? [parsed] : []);
          if (!incoming.length) { showRecallToast("⚠️ Arquivo sem Recalls válidos."); return; }
          const merged = incoming.concat(listRecalls()).slice(0, 30);
          saveRecallsList(merged);
          renderRecallMenu();
          showRecallToast(`✅ ${incoming.length} Recall(s) importado(s)!`);
        } catch { showRecallToast("⚠️ Erro ao ler JSON de Recall."); }
      };
      reader.readAsText(f);
      ev.target.value = "";
    });

    document.addEventListener("click", (e) => {
      if (!wrap.contains(e.target)) menu.style.display = "none";
    });
  }

  // =========================================================================
  // CONTROLES DE ALTURA MÁXIMA DO VISOR (OCULTAR BARRA URL + RECOLHER TOPO)
  // =========================================================================
  function setVisorChromeState(which, hide) {
    const cls = which === "url" ? "fnw-visor-hide-url" : "fnw-visor-hide-top";
    document.body.classList.toggle(cls, !!hide);
    try { localStorage.setItem(`fnw_dim_${_activeSlug || "os"}_hide_${which}`, hide ? "1" : "0"); } catch {}
    syncVisorChromeButtons();
  }

  function syncVisorChromeButtons() {
    const hideUrl = document.body.classList.contains("fnw-visor-hide-url");
    const hideTop = document.body.classList.contains("fnw-visor-hide-top");
    const bUrl = document.getElementById("fnwToggleVisorUrlBtn");
    const bTop = document.getElementById("fnwToggleTopChromeBtn");
    const strip = document.getElementById("fnwVisorRestoreStrip");
    const rUrl = document.getElementById("fnwRestoreUrlBtn");
    const rTop = document.getElementById("fnwRestoreTopBtn");
    if (bUrl) bUrl.textContent = hideUrl ? "🔽 Mostrar URL" : "🔼 Ocultar URL";
    if (bTop) bTop.textContent = hideTop ? "⏬ Mostrar Topo" : "⏫ Recolher Topo";
    if (rUrl) rUrl.style.display = hideUrl ? "inline-flex" : "none";
    if (rTop) rTop.style.display = hideTop ? "inline-flex" : "none";
    if (strip) strip.style.display = (hideUrl || hideTop) ? "flex" : "none";
  }

  function initVisorHeightControls() {
    const vHead = document.querySelector(".visor-head");
    const vBox = document.querySelector(".visor-box");
    if (!vHead || !vBox) return;
    if (!document.getElementById("fnwVisorChromeStyle")) {
      const st = document.createElement("style");
      st.id = "fnwVisorChromeStyle";
      st.textContent = `
        body.fnw-visor-hide-url .visor-head { display: none !important; }
        body.fnw-visor-hide-top details.dim-acc,
        body.fnw-visor-hide-top .stage-tabs { display: none !important; }
        body.fnw-visor-hide-top .visor-frame-wrap,
        body.fnw-visor-hide-url .visor-frame-wrap { min-height: calc(100vh - 185px) !important; }
        body.fnw-visor-hide-top.fnw-visor-hide-url .visor-frame-wrap { min-height: calc(100vh - 135px) !important; }
        #fnwVisorRestoreStrip {
          display: none; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;
          padding: 4px 10px; border-bottom: 1px solid var(--fnw-border, #334155);
          background: var(--fnw-card2, rgba(15,23,42,.4)); font-size: 11px;
        }
      `;
      document.head.appendChild(st);
    }

    // Injeta botões de recolher dentro do .visor-head (antes do botão Fechar ✕)
    if (!document.getElementById("fnwToggleVisorUrlBtn")) {
      const btnUrl = document.createElement("button");
      btnUrl.type = "button";
      btnUrl.id = "fnwToggleVisorUrlBtn";
      btnUrl.className = "btn sec sm";
      btnUrl.title = "Ocultar barra de URL para ganhar altura no Visor";
      btnUrl.textContent = "🔼 Ocultar URL";
      btnUrl.onclick = () => setVisorChromeState("url", !document.body.classList.contains("fnw-visor-hide-url"));

      const btnTop = document.createElement("button");
      btnTop.type = "button";
      btnTop.id = "fnwToggleTopChromeBtn";
      btnTop.className = "btn sec sm";
      btnTop.title = "Recolher todos os blocos acima do Visor (máxima altura)";
      btnTop.textContent = "⏫ Recolher Topo";
      btnTop.onclick = () => setVisorChromeState("top", !document.body.classList.contains("fnw-visor-hide-top"));

      vHead.appendChild(btnUrl);
      vHead.appendChild(btnTop);
    }

    // Injeta micro-faixa discreta no topo do .visor-box só quando algo está oculto (1 clique restaura)
    if (!document.getElementById("fnwVisorRestoreStrip")) {
      const strip = document.createElement("div");
      strip.id = "fnwVisorRestoreStrip";
      strip.innerHTML = `
        <span style="opacity:.75;font-weight:700;">🖥️ Modo Altura Máxima do Visor</span>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" id="fnwRestoreTopBtn" class="btn sec sm" style="padding:2px 8px;font-size:11px;">⏬ Mostrar Topo</button>
          <button type="button" id="fnwRestoreUrlBtn" class="btn sec sm" style="padding:2px 8px;font-size:11px;">🔽 Mostrar Barra URL</button>
          <button type="button" id="fnwRestoreAllBtn" class="btn sec sm" style="padding:2px 8px;font-size:11px;">↩️ Restaurar Tudo</button>
        </div>
      `;
      vBox.insertBefore(strip, vBox.firstChild);
      strip.querySelector("#fnwRestoreTopBtn").onclick = () => setVisorChromeState("top", false);
      strip.querySelector("#fnwRestoreUrlBtn").onclick = () => setVisorChromeState("url", false);
      strip.querySelector("#fnwRestoreAllBtn").onclick = () => {
        setVisorChromeState("top", false);
        setVisorChromeState("url", false);
      };
    }

    // Restaura preferência salva localmente
    try {
      const sUrl = localStorage.getItem(`fnw_dim_${_activeSlug || "os"}_hide_url`) === "1";
      const sTop = localStorage.getItem(`fnw_dim_${_activeSlug || "os"}_hide_top`) === "1";
      document.body.classList.toggle("fnw-visor-hide-url", sUrl);
      document.body.classList.toggle("fnw-visor-hide-top", sTop);
    } catch {}
    syncVisorChromeButtons();
  }

  function consumePendingRecallOnBoot() {
    try {
      const u = new URL(window.location.href);
      const rcParam = u.searchParams.get("recall");
      if (rcParam) {
        const snap = decodeRecallParam(rcParam);
        u.searchParams.delete("recall");
        window.history.replaceState(null, "", u.pathname + (u.searchParams.toString() ? "?" + u.searchParams.toString() : "") + (u.hash || ""));
        if (snap) {
          setTimeout(() => applyRecallSnapshot(snap), 450);
          return;
        }
      }
      const rawPend = sessionStorage.getItem(PENDING_RECALL_SESSION_KEY);
      if (rawPend) {
        sessionStorage.removeItem(PENDING_RECALL_SESSION_KEY);
        const snap = JSON.parse(rawPend);
        if (snap) setTimeout(() => applyRecallSnapshot(snap), 450);
      }
    } catch {}
  }

  async function boot(config) {
    cleanUrlNoise();
    // Persiste estado aberto/fechado dos accordions compactos do topo (.dim-acc[data-acc-key])
    try {
      document.querySelectorAll("details.dim-acc[data-acc-key]").forEach(det => {
        const k = "fnw_dim_acc_" + det.getAttribute("data-acc-key");
        if (localStorage.getItem(k) === "1") det.setAttribute("open", "");
        det.addEventListener("toggle", () => {
          try { localStorage.setItem(k, det.open ? "1" : "0"); } catch {}
        });
      });
    } catch {}
    const cfg = config || {};
    _activeSlug = cfg.slug || "vendas";
    if (window.FNWThemeKit && document.querySelector("#fnwThemeMount")) {
      window.FNWThemeKit.mount("#fnwThemeMount");
    }
    const registry = await loadRegistry();
    playDimensionPortalIntro(_activeSlug, registry);

    let lic = null;
    const forceLoginGate = new URLSearchParams(window.location.search || "").get("login") === "1";
    if (cfg.requireLicense !== false) {
      const creds = getSavedCreds();
      if (forceLoginGate) {
        lic = await showLicenseGate(Object.assign({}, cfg, {
          showDimensionHub: true,
          reason: ""
        }));
      } else if (creds) {
        try {
          lic = await validateLicense(creds.key, creds.email, cfg.customApiUrl);
          if (!hasDimensionAccess(lic, _activeSlug, cfg.requiredAddon)) {
            const denyReason = _activeSlug === "cockpit-admin"
              ? `🔒 Acesso restrito: o Cockpit Operacional é exclusivo para contas com perfil ADMIN (atribuído na aba Operadores ou no painel 👥 Operadores & Admins).`
              : `🔒 A Dimensão "${_activeSlug}" ainda não está liberada para a chave ${creds.key}.`;
            lic = await showLicenseGate(Object.assign({}, cfg, {
              reason: denyReason
            }));
          } else {
            // Persiste a licença validada (inclusive via ?email=&key=) para sincronizar badge FNWThemeKit e Coluna 3
            saveCreds(lic.key || creds.key, lic.email || creds.email, _activeSlug);
          }
        } catch (e) {
          lic = await showLicenseGate(Object.assign({}, cfg, { reason: e.message }));
        }
      } else {
        lic = await showLicenseGate(cfg);
      }
    } else {
      const creds = getSavedCreds();
      if (creds) {
        try {
          lic = await validateLicense(creds.key, creds.email, cfg.customApiUrl);
          saveCreds(lic.key || creds.key, lic.email || creds.email, _activeSlug);
        } catch {}
      }
    }

    // Atualiza badges de licença e IA do FNWThemeKit após validação da licença
    if (lic && window.FNWThemeKit && typeof window.FNWThemeKit.refreshBadges === "function") {
      try { window.FNWThemeKit.refreshBadges(); } catch {}
    }
    if (lic && window.FNWIAKit && typeof window.FNWIAKit.refresh === "function") {
      try { window.FNWIAKit.refresh(); } catch {}
    }

    if (document.querySelector("#fnwDimensionMount")) {
      await mountPortalSwitcher("#fnwDimensionMount", { currentSlug: _activeSlug, license: lic });
      mountRecallWidget(document.querySelector("#fnwDimensionMount"));
    }

    initVisorHeightControls();
    consumePendingRecallOnBoot();

    // Ponte Coluna 3 (Mapa Territorial) -> Visor Integrado (Coluna 2): abre Compositor de Oferta já preenchido!
    if (!window.__fnwMapVisorBridgeBound) {
      window.__fnwMapVisorBridgeBound = true;
      window.addEventListener("message", (ev) => {
        if (!ev.data || ev.data.type !== "FNW_OPEN_IN_VISOR" || !ev.data.url) return;
        if (typeof window.setStageTab === "function") { try { window.setStageTab("visor"); } catch {} }
        if (typeof window.abrirNoVisor === "function") {
          window.abrirNoVisor(ev.data.url, ev.data.title || "Compositor de Oferta");
          showRecallToast(`📦 ${ev.data.title || "Oferta"} aberto no Visor Integrado!`);
        } else {
          window.open(ev.data.url, "_blank", "noopener");
        }
      });
    }

    return { ok: true, license: lic, slug: _activeSlug, registry };
  }

  window.FNWDimensions = {
    VERSION: DIMENSIONS_OS_VERSION,
    LICENSE_API,
    CRED_STORAGE_KEY,
    FNW_LOGO_URL,
    boot,
    loadRegistry,
    mountPortalSwitcher,
    recall: { capture: captureRecallSnapshot, apply: applyRecallSnapshot, list: listRecalls, mount: mountRecallWidget },
    playPortalIntro: (slug, mode, customLabel, customDurationMs, onDone) => loadRegistry().then(reg => playDimensionPortalIntro(slug || _activeSlug, reg, mode || "", customLabel || "", customDurationMs, onDone)),
    hasAddon,
    hasDimensionAccess,
    callIA,
    openWhatsApp,
    openPix,
    openExternal,
    openLocal,
    downloadTextFile,
    uiPrompt,
    uiConfirm,
    withCredsUrl,
    saveLocal,
    loadLocal,
    getActiveLicense: () => _activeLicense
  };
})();
