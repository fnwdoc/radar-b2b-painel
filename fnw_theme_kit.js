/* FNW Global Appearance & IA Kit
 * Padrão obrigatório FNW:
 * 1) Menu Aparência (FNW / Escuro / Grafite / Claro + Paleta Pastel + Fundo Livre com Contraste Automático)
 * 2) Contraste explícito em TODOS os campos (input, select, option, textarea, pre, placeholder)
 * 3) FNW IA Kit compartilhado na mesma chave localStorage ("fnw_radar_web_ia_keys_v1") + botão rápido 🔑 IA
 */
(function () {
  const STORE_KEY = "fnw_global_appearance_v1";
  const IA_STORE_KEY = "fnw_radar_web_ia_keys_v1";

  const THEMES = {
    fnw:      { bg: "#0b1120", card: "#111827", card2: "#0f172a", border: "#263449", text: "#f8fafc", muted: "#94a3b8", accent: "#0ea5e9", inBg: "#070e1d", inText: "#f8fafc", inBorder: "#3b4f6e", ph: "#64748b", isLight: false },
    dark:     { bg: "#05070d", card: "#0d1117", card2: "#161b22", border: "#30363d", text: "#f1f5f9", muted: "#8b949e", accent: "#38bdf8", inBg: "#090d14", inText: "#f8fafc", inBorder: "#30363d", ph: "#6e7681", isLight: false },
    graphite: { bg: "#181a1f", card: "#21242b", card2: "#282c34", border: "#3e4451", text: "#f3f4f6", muted: "#9ca3af", accent: "#60a5fa", inBg: "#14161b", inText: "#f9fafb", inBorder: "#4b5263", ph: "#7f8794", isLight: false },
    light:    { bg: "#f1f5f9", card: "#ffffff", card2: "#f8fafc", border: "#cbd5e1", text: "#0f172a", muted: "#475569", accent: "#2563eb", inBg: "#ffffff", inText: "#0f172a", inBorder: "#94a3b8", ph: "#64748b", isLight: true }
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
    return lum > 0.56;
  }
  function shiftHex(hex, amt) {
    const rgb = hexToRgb(hex);
    if (!rgb) return hex;
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
    return "#" + rgb.map(v => clamp(v + amt).toString(16).padStart(2, "0")).join("");
  }

  function loadState() {
    let base = { theme: "fnw", accent: "", customBg: "", scale: 100 };
    try {
      const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (s && s.theme && THEMES[s.theme]) {
        base = {
          theme: s.theme,
          accent: /^#[0-9a-fA-F]{6}$/.test(String(s.accent || "")) ? String(s.accent) : "",
          customBg: /^#[0-9a-fA-F]{6}$/.test(String(s.customBg || "")) ? String(s.customBg) : "",
          scale: Math.max(50, Math.min(140, Number(s.scale) || 100))
        };
      }
    } catch {}
    // Herança automática a partir do FNW Dimensions OS (via query params fnw_theme/fnw_accent/fnw_bg/fnw_scale)
    try {
      const qs = new URLSearchParams(window.location.search || "");
      let changed = false;
      const qt = String(qs.get("fnw_theme") || "").trim().toLowerCase();
      if (qt && THEMES[qt]) { base.theme = qt; changed = true; }
      if (qs.has("fnw_accent")) {
        const qa = String(qs.get("fnw_accent") || "").trim();
        base.accent = /^#[0-9a-fA-F]{6}$/.test(qa) ? qa : "";
        changed = true;
      }
      if (qs.has("fnw_bg")) {
        const qb = String(qs.get("fnw_bg") || "").trim();
        base.customBg = /^#[0-9a-fA-F]{6}$/.test(qb) ? qb : "";
        changed = true;
      }
      if (qs.has("fnw_scale")) {
        const qsc = Number(qs.get("fnw_scale"));
        if (Number.isFinite(qsc) && qsc >= 50 && qsc <= 140) {
          base.scale = Math.round(qsc);
          changed = true;
        }
      }
      if (changed) {
        saveState(base);
        // Mantém a URL limpa preservando email, key, open e demais parâmetros
        ["fnw_theme", "fnw_accent", "fnw_bg", "fnw_scale"].forEach(k => qs.delete(k));
        const cleanQuery = qs.toString();
        const cleanUrl = window.location.pathname + (cleanQuery ? "?" + cleanQuery : "") + (window.location.hash || "");
        try { window.history.replaceState(null, "", cleanUrl); } catch {}
      }
    } catch {}
    return base;
  }
  function saveState(st) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch {}
  }

  // ===== FNW IA KIT COMPARTILHADO =====
  function getIaKeys() {
    try {
      const k = JSON.parse(localStorage.getItem(IA_STORE_KEY) || "{}");
      return { gemini: String(k.gemini || "").trim(), openrouter: String(k.openrouter || "").trim() };
    } catch { return { gemini: "", openrouter: "" }; }
  }
  function saveIaKeys(gemini, openrouter) {
    try {
      localStorage.setItem(IA_STORE_KEY, JSON.stringify({
        gemini: String(gemini || "").trim(),
        openrouter: String(openrouter || "").trim()
      }));
    } catch {}
    refreshIaBadges();
  }
  const LICENSE_API_IA = "https://script.google.com/macros/s/AKfycby2_Ac3uSksuJCybRcX1djvKyD2c86oX44hwrG2kNYdYNcP5giT-grBu5u8tvpz6_nU/exec";
  const LICENSE_CRED_KEY = "fnw_radar_b2b_license_cred_v1";

  function getSavedLicenseCreds() {
    try {
      const c = JSON.parse(localStorage.getItem(LICENSE_CRED_KEY) || "null");
      if (c && c.key && c.email) {
        return {
          key: String(c.key).trim(),
          email: String(c.email).trim(),
          cliente: String(c.cliente || c.empresa || "").trim()
        };
      }
    } catch {}
    return null;
  }

  const LIC_META_CACHE_KEY = "fnw_lic_meta_cache_v1";
  let _licMetaMem = null;
  let _licMetaFetching = null;

  function _readLicMetaCache(key, email) {
    try {
      const raw = JSON.parse(sessionStorage.getItem(LIC_META_CACHE_KEY) || "null");
      if (raw && raw.key === key && raw.email === email && (Date.now() - Number(raw.ts || 0)) < 300000) {
        return raw.data || null;
      }
    } catch {}
    return null;
  }

  function _writeLicMetaCache(key, email, data) {
    try {
      sessionStorage.setItem(LIC_META_CACHE_KEY, JSON.stringify({ key, email, ts: Date.now(), data }));
    } catch {}
  }

  async function fetchLicenseMetaSilently(force) {
    const cred = getSavedLicenseCreds();
    if (!cred) { _licMetaMem = null; refreshLicenseBadges(); return null; }
    if (!force) {
      const cached = _readLicMetaCache(cred.key, cred.email);
      if (cached) { _licMetaMem = cached; refreshLicenseBadges(); return cached; }
    }
    if (_licMetaFetching) return _licMetaFetching;
    _licMetaFetching = fetch(`${LICENSE_API_IA}?key=${encodeURIComponent(cred.key)}&email=${encodeURIComponent(cred.email)}`)
      .then(r => r.json())
      .then(d => {
        if (d && typeof d === "object") {
          _licMetaMem = d;
          _writeLicMetaCache(cred.key, cred.email, d);
          if (d.valid && (d.cliente || d.empresa)) {
            try {
              const cur = JSON.parse(localStorage.getItem(LICENSE_CRED_KEY) || "{}");
              if (cur && cur.key === cred.key && !cur.cliente) {
                cur.cliente = d.cliente || d.empresa;
                localStorage.setItem(LICENSE_CRED_KEY, JSON.stringify(cur));
              }
            } catch {}
          }
          refreshLicenseBadges();
        }
        return d;
      })
      .catch(() => null)
      .finally(() => { _licMetaFetching = null; });
    return _licMetaFetching;
  }

  function _escLicHtml(s) {
    return String(s || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m]));
  }

  function _maskLicKey(k) {
    const s = String(k || "").trim();
    if (!s) return "••••";
    const parts = s.split("-");
    if (parts.length >= 2) return parts[0] + "-" + parts.slice(1).map(() => "••••").join("-");
    return s.slice(0, 3) + "••••••";
  }

  function refreshLicenseBadges() {
    const cred = getSavedLicenseCreds();
    const meta = (_licMetaMem && cred && _licMetaMem._keyMatch !== false) ? _licMetaMem : (cred ? _readLicMetaCache(cred.key, cred.email) : null);
    document.querySelectorAll(".fnw-lic-trigger").forEach(btn => {
      if (!cred) {
        btn.classList.remove("lic-ok", "lic-bad");
        btn.classList.add("lic-none");
        btn.innerHTML = `<span class="fnw-lic-dot"></span><span>Sem Licença</span>`;
        btn.title = "Nenhuma licença conectada — clique para conectar sua chave FNW";
      } else if (meta && meta.valid === false) {
        btn.classList.remove("lic-ok", "lic-none");
        btn.classList.add("lic-bad");
        btn.innerHTML = `<span class="fnw-lic-dot"></span><span>Licença Inválida</span>`;
        btn.title = "Licença inválida ou expirada — clique para ver ou trocar";
      } else {
        btn.classList.remove("lic-bad", "lic-none");
        btn.classList.add("lic-ok");
        const cli = (meta && (meta.cliente || meta.empresa)) || cred.cliente || "";
        const label = cli ? (cli.length > 26 ? cli.slice(0, 25) + "…" : cli) : "Licença Ativa";
        btn.innerHTML = `<span class="fnw-lic-dot"></span><span>${_escLicHtml(label)}</span>`;
        btn.title = `Licença ativa: ${cli || "Conta conectada"} — clique para revelar/copiar a chave ou trocar`;
      }
    });
    document.querySelectorAll(".fnw-lic-info-body").forEach(box => {
      if (!cred) {
        box.innerHTML = `
          <div style="padding:8px 10px;border-radius:9px;background:#fef3c7;border:1px solid #f59e0b;color:#78350f;font-size:11.5px;line-height:1.4;">
            <strong>⚠️ Nenhuma licença ativa</strong><br/>Conecte sua chave e e-mail abaixo para sincronizar todos os módulos e Dimensões.
          </div>`;
        return;
      }
      const isBad = meta && meta.valid === false;
      const cli = (meta && (meta.cliente || meta.empresa)) || cred.cliente || "Operador Licenciado";
      const tier = (meta && (meta.tier_label || meta.plano || meta.tier)) || "";
      const exp = (meta && (meta.validade || meta.expires_at || meta.expira_em)) || "";
      const masked = _maskLicKey(cred.key);
      box.innerHTML = `
        <div style="padding:8px 10px;border-radius:9px;background:${isBad ? "#fee2e2" : "#ecfdf5"};border:1px solid ${isBad ? "#ef4444" : "#10b981"};color:${isBad ? "#991b1b" : "#065f46"};font-size:11.5px;font-weight:800;margin-bottom:8px;">
          ${isBad ? "❌ Licença expirada ou inválida" : "✅ Licença Ativa e Sincronizada"}
        </div>
        <div style="display:grid;gap:5px;font-size:11.5px;color:#334155;">
          <div><strong style="color:#0f172a;">Conta:</strong> ${_escLicHtml(cli)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:4px;">
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong style="color:#0f172a;">Chave:</strong> <code class="fnw-lic-key-val" data-revealed="0" data-key="${_escLicHtml(cred.key)}" data-masked="${_escLicHtml(masked)}" style="font-size:11px;background:#f1f5f9;padding:1px 5px;border-radius:4px;color:#0f172a;">${_escLicHtml(masked)}</code></span>
            <span style="display:inline-flex;gap:3px;flex-shrink:0;">
              <button type="button" class="fnw-ap-reset fnw-lic-reveal" title="Mostrar ou ocultar número da chave (proteção em call)">👁️</button>
              <button type="button" class="fnw-ap-reset fnw-lic-copy" data-key="${_escLicHtml(cred.key)}" title="Copiar chave sem exibir na tela">📋</button>
            </span>
          </div>
          <div style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"><strong style="color:#0f172a;">E-mail:</strong> ${_escLicHtml(cred.email)}</div>
          ${tier ? `<div><strong style="color:#0f172a;">Plano:</strong> ${_escLicHtml(tier)}</div>` : ""}
          ${exp ? `<div><strong style="color:#0f172a;">Validade:</strong> ${_escLicHtml(String(exp).slice(0, 10))}</div>` : ""}
        </div>`;
      box.querySelector(".fnw-lic-reveal")?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const codeEl = box.querySelector(".fnw-lic-key-val");
        if (!codeEl) return;
        const rev = codeEl.getAttribute("data-revealed") === "1";
        codeEl.setAttribute("data-revealed", rev ? "0" : "1");
        codeEl.textContent = rev ? codeEl.getAttribute("data-masked") : codeEl.getAttribute("data-key");
        ev.currentTarget.textContent = rev ? "👁️" : "🙈";
      });
      box.querySelector(".fnw-lic-copy")?.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const k = ev.currentTarget.getAttribute("data-key") || "";
        navigator.clipboard?.writeText(k).then(() => {
          ev.currentTarget.textContent = "✅";
          setTimeout(() => { ev.currentTarget.textContent = "📋"; }, 1300);
        }).catch(() => {});
      });
    });
  }

  function refreshIaBadges() {
    const k = getIaKeys();
    const hasOwnKey = !!(k.gemini || k.openrouter);
    const hasLic = !!getSavedLicenseCreds();
    document.querySelectorAll(".fnw-ia-trigger").forEach(btn => {
      if (hasOwnKey) {
        btn.textContent = "🔑 IA: Chave Própria";
        btn.style.borderColor = "#10b981";
      } else if (hasLic) {
        btn.textContent = "🔑 IA: Nuvem FNW";
        btn.style.borderColor = "#0ea5e9";
      } else {
        btn.textContent = "🔑 IA: Configurar";
        btn.style.borderColor = "#f59e0b";
      }
    });
  }
  async function callIa(prompt, opts = {}) {
    const expectJson = !!opts.expectJson;
    const { gemini, openrouter } = getIaKeys();
    if (!gemini && !openrouter) {
      const lic = getSavedLicenseCreds();
      if (lic) {
        const res = await fetch(LICENSE_API_IA, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "proxy_ia_licenciado",
            key: lic.key,
            email: lic.email,
            prompt,
            expectJson
          })
        });
        const j = await res.json();
        if (j && j.ok && j.resultado) return String(j.resultado).trim();
        throw new Error((j && j.error) || "Erro na IA Nuvem FNW. Você também pode colar sua chave própria em '🔑 IA'.");
      }
      throw new Error("Nenhuma chave de IA configurada. Clique em '🔑 IA' no topo para colar sua chave Gemini ou OpenRouter.");
    }
    if (gemini) {
      let candidates = [];
      try {
        const lmRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(gemini)}`);
        const lmData = await lmRes.json();
        if (Array.isArray(lmData.models)) {
          const valid = lmData.models
            .filter(m => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes("generateContent"))
            .map(m => m.name.replace(/^models\//, ""))
            .filter(n => n.includes("gemini") && n.includes("flash") && !/gemini-(1\.|2\.0)/i.test(n) && !/(omni|image|tts|audio)/i.test(n));
          const verScore = (name) => {
            const m = name.match(/gemini-(\d+(?:\.\d+)?)/i);
            return (m ? parseFloat(m[1]) : 0) + (name.includes("lite") ? 0.04 : 0.06) + (/(exp|preview)/i.test(name) ? 0 : 0.02);
          };
          valid.sort((a, b) => verScore(b) - verScore(a));
          candidates = valid.slice(0, 4);
        }
      } catch {}
      if (!candidates.length) candidates = ["gemini-2.5-flash", "gemini-2.5-flash-lite"];
      let lastErr = "Erro na API Gemini.";
      for (const mdl of candidates) {
        const bodyObj = { contents: [{ parts: [{ text: prompt }] }] };
        if (expectJson) bodyObj.generationConfig = { responseMimeType: "application/json", temperature: 0.35, maxOutputTokens: 4096 };
        const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${mdl}:generateContent?key=${encodeURIComponent(gemini)}`, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bodyObj)
        });
        const j = await res.json();
        if (!j.error) {
          const txt = j?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("\n") || "";
          if (txt) return txt.trim();
        } else lastErr = `${mdl}: ${j.error.message || lastErr}`;
      }
      if (!openrouter) throw new Error(lastErr);
    }
    const orBody = { model: "openai/gpt-4o-mini", messages: [{ role: "user", content: prompt }] };
    if (expectJson) orBody.response_format = { type: "json_object" };
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${openrouter}`, "HTTP-Referer": location.href, "X-Title": "FNW IA Kit" },
      body: JSON.stringify(orBody)
    });
    const j = await res.json();
    if (j.error) throw new Error(j.error.message || "Erro na API OpenRouter.");
    return (j?.choices?.[0]?.message?.content || "").trim();
  }

  function injectBaseStyles() {
    if (document.getElementById("fnwThemeKitStyles")) return;
    const st = document.createElement("style");
    st.id = "fnwThemeKitStyles";
    st.textContent = `
      .fnw-kit-bar { display: inline-flex; align-items: center; gap: 6px; position: relative; flex-wrap: wrap; }
      .fnw-ap-wrap, .fnw-ia-wrap, .fnw-lic-wrap { position: relative; display: inline-block; }
      .fnw-ap-menu, .fnw-ia-menu, .fnw-lic-menu {
        display: none; position: absolute; top: calc(100% + 6px); right: 0; width: 286px; box-sizing: border-box !important;
        background: #ffffff !important; color: #0f172a !important; border: 1px solid #cbd5e1 !important;
        border-radius: 14px; padding: 13px; box-shadow: 0 18px 40px rgba(2,6,23,.38); z-index: 9999; text-align: left;
      }
      .fnw-ap-menu.open, .fnw-ia-menu.open, .fnw-lic-menu.open { display: block; }
      .fnw-lic-trigger {
        display: inline-flex !important; align-items: center !important; gap: 6px !important;
        padding: 4px 10px !important; border-radius: 999px !important; font-size: 11px !important; font-weight: 800 !important;
        cursor: pointer !important; white-space: nowrap !important; width: auto !important; margin: 0 !important;
        max-width: 340px; overflow: hidden; text-overflow: ellipsis; transition: .15s;
        background: rgba(16,185,129,.15) !important; border: 1px solid rgba(16,185,129,.58) !important; color: #34d399 !important;
      }
      .fnw-lic-brand-host { flex-wrap: wrap !important; row-gap: 4px !important; }
      .fnw-lic-brand-slot { margin-left: 6px; display: inline-flex; align-items: center; flex-shrink: 0; }
      body.fnw-themed[data-fnw-light="1"] .fnw-lic-trigger.lic-ok {
        background: #d1fae5 !important; border-color: #10b981 !important; color: #065f46 !important;
      }
      .fnw-lic-trigger.lic-none {
        background: rgba(245,158,11,.14) !important; border-color: rgba(245,158,11,.6) !important; color: #fbbf24 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .fnw-lic-trigger.lic-none {
        background: #fef3c7 !important; border-color: #f59e0b !important; color: #92400e !important;
      }
      .fnw-lic-trigger.lic-bad {
        background: rgba(239,68,68,.16) !important; border-color: rgba(239,68,68,.65) !important; color: #fca5a5 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .fnw-lic-trigger.lic-bad {
        background: #fee2e2 !important; border-color: #ef4444 !important; color: #991b1b !important;
      }
      .fnw-lic-dot {
        width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; background: #10b981;
        box-shadow: 0 0 0 3px rgba(16,185,129,.22);
      }
      .fnw-lic-trigger.lic-none .fnw-lic-dot { background: #f59e0b; box-shadow: 0 0 0 3px rgba(245,158,11,.22); }
      .fnw-lic-trigger.lic-bad .fnw-lic-dot { background: #ef4444; box-shadow: 0 0 0 3px rgba(239,68,68,.22); }
      .fnw-lic-menu input,
      body.fnw-themed .fnw-lic-menu input:not([type="color"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]) {
        background: #ffffff !important; color: #0f172a !important; border: 1px solid #94a3b8 !important;
        padding: 7px 9px !important; border-radius: 7px !important; font-size: 12px !important; width: 100% !important; margin-bottom: 6px; box-sizing: border-box !important;
      }
      .fnw-lic-menu input::placeholder,
      body.fnw-themed .fnw-lic-menu input::placeholder { color: #64748b !important; opacity: 1 !important; }
      .fnw-ap-lbl { font-size: 10.5px; font-weight: 800; letter-spacing: .05em; color: #475569 !important; text-transform: uppercase; margin: 10px 0 6px; }
      .fnw-ap-lbl:first-child { margin-top: 0; }
      .fnw-ap-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
      .fnw-ap-tbtn {
        border: 1px solid #cbd5e1 !important; background: #f8fafc !important; color: #0f172a !important; border-radius: 9px;
        padding: 7px 8px; font-size: 12px; font-weight: 700; cursor: pointer; transition: .15s; width: auto !important; margin: 0 !important;
      }
      .fnw-ap-tbtn.active { background: #475569 !important; color: #ffffff !important; border-color: #475569 !important; }
      .fnw-ap-swatches {
        display: flex; align-items: center; justify-content: space-between; gap: 6px;
        border: 1px solid #e2e8f0; border-radius: 10px; padding: 7px 9px; background: #f8fafc;
      }
      .fnw-ap-dot {
        width: 24px !important; height: 24px !important; min-width: 24px !important; border-radius: 50% !important;
        border: 2px solid transparent !important; cursor: pointer; padding: 0 !important; margin: 0 !important;
      }
      .fnw-ap-dot.active { border-color: #0f172a !important; transform: scale(1.1); }
      .fnw-ap-row {
        display: flex; align-items: center; justify-content: space-between; gap: 8px;
        border: 1px solid #e2e8f0; border-radius: 10px; padding: 6px 9px; background: #f8fafc; font-size: 12px; color: #334155;
      }
      .fnw-ap-reset {
        border: 1px solid #cbd5e1 !important; background: #ffffff !important; color: #0f172a !important; border-radius: 7px;
        padding: 4px 9px !important; font-size: 11px !important; font-weight: 700; cursor: pointer; width: auto !important; margin: 0 !important;
      }
      .fnw-ap-scale-bar {
        display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px;
      }
      .fnw-ap-sbtn {
        border: 1px solid #cbd5e1 !important; background: #f8fafc !important; color: #0f172a !important; border-radius: 8px;
        padding: 6px 4px !important; font-size: 11.5px !important; font-weight: 700; cursor: pointer; transition: .15s;
        width: auto !important; margin: 0 !important; text-align: center;
      }
      .fnw-ap-sbtn.active { background: #475569 !important; color: #ffffff !important; border-color: #475569 !important; }
      .fnw-ia-menu input,
      body.fnw-themed .fnw-ia-menu input:not([type="color"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]) {
        background: #ffffff !important; color: #0f172a !important; border: 1px solid #94a3b8 !important;
        padding: 7px 9px !important; border-radius: 7px !important; font-size: 12px !important; width: 100% !important; margin-bottom: 7px; box-sizing: border-box !important;
      }
      .fnw-ia-menu input::placeholder,
      body.fnw-themed .fnw-ia-menu input::placeholder { color: #64748b !important; opacity: 1 !important; }

      /* ===== CONTRASTE RIGOROSO GLOBAL EM TODOS OS CAMPOS E BLOCOS ===== */
      body.fnw-themed {
        background: var(--fnw-bg) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed header.topbar,
      body.fnw-themed .topbar,
      body.fnw-themed nav.nav,
      body.fnw-themed .panel,
      body.fnw-themed .card,
      body.fnw-themed .gate-card,
      body.fnw-themed .modal-card,
      body.fnw-themed #genModal > div,
      body.fnw-themed #refinarModal > div,
      body.fnw-themed #contratoModal > div,
      body.fnw-themed #deckModal > div,
      body.fnw-themed #videoModal > div,
      body.fnw-themed #iaActivationModal > div,
      body.fnw-themed #addonUpsellPanelModal > div,
      body.fnw-themed #addonsDropdown,
      body.fnw-themed #configDropdown,
      body.fnw-themed #replaceDropdown,
      body.fnw-themed .channels-menu,
      body.fnw-themed .kpi-card,
      body.fnw-themed .stage-wrap,
      body.fnw-themed .icp-bar,
      body.fnw-themed .empty-state {
        background: var(--fnw-card) !important;
        border-color: var(--fnw-border) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed nav.nav {
        background: var(--fnw-card2) !important;
        border-bottom-color: var(--fnw-border) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed nav.nav .brand { color: var(--fnw-text) !important; }
      body.fnw-themed .gate-overlay {
        background: var(--fnw-bg) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed .gate-card h1,
      body.fnw-themed .gate-card h2,
      body.fnw-themed .gate-card p,
      body.fnw-themed .modal-card h1,
      body.fnw-themed .modal-card h2,
      body.fnw-themed .modal-card h3,
      body.fnw-themed .modal-card p {
        color: var(--fnw-text) !important;
      }
      body.fnw-themed .modal-card * { box-sizing: border-box; }
      body.fnw-themed .modal-card input:not([type="checkbox"]):not([type="radio"]):not([type="color"]),
      body.fnw-themed .modal-card select,
      body.fnw-themed .modal-card textarea {
        width: 100% !important;
        max-width: 100% !important;
      }
      body.fnw-themed #genModal > div > div[style*="background:#0f172a"],
      body.fnw-themed #webGenStatus,
      body.fnw-themed #contratoPane1,
      body.fnw-themed #deckStatus,
      body.fnw-themed #videoStatus {
        background: var(--fnw-card2) !important;
        border-color: var(--fnw-border) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed #genModal > div strong,
      body.fnw-themed #refinarModal > div strong,
      body.fnw-themed #contratoModal > div strong,
      body.fnw-themed #deckModal > div strong,
      body.fnw-themed #videoModal > div h3 {
        color: var(--fnw-text) !important;
      }
      body.fnw-themed #genModal > div > div:first-child,
      body.fnw-themed #refinarModal > div > div:first-child,
      body.fnw-themed #contratoModal > div > div:first-child,
      body.fnw-themed #deckModal > div > div:first-child {
        border-bottom-color: var(--fnw-border) !important;
      }
      body.fnw-themed .scene-card,
      body.fnw-themed .queue-item,
      body.fnw-themed .funnel-step,
      body.fnw-themed .sim-box,
      body.fnw-themed .decisor-box,
      body.fnw-themed .dor-box,
      body.fnw-themed .detail-row,
      body.fnw-themed .teleprompter-live,
      body.fnw-themed .total-box,
      body.fnw-themed pre {
        background: var(--fnw-card2) !important;
        border-color: var(--fnw-border) !important;
        color: var(--fnw-text) !important;
      }
      body.fnw-themed input:not([type="color"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]),
      body.fnw-themed select,
      body.fnw-themed textarea {
        background: var(--fnw-in-bg) !important;
        color: var(--fnw-in-text) !important;
        border-color: var(--fnw-in-border) !important;
      }
      body.fnw-themed select option {
        background: var(--fnw-in-bg) !important;
        color: var(--fnw-in-text) !important;
      }
      body.fnw-themed input::placeholder,
      body.fnw-themed textarea::placeholder {
        color: var(--fnw-ph) !important;
        opacity: 1 !important;
      }
      body.fnw-themed label,
      body.fnw-themed .lbl,
      body.fnw-themed .kpi-lbl,
      body.fnw-themed .kpi-sub,
      body.fnw-themed .card-sub,
      body.fnw-themed .q-meta,
      body.fnw-themed .hint,
      body.fnw-themed .sub,
      body.fnw-themed .expand-hint {
        color: var(--fnw-muted) !important;
      }
      body.fnw-themed h1, body.fnw-themed h2, body.fnw-themed h3,
      body.fnw-themed .card-title, body.fnw-themed .kpi-val, body.fnw-themed .q-title {
        color: var(--fnw-text);
      }
      body.fnw-themed[data-fnw-light="1"] .btn:not(.btn-primary):not(.btn-success):not(.btn-rec):not(.btn-green):not(.btn-amber),
      body.fnw-themed[data-fnw-light="1"] .tab-btn:not(.active),
      body.fnw-themed[data-fnw-light="1"] .filter-pill:not(.active) {
        background: #e2e8f0 !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
      }
      body.fnw-themed[data-fnw-light="1"] #addonsDropdown,
      body.fnw-themed[data-fnw-light="1"] #replaceDropdown {
        background: #ffffff !important;
        border-color: #cbd5e1 !important;
        color: #0f172a !important;
      }
      body.fnw-themed[data-fnw-light="1"] .license-badge {
        background: #d1fae5 !important;
        border-color: #10b981 !important;
        color: #065f46 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .btn-success {
        background: #059669 !important;
        border-color: #047857 !important;
        color: #ffffff !important;
      }
      body.fnw-themed[data-fnw-light="1"] .city-pill {
        background: #e0f2fe !important;
        border-color: #38bdf8 !important;
        color: #0369a1 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .decisor-box strong,
      body.fnw-themed[data-fnw-light="1"] .detail-row strong {
        color: #0f172a !important;
      }
      body.fnw-themed[data-fnw-light="1"] .decisor-box span,
      body.fnw-themed[data-fnw-light="1"] .dor-box .lbl {
        color: #475569 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .crm-strip {
        background: var(--fnw-card2) !important;
        border: 1px solid var(--fnw-border) !important;
      }
      body.fnw-themed[data-fnw-light="1"] .btn-paste-chat {
        background: #e2e8f0 !important;
        border-color: #94a3b8 !important;
        color: #0f172a !important;
      }
      body.fnw-themed[data-fnw-light="1"] .btn-paste-chat:hover {
        background: #cbd5e1 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .crm-note-preview {
        background: #fef3c7 !important;
        border-color: #f59e0b !important;
        color: #78350f !important;
      }
      body.fnw-themed[data-fnw-light="1"] .cnpj-copy {
        background: #e2e8f0 !important;
        border-color: #94a3b8 !important;
        color: #0f172a !important;
      }
      body.fnw-themed[data-fnw-light="1"] .btn-site {
        background: #e0f2fe !important;
        border-color: #38bdf8 !important;
        color: #0369a1 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .channels-menu {
        background: #ffffff !important;
        border-color: #cbd5e1 !important;
      }
      body.fnw-themed[data-fnw-light="1"] .chan-item {
        color: #0f172a !important;
      }
      body.fnw-themed[data-fnw-light="1"] .chan-item:hover {
        background: #f1f5f9 !important;
      }
      body.fnw-themed .btn-primary,
      body.fnw-themed .btn-big-import,
      body.fnw-themed .tab-btn.active,
      body.fnw-themed .filter-pill.active {
        background: var(--fnw-accent) !important;
        border-color: var(--fnw-accent) !important;
        color: #ffffff !important;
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
    const border = state.customBg ? shiftHex(bg, isLight ? -30 : 38) : base.border;
    const text = isLight ? "#0f172a" : "#f8fafc";
    const muted = isLight ? "#475569" : "#94a3b8";
    const accent = state.accent || base.accent;
    const inBg = state.customBg ? (isLight ? "#ffffff" : shiftHex(bg, -8)) : base.inBg;
    const inText = isLight ? "#0f172a" : "#f8fafc";
    const inBorder = isLight ? "#94a3b8" : shiftHex(border, 16);
    const ph = isLight ? "#64748b" : "#94a3b8";

    const root = document.documentElement.style;
    root.setProperty("--fnw-bg", bg);
    root.setProperty("--fnw-card", card);
    root.setProperty("--fnw-card2", card2);
    root.setProperty("--fnw-border", border);
    root.setProperty("--fnw-text", text);
    root.setProperty("--fnw-muted", muted);
    root.setProperty("--fnw-accent", accent);
    root.setProperty("--fnw-in-bg", inBg);
    root.setProperty("--fnw-in-text", inText);
    root.setProperty("--fnw-in-border", inBorder);
    root.setProperty("--fnw-ph", ph);
    root.setProperty("--fnw-input-bg", inBg);
    root.setProperty("--fnw-input-text", inText);
    root.setProperty("--fnw-input-border", inBorder);
    root.setProperty("--fnw-placeholder", ph);

    root.setProperty("--bg", bg);
    root.setProperty("--card", card);
    root.setProperty("--card2", card2);
    root.setProperty("--border", border);
    root.setProperty("--text", text);
    root.setProperty("--muted", muted);

    const sc = Math.max(50, Math.min(140, Number(state.scale) || 100));
    root.setProperty("--fnw-scale", (sc / 100).toFixed(2));
    document.documentElement.style.zoom = sc === 100 ? "" : String(sc / 100);

    document.body.classList.add("fnw-themed");
    document.body.setAttribute("data-fnw-theme", state.theme);
    document.body.setAttribute("data-fnw-light", isLight ? "1" : "0");
    document.body.setAttribute("data-fnw-scale", String(sc));
    document.body.setAttribute("data-fnw-compact", sc <= 85 ? "1" : "0");
    refreshMenus(state);
  }

  function refreshMenus(state) {
    const sc = Math.max(50, Math.min(140, Number(state.scale) || 100));
    document.querySelectorAll(".fnw-ap-tbtn").forEach(b => b.classList.toggle("active", b.dataset.theme === state.theme));
    document.querySelectorAll(".fnw-ap-dot").forEach(d => d.classList.toggle("active", d.dataset.color === state.accent));
    document.querySelectorAll(".fnw-ap-sbtn[data-scale]").forEach(b => b.classList.toggle("active", Number(b.dataset.scale) === sc));
    document.querySelectorAll(".fnw-ap-scale-val").forEach(el => el.textContent = sc + "%");
    document.querySelectorAll(".fnw-ap-scale-range").forEach(inp => { inp.value = String(sc); });
    document.querySelectorAll(".fnw-ap-bgpicker").forEach(inp => inp.value = state.customBg || (THEMES[state.theme] || THEMES.fnw).bg);
    document.querySelectorAll(".fnw-ap-acpicker").forEach(inp => inp.value = state.accent || (THEMES[state.theme] || THEMES.fnw).accent);
  }

  function mount(selector, opts = {}) {
    injectBaseStyles();
    const host = typeof selector === "string" ? document.querySelector(selector) : selector;
    if (!host) return;
    const showIa = opts.showIa !== false;
    const _pathLowLic = (window.location.pathname || "").toLowerCase();
    const _isPublicLpOrRoot = /\/(index\.html)?$|demo_lp|lp_saude|dimensions_radar|b2b_club|lead_club|checkout_fnw/.test(_pathLowLic);
    const showLicense = (opts.showLicense !== undefined) ? !!opts.showLicense : !_isPublicLpOrRoot;

    const bar = document.createElement("span");
    bar.className = "fnw-kit-bar";
    bar.innerHTML = `
      ${showIa ? `
      <div class="fnw-ia-wrap">
        <button type="button" class="btn fnw-ia-trigger" style="padding:6px 10px;font-size:12px;width:auto;margin:0;">🔑 IA</button>
        <div class="fnw-ia-menu">
          <div class="fnw-ap-lbl">🔑 Chave Gemini (IA Compartilhada)</div>
          <div style="font-size:11px;color:#475569;margin-bottom:8px;">Salve aqui sua chave Gemini para ativar automaticamente todos os módulos FNW.</div>
          <input type="password" class="fnw-ia-gem" placeholder="Chave Gemini (AIza... ou AQ....)" />
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;">
            <a href="https://aistudio.google.com/apikey" target="_blank" style="font-size:11px;color:#0284c7;text-decoration:none;">↗ Criar chave Gemini</a>
            <button type="button" class="fnw-ap-reset fnw-ia-save" style="background:#0284c7 !important;color:#fff !important;border-color:#0284c7 !important;">Salvar</button>
          </div>
          <div style="margin-top:8px;padding-top:7px;border-top:1px solid #e2e8f0;font-size:10.5px;color:#64748b;display:flex;justify-content:space-between;align-items:center;">
            <span>OpenRouter / Modo Warp:</span>
            <button type="button" class="fnw-ia-adv-btn" style="background:none;border:none;color:#0284c7;font-size:10.5px;font-weight:700;cursor:pointer;padding:0;text-decoration:underline;">Abrir Ativação IA →</button>
          </div>
        </div>
      </div>` : ""}
      <div class="fnw-ap-wrap">
        <button type="button" class="btn fnw-ap-trigger" style="padding:6px 10px;font-size:12px;width:auto;margin:0;">🎨 Aparência ▾</button>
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
          <div class="fnw-ap-lbl" style="display:flex;justify-content:space-between;align-items:center;">
            <span>Fonte &amp; Escala</span>
            <span class="fnw-ap-scale-val" style="font-family:ui-monospace,monospace;color:#0284c7;">100%</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px;margin-bottom:7px;padding:6px 8px;border:1px solid #e2e8f0;border-radius:9px;background:#f8fafc;">
            <span style="font-size:10px;font-weight:800;color:#64748b;">50%</span>
            <input type="range" class="fnw-ap-scale-range" min="50" max="140" step="1" value="100" title="Arraste livremente para ajustar o tamanho de fonte e escala (50% a 140%)" style="flex:1;margin:0;padding:0;accent-color:#0284c7;cursor:pointer;" />
            <span style="font-size:10px;font-weight:800;color:#64748b;">140%</span>
          </div>
          <div class="fnw-ap-scale-bar">
            <button type="button" class="fnw-ap-sbtn fnw-ap-sminus" title="Diminuir fonte/escala (−2%)">A−</button>
            <button type="button" class="fnw-ap-sbtn" data-scale="65" title="Ultra compacto (ideal no Antigravity)">65%</button>
            <button type="button" class="fnw-ap-sbtn" data-scale="80" title="Compacto (painel lateral)">80%</button>
            <button type="button" class="fnw-ap-sbtn" data-scale="100" title="Tamanho padrão">100%</button>
            <button type="button" class="fnw-ap-sbtn fnw-ap-splus" title="Aumentar fonte/escala (+2%)">A+</button>
          </div>
          <div class="fnw-ap-lbl">Cor do Fundo (Contraste Automático)</div>
          <div class="fnw-ap-row">
            <label style="display:flex;align-items:center;gap:7px;cursor:pointer;margin:0;color:#334155 !important;">
              <input type="color" class="fnw-ap-bgpicker" style="width:24px;height:22px;padding:0;border:1px solid #cbd5e1;border-radius:5px;cursor:pointer;" />
              <span>Fundo livre</span>
            </label>
            <button type="button" class="fnw-ap-reset">Padrão</button>
          </div>
        </div>
      </div>
    `;
    host.appendChild(bar);

    // Monta o selo da Licença Ativa SEMPRE VISÍVEL logo após o Logo + Título (nunca escondido no menu ☰ nem apertado nos botões da direita)
    let licWrap = null;
    if (showLicense && !document.querySelector(".fnw-lic-wrap")) {
      licWrap = document.createElement("div");
      licWrap.className = "fnw-lic-wrap fnw-lic-brand-slot";
      licWrap.innerHTML = `
        <button type="button" class="fnw-lic-trigger lic-none" title="Licença ativa FNW">
          <span class="fnw-lic-dot"></span><span>Licença</span>
        </button>
        <div class="fnw-lic-menu">
          <div class="fnw-ap-lbl">🛡️ Licença Ativa FNW</div>
          <div class="fnw-lic-info-body"></div>
          <div style="margin-top:9px;padding-top:8px;border-top:1px solid #e2e8f0;">
            <button type="button" class="fnw-ap-reset fnw-lic-toggle-form" style="width:100% !important;text-align:center;margin-bottom:6px !important;">🔄 Trocar / Conectar Licença</button>
            <div class="fnw-lic-form" style="display:none;margin-top:6px;">
              <input type="password" class="fnw-lic-inp-key" placeholder="Chave (ex.: FNW-XXXX-XXXX)" />
              <input type="email" class="fnw-lic-inp-email" placeholder="E-mail da licença" />
              <div style="display:flex;gap:6px;margin-top:2px;">
                <button type="button" class="fnw-ap-reset fnw-lic-save" style="flex:1;background:#0284c7 !important;color:#fff !important;border-color:#0284c7 !important;">Salvar &amp; Aplicar</button>
                <button type="button" class="fnw-ap-reset fnw-lic-logout" style="color:#b91c1c !important;border-color:#fca5a5 !important;" title="Desconectar licença deste navegador">🚪 Sair</button>
              </div>
            </div>
          </div>
        </div>`;
      const brandHost =
        document.querySelector("header.dim-hdr .dim-brand") ||
        document.querySelector("header.map-hdr .brand") ||
        document.querySelector("header .brand") ||
        document.querySelector(".topbar .brand") ||
        document.querySelector(".hdr .brand") ||
        document.querySelector("header > div:first-child");
      if (brandHost && !brandHost.contains(host)) {
        brandHost.classList.add("fnw-lic-brand-host");
        brandHost.appendChild(licWrap);
      } else {
        bar.insertBefore(licWrap, bar.firstChild);
      }
    }

    function positionMenu(trigger, menu) {
      const z = parseFloat(document.documentElement.style.zoom || "1") || 1;
      const r = trigger.getBoundingClientRect();
      const vw = (document.documentElement.clientWidth || window.innerWidth) / z;
      const vh = (document.documentElement.clientHeight || window.innerHeight) / z;
      const menuW = Math.min(276, vw - 20);
      menu.style.position = "fixed";
      menu.style.boxSizing = "border-box";
      menu.style.width = menuW + "px";
      menu.style.maxHeight = (vh - 24) + "px";
      menu.style.overflowY = "auto";
      let left = r.left / z;
      if (left + menuW > vw - 12) left = vw - menuW - 12;
      if (left < 10) left = 10;
      menu.style.left = left + "px";
      menu.style.right = "auto";
      menu.style.top = Math.min(vh - 40, (r.bottom / z) + 6) + "px";
    }

    const apTrigger = bar.querySelector(".fnw-ap-trigger");
    const apMenu = bar.querySelector(".fnw-ap-menu");
    const licTrigger = licWrap ? licWrap.querySelector(".fnw-lic-trigger") : null;
    const licMenu = licWrap ? licWrap.querySelector(".fnw-lic-menu") : null;
    apTrigger.addEventListener("click", (e) => {
      e.stopPropagation();
      bar.querySelector(".fnw-ia-menu")?.classList.remove("open");
      licMenu?.classList.remove("open");
      const willOpen = !apMenu.classList.contains("open");
      apMenu.classList.toggle("open");
      if (willOpen) positionMenu(apTrigger, apMenu);
    });

    if (licTrigger && licMenu) {
      licTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        apMenu.classList.remove("open");
        bar.querySelector(".fnw-ia-menu")?.classList.remove("open");
        const willOpen = !licMenu.classList.contains("open");
        licMenu.classList.toggle("open");
        if (willOpen) {
          refreshLicenseBadges();
          positionMenu(licTrigger, licMenu);
          fetchLicenseMetaSilently(false);
        }
      });
      const toggleFormBtn = licMenu.querySelector(".fnw-lic-toggle-form");
      const formBox = licMenu.querySelector(".fnw-lic-form");
      if (toggleFormBtn && formBox) {
        toggleFormBtn.addEventListener("click", () => {
          const open = formBox.style.display === "none";
          formBox.style.display = open ? "block" : "none";
          if (open) {
            const c = getSavedLicenseCreds();
            if (c) {
              licMenu.querySelector(".fnw-lic-inp-key").value = c.key;
              licMenu.querySelector(".fnw-lic-inp-email").value = c.email;
            }
          }
        });
      }
      licMenu.querySelector(".fnw-lic-save")?.addEventListener("click", () => {
        const k = String(licMenu.querySelector(".fnw-lic-inp-key")?.value || "").trim().toUpperCase();
        const em = String(licMenu.querySelector(".fnw-lic-inp-email")?.value || "").trim().toLowerCase();
        if (!k || !em) { alert("Informe a Chave e o E-mail da licença."); return; }
        try {
          localStorage.setItem(LICENSE_CRED_KEY, JSON.stringify({ key: k, email: em }));
          sessionStorage.removeItem(LIC_META_CACHE_KEY);
        } catch {}
        _licMetaMem = null;
        licMenu.classList.remove("open");
        refreshLicenseBadges();
        refreshIaBadges();
        fetchLicenseMetaSilently(true).finally(() => location.reload());
      });
      licMenu.querySelector(".fnw-lic-logout")?.addEventListener("click", () => {
        if (!confirm("Desconectar a licença ativa deste navegador?")) return;
        try {
          localStorage.removeItem(LICENSE_CRED_KEY);
          sessionStorage.removeItem(LIC_META_CACHE_KEY);
        } catch {}
        _licMetaMem = null;
        licMenu.classList.remove("open");
        refreshLicenseBadges();
        refreshIaBadges();
        location.reload();
      });
    }

    const iaTrigger = bar.querySelector(".fnw-ia-trigger");
    const iaMenu = bar.querySelector(".fnw-ia-menu");
    if (iaTrigger && iaMenu) {
      iaTrigger.addEventListener("click", (e) => {
        e.stopPropagation();
        apMenu.classList.remove("open");
        licMenu?.classList.remove("open");
        const k = getIaKeys();
        iaMenu.querySelector(".fnw-ia-gem").value = k.gemini;
        const willOpen = !iaMenu.classList.contains("open");
        iaMenu.classList.toggle("open");
        if (willOpen) positionMenu(iaTrigger, iaMenu);
      });
      iaMenu.querySelector(".fnw-ia-save").addEventListener("click", () => {
        const cur = getIaKeys();
        saveIaKeys(
          iaMenu.querySelector(".fnw-ia-gem").value,
          cur.openrouter || ""
        );
        iaMenu.classList.remove("open");
      });
      const advBtn = iaMenu.querySelector(".fnw-ia-adv-btn");
      if (advBtn) {
        advBtn.addEventListener("click", () => {
          iaMenu.classList.remove("open");
          if (typeof window.openIaActivationModal === "function") {
            window.openIaActivationModal();
          } else {
            alert("Configure OpenRouter e Antigravity no Addon '🔑 Ativação IA & Antigravity' dentro de Addons → 1. Produto no Painel Web.");
          }
        });
      }
    }

    document.addEventListener("click", (e) => {
      if (!bar.contains(e.target)) {
        apMenu.classList.remove("open");
        iaMenu?.classList.remove("open");
      }
      if (licWrap && !licWrap.contains(e.target)) {
        licMenu?.classList.remove("open");
      }
    });

    bar.querySelectorAll(".fnw-ap-tbtn").forEach(btn => {
      btn.addEventListener("click", () => {
        const st = loadState(); st.theme = btn.dataset.theme; st.customBg = "";
        saveState(st); applyTheme(st);
      });
    });
    bar.querySelectorAll(".fnw-ap-dot").forEach(dot => {
      dot.addEventListener("click", () => {
        const st = loadState(); st.accent = dot.dataset.color;
        saveState(st); applyTheme(st);
      });
    });
    bar.querySelector(".fnw-ap-acpicker").addEventListener("input", (e) => {
      const st = loadState(); st.accent = e.target.value;
      saveState(st); applyTheme(st);
    });
    bar.querySelector(".fnw-ap-bgpicker").addEventListener("input", (e) => {
      const st = loadState(); st.customBg = e.target.value;
      saveState(st); applyTheme(st);
    });
    bar.querySelector(".fnw-ap-scale-range")?.addEventListener("input", (e) => {
      const st = loadState();
      st.scale = Math.max(50, Math.min(140, Number(e.target.value) || 100));
      saveState(st); applyTheme(st);
    });
    bar.querySelectorAll(".fnw-ap-sbtn[data-scale]").forEach(btn => {
      btn.addEventListener("click", () => {
        const st = loadState(); st.scale = Number(btn.dataset.scale) || 100;
        saveState(st); applyTheme(st);
      });
    });
    bar.querySelector(".fnw-ap-sminus")?.addEventListener("click", () => {
      const st = loadState(); st.scale = Math.max(50, (Number(st.scale) || 100) - 2);
      saveState(st); applyTheme(st);
    });
    bar.querySelector(".fnw-ap-splus")?.addEventListener("click", () => {
      const st = loadState(); st.scale = Math.min(140, (Number(st.scale) || 100) + 2);
      saveState(st); applyTheme(st);
    });
    bar.querySelector(".fnw-ap-reset").addEventListener("click", () => {
      const st = { theme: "fnw", accent: "", customBg: "", scale: 100 };
      saveState(st); applyTheme(st);
    });

    applyTheme(loadState());
    refreshIaBadges();
    if (showLicense) {
      refreshLicenseBadges();
      fetchLicenseMetaSilently(false);
    }

    // Botão universal "🏠 Início" nos Addons abertos em aba própria (nunca aparece dentro de iframe/Visor nem nas LPs/Dimensões principais)
    try {
      const isTopWin = window.self === window.top;
      const pathLow = (window.location.pathname || "").toLowerCase();
      const isExcluded = /\/(index\.html)?$|demo_lp|lp_saude|dimensions_radar|b2b_club|lead_club|\/dimensions\//.test(pathLow);
      if (isTopWin && !isExcluded && !bar.querySelector(".fnw-home-btn")) {
        const homeBtn = document.createElement("a");
        homeBtn.className = "fnw-ap-btn fnw-home-btn";
        homeBtn.textContent = "🏠 Início";
        homeBtn.title = "Voltar para sua Dimensão / Página Inicial";
        homeBtn.style.textDecoration = "none";
        const slugMap = {
          "fnw-vendas": "dimensions/fnw-vendas.html",
          "mms-integra": "dimensions/mms-integra.html",
          "gsb-eventos": "dimensions/gsb-eventos.html",
          "geriah-fractal": "dimensions/geriah-fractal.html",
          "cockpit-admin": "cockpit.html",
          "vendas": "index.html"
        };
        let activeSlug = "";
        try { activeSlug = (localStorage.getItem("fnw_active_dimension_v1") || "").trim(); } catch {}
        homeBtn.href = slugMap[activeSlug] || "index.html";
        const lpBtn = document.createElement("a");
        lpBtn.className = "fnw-ap-btn fnw-lp-btn";
        lpBtn.textContent = "🎯 GetDemos";
        lpBtn.title = "Abrir GetDemos (Página Inicial & Construtor de Demos)";
        lpBtn.style.textDecoration = "none";
        lpBtn.href = activeSlug === "mms-integra" ? "lp_saude_integrativa.html" : "demo_lp_v2.html";
        bar.insertBefore(lpBtn, bar.firstChild);
        bar.insertBefore(homeBtn, bar.firstChild);
      }
    } catch {}
  }

  window.addEventListener("storage", (e) => {
    if (e.key === STORE_KEY) applyTheme(loadState());
    if (e.key === IA_STORE_KEY) refreshIaBadges();
    if (e.key === LICENSE_CRED_KEY) {
      _licMetaMem = null;
      refreshIaBadges();
      refreshLicenseBadges();
      fetchLicenseMetaSilently(true);
    }
  });
  window.addEventListener("message", (e) => {
    if (e.data && e.data.type === "fnw_theme_sync") applyTheme(loadState());
  });

  window.FNWThemeKit = { mount, apply: () => applyTheme(loadState()) };
  window.FNWIAKit = { getKeys: getIaKeys, saveKeys: saveIaKeys, call: callIa };

  // ===== MODAL DE UPGRADE DE NÍVEL FNW (PLG: Cliente Final -> Licenciado -> Comercial -> Franqueado White Label) =====
  const API_UPGRADE_URL = "https://script.google.com/macros/s/AKfycby2_Ac3uSksuJCybRcX1djvKyD2c86oX44hwrG2kNYdYNcP5giT-grBu5u8tvpz6_nU/exec";
  window.FNWUpgradeModal = {
    show(info = {}) {
      let el = document.getElementById("fnwUpgradeModalOverlay");
      if (!el) {
        el = document.createElement("div");
        el.id = "fnwUpgradeModalOverlay";
        el.style.cssText = "position:fixed;inset:0;background:rgba(2,6,23,.82);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(4px);";
        document.body.appendChild(el);
      }
      const nextLabel = info.next_tier_label || "Próximo Nível FNW";
      const cta = info.upgrade_cta || "Desbloqueie recursos avançados, distribuição regional ou operação White Label fazendo upgrade da sua licença.";
      const recurso = info.recurso || "Recurso Pro";
      const curTier = info.current_tier || "licenciado";
      const nextTier = info.next_tier || "comercial";
      el.innerHTML = `
        <div style="width:100%;max-width:440px;background:var(--fnw-card,#111827);color:var(--fnw-text,#f8fafc);border:1px solid var(--fnw-accent,#0ea5e9);border-radius:16px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,.6);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span style="font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;color:#fbbf24;">🚀 Upgrade de Nível FNW</span>
            <button type="button" onclick="document.getElementById('fnwUpgradeModalOverlay').style.display='none'" style="background:transparent;border:none;color:var(--fnw-muted,#94a3b8);font-size:18px;cursor:pointer;width:auto;margin:0;padding:0 6px;">×</button>
          </div>
          <h3 style="margin:0 0 8px;font-size:17px;color:var(--fnw-text,#f8fafc);">${nextLabel}</h3>
          <p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:var(--fnw-muted,#94a3b8);">${cta}</p>
          <div style="background:var(--fnw-card2,#0f172a);border:1px solid var(--fnw-border,#263449);border-radius:10px;padding:10px 12px;font-size:11.5px;color:var(--fnw-text,#f8fafc);margin-bottom:14px;">
            <strong>Escada FNW:</strong> Cliente Final → Licenciado → Comercial → <strong>Franqueado White Label</strong>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="fnwBtnConfirmUpgrade" style="flex:1;padding:10px 14px;border:none;border-radius:9px;background:linear-gradient(135deg,#059669,#10b981);color:#fff;font-weight:700;font-size:13px;cursor:pointer;margin:0;">💬 Quero fazer Upgrade agora</button>
            <button type="button" onclick="document.getElementById('fnwUpgradeModalOverlay').style.display='none'" style="padding:10px 12px;border:1px solid var(--fnw-border,#334155);border-radius:9px;background:transparent;color:var(--fnw-muted,#94a3b8);font-weight:600;font-size:12px;cursor:pointer;width:auto;margin:0;">Depois</button>
          </div>
        </div>`;
      el.style.display = "flex";
      el.querySelector("#fnwBtnConfirmUpgrade").onclick = () => {
        let cred = {};
        try { cred = JSON.parse(localStorage.getItem("fnw_radar_b2b_license_cred_v1") || "{}"); } catch {}
        fetch(API_UPGRADE_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "registrar_upgrade",
            nome: cred.key || "Operador",
            email: cred.email || "",
            current_tier: curTier,
            next_tier: nextTier,
            recurso
          })
        }).catch(() => {});
        const msg = `Olá Alex! Estava usando o Radar B2B (${recurso}) e quero conhecer o upgrade para ${nextLabel}.`;
        window.open(`https://wa.me/5511911595028?text=${encodeURIComponent(msg)}`, "_blank");
        el.style.display = "none";
      };
    }
  };

  // ===== MENU HAMBURGUER RESPONSIVO UNIVERSAL (DIMENSÕES & TELAS ESTREITAS <= 960px) =====
  function initUniversalHeaderBurger() {
    if (document.getElementById("navBurgerBtn") || document.getElementById("fnwUniBurgerBtn")) return;
    const actionsEl = document.querySelector("header.dim-hdr .dim-actions, header.map-hdr .hdr-actions, .topbar .top-actions, header .quick-links");
    if (!actionsEl || !actionsEl.parentElement) return;
    const hdr = actionsEl.parentElement;

    if (!document.getElementById("fnwUniBurgerCss")) {
      const st = document.createElement("style");
      st.id = "fnwUniBurgerCss";
      st.textContent = `
        .fnw-uni-burger {
          display: none; align-items: center; justify-content: center;
          padding: 6px 11px; border-radius: 9px; font-size: 17px; line-height: 1; font-weight: 800;
          border: 1.5px solid var(--fnw-accent, #0ea5e9);
          background: var(--fnw-card2, #0f172a); color: var(--fnw-text, #f8fafc);
          cursor: pointer; flex-shrink: 0; margin-left: auto;
        }
        @media (max-width: 960px) {
          .fnw-uni-hdr-host { position: relative !important; flex-wrap: nowrap !important; }
          .fnw-uni-burger { display: inline-flex !important; }
          .fnw-uni-actions-target {
            display: none !important;
            position: absolute !important;
            top: calc(100% + 6px) !important;
            right: 10px !important;
            left: 10px !important;
            z-index: 950 !important;
            flex-direction: row !important;
            flex-wrap: wrap !important;
            gap: 7px !important;
            padding: 10px 12px !important;
            border-radius: 12px !important;
            background: var(--fnw-card, #111827) !important;
            border: 1.5px solid var(--fnw-accent, #0ea5e9) !important;
            box-shadow: 0 18px 42px rgba(0,0,0,.45) !important;
          }
          .fnw-uni-actions-target.fnw-uni-open { display: flex !important; }
        }
      `;
      document.head.appendChild(st);
    }

    hdr.classList.add("fnw-uni-hdr-host");
    actionsEl.classList.add("fnw-uni-actions-target");

    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "fnwUniBurgerBtn";
    btn.className = "fnw-uni-burger";
    btn.setAttribute("aria-label", "Abrir menu de ações");
    btn.title = "Menu de ações";
    btn.textContent = "☰";

    const close = () => {
      actionsEl.classList.remove("fnw-uni-open");
      btn.textContent = "☰";
    };
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const open = actionsEl.classList.toggle("fnw-uni-open");
      btn.textContent = open ? "✕" : "☰";
    });
    document.addEventListener("click", (ev) => {
      if (!actionsEl.classList.contains("fnw-uni-open")) return;
      if (ev.target && ev.target.closest && (ev.target.closest(".fnw-uni-actions-target") || ev.target.closest("#fnwUniBurgerBtn"))) return;
      close();
    });
    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") close();
    });

    hdr.insertBefore(btn, actionsEl);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUniversalHeaderBurger);
  } else {
    initUniversalHeaderBurger();
  }

  // ===== FNW EVIDENCE KIT (ÍCONES DE LINK EXTERNO [🔗] & INFO INTERNO [ⓘ] PARA FATO, DOR E ROI) =====
  (function initFnvEvidenceKit() {
    const _reg = new Map();
    let _seq = 0;

    const STOP_WORDS = new Set([
      "para","pelo","pela","pelos","pelas","como","mais","menos","muito","sobre","entre","apos","após","desde",
      "onde","quando","ainda","tambem","também","estao","estão","esta","está","esse","essa","isso","este","esta",
      "aqui","cada","todo","toda","todos","todas","suas","seus","nosso","nossa","com","sem","por","que","dos","das",
      "uma","uns","umas","nao","não","via","sua","seu","num","numa","empresa","empresas","mercado","brasil","gerando",
      "através","atraves","forma","novo","nova","novos","novas","alto","alta","baixa","baixo","direto","direta"
    ]);

    function injectEvidenceCss() {
      if (document.getElementById("fnwEvidenceKitCss")) return;
      const st = document.createElement("style");
      st.id = "fnwEvidenceKitCss";
      st.textContent = `
        .fnw-ev-head {
          display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 4px;
        }
        .fnw-ev-icons {
          display: inline-flex; align-items: center; gap: 4px; flex-shrink: 0;
        }
        .fnw-ev-btn {
          display: inline-flex !important; align-items: center !important; justify-content: center !important;
          width: 22px !important; height: 22px !important; min-width: 22px !important; padding: 0 !important; margin: 0 !important;
          border-radius: 999px !important; cursor: pointer !important; transition: all .15s ease !important;
          background: rgba(14,165,233,.12) !important; border: 1px solid rgba(56,189,248,.45) !important;
          color: #38bdf8 !important; line-height: 1 !important;
        }
        .fnw-ev-btn.ev-info {
          background: rgba(245,158,11,.12) !important; border-color: rgba(245,158,11,.48) !important; color: #f59e0b !important;
        }
        .fnw-ev-btn:hover {
          background: #0284c7 !important; border-color: #0284c7 !important; color: #ffffff !important; transform: translateY(-1px);
        }
        .fnw-ev-btn.ev-info:hover {
          background: #d97706 !important; border-color: #d97706 !important; color: #ffffff !important;
        }
        body[data-fnw-light="1"] .fnw-ev-btn.ev-link,
        .fnw-ev-btn.ev-link { color: #0284c7 !important; }
        body:not([data-fnw-light="1"]) .fnw-ev-btn.ev-link { color: #38bdf8 !important; }
        body[data-fnw-light="1"] .fnw-ev-btn.ev-info { color: #b45309 !important; background: #fef3c7 !important; border-color: #f59e0b !important; }
        body[data-fnw-light="1"] .fnw-ev-btn.ev-link { background: #e0f2fe !important; border-color: #38bdf8 !important; }
        #fnwEvidenceModal {
          position: fixed; inset: 0; z-index: 100020; display: none; align-items: center; justify-content: center;
          padding: 16px; background: rgba(2, 6, 23, .72); backdrop-filter: blur(4px);
        }
        #fnwEvidenceModal.open { display: flex; }
        .fnw-ev-card {
          width: 100%; max-width: 520px; max-height: 88vh; overflow-y: auto; border-radius: 16px; padding: 18px 20px;
          background: var(--fnw-card, #111827); color: var(--fnw-text, #f8fafc);
          border: 1.5px solid var(--fnw-accent, #0ea5e9); box-shadow: 0 24px 64px rgba(0,0,0,.55);
          font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; text-align: left;
        }
        body[data-fnw-light="1"] .fnw-ev-card { background: #ffffff; color: #0f172a; border-color: #0284c7; }
        .fnw-ev-box {
          padding: 10px 12px; border-radius: 10px; margin-bottom: 10px; font-size: 12.5px; line-height: 1.5;
          background: var(--fnw-card2, #0f172a); border: 1px solid var(--fnw-border, #263449); color: var(--fnw-text, #e2e8f0);
        }
        body[data-fnw-light="1"] .fnw-ev-box { background: #f8fafc; border-color: #cbd5e1; color: #1e293b; }
        .fnw-ev-step {
          display: flex; gap: 8px; align-items: flex-start; margin-bottom: 6px; font-size: 12px; line-height: 1.45;
        }
        .fnw-ev-step:last-child { margin-bottom: 0; }
        .fnw-ev-tag {
          font-size: 10px; font-weight: 900; text-transform: uppercase; letter-spacing: .04em;
          padding: 2px 7px; border-radius: 999px; flex-shrink: 0; margin-top: 1px;
        }
        .fnw-ev-act-btn {
          border: 1px solid var(--fnw-border, #334155); background: var(--fnw-card2, #0f172a); color: var(--fnw-text, #f8fafc);
          padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 800; cursor: pointer;
          display: inline-flex; align-items: center; gap: 6px; width: auto; margin: 0;
        }
        .fnw-ev-act-btn.primary { background: #0284c7; border-color: #0284c7; color: #ffffff; }
        body[data-fnw-light="1"] .fnw-ev-act-btn:not(.primary) { background: #f1f5f9; color: #0f172a; border-color: #cbd5e1; }
      `;
      document.head.appendChild(st);
    }

    const LINK_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
    const INFO_SVG = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

    function _cleanUrl(u) {
      const s = String(u || "").trim();
      if (!s) return "";
      if (/^https?:\/\//i.test(s)) return s;
      if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(s)) return "https://" + s;
      return "";
    }

    function _extractDomain(u) {
      try {
        const c = _cleanUrl(u);
        if (!c) return "";
        return new URL(c).hostname.replace(/^www\./i, "");
      } catch { return ""; }
    }

    function _extractTerms(txt, maxN) {
      const words = String(txt || "")
        .replace(/[^\p{L}\p{N}\s-]/gu, " ")
        .split(/\s+/)
        .map(w => w.trim())
        .filter(w => w.length >= 4 && !STOP_WORDS.has(w.toLowerCase()));
      const uniq = [];
      for (const w of words) {
        if (!uniq.some(x => x.toLowerCase() === w.toLowerCase())) uniq.push(w);
        if (uniq.length >= (maxN || 4)) break;
      }
      return uniq;
    }

    function _isSpecificArticleUrl(u) {
      try {
        const c = _cleanUrl(u);
        if (!c) return false;
        const parsed = new URL(c);
        return (parsed.pathname && parsed.pathname !== "/" && parsed.pathname.length > 3) || !!parsed.search;
      } catch { return false; }
    }

    function buildFactLink(lead) {
      const l = lead || {};
      const directSrc = _cleanUrl(l.fato_fonte_url || l.fonte_url || "");
      const fallbackSrc = _cleanUrl(l.fonte_fato || "");
      if (directSrc) {
        return { url: directSrc, isDirect: true, title: "Abrir página exata onde o Fato Verificável foi encontrado (Popup Lateral)" };
      }
      if (fallbackSrc && _isSpecificArticleUrl(fallbackSrc) && !/google\.com\/maps/i.test(fallbackSrc)) {
        return { url: fallbackSrc, isDirect: true, title: "Abrir fonte verificada do Fato (Popup Lateral)" };
      }
      const emp = String(l.nome_fantasia || l.razao_social || "").replace(/\([^)]*\)/g, " ").trim();
      const cid = String(l.cidade_uf || "").split(/[\/\-–]/)[0].trim();
      const dom = _extractDomain(l.site || l.fonte_fato || "");
      const terms = _extractTerms(l.fato_verificavel, 4);
      const termsPart = terms.length ? terms.map(t => `"${t}"`).join(" OR ") : "";
      const q = dom && termsPart
        ? `(site:${dom} OR "${emp}") (${termsPart})`
        : `"${emp}" ${cid} ${terms.slice(0, 3).join(" ")}`.trim();
      return {
        url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
        isDirect: false,
        title: "Auditar Fato Verificável no Google com termos exatos do fato (Popup Lateral)"
      };
    }

    function buildPainLink(lead) {
      const l = lead || {};
      const directPain = _cleanUrl(l.dor_fonte_url || "");
      if (directPain) {
        return { url: directPain, isDirect: true, title: "Abrir página de evidência da Dor Operacional (Popup Lateral)" };
      }
      const emp = String(l.nome_fantasia || l.razao_social || "").replace(/\([^)]*\)/g, " ").trim();
      const cid = String(l.cidade_uf || "").split(/[\/\-–]/)[0].trim();
      const dom = _extractDomain(l.site || "");
      const terms = _extractTerms(l.dor_operacional, 3);
      const q = dom
        ? `(site:${dom} OR site:linkedin.com "${emp}") (${terms.concat(["comercial", "vagas", "clientes"]).slice(0, 4).join(" OR ")})`
        : `"${emp}" ${cid} (${terms.concat(["comercial", "clientes", "vagas"]).slice(0, 4).join(" OR ")})`.trim();
      return {
        url: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
        isDirect: false,
        title: "Verificar sinais públicos da Dor Operacional (site, vagas, canais — Popup Lateral)"
      };
    }

    function openExternal(url) {
      if (!url) return;
      if (window.innerWidth > 820) {
        const w = Math.max(430, Math.round(window.screen.availWidth * 0.34));
        const h = window.screen.availHeight;
        const left = Math.max(0, window.screen.availWidth - w);
        window.open(url, "radarB2BSidePopup", `width=${w},height=${h},left=${left},top=0,resizable=yes,scrollbars=yes`);
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    }

    function registerLead(lead) {
      injectEvidenceCss();
      if (_reg.size > 400) _reg.clear();
      const id = "ev_" + (++_seq);
      _reg.set(id, lead || {});
      return id;
    }

    function openFactLink(idOrLead) {
      const lead = (typeof idOrLead === "string") ? (_reg.get(idOrLead) || {}) : (idOrLead || {});
      const info = buildFactLink(lead);
      openExternal(info.url);
    }

    function openPainLink(idOrLead) {
      const lead = (typeof idOrLead === "string") ? (_reg.get(idOrLead) || {}) : (idOrLead || {});
      const info = buildPainLink(lead);
      openExternal(info.url);
    }

    function openInfoModal(kind, idOrLead) {
      injectEvidenceCss();
      const l = (typeof idOrLead === "string") ? (_reg.get(idOrLead) || {}) : (idOrLead || {});
      let ov = document.getElementById("fnwEvidenceModal");
      if (!ov) {
        ov = document.createElement("div");
        ov.id = "fnwEvidenceModal";
        ov.addEventListener("click", (ev) => { if (ev.target === ov) ov.classList.remove("open"); });
        document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") ov.classList.remove("open"); });
        document.body.appendChild(ov);
      }

      const emp = l.nome_fantasia || l.razao_social || "Empresa";
      const cid = l.cidade_uf || "";
      const porte = [l.porte_estimado, l.cnae_principal].filter(Boolean).join(" • ");
      const fato = String(l.fato_verificavel || "Sinal operacional verificado nos canais públicos da empresa.").trim();
      const dor = String(l.dor_operacional || "Gargalo de previsibilidade e geração contínua de oportunidades B2B.").trim();
      const roi = String(l.argumento_roi || "Geração previsível de oportunidades qualificadas conectadas diretamente ao perfil decisor.").trim();
      const dec = String(l.decisor_nome || "Decisor").split(" ")[0];
      const isGenericDec = /^(diretoria|s[oó]cio|decisor|gestor|gerente|comercial|a)$/i.test(dec);
      const saud = isGenericDec ? "Olá! Tudo bem?" : `Olá, ${dec}! Tudo bem?`;

      const isRoi = kind === "roi";
      const factInfo = buildFactLink(l);
      const painInfo = buildPainLink(l);

      const perguntaDiag = `Hoje na ${emp}, como vocês estão equilibrando a entrada de novos clientes sem depender só de indicação ou demanda passiva?`;
      const fraseGancho = `${saud} Vi o movimento da ${emp} (${fato.slice(0, 115)}${fato.length > 115 ? "…" : ""}). Em operações desse porte, um gargalo comum é justamente ${dor.charAt(0).toLowerCase() + dor.slice(1, 130)}${dor.length > 130 ? "…" : ""} — faz sentido trocarmos 5 min sobre como destravar esse ganho?`;

      ov.innerHTML = `
        <div class="fnw-ev-card" onclick="event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px;">
            <div>
              <div style="font-size:10.5px;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:${isRoi ? "#10b981" : "#f59e0b"};">
                ${isRoi ? "ⓘ Racional Interno • Por que este Argumento de ROI ajuda" : "ⓘ Racional Interno • Como esta Dor Operacional foi inferida"}
              </div>
              <div style="font-size:16px;font-weight:900;margin-top:2px;">${_escLicHtml(emp)}${cid ? ` <span style="font-size:12px;font-weight:600;opacity:.75;">• ${_escLicHtml(cid)}</span>` : ""}</div>
              ${porte ? `<div style="font-size:11px;opacity:.72;margin-top:2px;">${_escLicHtml(porte)}</div>` : ""}
            </div>
            <button type="button" onclick="document.getElementById('fnwEvidenceModal').classList.remove('open')" style="background:transparent;border:none;color:inherit;font-size:20px;cursor:pointer;padding:0 6px;line-height:1;">×</button>
          </div>

          <div class="fnw-ev-box">
            <div style="font-size:11px;font-weight:900;text-transform:uppercase;letter-spacing:.04em;opacity:.75;margin-bottom:7px;">
              ${isRoi ? "Ponte de Conversão (Contexto → Dor → Retorno)" : "Evidência → Inferência Consultiva"}
            </div>
            <div class="fnw-ev-step">
              <span class="fnw-ev-tag" style="background:rgba(14,165,233,.18);color:#0284c7;">1. Fato</span>
              <span>${_escLicHtml(fato)}</span>
            </div>
            <div class="fnw-ev-step">
              <span class="fnw-ev-tag" style="background:rgba(245,158,11,.20);color:#b45309;">2. Dor</span>
              <span>${_escLicHtml(dor)}</span>
            </div>
            ${isRoi ? `
            <div class="fnw-ev-step">
              <span class="fnw-ev-tag" style="background:rgba(16,185,129,.20);color:#047857;">3. ROI</span>
              <span>${_escLicHtml(roi)}</span>
            </div>` : ""}
          </div>

          <div class="fnw-ev-box">
            <strong style="display:block;font-size:12px;margin-bottom:5px;">
              ${isRoi ? "💡 Por que este argumento funciona na abordagem:" : "🎯 Como validar esta dor em 10 segundos com o decisor:"}
            </strong>
            ${isRoi
              ? `Em vez de falar de ferramenta, você ancora a conversa no <strong>fato real da ${_escLicHtml(emp)}</strong>, nomeia o custo invisível da <strong>dor operacional</strong> e apresenta o <strong>retorno mensurável</strong> que importa para quem decide.`
              : `Esta dor é uma <strong>hipótese consultiva</strong> cruzando o porte/CNAE com o sinal público encontrado. Use a pergunta abaixo para confirmar se o gargalo está ativo agora:`}
            <div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(14,165,233,.10);border:1px dashed rgba(56,189,248,.48);font-size:12px;font-style:italic;">
              “${_escLicHtml(isRoi ? fraseGancho : perguntaDiag)}”
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;margin-top:12px;">
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              <button type="button" class="fnw-ev-act-btn primary" id="fnwEvCopyBtn">📋 ${isRoi ? "Copiar Gancho Pronto" : "Copiar Pergunta Diagnóstica"}</button>
              <button type="button" class="fnw-ev-act-btn" id="fnwEvOpenSrcBtn">🔗 ${isRoi ? "Auditar Fato (Popup)" : "Ver Sinais Públicos (Popup)"}</button>
            </div>
            <button type="button" class="fnw-ev-act-btn" onclick="document.getElementById('fnwEvidenceModal').classList.remove('open')">Fechar</button>
          </div>
        </div>
      `;
      ov.classList.add("open");
      ov.querySelector("#fnwEvCopyBtn")?.addEventListener("click", (ev) => {
        const txt = isRoi ? fraseGancho : perguntaDiag;
        navigator.clipboard?.writeText(txt).then(() => {
          ev.currentTarget.textContent = "✅ Copiado!";
          setTimeout(() => { ev.currentTarget.textContent = isRoi ? "📋 Copiar Gancho Pronto" : "📋 Copiar Pergunta Diagnóstica"; }, 1400);
        }).catch(() => {});
      });
      ov.querySelector("#fnwEvOpenSrcBtn")?.addEventListener("click", () => {
        openExternal(isRoi ? factInfo.url : painInfo.url);
      });
    }

    function iconsHtml(kind, regId, lead) {
      const l = lead || _reg.get(regId) || {};
      if (kind === "fact") {
        const fInfo = buildFactLink(l);
        return `<span class="fnw-ev-icons"><button type="button" class="fnw-ev-btn ev-link" title="${_escLicHtml(fInfo.title)}" onclick="event.stopPropagation();window.FNWEvidenceKit.openFactLink('${regId}')">${LINK_SVG}</button></span>`;
      }
      if (kind === "pain") {
        const pInfo = buildPainLink(l);
        return `<span class="fnw-ev-icons"><button type="button" class="fnw-ev-btn ev-link" title="${_escLicHtml(pInfo.title)}" onclick="event.stopPropagation();window.FNWEvidenceKit.openPainLink('${regId}')">${LINK_SVG}</button><button type="button" class="fnw-ev-btn ev-info" title="Entender como esta Dor Operacional foi inferida + pergunta diagnóstica pronta" onclick="event.stopPropagation();window.FNWEvidenceKit.openInfoModal('pain','${regId}')">${INFO_SVG}</button></span>`;
      }
      if (kind === "roi") {
        return `<span class="fnw-ev-icons"><button type="button" class="fnw-ev-btn ev-info" title="Por que este Argumento de ROI ajuda a abrir e fechar conversa + gancho pronto" onclick="event.stopPropagation();window.FNWEvidenceKit.openInfoModal('roi','${regId}')">${INFO_SVG}</button></span>`;
      }
      return "";
    }

    window.FNWEvidenceKit = { registerLead, buildFactLink, buildPainLink, openExternal, openFactLink, openPainLink, openInfoModal, iconsHtml };
  })();
})();
