/* FNW Dimensions OS — Core SDK
 * Conecta qualquer Dimensão (Portal Multi-Foco ou Standalone em dimensions/<slug>.html)
 * à Matriz FNW (Licenciamento em Nuvem, FNWThemeKit, FNWIAKit, WhatsApp, Cobrança & Pix).
 */
(function () {
  const LICENSE_API = "https://script.google.com/macros/s/AKfycby2_Ac3uSksuJCybRcX1djvKyD2c86oX44hwrG2kNYdYNcP5giT-grBu5u8tvpz6_nU/exec";
  const CRED_STORAGE_KEY = "fnw_radar_b2b_license_cred_v1";
  const ACTIVE_DIM_KEY = "fnw_dimensions_active_slug_v1";
  const FNW_LOGO_URL = "https://d1yei2z3i6k35z.cloudfront.net/3119789/69971d1031628_FNWNEWLogo_26.png";

  let _registryCache = null;
  let _activeLicense = null;
  let _activeSlug = "vendas";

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

  function getSavedCreds() {
    const p = new URLSearchParams(window.location.search);
    const qKey = (p.get("key") || "").trim();
    const qEmail = (p.get("email") || "").trim();
    if (qKey && qEmail) return { key: qKey, email: qEmail };
    try {
      const saved = JSON.parse(localStorage.getItem(CRED_STORAGE_KEY) || "null");
      if (saved && saved.key && saved.email) {
        return { key: String(saved.key).trim(), email: String(saved.email).trim() };
      }
    } catch {}
    return null;
  }

  function saveCreds(key, email) {
    try {
      localStorage.setItem(CRED_STORAGE_KEY, JSON.stringify({
        key: String(key || "").trim(),
        email: String(email || "").trim()
      }));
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

  function hasDimensionAccess(lic, dimSlug, requiredAddon) {
    const s = String(dimSlug || "").trim().toLowerCase();
    if (!s || s === "vendas") return true;
    if (!lic) return false;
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
    try { localStorage.setItem(storageNamespace(slug, key), JSON.stringify(value)); } catch {}
  }

  function loadLocal(slug, key, fallback) {
    try {
      const raw = localStorage.getItem(storageNamespace(slug, key));
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch { return fallback; }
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
      ? `https://wa.me/${w}?text=${encodeURIComponent(mensagem || "")}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(mensagem || "")}`;
    const winW = 420;
    const availH = window.screen.availHeight || 800;
    const availW = window.screen.availWidth || 1366;
    const winH = Math.min(680, Math.max(500, Math.floor(availH * 0.82)));
    window.open(url, "fnw_dim_whats", `popup=yes,width=${winW},height=${winH},left=${Math.max(0, availW - winW - 16)},top=${Math.max(24, Math.floor((availH - winH) / 2))},resizable=yes,scrollbars=yes`);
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

    const list = (reg.dimensions || []).filter(d => d.status !== "hidden");
    const activeObj = list.find(d => d.slug === currentSlug) || list[0] || { icon: "🌀", name: "Dimensions" };

    host.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "fnw-dim-wrap";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "fnw-dim-btn";
    btn.innerHTML = `<span>🌀</span><span>${activeObj.icon || ""} ${activeObj.name}</span><span style="opacity:.7">▾</span>`;

    const menu = document.createElement("div");
    menu.className = "fnw-dim-menu";
    menu.innerHTML = `<div class="fnw-dim-menu-hdr">🌀 FNW Dimensions OS — Trocar Dimensão</div>`;

    list.forEach(d => {
      const unlocked = d.status === "active" && ((d.slug === "vendas" || d.slug === "fnw-vendas") ? true : (lic ? hasDimensionAccess(lic, d.slug, d.addon) : false));
      const isActive = d.slug === currentSlug;
      const item = document.createElement("button");
      item.type = "button";
      item.className = "fnw-dim-item" + (isActive ? " active" : "") + (!unlocked ? " locked" : "");
      const badgeTxt = isActive ? "Ativa" : (d.status === "blueprint" ? "Em breve" : (unlocked ? "Abrir" : "🔒 Pro"));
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
          else alert(`🔒 A Dimensão "${d.name}" não está liberada na sua licença atual. Solicite ativação no Cockpit / Compositor de Oferta.`);
          return;
        }
        try { localStorage.setItem(ACTIVE_DIM_KEY, d.slug); } catch {}
        if (typeof cfg.onSwitch === "function") {
          cfg.onSwitch(d);
          return;
        }
        const target = resolveUrl(d.url);
        const sep = target.includes("?") ? "&" : "?";
        window.location.href = `${target}${sep}v=${Date.now()}`;
      });
      menu.appendChild(item);
    });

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
        <div class="fnw-dim-gate-card">
          <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
            <img src="${(opts.brand && opts.brand.logo) || FNW_LOGO_URL}" alt="FNW" style="height:30px;object-fit:contain;" />
            <div>
              <div style="font-size:15px;font-weight:800;">${(opts.brand && opts.brand.name) || "FNW Dimensions OS"}</div>
              <div style="font-size:11.5px;color:var(--fnw-muted,#94a3b8);">Acesso Licenciado • Dimensão: ${opts.slug || "core"}</div>
            </div>
          </div>
          ${opts.reason ? `<div style="padding:8px 10px;border-radius:8px;background:rgba(245,158,11,.12);border:1px solid #f59e0b;font-size:12px;margin-bottom:12px;">${opts.reason}</div>` : ""}
          <label style="font-size:12px;font-weight:700;">E-mail da Licença</label>
          <input id="fnwDimEmail" type="email" value="${saved.email}" placeholder="seu@email.com" />
          <label style="font-size:12px;font-weight:700;">Chave de Licença FNW</label>
          <input id="fnwDimKey" type="text" value="${saved.key}" placeholder="FNW-XXXX-XXXX" />
          <div id="fnwDimGateErr" style="font-size:12px;color:#f87171;min-height:16px;margin-bottom:8px;"></div>
          <button id="fnwDimGateBtn" type="button">Entrar na Dimensão</button>
          <div style="margin-top:10px;text-align:center;">
            <a href="${resolveUrl("index.html")}" style="font-size:12px;color:var(--fnw-accent,#0ea5e9);text-decoration:none;">← Voltar ao Painel Principal</a>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);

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
          if (!hasDimensionAccess(lic, opts.slug, opts.requiredAddon)) {
            err.textContent = `Sua licença está ativa, mas a Dimensão "${opts.slug}" não está liberada nela.`;
            btn.disabled = false;
            btn.textContent = "Entrar na Dimensão";
            return;
          }
          saveCreds(key, email);
          backdrop.remove();
          resolve(lic);
        } catch (e) {
          err.textContent = e.message || "Falha ao validar licença.";
          btn.disabled = false;
          btn.textContent = "Entrar na Dimensão";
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
      @keyframes fnwCamOrbit {
        0%   { transform: rotateX(24deg) rotateY(-16deg) scale(0.82) translateZ(-110px); }
        35%  { transform: rotateX(10deg) rotateY(14deg)  scale(1.16) translateZ(45px); }
        70%  { transform: rotateX(-7deg) rotateY(-8deg)  scale(1.36) translateZ(130px); }
        100% { transform: rotateX(0deg)  rotateY(0deg)   scale(1.52) translateZ(190px); }
      }
      @keyframes fnwRingWarp {
        0%   { transform: translateZ(-280px) scale(0.45) rotate(0deg); opacity: 0; }
        20%  { opacity: .9; }
        85%  { opacity: .6; }
        100% { transform: translateZ(340px) scale(3.1) rotate(175deg); opacity: 0; }
      }
      @keyframes fnwPortalPulse {
        0%,100% { transform: translateZ(40px) scale(1); opacity: .9; }
        50%     { transform: translateZ(65px) scale(1.08); opacity: 1; }
      }
      @keyframes fnwPortalFadeIn { from { opacity: 0; transform: translateY(12px) scale(.96); } to { opacity: 1; transform: translateY(0) scale(1); } }
      @keyframes fnwPortalBar { from { width: 0%; } to { width: 100%; } }
      .fnw-portal-veil {
        position: fixed; inset: 0; z-index: 999999;
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        background: radial-gradient(circle at 50% 45%, #0e2547 0%, #050b18 55%, #02040a 100%);
        color: #f8fafc; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
        overflow: hidden; perspective: 1000px;
        transition: opacity .6s cubic-bezier(.4,0,.2,1), transform .6s cubic-bezier(.4,0,.2,1), filter .6s ease;
      }
      .fnw-portal-veil.closing { opacity: 0; transform: scale(1.65); filter: blur(5px); pointer-events: none; }
      .fnw-portal-tunnel {
        position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
        pointer-events: none; transform-style: preserve-3d;
      }
      .fnw-portal-warp {
        position: absolute; width: 280px; height: 280px; border-radius: 50%;
        border: 1.5px solid rgba(56,189,248,.45);
        box-shadow: 0 0 28px rgba(56,189,248,.2), inset 0 0 24px rgba(16,185,129,.12);
        animation: fnwRingWarp 3.4s cubic-bezier(.25,.1,.25,1) infinite;
      }
      .fnw-portal-warp.w2 { border-color: rgba(16,185,129,.45); animation-delay: -1.1s; }
      .fnw-portal-warp.w3 { border-color: rgba(167,139,250,.45); animation-delay: -2.2s; }
      .fnw-portal-stage-wrap {
        position: relative; width: 270px; height: 270px;
        display: flex; align-items: center; justify-content: center; margin-bottom: 22px;
        transform-style: preserve-3d;
      }
      .fnw-portal-stage {
        position: absolute; inset: 0;
        display: flex; align-items: center; justify-content: center;
        transform-style: preserve-3d;
        animation: fnwCamOrbit 6s cubic-bezier(.22,.61,.36,1) forwards;
      }
      .fnw-portal-ring {
        position: absolute; inset: 0; border-radius: 50%; transform-style: preserve-3d;
      }
      .fnw-portal-ring.r0 {
        inset: -24px; border: 1px solid rgba(56,189,248,.22);
        border-left-color: #38bdf8; border-right-color: #10b981;
        transform: translateZ(-50px) rotateX(55deg);
        animation: fnwPortalSpinCCW 7s linear infinite;
      }
      .fnw-portal-ring.r1 {
        border: 2.5px solid transparent;
        border-top-color: #38bdf8; border-right-color: rgba(56,189,248,.45);
        box-shadow: 0 0 36px rgba(56,189,248,.42);
        transform: translateZ(-15px);
        animation: fnwPortalSpinCW 3.2s linear infinite;
      }
      .fnw-portal-ring.r2 {
        inset: 18px; border: 2px dashed rgba(16,185,129,.78);
        box-shadow: 0 0 26px rgba(16,185,129,.3);
        transform: translateZ(15px);
        animation: fnwPortalSpinCCW 4.6s linear infinite;
      }
      .fnw-portal-ring.r3 {
        inset: 38px; border: 1.5px solid transparent;
        border-bottom-color: #a78bfa; border-left-color: rgba(167,139,250,.55);
        box-shadow: 0 0 22px rgba(167,139,250,.35);
        transform: translateZ(35px);
        animation: fnwPortalSpinCW 2.2s linear infinite;
      }
      .fnw-portal-core {
        position: relative; z-index: 5;
        width: 158px; height: 158px; border-radius: 50%;
        background: radial-gradient(circle, rgba(56,189,248,.28) 0%, rgba(15,23,42,.95) 72%);
        border: 1px solid rgba(56,189,248,.55);
        display: flex; align-items: center; justify-content: center;
        box-shadow: 0 0 58px rgba(14,165,233,.58), inset 0 0 28px rgba(56,189,248,.28);
      }
      .fnw-portal-core img { display: block; margin: 0 auto; height: 88px; width: auto; max-width: 128px; object-fit: contain; filter: drop-shadow(0 0 16px rgba(56,189,248,.7)); }
      .fnw-portal-kicker {
        position: relative; z-index: 4;
        font-size: 12.5px; font-weight: 800; letter-spacing: .28em; text-transform: uppercase;
        color: #ffffff; margin-bottom: 8px; animation: fnwPortalFadeIn .5s ease both;
        text-shadow: 0 2px 16px rgba(0,0,0,.98);
      }
      .fnw-portal-title {
        position: relative; z-index: 4;
        font-size: clamp(30px, 4.8vw, 48px); font-weight: 900; letter-spacing: .12em;
        color: #7dd3fc;
        text-shadow: 0 4px 24px rgba(0,0,0,.98), 0 0 32px rgba(56,189,248,.75), 0 0 52px rgba(14,165,233,.38);
        padding: 4px 18px; border-radius: 12px;
        background: rgba(2, 6, 23, .52); backdrop-filter: blur(4px);
        margin: 0 0 10px; text-align: center; animation: fnwPortalFadeIn .65s ease both;
      }
      .fnw-portal-sub {
        position: relative; z-index: 4;
        font-size: 15px; font-weight: 600; color: #e2e8f0; margin-bottom: 18px;
        text-shadow: 0 2px 14px rgba(0,0,0,.95);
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

  function playDimensionPortalIntro(slug, registry, forceMode) {
    try {
      if (window.self !== window.top && !forceMode) return;
    } catch { return; }

    const params = new URLSearchParams(window.location.search || "");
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

    const durationMs = mode === "boot" ? 6000 : 2500;
    const dims = (registry && Array.isArray(registry.dimensions)) ? registry.dimensions : [];
    const dimObj = dims.find(d => d.slug === slug);
    const dimLabel = dimObj ? `${dimObj.icon || "🌀"} ${dimObj.name}` : (slug || "FNW Dimensions OS");

    const veil = document.createElement("div");
    veil.id = "fnwPortalVeil";
    veil.className = "fnw-portal-veil";
    veil.innerHTML = `
      <button type="button" class="fnw-portal-skip" id="fnwPortalSkipBtn">Pular ✕</button>
      <div class="fnw-portal-tunnel">
        <div class="fnw-portal-warp"></div>
        <div class="fnw-portal-warp w2"></div>
        <div class="fnw-portal-warp w3"></div>
      </div>
      <div class="fnw-portal-stage-wrap">
        <div class="fnw-portal-stage" style="animation-duration:${durationMs}ms;">
          <div class="fnw-portal-ring r0"></div>
          <div class="fnw-portal-ring r1"></div>
          <div class="fnw-portal-ring r2"></div>
          <div class="fnw-portal-ring r3"></div>
        </div>
        <div class="fnw-portal-core">
          <img src="${FNW_LOGO_URL}" alt="FNW" />
        </div>
      </div>
      <div class="fnw-portal-kicker">${mode === "boot" ? "SUITE PROFISSIONAL" : "SUITE PROFISSIONAL"}</div>
      <h1 class="fnw-portal-title">DIMENSIONS OS</h1>
      <div class="fnw-portal-sub">Entrando em <strong>${dimLabel}</strong></div>
      <div class="fnw-portal-bar-wrap">
        <div class="fnw-portal-bar-fill" style="animation-duration:${durationMs}ms;"></div>
      </div>
      <div class="fnw-portal-phase" id="fnwPortalPhase">${mode === "boot" ? "Ativando núcleo dimensional..." : "Sincronizando ferramentas & contexto..."}</div>
    `;
    document.body.appendChild(veil);

    const phaseEl = veil.querySelector("#fnwPortalPhase");
    const timers = [];
    if (mode === "boot" && phaseEl) {
      timers.push(setTimeout(() => { phaseEl.textContent = "Conectando IA compartilhada & Radar B2B..."; }, 1700));
      timers.push(setTimeout(() => { phaseEl.textContent = `Carregando ${dimLabel}...`; }, 3500));
      timers.push(setTimeout(() => { phaseEl.textContent = "Portal estabilizado — Bem-vindo!"; }, 5000));
    }

    const closeVeil = () => {
      timers.forEach(t => clearTimeout(t));
      if (!veil.parentNode) return;
      veil.classList.add("closing");
      setTimeout(() => { if (veil.parentNode) veil.remove(); }, 550);
    };
    veil.querySelector("#fnwPortalSkipBtn").addEventListener("click", closeVeil);
    timers.push(setTimeout(closeVeil, durationMs));
  }

  async function boot(config) {
    const cfg = config || {};
    _activeSlug = cfg.slug || "vendas";
    if (window.FNWThemeKit && document.querySelector("#fnwThemeMount")) {
      window.FNWThemeKit.mount("#fnwThemeMount");
    }
    const registry = await loadRegistry();
    playDimensionPortalIntro(_activeSlug, registry);

    let lic = null;
    if (cfg.requireLicense !== false) {
      const creds = getSavedCreds();
      if (creds) {
        try {
          lic = await validateLicense(creds.key, creds.email, cfg.customApiUrl);
          if (!hasDimensionAccess(lic, _activeSlug, cfg.requiredAddon)) {
            lic = await showLicenseGate(Object.assign({}, cfg, {
              reason: `🔒 A Dimensão "${_activeSlug}" ainda não está liberada para a chave ${creds.key}.`
            }));
          }
        } catch (e) {
          lic = await showLicenseGate(Object.assign({}, cfg, { reason: e.message }));
        }
      } else {
        lic = await showLicenseGate(cfg);
      }
    }

    if (document.querySelector("#fnwDimensionMount")) {
      await mountPortalSwitcher("#fnwDimensionMount", { currentSlug: _activeSlug, license: lic });
    }

    return { ok: true, license: lic, slug: _activeSlug, registry };
  }

  window.FNWDimensions = {
    LICENSE_API,
    CRED_STORAGE_KEY,
    FNW_LOGO_URL,
    boot,
    loadRegistry,
    mountPortalSwitcher,
    playPortalIntro: (slug, mode) => loadRegistry().then(reg => playDimensionPortalIntro(slug || _activeSlug, reg, mode || "boot")),
    hasAddon,
    hasDimensionAccess,
    callIA,
    openWhatsApp,
    openPix,
    saveLocal,
    loadLocal,
    getActiveLicense: () => _activeLicense
  };
})();
