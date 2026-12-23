/* =====================================================================
   @ilovevisnagar — Core Application & Owner Admin Studio
   Zero dependencies, zero alert()/confirm()/prompt(), localStorage state
   with one-click js/data.js export for permanent static hosting updates.
   ===================================================================== */

(function () {
  const STORAGE_KEY = "ilovevisnagar_state_v2";
  const LANG_KEY = "ilovevisnagar_lang_v1";
  const THEME_KEY = "ilovevisnagar_theme_v1";
  const CLOUD_TOKEN_KEY = "ilovevisnagar_gh_token_v1";
  const CLOUD_REPO = "Gov6455/Gov6455";
  const CLOUD_BRANCH = "main";
  const CLOUD_FILE = "js/site-content.json";
  const VALID_THEMES = ["midnight", "ocean", "sunset", "aurora", "prism", "tropical"];
  const THEME_META_COLOR = {
    midnight: "#060918",
    ocean: "#04111d",
    sunset: "#10060e",
    aurora: "#040d18",
    prism: "#0c0820",
    tropical: "#061c24"
  };
  const SESSION_UNLOCK_KEY = "ilovevisnagar_admin_unlocked";

  let state = loadState();
  let lang = loadLang();
  let theme = loadTheme();
  let activeFilter = "all";
  let searchQuery = "";
  let activeTimelineId = state.liveReels[0]?.id || "";
  let activePromoIndex = 0;
  let activeChannel = "whatsapp";
  let adminUnlocked = sessionStorage.getItem(SESSION_UNLOCK_KEY) === "1";
  let uploadedLiveImg = "";
  let uploadedPromoImg = "";
  let promoAutoTimer = null;
  let igSyncMeta = null;
  let igInsights = null;
  let cloudMeta = null;
  let cloudBusy = false;

  /* ---------------- Helpers ---------------- */
  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(url, fallback = "#") {
    const raw = String(url || "").trim();
    if (!raw) return fallback;
    if (/^(https?:\/\/|mailto:|tel:|assets\/|data:image\/)/i.test(raw)) return raw;
    return fallback;
  }

  function getIgEmbedUrl(url) {
    const m = String(url || "").match(/instagram\.com\/(?:reel|p)\/([A-Za-z0-9_-]+)/i);
    return m ? `https://www.instagram.com/reel/${m[1]}/embed/` : "";
  }

  function t(key) {
    const dict = window.ILV_I18N[lang] || window.ILV_I18N.en;
    return dict[key] ?? window.ILV_I18N.en[key] ?? key;
  }

  function pickLoc(val) {
    if (!val) return "";
    if (typeof val === "string") return val;
    return val[lang] || val.en || val.hg || val.gu || val.hi || "";
  }

  function statusLabel(status) {
    if (status === "live") return t("filter_live");
    if (status === "upcoming") return t("filter_upcoming");
    return t("filter_posted");
  }

  function catLabel(cat) {
    if (cat === "food") return t("cat_food");
    if (cat === "heritage") return t("cat_heritage");
    if (cat === "events") return t("cat_events");
    if (cat === "culture") return t("cat_culture");
    return cat || "";
  }

  function loadTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (VALID_THEMES.includes(saved)) return saved;
    const def = state?.settings?.defaultTheme;
    return VALID_THEMES.includes(def) ? def : "midnight";
  }

  function applyTheme(newTheme, persist = true, toast = false) {
    if (!VALID_THEMES.includes(newTheme)) newTheme = "midnight";
    theme = newTheme;
    if (persist) localStorage.setItem(THEME_KEY, theme);
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", THEME_META_COLOR[theme] || "#060918");

    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      const active = btn.dataset.themeChoice === theme;
      btn.classList.toggle("is-active", active);
      if (btn.getAttribute("role") === "menuitemradio") {
        btn.setAttribute("aria-checked", String(active));
      }
    });

    const hero = document.querySelector(".panel-hero");
    if (hero) hero.dataset.navTone = "dark";

    window.dispatchEvent(new Event("themechange"));
    if (window._ilvUpdateNavTone) window._ilvUpdateNavTone();
    if (toast) showToast(t("toast_theme_changed"));
  }

  function loadLang() {
    const saved = localStorage.getItem(LANG_KEY);
    return ["en", "hg", "gu", "hi"].includes(saved) ? saved : "en";
  }

  function mergeState(baseInput, parsed) {
    const base = clone(baseInput || window.ILV_DEFAULT_DATA);
    if (!parsed || typeof parsed !== "object") return base;
    return {
      settings: {
        ...base.settings,
        ...(parsed.settings || {}),
        stats: { ...(base.settings?.stats || {}), ...(parsed.settings?.stats || {}) }
      },
      liveReels: Array.isArray(parsed.liveReels) ? parsed.liveReels : base.liveReels,
      promoReels: Array.isArray(parsed.promoReels) ? parsed.promoReels : base.promoReels,
      packages: Array.isArray(parsed.packages) ? parsed.packages : base.packages,
      addons: Array.isArray(parsed.addons) ? parsed.addons : base.addons,
      visibility: { ...(base.visibility || {}), ...(parsed.visibility || {}) },
      inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : []
    };
  }

  function loadState() {
    const base = clone(window.ILV_DEFAULT_DATA);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      return mergeState(base, JSON.parse(raw));
    } catch {
      return base;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      showToast("Storage full — try using a smaller photo or image URL.");
      return false;
    }
  }

  function showToast(message) {
    const host = document.getElementById("toast-host");
    if (!host) return;
    const el = document.createElement("div");
    el.className = "toast-msg";
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateY(8px)";
      el.style.transition = "opacity 0.25s, transform 0.25s";
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(t("toast_copied"));
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast(t("toast_copied"));
      } finally {
        ta.remove();
      }
    }
  }

  function compressImageFile(file, maxDim = 900) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("read failed"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("invalid image"));
        img.onload = () => {
          const canvas = document.createElement("canvas");
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", 0.78));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  /* ---------------- Language ---------------- */
  function applyLanguage(newLang, toast = false) {
    if (!["en", "hg", "gu", "hi"].includes(newLang)) return;
    lang = newLang;
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang === "hg" ? "en" : lang;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      const val = t(key);
      if (key === "admin_demo_hint") el.innerHTML = val;
      else el.textContent = val;
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      el.setAttribute("placeholder", t(el.getAttribute("data-i18n-placeholder")));
    });

    document.querySelectorAll(".lang-btn, .lang-chip").forEach((btn) => {
      const active = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("is-active", active);
      if (btn.classList.contains("lang-btn")) {
        btn.setAttribute("aria-pressed", String(active));
      }
    });

    renderAll();
    if (toast) showToast(t("toast_lang_changed"));
  }

  /* ---------------- Brand Assets & Viewer Visibility ---------------- */
  function applyBrandAssets() {
    const s = state.settings || {};
    const logoUrl = safeUrl(s.logoUrl || "assets/logo.png", "assets/logo.png");
    const brandImg = document.getElementById("brand-logo-img");
    const brandFallback = document.getElementById("brand-logo-fallback");
    const footerLogo = document.getElementById("footer-logo-img");
    const setLogo = (img, onOk) => {
      if (!img) return;
      img.onload = () => {
        img.style.display = "";
        if (onOk) onOk();
      };
      img.onerror = () => {
        img.style.display = "none";
      };
      img.src = logoUrl;
    };
    setLogo(brandImg, () => {
      if (brandFallback) brandFallback.style.display = "none";
      const fav = document.querySelector('link[rel="icon"]');
      if (fav) fav.setAttribute("href", logoUrl === "assets/logo.png" ? "assets/logo-192.png" : logoUrl);
    });
    if (brandFallback) {
      if (!brandImg) brandFallback.style.display = "inline-flex";
    }
    setLogo(footerLogo);
    const heroImg = document.getElementById("hero-bg-img");
    if (heroImg) {
      const heroSrc = safeUrl(s.heroImage || "assets/hero_visnagar_3darwaja.jpg", "assets/hero_visnagar_3darwaja.jpg");
      if (heroImg.getAttribute("src") !== heroSrc) heroImg.setAttribute("src", heroSrc);
    }
  }

  function isSectionVisible(key) {
    return (state.visibility || {})[key] !== false;
  }

  function applyVisibility() {
    document.querySelectorAll("[data-section]").forEach((el) => {
      const key = el.dataset.section;
      el.hidden = !isSectionVisible(key);
    });
    // Hide nav links pointing to hidden sections
    document.querySelectorAll('.nav-link[href^="#"], .mobile-nav-item[href^="#"], .footer-col a[href^="#"]').forEach((a) => {
      if (a.hasAttribute("data-filter-jump")) return;
      const id = a.getAttribute("href").slice(1);
      const target = id === "top" ? null : document.getElementById(id);
      a.hidden = target && target.dataset.section ? target.hidden : false;
    });
    document.querySelectorAll('[data-filter-jump]').forEach((a) => {
      const sec = document.getElementById("live-reels");
      a.hidden = sec ? sec.hidden : false;
    });
    if (window._ilvUpdateNavTone) window._ilvUpdateNavTone();
  }

  /* ---------------- Rendering ---------------- */
  function renderSettingsBindings() {
    const s = state.settings;
    applyBrandAssets();
    const handle = s.handle || "@ilovevisnagar";
    document.getElementById("nav-brand-handle").textContent = handle;
    document.getElementById("mobile-drawer-handle").textContent = handle;
    document.getElementById("hero-ig-caption").textContent = `${handle} · 9:16`;
    document.getElementById("hero-reach-stat").textContent = igInsights?.reach ? formatCompact(igInsights.reach) : (s.stats?.reach || "125K+");
    const avgWrap = document.getElementById("hero-avg-likes-wrap");
    const avgEl = document.getElementById("hero-avg-likes-stat");
    if (avgWrap && avgEl) {
      if (igInsights?.avgLikes) {
        avgEl.textContent = formatCompact(igInsights.avgLikes);
        avgWrap.hidden = false;
      } else {
        avgWrap.hidden = true;
      }
    }
    const vWrap = document.getElementById("hero-avg-views-wrap");
    const vEl = document.getElementById("hero-avg-views-stat");
    if (vWrap && vEl) {
      if (igInsights?.avgViews) {
        vEl.textContent = formatCompact(igInsights.avgViews);
        vWrap.hidden = false;
      } else {
        vWrap.hidden = true;
      }
    }
    document.getElementById("footer-wordmark").textContent = handle;
    document.getElementById("footer-location").textContent = s.location || "";
    document.getElementById("footer-email-btn").textContent = s.email || "";
    document.getElementById("footer-phone-text").textContent = s.displayPhone || "";
    document.getElementById("footer-copyright").textContent = `© ${new Date().getFullYear()} ${handle} · Visnagar, Gujarat`;
    const igUrl = safeUrl(s.instagramUrl, "https://www.instagram.com/");
    document.getElementById("mobile-ig-link").href = igUrl;
    document.getElementById("footer-ig-link").href = igUrl;
    const waDigits = String(s.whatsappNumber || "").replace(/\D/g, "");
    document.getElementById("footer-wa-link").href = waDigits ? `https://wa.me/${waDigits}` : "#book";
    const storyWa = document.getElementById("story-wa-link");
    if (storyWa) storyWa.href = waDigits ? `https://wa.me/${waDigits}` : "#book";

    const visibleLive = state.liveReels.filter((r) => !r.hidden);
    const liveCount = visibleLive.filter((r) => r.status === "live").length;
    const upCount = visibleLive.filter((r) => r.status === "upcoming").length;
    const syncTag = igSyncMeta?.status === "synced" && igSyncMeta?.syncedAt
      ? `IG SYNCED · `
      : "";
    document.getElementById("hero-live-summary").textContent = `${syncTag}${liveCount} LIVE · ${upCount} UPCOMING`;
    const heroIgCaption = document.getElementById("hero-ig-caption");
    if (heroIgCaption) heroIgCaption.textContent = `${handle} · 9:16`;
    updateIgSyncCard();

    renderMetrics();
    renderChannelTuner();
  }

  function renderMetrics() {
    const st = state.settings.stats || {};
    const host = document.getElementById("metrics-row");
    const items = [
      { v: igInsights?.reach ? formatCompact(igInsights.reach) : (st.reach || "125K+"), l: t("metric_reach") },
      { v: st.brands || "48+", l: t("metric_brands") },
      { v: st.turnaround || "24h", l: t("metric_turnaround") },
      { v: st.languages || "4", l: t("metric_langs") }
    ];
    host.innerHTML = items
      .map(
        (m) => `
      <div class="metric-cell">
        <span class="metric-value mono-num">${esc(m.v)}</span>
        <span class="metric-label">${esc(m.l)}</span>
      </div>`
      )
      .join("");
  }

  function renderHeroCard() {
    const card = document.getElementById("hero-featured-card");
    const visibleReels = state.liveReels.filter((r) => !r.hidden);
    const reel = visibleReels.find((r) => r.featured) || visibleReels[0];
    if (!reel) {
      card.innerHTML = "";
      return;
    }
    const statusCls = reel.status === "live" ? "status-live" : reel.status === "upcoming" ? "status-upcoming" : "status-posted";
    card.dataset.reelId = reel.id;
    card.innerHTML = `
      <img src="${esc(safeUrl(reel.image, "assets/reel_brass_craft.jpg"))}" alt="${esc(pickLoc(reel.title))}" />
      <div class="hero-card-scrim">
        <div class="card-top-row">
          <span class="status-tag ${statusCls}">${esc(statusLabel(reel.status))}</span>
          <span class="card-arrow-circle" aria-hidden="true">↗</span>
        </div>
        <div class="hero-card-bottom">
          <span class="reel-card-cat">${esc(reel.schedule || "")}</span>
          <h3>${esc(pickLoc(reel.title))}</h3>
          <p>${esc(reel.location || "")} · ${esc(reel.views || "")}</p>
        </div>
      </div>
    `;
  }

  function renderTimeline() {
    const host = document.getElementById("live-timeline");
    const topItems = state.liveReels.filter((r) => !r.hidden).slice(0, 4);
    if (!topItems.length) {
      host.innerHTML = "";
      return;
    }
    if (!topItems.some((r) => r.id === activeTimelineId)) {
      activeTimelineId = topItems[0].id;
    }
    host.innerHTML = topItems
      .map(
        (r, idx) => `
      <button type="button" class="timeline-item ${r.id === activeTimelineId ? "is-active" : ""}" data-timeline-id="${esc(r.id)}">
        <span class="timeline-tick">0${idx + 1} · ${esc(statusLabel(r.status))}</span>
        <span class="timeline-name">${esc(pickLoc(r.title))}</span>
      </button>`
      )
      .join("");
  }

  function renderLiveReels() {
    const grid = document.getElementById("live-reels-grid");
    const empty = document.getElementById("live-empty-state");
    const q = searchQuery.trim().toLowerCase();

    const filtered = state.liveReels.filter((r) => {
      if (r.hidden) return false;
      if (activeFilter !== "all") {
        const matchesStatus = r.status === activeFilter;
        const matchesCat = r.category === activeFilter;
        if (!matchesStatus && !matchesCat) return false;
      }
      if (!q) return true;
      const haystack = [
        pickLoc(r.title),
        r.title?.en,
        r.title?.hg,
        pickLoc(r.caption),
        r.location,
        r.category,
        r.schedule
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    if (!filtered.length) {
      grid.innerHTML = "";
      empty.hidden = false;
      return;
    }
    empty.hidden = true;

    grid.innerHTML = filtered
      .map((r) => {
        const statusCls = r.status === "live" ? "status-live" : r.status === "upcoming" ? "status-upcoming" : "status-posted";
        return `
      <article class="reel-card" data-open-live="${esc(r.id)}" tabindex="0" role="button" aria-label="${esc(pickLoc(r.title))}">
        <img src="${esc(safeUrl(r.image, "assets/reel_brass_craft.jpg"))}" alt="${esc(pickLoc(r.title))}" loading="lazy" />
        <div class="reel-card-overlay">
          <div class="card-top-row">
            <span class="status-tag ${statusCls}">${esc(statusLabel(r.status))}</span>
            <span class="card-arrow-circle" aria-hidden="true">↗</span>
          </div>
          <div>
            <span class="reel-card-cat">${esc(catLabel(r.category))} · ${esc(r.schedule || "")}</span>
            <h3 class="reel-card-title">${esc(pickLoc(r.title))}</h3>
            <div class="reel-card-meta">
              <span>${esc(r.location || "")}</span>
              <span class="mono-num">${esc(r.views || "")}</span>
            </div>
          </div>
        </div>
      </article>`;
      })
      .join("");
  }

  function renderPromos() {
    const spotlight = document.getElementById("promo-spotlight");
    const tabs = document.getElementById("promo-tabs");
    const grid = document.getElementById("promo-grid");
    if (!spotlight || !tabs || !grid) return; // promotions panel removed from page
    const list = state.promoReels.filter((p) => !p.hidden);

    if (!list.length) {
      spotlight.innerHTML = "";
      tabs.innerHTML = "";
      grid.innerHTML = "";
      return;
    }

    if (activePromoIndex >= list.length) activePromoIndex = 0;
    const p = list[activePromoIndex];

    spotlight.innerHTML = `
      <div class="promo-spotlight-media">
        <img src="${esc(safeUrl(p.image, "assets/promo_cafe_launch.jpg"))}" alt="${esc(p.client)} — ${esc(p.title)}" />
      </div>
      <div class="promo-spotlight-copy">
        <span class="mono-kicker text-gold">${esc(p.category || "PROMOTION")} · ${esc(p.packageUsed || "")}</span>
        <h3>${esc(p.client)}: ${esc(p.title)}</h3>
        <p>${esc(p.summary || "")}</p>
        <div class="promo-kpi-strip">
          <div class="promo-kpi"><strong>${esc(p.reach || "—")}</strong><span>${esc(t("kpi_reach"))}</span></div>
          <div class="promo-kpi"><strong>${esc(p.likes || "—")}</strong><span>${esc(t("kpi_likes"))}</span></div>
          <div class="promo-kpi"><strong>${esc(p.saves || "—")}</strong><span>${esc(t("kpi_saves"))}</span></div>
        </div>
        <div class="modal-action-row">
          <a href="${esc(safeUrl(p.instagramUrl, state.settings.instagramUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-amber-solid btn-sm">${esc(t("view_on_ig"))} ↗</a>
          <button type="button" class="btn btn-glass btn-sm" data-book-pkg="${esc(p.packageUsed || "")}">${esc(t("book_similar"))}</button>
        </div>
      </div>
    `;

    tabs.innerHTML = list
      .map(
        (item, idx) => `
      <button type="button" class="promo-tab ${idx === activePromoIndex ? "is-active" : ""}" data-promo-idx="${idx}" role="tab" aria-selected="${idx === activePromoIndex}">
        <span class="promo-tab-brand">${esc(item.client)}</span>
        <span class="promo-tab-cat">${esc(item.reach || "")} · ${esc(item.category || "")}</span>
      </button>`
      )
      .join("");

    grid.innerHTML = list
      .map(
        (item) => `
      <article class="promo-card" data-open-promo="${esc(item.id)}" tabindex="0" role="button">
        <div class="promo-card-media">
          <img src="${esc(safeUrl(item.image, "assets/promo_cafe_launch.jpg"))}" alt="${esc(item.client)}" loading="lazy" />
        </div>
        <div class="promo-card-body">
          <span class="mono-kicker text-gold">${esc(item.packageUsed || "PROMO")}</span>
          <h4>${esc(item.client)}</h4>
          <p>${esc(item.title)}</p>
          <div class="promo-card-foot">
            <span>${esc(item.reach || "—")} ${esc(t("kpi_reach"))}</span>
            <span>${esc(item.likes || "—")} ♥</span>
          </div>
        </div>
      </article>`
      )
      .join("");
  }

  function renderPackages() {
    const grid = document.getElementById("packages-grid");
    const select = document.getElementById("inq-package");
    const currentSelected = select.value;
    const visiblePackages = state.packages.filter((pkg) => !pkg.hidden);

    grid.innerHTML = visiblePackages
      .map((pkg) => {
        const feats = Array.isArray(pkg.features) ? pkg.features : pkg.features?.[lang] || pkg.features?.en || [];
        return `
      <article class="package-card ${pkg.popular ? "is-popular" : ""}">
        <div class="package-head">
          <h3 class="package-name">${esc(pickLoc(pkg.name))}</h3>
          ${pkg.popular ? `<span class="package-tag">${esc(t("popular_badge"))}</span>` : ""}
        </div>
        <div class="package-price">${esc(pkg.price)}</div>
        <p class="package-desc">${esc(pickLoc(pkg.desc))}</p>
        <ul class="package-features">
          ${feats.map((f) => `<li>${esc(f)}</li>`).join("")}
        </ul>
        <button type="button" class="btn ${pkg.popular ? "btn-amber-solid" : "btn-dark-solid"} w-full" data-select-pkg="${esc(pickLoc(pkg.name))}">${esc(t("choose_package"))} →</button>
      </article>`;
      })
      .join("");

    select.innerHTML = visiblePackages
      .map((pkg) => {
        const label = `${pickLoc(pkg.name)} (${pkg.price})`;
        return `<option value="${esc(label)}">${esc(label)}</option>`;
      })
      .join("");
    if (currentSelected && [...select.options].some((o) => o.value === currentSelected)) {
      select.value = currentSelected;
    }

    const addonsHost = document.getElementById("addons-list");
    addonsHost.innerHTML = (state.addons || [])
      .map((a) => `<span class="addon-chip">${esc(a.label)}<strong>${esc(a.price)}</strong></span>`)
      .join("");
  }

  function renderChannelTuner() {
    const s = state.settings;
    const waDigits = String(s.whatsappNumber || "").replace(/\D/g, "");
    const channels = {
      whatsapp: { freq: "CH 01", idx: 0, value: s.displayPhone || `+${waDigits}`, href: waDigits ? `https://wa.me/${waDigits}` : "#" },
      instagram: { freq: "CH 02", idx: 1, value: s.handle || "@ilovevisnagar", href: safeUrl(s.instagramUrl, "#") },
      phone: { freq: "CH 03", idx: 2, value: s.displayPhone || "+91 87801 99039", href: `tel:${String(s.displayPhone || "").replace(/[^+\d]/g, "")}` },
      email: { freq: "CH 04", idx: 3, value: s.email || "hello@ilovevisnagar.in", href: `mailto:${s.email || ""}` }
    };
    const ch = channels[activeChannel] || channels.whatsapp;
    document.getElementById("tuner-freq").textContent = ch.freq;
    document.getElementById("tuner-value").textContent = ch.value;
    document.getElementById("tuner-open-btn").href = ch.href;
    document.getElementById("tuner-needle").style.transform = `translateX(${ch.idx * 100}%)`;
    document.querySelectorAll(".tuner-tab").forEach((btn) => {
      const active = btn.dataset.channel === activeChannel;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
  }

  function renderAll() {
    applyVisibility();
    renderSettingsBindings();
    renderHeroCard();
    renderTimeline();
    renderLiveReels();
    renderPromos();
    renderPackages();
    updateInquiryBadge();
    if (adminUnlocked) {
      renderAdminLists();
    }
    document.dispatchEvent(new CustomEvent("ilv:rendered"));
  }

  /* ---------------- Reel Preview Modal ---------------- */
  function openLiveModal(id) {
    const reel = state.liveReels.find((r) => r.id === id);
    if (!reel) return;
    const modal = document.getElementById("reel-modal");
    const content = document.getElementById("reel-modal-content");
    const embedUrl = getIgEmbedUrl(reel.instagramUrl);
    const statusCls = reel.status === "live" ? "status-live" : reel.status === "upcoming" ? "status-upcoming" : "status-posted";

    content.innerHTML = `
      <div class="modal-media-box">
        ${embedUrl
          ? `<iframe src="${esc(embedUrl)}" title="${esc(pickLoc(reel.title))}" style="width:100%;height:100%;border:0;min-height:420px;background:#fff;" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture" loading="lazy"></iframe>`
          : `<img src="${esc(safeUrl(reel.image, "assets/reel_brass_craft.jpg"))}" alt="${esc(pickLoc(reel.title))}" />`}
      </div>
      <div class="modal-details">
        <span class="status-tag ${statusCls}" style="align-self:flex-start;">${esc(statusLabel(reel.status))}</span>
        <h3 id="reel-modal-title">${esc(pickLoc(reel.title))}</h3>
        <div class="modal-meta-list">
          <span>${esc(catLabel(reel.category))}</span>
          <span>·</span>
          <span>${esc(reel.location || "")}</span>
          <span>·</span>
          <span>${esc(reel.schedule || "")}</span>
          <span>·</span>
          <span>${esc(reel.views || "")}</span>
        </div>
        <p class="modal-caption">${esc(pickLoc(reel.caption))}</p>
        <div class="modal-action-row">
          <a href="${esc(safeUrl(reel.instagramUrl, state.settings.instagramUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-amber-solid btn-sm">${esc(t("view_on_ig"))} ↗</a>
          <button type="button" class="btn btn-glass btn-sm" id="modal-copy-caption">${esc(t("copy_caption"))}</button>
          <button type="button" class="btn btn-glass btn-sm" id="modal-share-btn">${esc(t("share_reel"))}</button>
          <button type="button" class="btn btn-glass btn-sm" id="modal-edit-reel">${esc(t("edit_in_admin"))}</button>
        </div>
      </div>
    `;
    modal.hidden = false;
    document.body.style.overflow = "hidden";

    document.getElementById("modal-copy-caption").onclick = () => copyText(pickLoc(reel.caption));
    document.getElementById("modal-share-btn").onclick = () => copyText(`${pickLoc(reel.title)} — ${reel.instagramUrl || window.location.href}`);
    document.getElementById("modal-edit-reel").onclick = () => {
      closeReelModal();
      openAdminModal("live");
      if (adminUnlocked) populateLiveForm(reel);
    };
  }

  function openPromoModal(id) {
    const promo = state.promoReels.find((p) => p.id === id);
    if (!promo) return;
    const modal = document.getElementById("reel-modal");
    const content = document.getElementById("reel-modal-content");
    const embedUrl = getIgEmbedUrl(promo.instagramUrl);

    content.innerHTML = `
      <div class="modal-media-box is-landscape">
        ${embedUrl
          ? `<iframe src="${esc(embedUrl)}" title="${esc(promo.title)}" style="width:100%;height:100%;border:0;min-height:380px;background:#fff;" loading="lazy"></iframe>`
          : `<img src="${esc(safeUrl(promo.image, "assets/promo_cafe_launch.jpg"))}" alt="${esc(promo.client)}" />`}
      </div>
      <div class="modal-details">
        <span class="mono-kicker text-gold">${esc(promo.category || "PROMOTION")} · ${esc(promo.packageUsed || "")}</span>
        <h3 id="reel-modal-title">${esc(promo.client)} — ${esc(promo.title)}</h3>
        <div class="promo-kpi-strip">
          <div class="promo-kpi"><strong>${esc(promo.reach || "—")}</strong><span>${esc(t("kpi_reach"))}</span></div>
          <div class="promo-kpi"><strong>${esc(promo.likes || "—")}</strong><span>${esc(t("kpi_likes"))}</span></div>
          <div class="promo-kpi"><strong>${esc(promo.saves || "—")}</strong><span>${esc(t("kpi_saves"))}</span></div>
        </div>
        <p class="modal-caption">${esc(promo.summary || "")}</p>
        <div class="modal-action-row">
          <a href="${esc(safeUrl(promo.instagramUrl, state.settings.instagramUrl))}" target="_blank" rel="noopener noreferrer" class="btn btn-amber-solid btn-sm">${esc(t("view_on_ig"))} ↗</a>
          <button type="button" class="btn btn-glass btn-sm" id="modal-book-promo">${esc(t("book_similar"))}</button>
        </div>
      </div>
    `;
    modal.hidden = false;
    document.body.style.overflow = "hidden";

    document.getElementById("modal-book-promo").onclick = () => {
      closeReelModal();
      preselectPackageAndScroll(promo.packageUsed || "");
    };
  }

  function closeReelModal() {
    document.getElementById("reel-modal").hidden = true;
    document.body.style.overflow = "";
  }

  function preselectPackageAndScroll(pkgName) {
    const select = document.getElementById("inq-package");
    if (pkgName) {
      const found = [...select.options].find((o) => o.value.toLowerCase().includes(pkgName.toLowerCase()));
      if (found) select.value = found.value;
    }
    document.getElementById("book").scrollIntoView({ behavior: "smooth" });
    setTimeout(() => document.getElementById("inq-business").focus({ preventScroll: true }), 450);
  }

  /* ---------------- Booking Form ---------------- */
  function readBookingForm() {
    return {
      business: document.getElementById("inq-business").value.trim(),
      owner: document.getElementById("inq-owner").value.trim(),
      phone: document.getElementById("inq-phone").value.trim(),
      handle: document.getElementById("inq-handle").value.trim(),
      package: document.getElementById("inq-package").value,
      date: document.getElementById("inq-date").value,
      brief: document.getElementById("inq-brief").value.trim()
    };
  }

  function validateBooking(d) {
    const err = document.getElementById("booking-error");
    if (!d.business || !d.owner || !d.phone || !d.brief) {
      err.textContent = t("toast_form_error");
      err.hidden = false;
      return false;
    }
    err.hidden = true;
    return true;
  }

  function formatWhatsAppText(d) {
    return [
      `Namaste ${state.settings.handle || "@ilovevisnagar"}!`,
      `New Promotion Booking Inquiry:`,
      `• Business: ${d.business}`,
      `• Name: ${d.owner}`,
      `• Phone: ${d.phone}`,
      d.handle ? `• Instagram: ${d.handle}` : "",
      `• Package: ${d.package}`,
      d.date ? `• Preferred Date: ${d.date}` : "",
      `• Brief: ${d.brief}`
    ]
      .filter(Boolean)
      .join("\n");
  }

  function updateInquiryBadge() {
    const newCount = state.inquiries.filter((i) => i.status === "new").length;
    document.getElementById("inquiries-badge").textContent = String(newCount);
  }

  /* ---------------- Admin Studio ---------------- */
  function openAdminModal(initialTab = "live") {
    const modal = document.getElementById("admin-modal");
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    syncAdminAuthUI();
    if (adminUnlocked) {
      switchAdminTab(initialTab);
      renderAdminLists();
    } else {
      document.getElementById("admin-pin-input").focus();
    }
  }

  function closeAdminModal() {
    document.getElementById("admin-modal").hidden = true;
    document.body.style.overflow = "";
  }

  function syncAdminAuthUI() {
    document.getElementById("admin-login-view").hidden = adminUnlocked;
    document.getElementById("admin-body").hidden = !adminUnlocked;
    document.getElementById("admin-lock-btn").hidden = !adminUnlocked;
  }

  function switchAdminTab(name) {
    document.querySelectorAll(".admin-tab").forEach((b) => b.classList.toggle("is-active", b.dataset.adminTab === name));
    document.querySelectorAll(".admin-panel").forEach((p) => p.classList.toggle("is-active", p.dataset.adminPanel === name));
  }

  function renderAdminLists() {
    renderAdminLiveList();
    renderAdminPromoList();
    renderAdminPackagesEditor();
    renderAdminInquiries();
    populateSettingsForm();
    renderAdminVisibility();
    updateCloudUI();
  }

  function renderAdminVisibility() {
    const vis = state.visibility || {};
    document.querySelectorAll("[data-vis-section]").forEach((cb) => {
      cb.checked = vis[cb.dataset.visSection] !== false;
    });
    const reelHost = document.getElementById("vis-reels-list");
    const promoHost = document.getElementById("vis-promos-list");
    const pkgHost = document.getElementById("vis-packages-list");
    if (reelHost) {
      reelHost.innerHTML = state.liveReels.map((r) => `
        <label class="vis-item">
          <input type="checkbox" data-vis-item="liveReels" data-vis-id="${esc(r.id)}" ${r.hidden ? "" : "checked"} />
          <span>${esc(pickLoc(r.title))}</span>
        </label>`).join("") || `<p class="admin-help-text">No reels yet.</p>`;
    }
    if (promoHost) {
      promoHost.innerHTML = state.promoReels.map((p) => `
        <label class="vis-item">
          <input type="checkbox" data-vis-item="promoReels" data-vis-id="${esc(p.id)}" ${p.hidden ? "" : "checked"} />
          <span>${esc(p.client)} — ${esc(p.title)}</span>
        </label>`).join("") || `<p class="admin-help-text">No promos yet.</p>`;
    }
    if (pkgHost) {
      pkgHost.innerHTML = state.packages.map((pkg) => `
        <label class="vis-item">
          <input type="checkbox" data-vis-item="packages" data-vis-id="${esc(pkg.id)}" ${pkg.hidden ? "" : "checked"} />
          <span>${esc(pickLoc(pkg.name))} · ${esc(pkg.price)}</span>
        </label>`).join("");
    }
  }

  function renderAdminLiveList() {
    const host = document.getElementById("admin-live-list");
    host.innerHTML = state.liveReels
      .map(
        (r) => `
      <div class="admin-item">
        <img src="${esc(safeUrl(r.image, "assets/reel_brass_craft.jpg"))}" alt="" class="admin-item-thumb" />
        <div class="admin-item-info">
          <h4>${esc(pickLoc(r.title))} ${r.featured ? '<span class="mono-kicker text-gold">★ HERO</span>' : ""} ${r.hidden ? '<span class="mono-kicker admin-hidden-tag">HIDDEN</span>' : ""}</h4>
          <p>${esc(statusLabel(r.status))} · ${esc(catLabel(r.category))} · ${esc(r.location || "")} · ${esc(r.views || "")}</p>
        </div>
        <div class="admin-item-actions">
          <button type="button" class="mini-pill-btn" data-feat-live="${esc(r.id)}">${r.featured ? "★" : "Pin Hero"}</button>
          <button type="button" class="mini-pill-btn" data-toggle-live="${esc(r.id)}">${r.hidden ? "Show" : "Hide"}</button>
          <button type="button" class="mini-pill-btn" data-edit-live="${esc(r.id)}">Edit</button>
          <button type="button" class="mini-pill-btn mini-pill-danger" data-del-live="${esc(r.id)}">Delete</button>
        </div>
      </div>`
      )
      .join("");
  }

  function populateLiveForm(reel) {
    const form = document.getElementById("live-reel-form");
    form.hidden = false;
    uploadedLiveImg = "";
    document.getElementById("lr-id").value = reel?.id || "";
    document.getElementById("lr-title").value = typeof reel?.title === "string" ? reel.title : reel?.title?.en || "";
    document.getElementById("lr-title-hg").value = reel?.title?.hg || "";
    document.getElementById("lr-title-gu").value = reel?.title?.gu || "";
    document.getElementById("lr-title-hi").value = reel?.title?.hi || "";
    document.getElementById("lr-status").value = reel?.status || "live";
    document.getElementById("lr-category").value = reel?.category || "heritage";
    document.getElementById("lr-views").value = reel?.views || "NEW";
    document.getElementById("lr-location").value = reel?.location || "Visnagar";
    document.getElementById("lr-schedule").value = reel?.schedule || "LIVE NOW";
    document.getElementById("lr-ig-url").value = reel?.instagramUrl || state.settings.instagramUrl || "";
    document.getElementById("lr-image-url").value = reel?.image && /^https?:\/\//i.test(reel.image) ? reel.image : "";
    const presetSel = document.getElementById("lr-image-preset");
    if (reel?.image && [...presetSel.options].some((o) => o.value === reel.image)) {
      presetSel.value = reel.image;
    }
    document.getElementById("lr-caption").value = typeof reel?.caption === "string" ? reel.caption : reel?.caption?.en || "";
    document.getElementById("lr-featured").checked = Boolean(reel?.featured);
    form.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderAdminPromoList() {
    const host = document.getElementById("admin-promo-list");
    host.innerHTML = state.promoReels
      .map(
        (p) => `
      <div class="admin-item">
        <img src="${esc(safeUrl(p.image, "assets/promo_cafe_launch.jpg"))}" alt="" class="admin-item-thumb" style="height:56px;" />
        <div class="admin-item-info">
          <h4>${esc(p.client)} — ${esc(p.title)} ${p.hidden ? '<span class="mono-kicker admin-hidden-tag">HIDDEN</span>' : ""}</h4>
          <p>${esc(p.packageUsed || "")} · Reach ${esc(p.reach || "—")} · Likes ${esc(p.likes || "—")}</p>
        </div>
        <div class="admin-item-actions">
          <button type="button" class="mini-pill-btn" data-toggle-promo="${esc(p.id)}">${p.hidden ? "Show" : "Hide"}</button>
          <button type="button" class="mini-pill-btn" data-edit-promo="${esc(p.id)}">Edit</button>
          <button type="button" class="mini-pill-btn mini-pill-danger" data-del-promo="${esc(p.id)}">Delete</button>
        </div>
      </div>`
      )
      .join("");
  }

  function populatePromoForm(promo) {
    const form = document.getElementById("promo-form");
    form.hidden = false;
    uploadedPromoImg = "";
    document.getElementById("pr-id").value = promo?.id || "";
    document.getElementById("pr-client").value = promo?.client || "";
    document.getElementById("pr-category").value = promo?.category || "";
    document.getElementById("pr-title").value = promo?.title || "";
    document.getElementById("pr-package").value = promo?.packageUsed || "Promo Reel";
    document.getElementById("pr-reach").value = promo?.reach || "";
    document.getElementById("pr-likes").value = promo?.likes || "";
    document.getElementById("pr-saves").value = promo?.saves || "";
    document.getElementById("pr-ig-url").value = promo?.instagramUrl || state.settings.instagramUrl || "";
    document.getElementById("pr-image-url").value = promo?.image && /^https?:\/\//i.test(promo.image) ? promo.image : "";
    const presetSel = document.getElementById("pr-image-preset");
    if (promo?.image && [...presetSel.options].some((o) => o.value === promo.image)) {
      presetSel.value = promo.image;
    }
    document.getElementById("pr-summary").value = promo?.summary || "";
    form.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function renderAdminPackagesEditor() {
    const host = document.getElementById("admin-packages-editor");
    host.innerHTML = state.packages
      .map(
        (pkg, idx) => `
      <form class="admin-editor-card pkg-edit-form" data-pkg-idx="${idx}">
        <div class="form-row-2">
          <div class="field">
            <label>Package Name (EN)</label>
            <input type="text" name="name" value="${esc(typeof pkg.name === "string" ? pkg.name : pkg.name?.en || "")}" required />
          </div>
          <div class="field">
            <label>Price</label>
            <input type="text" name="price" value="${esc(pkg.price)}" required />
          </div>
        </div>
        <div class="field">
          <label>Short Description (EN)</label>
          <input type="text" name="desc" value="${esc(typeof pkg.desc === "string" ? pkg.desc : pkg.desc?.en || "")}" />
        </div>
        <label class="checkbox-row">
          <input type="checkbox" name="popular" ${pkg.popular ? "checked" : ""} />
          <span>Highlight as Most Popular</span>
        </label>
        <div>
          <button type="submit" class="btn btn-light-solid btn-sm">Update Package</button>
        </div>
      </form>`
      )
      .join("");
  }

  function renderAdminInquiries() {
    const host = document.getElementById("admin-inquiries-list");
    if (!state.inquiries.length) {
      host.innerHTML = `<div class="admin-editor-card"><p class="admin-help-text">${esc(t("empty_inquiries"))}</p></div>`;
      return;
    }
    host.innerHTML = state.inquiries
      .map((inq) => {
        const waDigits = String(inq.phone || "").replace(/\D/g, "");
        const replyUrl = waDigits ? `https://wa.me/${waDigits.length === 10 ? "91" + waDigits : waDigits}?text=${encodeURIComponent(`Hi ${inq.owner}, thanks for booking "${inq.package}" with @ilovevisnagar for ${inq.business}!`)}` : "#";
        return `
      <div class="inquiry-card">
        <div class="inquiry-top">
          <div>
            <strong>${esc(inq.business)}</strong>
            <span class="inquiry-meta"> · ${esc(inq.package)} · ${esc(inq.createdAt || "")}</span>
          </div>
          <select class="inquiry-status-select" data-inq-status="${esc(inq.id)}" aria-label="Inquiry status">
            <option value="new" ${inq.status === "new" ? "selected" : ""}>New</option>
            <option value="contacted" ${inq.status === "contacted" ? "selected" : ""}>Contacted</option>
            <option value="confirmed" ${inq.status === "confirmed" ? "selected" : ""}>Confirmed</option>
            <option value="done" ${inq.status === "done" ? "selected" : ""}>Completed</option>
          </select>
        </div>
        <p class="inquiry-brief">${esc(inq.brief)}</p>
        <div class="inquiry-meta">${esc(inq.owner)} · ${esc(inq.phone)} ${inq.handle ? `· ${esc(inq.handle)}` : ""} ${inq.date ? `· Live Date: ${esc(inq.date)}` : ""}</div>
        <div class="admin-item-actions">
          <a href="${esc(replyUrl)}" target="_blank" rel="noopener noreferrer" class="mini-pill-btn mini-pill-accent">Reply on WhatsApp</a>
          <button type="button" class="mini-pill-btn mini-pill-danger" data-del-inq="${esc(inq.id)}">Delete</button>
        </div>
      </div>`;
      })
      .join("");
  }

  function populateSettingsForm() {
    const s = state.settings;
    document.getElementById("st-handle").value = s.handle || "";
    document.getElementById("st-ig-url").value = s.instagramUrl || "";
    document.getElementById("st-whatsapp").value = s.whatsappNumber || "";
    document.getElementById("st-phone").value = s.displayPhone || "";
    document.getElementById("st-email").value = s.email || "";
    document.getElementById("st-location").value = s.location || "";
    const logoInput = document.getElementById("st-logo-url");
    if (logoInput) logoInput.value = s.logoUrl || "assets/logo.png";
    const heroInput = document.getElementById("st-hero-url");
    if (heroInput) heroInput.value = s.heroImage || "assets/hero_visnagar_3darwaja.jpg";
    document.getElementById("st-stat-reach").value = s.stats?.reach || "";
    document.getElementById("st-stat-brands").value = s.stats?.brands || "";
    document.getElementById("st-stat-turnaround").value = s.stats?.turnaround || "";
    const defSel = document.getElementById("st-default-theme");
    if (defSel) defSel.value = s.defaultTheme || "midnight";
    document.getElementById("st-pin").value = "";
  }

  /* ---------------- Navbar Tone Observer (Syntico) ---------------- */
  function setupNavToneObserver() {
    const navShell = document.getElementById("nav-shell");
    const panels = document.querySelectorAll("[data-nav-tone]");
    if (!navShell || !panels.length) return;

    function updateTone() {
      const probeY = 48;
      let activeTone = "dark";
      for (const p of panels) {
        const rect = p.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          activeTone = p.dataset.navTone || "dark";
          break;
        }
      }
      navShell.dataset.tone = activeTone;
    }

    window._ilvUpdateNavTone = updateTone;
    window.addEventListener("scroll", updateTone, { passive: true });
    window.addEventListener("resize", updateTone);
    updateTone();
  }

  /* ---------------- Promo Auto-Advance ---------------- */
  function startPromoAutoCycle() {
    stopPromoAutoCycle();
    if (!document.getElementById("promo-spotlight")) return; // promotions panel removed from page
    promoAutoTimer = setInterval(() => {
      if (state.promoReels.length > 1) {
        activePromoIndex = (activePromoIndex + 1) % state.promoReels.length;
        renderPromos();
      }
    }, 6500);
  }
  function stopPromoAutoCycle() {
    if (promoAutoTimer) clearInterval(promoAutoTimer);
  }

  /* ---------------- Events ---------------- */
  function bindEvents() {
    // Theme popover & choices
    const themeWrap = document.getElementById("theme-menu-wrap");
    const themeToggle = document.getElementById("theme-toggle-btn");
    const themePopover = document.getElementById("theme-popover");
    function setThemePopoverOpen(open) {
      if (!themePopover || !themeToggle) return;
      themePopover.hidden = !open;
      themeToggle.setAttribute("aria-expanded", String(open));
    }
    if (themeToggle) {
      themeToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        setThemePopoverOpen(themePopover.hidden);
      });
    }
    document.addEventListener("click", (e) => {
      if (themeWrap && !themeWrap.contains(e.target)) setThemePopoverOpen(false);
    });
    document.querySelectorAll("[data-theme-choice]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyTheme(btn.dataset.themeChoice, true, true);
        setThemePopoverOpen(false);
        if (btn.classList.contains("theme-chip")) closeMobileDrawer();
      });
    });

    // Language switchers
    document.querySelectorAll("[data-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyLanguage(btn.dataset.lang, true);
        closeMobileDrawer();
      });
    });

    // Mobile drawer
    const drawer = document.getElementById("mobile-drawer");
    const menuBtn = document.getElementById("mobile-menu-btn");
    function closeMobileDrawer() {
      drawer.classList.remove("is-open");
      drawer.setAttribute("aria-hidden", "true");
      menuBtn.setAttribute("aria-expanded", "false");
    }
    menuBtn.addEventListener("click", () => {
      const open = !drawer.classList.contains("is-open");
      drawer.classList.toggle("is-open", open);
      drawer.setAttribute("aria-hidden", String(!open));
      menuBtn.setAttribute("aria-expanded", String(open));
    });
    document.getElementById("close-mobile-menu-btn").addEventListener("click", closeMobileDrawer);
    drawer.querySelectorAll("a[href^='#']").forEach((a) => a.addEventListener("click", closeMobileDrawer));

    // Admin triggers
    document.getElementById("open-admin-btn").addEventListener("click", () => openAdminModal("live"));
    document.getElementById("mobile-open-admin-btn").addEventListener("click", () => {
      closeMobileDrawer();
      openAdminModal("live");
    });
    document.getElementById("footer-admin-btn").addEventListener("click", () => openAdminModal("live"));
    document.getElementById("inline-add-reel-btn").addEventListener("click", () => {
      openAdminModal("live");
      if (adminUnlocked) populateLiveForm(null);
    });
    const promoShortcut = document.getElementById("promo-admin-shortcut");
    if (promoShortcut) promoShortcut.addEventListener("click", () => openAdminModal("promos"));
    document.getElementById("close-admin-modal").addEventListener("click", closeAdminModal);

    // Filter jump from footer
    document.querySelectorAll("[data-filter-jump]").forEach((el) => {
      el.addEventListener("click", () => {
        activeFilter = el.dataset.filterJump;
        document.querySelectorAll(".filter-pill").forEach((b) => {
          const match = b.dataset.filter === activeFilter;
          b.classList.toggle("is-active", match);
          b.setAttribute("aria-selected", String(match));
        });
        renderLiveReels();
      });
    });

    // Hero card open
    const heroCard = document.getElementById("hero-featured-card");
    heroCard.addEventListener("click", () => heroCard.dataset.reelId && openLiveModal(heroCard.dataset.reelId));
    heroCard.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && heroCard.dataset.reelId) {
        e.preventDefault();
        openLiveModal(heroCard.dataset.reelId);
      }
    });

    // Timeline click
    document.getElementById("live-timeline").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-timeline-id]");
      if (!btn) return;
      activeTimelineId = btn.dataset.timelineId;
      renderTimeline();
      openLiveModal(activeTimelineId);
    });

    // Filter strip
    document.getElementById("live-filter-strip").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      activeFilter = btn.dataset.filter;
      document.querySelectorAll(".filter-pill").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderLiveReels();
    });

    document.getElementById("live-search-input").addEventListener("input", (e) => {
      searchQuery = e.target.value;
      renderLiveReels();
    });

    document.getElementById("reset-filters-btn").addEventListener("click", () => {
      activeFilter = "all";
      searchQuery = "";
      document.getElementById("live-search-input").value = "";
      document.querySelectorAll(".filter-pill").forEach((b) => {
        const active = b.dataset.filter === "all";
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-selected", String(active));
      });
      renderLiveReels();
    });

    // Live reels grid click
    const liveGrid = document.getElementById("live-reels-grid");
    liveGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-open-live]");
      if (card) openLiveModal(card.dataset.openLive);
    });
    liveGrid.addEventListener("keydown", (e) => {
      const card = e.target.closest("[data-open-live]");
      if (card && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        openLiveModal(card.dataset.openLive);
      }
    });

    // Promo tabs & spotlight & grid (only when the promotions panel is on the page)
    const promoSection = document.getElementById("promotions");
    if (promoSection) {
      promoSection.addEventListener("mouseenter", stopPromoAutoCycle);
      promoSection.addEventListener("mouseleave", startPromoAutoCycle);
      const promoTabsEl = document.getElementById("promo-tabs");
      const promoSpotlightEl = document.getElementById("promo-spotlight");
      const promoGridEl = document.getElementById("promo-grid");
      if (promoTabsEl) promoTabsEl.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-promo-idx]");
        if (!btn) return;
        activePromoIndex = Number(btn.dataset.promoIdx);
        renderPromos();
      });
      if (promoSpotlightEl) promoSpotlightEl.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-book-pkg]");
        if (btn) preselectPackageAndScroll(btn.dataset.bookPkg);
      });
      if (promoGridEl) promoGridEl.addEventListener("click", (e) => {
        const card = e.target.closest("[data-open-promo]");
        if (card) openPromoModal(card.dataset.openPromo);
      });
    }

    // Package select
    document.getElementById("packages-grid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-select-pkg]");
      if (btn) preselectPackageAndScroll(btn.dataset.selectPkg);
    });

    // Channel tuner
    document.querySelectorAll(".tuner-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeChannel = btn.dataset.channel;
        renderChannelTuner();
      });
    });
    document.getElementById("tuner-copy-btn").addEventListener("click", () => {
      copyText(document.getElementById("tuner-value").textContent);
    });
    document.getElementById("footer-email-btn").addEventListener("click", () => {
      copyText(state.settings.email || "hello@ilovevisnagar.in");
    });

    // Booking form submit & WhatsApp
    document.getElementById("booking-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const d = readBookingForm();
      if (!validateBooking(d)) return;
      state.inquiries.unshift({
        id: "inq-" + Date.now(),
        ...d,
        status: "new",
        createdAt: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
      });
      saveState();
      updateInquiryBadge();
      e.target.reset();
      showToast(t("toast_inquiry_saved"));
    });

    document.getElementById("send-whatsapp-btn").addEventListener("click", () => {
      const d = readBookingForm();
      if (!validateBooking(d)) return;
      const digits = String(state.settings.whatsappNumber || "").replace(/\D/g, "");
      const url = `https://wa.me/${digits}?text=${encodeURIComponent(formatWhatsAppText(d))}`;
      window.open(url, "_blank", "noopener,noreferrer");
    });

    // Modal close handlers
    document.getElementById("close-reel-modal").addEventListener("click", closeReelModal);
    document.getElementById("reel-modal").addEventListener("click", (e) => {
      if (e.target.id === "reel-modal") closeReelModal();
    });
    document.getElementById("admin-modal").addEventListener("click", (e) => {
      if (e.target.id === "admin-modal") closeAdminModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        setThemePopoverOpen(false);
        closeReelModal();
        closeAdminModal();
        closeMobileDrawer();
      }
    });

    // Admin Login / Lock
    document.getElementById("admin-login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const entered = document.getElementById("admin-pin-input").value.trim();
      const err = document.getElementById("admin-login-error");
      if (entered === String(state.settings.pin || "2026")) {
        adminUnlocked = true;
        sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
        err.hidden = true;
        document.getElementById("admin-pin-input").value = "";
        syncAdminAuthUI();
        renderAdminLists();
      } else {
        err.textContent = t("toast_pin_error");
        err.hidden = false;
      }
    });

    document.getElementById("admin-lock-btn").addEventListener("click", () => {
      adminUnlocked = false;
      sessionStorage.removeItem(SESSION_UNLOCK_KEY);
      syncAdminAuthUI();
    });

    // Admin Tabs
    document.querySelectorAll(".admin-tab").forEach((tab) => {
      tab.addEventListener("click", () => switchAdminTab(tab.dataset.adminTab));
    });

    // Admin Live Reels CRUD
    document.getElementById("new-live-reel-btn").addEventListener("click", () => populateLiveForm(null));
    document.getElementById("cancel-live-reel-btn").addEventListener("click", () => {
      document.getElementById("live-reel-form").hidden = true;
    });
    document.getElementById("lr-image-file").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        uploadedLiveImg = await compressImageFile(file, 840);
        showToast("Photo ready — click Save Reel.");
      } catch {
        showToast("Could not read image.");
      }
    });
    document.getElementById("live-reel-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("lr-id").value || "lr-" + Date.now();
      const titleEn = document.getElementById("lr-title").value.trim();
      if (!titleEn) return;
      const customUrl = document.getElementById("lr-image-url").value.trim();
      const image = uploadedLiveImg || customUrl || document.getElementById("lr-image-preset").value;
      const featured = document.getElementById("lr-featured").checked;
      const existing = state.liveReels.find((r) => r.id === id);

      const capText = document.getElementById("lr-caption").value.trim();
      const record = {
        id,
        featured,
        hidden: existing?.hidden === true,
        status: document.getElementById("lr-status").value,
        category: document.getElementById("lr-category").value,
        title: {
          en: titleEn,
          hg: document.getElementById("lr-title-hg").value.trim() || titleEn,
          gu: document.getElementById("lr-title-gu").value.trim() || titleEn,
          hi: document.getElementById("lr-title-hi").value.trim() || titleEn
        },
        caption: typeof existing?.caption === "object"
          ? { ...existing.caption, en: capText, hg: capText || existing.caption.hg }
          : { en: capText, hg: capText, gu: capText, hi: capText },
        location: document.getElementById("lr-location").value.trim(),
        schedule: document.getElementById("lr-schedule").value.trim(),
        views: document.getElementById("lr-views").value.trim(),
        image,
        instagramUrl: document.getElementById("lr-ig-url").value.trim() || state.settings.instagramUrl
      };

      if (featured) {
        state.liveReels.forEach((r) => (r.featured = false));
      }
      const idx = state.liveReels.findIndex((r) => r.id === id);
      if (idx >= 0) state.liveReels[idx] = record;
      else state.liveReels.unshift(record);

      saveState();
      e.target.hidden = true;
      uploadedLiveImg = "";
      renderAll();
      showToast(t("toast_reel_saved"));
    });

    document.getElementById("admin-live-list").addEventListener("click", (e) => {
      const editBtn = e.target.closest("[data-edit-live]");
      const delBtn = e.target.closest("[data-del-live]");
      const featBtn = e.target.closest("[data-feat-live]");
      const toggleBtn = e.target.closest("[data-toggle-live]");
      if (toggleBtn) {
        const reel = state.liveReels.find((r) => r.id === toggleBtn.dataset.toggleLive);
        if (reel) {
          reel.hidden = !reel.hidden;
          saveState();
          renderAll();
          showToast(reel.hidden ? "Reel hidden from visitors." : "Reel visible to visitors.");
        }
      } else if (editBtn) {
        const reel = state.liveReels.find((r) => r.id === editBtn.dataset.editLive);
        if (reel) populateLiveForm(reel);
      } else if (featBtn) {
        state.liveReels.forEach((r) => (r.featured = r.id === featBtn.dataset.featLive));
        saveState();
        renderAll();
      } else if (delBtn) {
        state.liveReels = state.liveReels.filter((r) => r.id !== delBtn.dataset.delLive);
        saveState();
        renderAll();
        showToast(t("toast_reel_deleted"));
      }
    });

    // Admin Promo Reels CRUD
    document.getElementById("new-promo-btn").addEventListener("click", () => populatePromoForm(null));
    document.getElementById("cancel-promo-btn").addEventListener("click", () => {
      document.getElementById("promo-form").hidden = true;
    });
    document.getElementById("pr-image-file").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        uploadedPromoImg = await compressImageFile(file, 960);
        showToast("Photo ready — click Save Promo.");
      } catch {
        showToast("Could not read image.");
      }
    });
    document.getElementById("promo-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("pr-id").value || "pr-" + Date.now();
      const client = document.getElementById("pr-client").value.trim();
      const title = document.getElementById("pr-title").value.trim();
      if (!client || !title) return;
      const customUrl = document.getElementById("pr-image-url").value.trim();
      const existingPromo = state.promoReels.find((p) => p.id === id);
      const record = {
        id,
        hidden: existingPromo?.hidden === true,
        client,
        category: document.getElementById("pr-category").value.trim(),
        title,
        packageUsed: document.getElementById("pr-package").value.trim(),
        reach: document.getElementById("pr-reach").value.trim(),
        likes: document.getElementById("pr-likes").value.trim(),
        saves: document.getElementById("pr-saves").value.trim(),
        instagramUrl: document.getElementById("pr-ig-url").value.trim() || state.settings.instagramUrl,
        image: uploadedPromoImg || customUrl || document.getElementById("pr-image-preset").value,
        summary: document.getElementById("pr-summary").value.trim()
      };
      const idx = state.promoReels.findIndex((p) => p.id === id);
      if (idx >= 0) state.promoReels[idx] = record;
      else state.promoReels.unshift(record);
      saveState();
      e.target.hidden = true;
      uploadedPromoImg = "";
      renderAll();
      showToast(t("toast_promo_saved"));
    });

    document.getElementById("admin-promo-list").addEventListener("click", (e) => {
      const editBtn = e.target.closest("[data-edit-promo]");
      const delBtn = e.target.closest("[data-del-promo]");
      const toggleBtn = e.target.closest("[data-toggle-promo]");
      if (toggleBtn) {
        const promo = state.promoReels.find((p) => p.id === toggleBtn.dataset.togglePromo);
        if (promo) {
          promo.hidden = !promo.hidden;
          saveState();
          renderAll();
          showToast(promo.hidden ? "Promo hidden from visitors." : "Promo visible to visitors.");
        }
      } else if (editBtn) {
        const promo = state.promoReels.find((p) => p.id === editBtn.dataset.editPromo);
        if (promo) populatePromoForm(promo);
      } else if (delBtn) {
        state.promoReels = state.promoReels.filter((p) => p.id !== delBtn.dataset.delPromo);
        saveState();
        renderAll();
        showToast(t("toast_promo_deleted"));
      }
    });

    // Admin Packages Editor
    document.getElementById("admin-packages-editor").addEventListener("submit", (e) => {
      const form = e.target.closest(".pkg-edit-form");
      if (!form) return;
      e.preventDefault();
      const idx = Number(form.dataset.pkgIdx);
      const pkg = state.packages[idx];
      if (!pkg) return;
      const fd = new FormData(form);
      const newName = String(fd.get("name") || "").trim();
      const newDesc = String(fd.get("desc") || "").trim();
      pkg.name = typeof pkg.name === "object" ? { ...pkg.name, en: newName } : newName;
      pkg.desc = typeof pkg.desc === "object" ? { ...pkg.desc, en: newDesc } : newDesc;
      pkg.price = String(fd.get("price") || "").trim();
      pkg.popular = form.querySelector("[name='popular']").checked;
      saveState();
      renderAll();
      showToast(t("toast_settings_saved"));
    });

    // Admin Inquiries
    document.getElementById("admin-inquiries-list").addEventListener("change", (e) => {
      const sel = e.target.closest("[data-inq-status]");
      if (!sel) return;
      const inq = state.inquiries.find((i) => i.id === sel.dataset.inqStatus);
      if (inq) {
        inq.status = sel.value;
        saveState();
        updateInquiryBadge();
      }
    });
    document.getElementById("admin-inquiries-list").addEventListener("click", (e) => {
      const del = e.target.closest("[data-del-inq]");
      if (!del) return;
      state.inquiries = state.inquiries.filter((i) => i.id !== del.dataset.delInq);
      saveState();
      renderAdminInquiries();
      updateInquiryBadge();
    });
    document.getElementById("clear-done-inquiries-btn").addEventListener("click", () => {
      state.inquiries = state.inquiries.filter((i) => i.status !== "done");
      saveState();
      renderAdminInquiries();
      updateInquiryBadge();
    });

    // Admin Settings
    document.getElementById("admin-settings-form").addEventListener("submit", (e) => {
      e.preventDefault();
      state.settings.handle = document.getElementById("st-handle").value.trim() || "@ilovevisnagar";
      state.settings.instagramUrl = document.getElementById("st-ig-url").value.trim();
      state.settings.whatsappNumber = document.getElementById("st-whatsapp").value.trim();
      state.settings.displayPhone = document.getElementById("st-phone").value.trim();
      state.settings.email = document.getElementById("st-email").value.trim();
      state.settings.location = document.getElementById("st-location").value.trim();
      const logoField = document.getElementById("st-logo-url");
      if (logoField) state.settings.logoUrl = logoField.value.trim() || "assets/logo.png";
      const heroField = document.getElementById("st-hero-url");
      if (heroField) state.settings.heroImage = heroField.value.trim() || "assets/hero_visnagar_3darwaja.jpg";
      state.settings.stats.reach = document.getElementById("st-stat-reach").value.trim();
      state.settings.stats.brands = document.getElementById("st-stat-brands").value.trim();
      state.settings.stats.turnaround = document.getElementById("st-stat-turnaround").value.trim();
      const defThemeSel = document.getElementById("st-default-theme");
      if (defThemeSel) state.settings.defaultTheme = defThemeSel.value;
      const newPin = document.getElementById("st-pin").value.trim();
      if (newPin) state.settings.pin = newPin;
      saveState();
      renderAll();
      showToast(t("toast_settings_saved"));
    });

    // Viewer Visibility form
    const visForm = document.getElementById("admin-visibility-form");
    if (visForm) {
      visForm.addEventListener("submit", (e) => {
        e.preventDefault();
        state.visibility = state.visibility || {};
        visForm.querySelectorAll("[data-vis-section]").forEach((cb) => {
          state.visibility[cb.dataset.visSection] = cb.checked;
        });
        visForm.querySelectorAll("[data-vis-item]").forEach((cb) => {
          const list = state[cb.dataset.visItem];
          if (!Array.isArray(list)) return;
          const item = list.find((x) => x.id === cb.dataset.visId);
          if (item) item.hidden = !cb.checked;
        });
        saveState();
        renderAll();
        showToast("Visibility saved. Publish from ☁ Cloud Live to apply for all visitors.");
      });
    }

    // Cloud Live Admin
    const cloudTokenInput = document.getElementById("cloud-token-input");
    const cloudSaveBtn = document.getElementById("cloud-save-token-btn");
    const cloudClearBtn = document.getElementById("cloud-clear-token-btn");
    const cloudPublishBtn = document.getElementById("cloud-publish-btn");
    const cloudLoadBtn = document.getElementById("cloud-load-btn");
    if (cloudSaveBtn) {
      cloudSaveBtn.addEventListener("click", () => {
        const tok = (cloudTokenInput?.value || "").trim();
        if (!tok) {
          showToast("Paste a GitHub fine-grained token first.");
          return;
        }
        localStorage.setItem(CLOUD_TOKEN_KEY, tok);
        if (cloudTokenInput) cloudTokenInput.value = "";
        updateCloudUI();
        showToast("Token saved in this browser only.");
      });
    }
    if (cloudClearBtn) {
      cloudClearBtn.addEventListener("click", () => {
        localStorage.removeItem(CLOUD_TOKEN_KEY);
        updateCloudUI();
        showToast("Token removed from this browser.");
      });
    }
    if (cloudPublishBtn) {
      cloudPublishBtn.addEventListener("click", () => { publishToCloud(); });
    }
    if (cloudLoadBtn) {
      cloudLoadBtn.addEventListener("click", async () => {
        const ok = await loadCloudContent(true);
        showToast(ok ? "Loaded latest published content from cloud." : "No published cloud content found yet.");
      });
    }

    // Backup / Export / Import / Reset
    document.getElementById("export-data-js-btn").addEventListener("click", () => {
      const content = `/* Generated by @ilovevisnagar Admin Studio */\nwindow.ILV_DEFAULT_DATA = ${JSON.stringify(state, null, 2)};\n`;
      downloadFile("data.js", content, "text/javascript;charset=utf-8");
      showToast("Downloaded data.js — replace js/data.js in your repo!");
    });
    document.getElementById("export-json-btn").addEventListener("click", () => {
      downloadFile("ilovevisnagar-backup.json", JSON.stringify(state, null, 2), "application/json");
    });
    document.getElementById("import-json-input").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (parsed.settings && Array.isArray(parsed.liveReels)) {
            state = parsed;
            saveState();
            renderAll();
            showToast(t("toast_imported"));
          } else {
            showToast("Invalid backup JSON structure.");
          }
        } catch {
          showToast("Could not parse JSON file.");
        }
      };
      reader.readAsText(file);
    });
    const confirmBar = document.getElementById("reset-confirm-bar");
    document.getElementById("reset-demo-btn").addEventListener("click", () => {
      confirmBar.hidden = false;
    });
    document.getElementById("confirm-reset-no").addEventListener("click", () => {
      confirmBar.hidden = true;
    });
    document.getElementById("confirm-reset-yes").addEventListener("click", () => {
      state = clone(window.ILV_DEFAULT_DATA);
      saveState();
      confirmBar.hidden = true;
      renderAll();
      showToast(t("toast_reset"));
    });
  }

  /* ---------------- Live Cloud Admin (GitHub Contents API) ---------------- */
  function getCloudToken() {
    return localStorage.getItem(CLOUD_TOKEN_KEY) || "";
  }

  function updateCloudUI() {
    const statusEl = document.getElementById("cloud-status-text");
    const lastEl = document.getElementById("cloud-last-published");
    const publishBtn = document.getElementById("cloud-publish-btn");
    if (!statusEl) return;
    const hasToken = Boolean(getCloudToken());
    statusEl.textContent = hasToken ? "Connected — token saved in this browser" : "Not connected — paste token above";
    statusEl.style.color = hasToken ? "var(--live-green, #2dd483)" : "var(--gold-soft, #ffdba3)";
    if (lastEl) {
      lastEl.textContent = cloudMeta?.updatedAt
        ? `Last published: ${new Date(cloudMeta.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
        : "Last published: not published from cloud yet";
    }
    if (publishBtn) {
      publishBtn.disabled = cloudBusy;
      publishBtn.textContent = cloudBusy ? "Publishing…" : "🚀 Publish Live to All Visitors";
    }
  }

  function b64EncodeUnicode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  async function loadCloudContent(forceRender = false) {
    try {
      const resp = await fetch(`${CLOUD_FILE}?t=${Date.now()}`, { cache: "no-store" });
      if (!resp.ok) return false;
      const data = await resp.json();
      cloudMeta = data;
      updateCloudUI();
      if (!data || !data.content || typeof data.content !== "object") return false;
      const localInquiries = Array.isArray(state.inquiries) ? state.inquiries : [];
      state = mergeState(window.ILV_DEFAULT_DATA, data.content);
      // Never let public cloud content overwrite local PIN or inbox
      const localPin = localStorage.getItem("ilovevisnagar_pin_local") || String(window.ILV_DEFAULT_DATA?.settings?.pin || "2026");
      if (!data.content.settings?.pin) state.settings.pin = localPin;
      state.inquiries = localInquiries;
      saveState();
      if (forceRender) renderAll();
      return true;
    } catch {
      return false;
    }
  }

  async function publishToCloud() {
    const token = getCloudToken();
    if (!token) {
      switchAdminTab("cloud");
      showToast("Save your GitHub token in ☁ Cloud Live first.");
      return;
    }
    if (cloudBusy) return;
    cloudBusy = true;
    updateCloudUI();
    try {
      const apiUrl = `https://api.github.com/repos/${CLOUD_REPO}/contents/${CLOUD_FILE}`;
      const headers = {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28"
      };
      // Fetch current file sha (required to update an existing file)
      let sha = "";
      const getResp = await fetch(`${apiUrl}?ref=${CLOUD_BRANCH}`, { headers, cache: "no-store" });
      if (getResp.ok) {
        const j = await getResp.json();
        sha = j.sha || "";
      } else if (getResp.status === 401 || getResp.status === 403) {
        throw new Error("Token invalid or missing Contents: Read and write permission.");
      } else if (getResp.status !== 404) {
        throw new Error(`GitHub read error (HTTP ${getResp.status}).`);
      }
      const publishState = clone(state);
      publishState.inquiries = [];
      if (publishState.settings) delete publishState.settings.pin;
      const payload = {
        version: 1,
        updatedAt: new Date().toISOString(),
        content: publishState
      };
      const body = {
        message: "chore: publish live site content from Admin Studio",
        content: b64EncodeUnicode(JSON.stringify(payload, null, 2) + "\n"),
        branch: CLOUD_BRANCH
      };
      if (sha) body.sha = sha;
      const putResp = await fetch(apiUrl, {
        method: "PUT",
        headers: { ...headers, "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      if (!putResp.ok) {
        let msg = `HTTP ${putResp.status}`;
        try {
          const err = await putResp.json();
          if (err?.message) msg = err.message;
        } catch {}
        throw new Error(msg);
      }
      cloudMeta = { ...payload };
      showToast("Published live! Website updates for all visitors in ~1 minute.");
    } catch (err) {
      showToast(`Publish failed: ${err?.message || "check token / internet"}`);
    } finally {
      cloudBusy = false;
      updateCloudUI();
    }
  }

  /* ---------------- Live Instagram Feed (js/ig-feed.json) ---------------- */
  function formatCompact(n) {
    if (typeof n !== "number" || !Number.isFinite(n)) return "";
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  }

  function updateIgSyncCard() {
    const titleEl = document.getElementById("ig-sync-status-title");
    const descEl = document.getElementById("ig-sync-status-desc");
    if (!titleEl || !descEl) return;
    if (igSyncMeta?.status === "synced" && Array.isArray(igSyncMeta.reels) && igSyncMeta.reels.length > 0) {
      const when = igSyncMeta.syncedAt ? new Date(igSyncMeta.syncedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "recently";
      const followers = igSyncMeta.profile?.followersCount ? ` · ${formatCompact(igSyncMeta.profile.followersCount)} followers` : "";
      const ins = igSyncMeta.insights;
      const reach = ins?.reach ? ` · ${formatCompact(ins.reach)} reach` : "";
      const avg = ins?.avgLikes ? ` · ${formatCompact(ins.avgLikes)} avg likes` : "";
      const views = ins?.avgViews ? ` · ${formatCompact(ins.avgViews)} avg views` : "";
      titleEl.textContent = `Instagram Live Sync: Connected (@${igSyncMeta.username || "ilovevisnagar"})`;
      descEl.textContent = `Synced ${igSyncMeta.reels.length} live posts/reels${followers}${reach}${avg}${views}. Last updated: ${when}. Auto-sync runs every hour via GitHub Actions.`;
    } else {
      titleEl.textContent = "Instagram Live Sync: Awaiting IG_ACCESS_TOKEN";
      descEl.textContent = "Add your IG_ACCESS_TOKEN secret in GitHub Repo → Settings → Secrets → Actions, then run the 'Sync Instagram Live' workflow. Manual edits in Admin Studio work anytime.";
    }
  }

  async function loadSyncedInstagramFeed() {
    try {
      const resp = await fetch("js/ig-feed.json", { cache: "no-store" });
      if (!resp.ok) return;
      const data = await resp.json();
      igSyncMeta = data;
      igInsights = data?.insights || null;
      updateIgSyncCard();

      if (data?.status !== "synced" || !Array.isArray(data.reels) || !data.reels.length) {
        return;
      }

      // Preserve owner's custom (non-demo, non-ig) reels added manually in Admin Studio
      const manualLive = state.liveReels.filter((r) => !String(r.id).startsWith("lr-") && !String(r.id).startsWith("ig-"));
      const hasManualHero = manualLive.some((r) => r.featured);
      const syncedReels = data.reels.map((r, idx) => ({
        ...r,
        featured: !hasManualHero && idx === 0
      }));
      state.liveReels = [...manualLive, ...syncedReels];

      // Merge promo-tagged synced posts cleanly while preserving manual promos
      if (Array.isArray(data.promos) && data.promos.length) {
        const manualPromos = state.promoReels.filter((p) => !String(p.id).startsWith("ig-promo-"));
        state.promoReels = [...data.promos, ...manualPromos];
      }

      // Refresh UI (followers count displays cleanly in the status card and hero rail)
      renderAll();
    } catch {
      // Quietly keep demo/local data if offline or file:// preview
    }
  }

  /* ---------------- Boot ---------------- */
  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    setupNavToneObserver();
    applyTheme(theme, false, false);
    applyLanguage(lang, false);
    startPromoAutoCycle();
    (async () => {
      await loadCloudContent(true);
      await loadSyncedInstagramFeed();
    })();
  });
})();
