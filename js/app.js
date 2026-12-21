/* ==========================================================================
   IPA Glass Hub — Storefront Controller (Light Bento + Featured Rail + Mobile Dock)
   ========================================================================== */

(function () {
  const { config, analytics } = window.IPAHub;
  const FAV_STORAGE_KEY = "ipahub_favorites_v1";
  const ANNOUNCE_STORAGE_KEY = "ipahub_announce_seen_v1";

  const FALLBACK_DATA = {
    site: {
      title: "IPA Glass",
      tagline: "iOS 侧载分享",
      notice: "本站收录的 IPA 均整理自开源社区与网络搬运分享，仅供学习与技术交流。安装前请自行甄别来源安全，重要账号请谨慎登录。",
      footerNote: "本站仅作 iOS 侧载技术交流与网盘索引，所有资源均来源于网络，请于下载后 24 小时内删除，如涉侵权请联系删除。",
      contactEmail: "412616516@qq.com",
      announcementVersion: "v2.0",
      announcementText: "1. 本站为个人非营利公益性质的 iOS 侧载索引站，免费开放，严禁倒卖。\n2. 站内资源均整理自开源社区与公开网盘，请自行甄别安全并勿登录重要账号。\n3. 如涉及版权侵权，请点击页脚「版权与侵权下架」联系站长，24 小时内删除。",
      baseVisits: 1280
    },
    apps: []
  };

  const state = {
    site: {},
    apps: [],
    cloudDownloads: {},
    favorites: new Set(),
    favOnly: false,
    category: "全部",
    sort: "featured",
    query: "",
    activeAppId: null,
    guestbookType: "许愿上架",
    guestbookFilter: "全部",
    guestbookMessages: [],
    guestbookLoaded: false,
    guestbookLoading: false,
    tickerPaused: false
  };

  const dom = {
    siteTitle: document.getElementById("siteTitle"),
    siteTagline: document.getElementById("siteTagline"),
    topVisits: document.getElementById("topVisits"),
    topDownloads: document.getElementById("topDownloads"),
    topAnnounceBtn: document.getElementById("topAnnounceBtn"),

    // Desktop & Mobile Navigation Controls
    deskExploreBtn: document.getElementById("deskExploreBtn"),
    deskFavBtn: document.getElementById("deskFavBtn"),
    deskFavBadge: document.getElementById("deskFavBadge"),
    deskGuestbookBtn: document.getElementById("deskGuestbookBtn"),
    mobExploreBtn: document.getElementById("mobExploreBtn"),
    mobFavBtn: document.getElementById("mobFavBtn"),
    mobFavBadge: document.getElementById("mobFavBadge"),
    mobGuestbookBtn: document.getElementById("mobGuestbookBtn"),

    footerGuestbookBtn: document.getElementById("footerGuestbookBtn"),
    footerEmailBtn: document.getElementById("footerEmailBtn"),
    openAnnounceBtn: document.getElementById("openAnnounceBtn"),
    noticeText: document.getElementById("noticeText"),
    footerNote: document.getElementById("footerNote"),
    heroTickerWrap: document.getElementById("heroTickerWrap"),
    heroTickerText: document.getElementById("heroTickerText"),

    // Search & Quick Suggestions
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    quickChips: Array.from(document.querySelectorAll("[data-quick-q]")),

    // Featured Rail
    featuredSection: document.getElementById("featuredSection"),
    featuredRail: document.getElementById("featuredRail"),
    featPrevBtn: document.getElementById("featPrevBtn"),
    featNextBtn: document.getElementById("featNextBtn"),

    // Catalog
    sortBtns: Array.from(document.querySelectorAll(".sort-btn")),
    categoryBar: document.getElementById("categoryBar"),
    listHeading: document.getElementById("listHeading"),
    resultCount: document.getElementById("resultCount"),
    appGrid: document.getElementById("appGrid"),
    emptyState: document.getElementById("emptyState"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyDesc: document.getElementById("emptyDesc"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),

    // Detail Modal
    detailModal: document.getElementById("detailModal"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    modalFavBtn: document.getElementById("modalFavBtn"),
    modalAppIcon: document.getElementById("modalAppIcon"),
    modalAppName: document.getElementById("modalAppName"),
    modalAppSubtitle: document.getElementById("modalAppSubtitle"),
    modalTagRow: document.getElementById("modalTagRow"),
    modalVersion: document.getElementById("modalVersion"),
    modalSize: document.getElementById("modalSize"),
    modalIos: document.getElementById("modalIos"),
    modalDownloads: document.getElementById("modalDownloads"),
    modalWarningBox: document.getElementById("modalWarningBox"),
    modalWarningText: document.getElementById("modalWarningText"),
    modalUpdatedAt: document.getElementById("modalUpdatedAt"),
    modalDescription: document.getElementById("modalDescription"),
    modalChangelogWrap: document.getElementById("modalChangelogWrap"),
    modalChangelog: document.getElementById("modalChangelog"),
    modalReportBtn: document.getElementById("modalReportBtn"),
    modalCodeRow: document.getElementById("modalCodeRow"),
    modalExtractCode: document.getElementById("modalExtractCode"),
    copyCodeBtn: document.getElementById("copyCodeBtn"),
    quarkDownloadBtn: document.getElementById("quarkDownloadBtn"),
    quarkBtnLabel: document.getElementById("quarkBtnLabel"),
    githubDownloadBtn: document.getElementById("githubDownloadBtn"),
    githubBtnLabel: document.getElementById("githubBtnLabel"),
    copyLinkBtn: document.getElementById("copyLinkBtn"),

    // Announcement Modal
    announceModal: document.getElementById("announceModal"),
    closeAnnounceBtn: document.getElementById("closeAnnounceBtn"),
    confirmAnnounceBtn: document.getElementById("confirmAnnounceBtn"),
    dontShowAnnounceChk: document.getElementById("dontShowAnnounceChk"),
    announceBody: document.getElementById("announceBody"),

    // Guestbook Modal
    guestbookModal: document.getElementById("guestbookModal"),
    closeGuestbookBtn: document.getElementById("closeGuestbookBtn"),
    guestbookForm: document.getElementById("guestbookForm"),
    gbTypeBtns: Array.from(document.querySelectorAll(".gb-type-pill")),
    gbName: document.getElementById("gbName"),
    gbMessage: document.getElementById("gbMessage"),
    gbCharCount: document.getElementById("gbCharCount"),
    gbSubmitBtn: document.getElementById("gbSubmitBtn"),
    gbModeHint: document.getElementById("gbModeHint"),
    gbEmailText: document.getElementById("gbEmailText"),
    gbCopyEmailBtn: document.getElementById("gbCopyEmailBtn"),
    gbMailtoLink: document.getElementById("gbMailtoLink"),
    gbCount: document.getElementById("gbCount"),
    gbRefreshBtn: document.getElementById("gbRefreshBtn"),
    gbFilterRow: document.getElementById("gbFilterRow"),
    gbList: document.getElementById("gbList"),

    toastContainer: document.getElementById("toastContainer")
  };

  // ========================================================================
  // Helpers & Favorites
  // ========================================================================

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function loadFavorites() {
    try {
      const arr = JSON.parse(localStorage.getItem(FAV_STORAGE_KEY) || "[]");
      state.favorites = new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      state.favorites = new Set();
    }
    syncNavStates();
  }

  function saveFavorites() {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(Array.from(state.favorites)));
    } catch (_) {}
    syncNavStates();
  }

  function syncNavStates() {
    const count = state.favorites.size;
    [dom.deskFavBadge, dom.mobFavBadge].forEach((badge) => {
      if (!badge) return;
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });

    if (dom.deskFavBtn) {
      dom.deskFavBtn.classList.toggle("is-active", state.favOnly);
      dom.deskFavBtn.setAttribute("aria-pressed", String(state.favOnly));
    }
    if (dom.deskExploreBtn) {
      dom.deskExploreBtn.classList.toggle("is-active", !state.favOnly);
    }
    if (dom.mobFavBtn) {
      dom.mobFavBtn.classList.toggle("is-active", state.favOnly);
      dom.mobFavBtn.setAttribute("aria-pressed", String(state.favOnly));
    }
    if (dom.mobExploreBtn) {
      dom.mobExploreBtn.classList.toggle("is-active", !state.favOnly);
    }
  }

  function toggleFavorite(appId) {
    if (!appId) return;
    if (state.favorites.has(appId)) {
      state.favorites.delete(appId);
      showToast("已取消收藏");
    } else {
      state.favorites.add(appId);
      showToast("已加入我的收藏（保存在本机浏览器）", "success");
    }
    saveFavorites();
    renderAppGrid();
    if (state.activeAppId === appId && dom.modalFavBtn) {
      dom.modalFavBtn.classList.toggle("is-faved", state.favorites.has(appId));
    }
  }

  function getAppDownloads(app) {
    return (Number(app.baseDownloads) || 0) + (Number(state.cloudDownloads[app.id]) || 0);
  }

  function getTotalDownloads() {
    return state.apps.reduce((sum, app) => sum + getAppDownloads(app), 0);
  }

  function showToast(message, type) {
    const el = document.createElement("div");
    el.className = `toast ${type ? `toast--${type}` : ""}`;
    el.innerHTML = `<span class="toast-dot"></span><span>${escapeHtml(message)}</span>`;
    dom.toastContainer.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-visible"));
    setTimeout(() => {
      el.classList.remove("is-visible");
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  async function copyToClipboard(text) {
    if (!text) return false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  const FALLBACK_ACCENTS = [
    ["#ea642c", "#d64560"],
    ["#f59e0b", "#ea580c"],
    ["#0ea5e9", "#2563eb"],
    ["#10b981", "#059669"],
    ["#8b5cf6", "#c026d3"]
  ];

  function getAppAccent(app, idx) {
    if (Array.isArray(app.accent) && app.accent.length >= 2) return app.accent;
    let hash = idx || 0;
    const idStr = String(app.id || app.name || "");
    for (let i = 0; i < idStr.length; i++) hash = (hash * 31 + idStr.charCodeAt(i)) >>> 0;
    return FALLBACK_ACCENTS[hash % FALLBACK_ACCENTS.length];
  }

  function getMonogram(name) {
    const clean = String(name || "IPA").trim();
    const asciiMatch = clean.match(/[A-Za-z0-9]+/);
    if (asciiMatch && asciiMatch[0].length >= 2) return asciiMatch[0].slice(0, 2).toUpperCase();
    return clean.slice(0, 1).toUpperCase();
  }

  function renderIconMarkup(app, idx) {
    const [c1, c2] = getAppAccent(app, idx);
    const glyph = escapeHtml(getMonogram(app.name));
    const fallbackBg = `linear-gradient(135deg, ${c1}, ${c2})`;
    if (app.icon && app.icon.trim()) {
      return `<img src="${escapeHtml(app.icon.trim())}" alt="${escapeHtml(app.name)}" loading="lazy" onerror="this.outerHTML='<span class=\\'app-icon-glyph\\' style=\\'background:${fallbackBg}\\'>${glyph}</span>'" />`;
    }
    return `<span class="app-icon-glyph" style="background:${fallbackBg}">${glyph}</span>`;
  }

  // ========================================================================
  // Data Loading & Reduced-Motion-Safe Ticker
  // ========================================================================

  async function loadCatalog() {
    const cacheBuster = `t=${Math.floor(Date.now() / 30000)}`;
    const url = `${config.dataUrl}${config.dataUrl.includes("?") ? "&" : "?"}${cacheBuster}`;
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (_) {
      return FALLBACK_DATA;
    }
  }

  const TICKER_MESSAGES = [
    "支持 GitHub 官方源与网盘双下载通道",
    "资源仅限学习测试，请 24 小时内删除",
    "链接失效或涉侵权，请留言 24h 内处理",
    "切勿在未知修改版中登录重要账号"
  ];

  function startHeroTicker() {
    if (!dom.heroTickerText) return;
    dom.heroTickerText.textContent = TICKER_MESSAGES[0];
    const reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let idx = 0;
    setInterval(() => {
      if (state.tickerPaused || document.hidden) return;
      idx = (idx + 1) % TICKER_MESSAGES.length;
      dom.heroTickerText.classList.add("is-fading");
      setTimeout(() => {
        dom.heroTickerText.textContent = TICKER_MESSAGES[idx];
        dom.heroTickerText.classList.remove("is-fading");
      }, 280);
    }, 4500);
  }

  // ========================================================================
  // Rendering (Meta, Featured Rail, Categories with Counts, Catalog Grid)
  // ========================================================================

  function renderSiteMeta() {
    const title = state.site.title || config.defaultSiteTitle;
    const tagline = state.site.tagline || config.defaultTagline;
    document.title = `${title} · ${tagline}`;
    dom.siteTitle.textContent = title;
    dom.siteTagline.textContent = tagline;

    if (dom.noticeText && state.site.notice && state.site.notice.trim()) {
      dom.noticeText.textContent = state.site.notice.trim();
    }
    if (dom.footerNote && state.site.footerNote && state.site.footerNote.trim()) {
      dom.footerNote.textContent = state.site.footerNote.trim();
    }
    const contactEmail = getContactEmail();
    if (dom.footerEmailBtn) {
      dom.footerEmailBtn.textContent = `联系站长 ${contactEmail}`;
    }
    if (dom.gbEmailText) dom.gbEmailText.textContent = contactEmail;
    if (dom.gbMailtoLink) dom.gbMailtoLink.href = `mailto:${encodeURIComponent(contactEmail)}`;
    if (dom.topVisits) {
      dom.topVisits.textContent = analytics.formatNumber(state.site.baseVisits || 0);
    }
    updateTotalDownloadsDisplay();
  }

  function updateTotalDownloadsDisplay(bump) {
    if (!dom.topDownloads) return;
    dom.topDownloads.textContent = analytics.formatNumber(getTotalDownloads());
    if (bump) {
      const cap = dom.topDownloads.closest(".stats-capsule");
      if (cap) {
        cap.classList.remove("is-bumped");
        void cap.offsetWidth;
        cap.classList.add("is-bumped");
        setTimeout(() => cap.classList.remove("is-bumped"), 360);
      }
    }
  }

  function renderFeaturedRail() {
    const hideRail = Boolean(state.query.trim()) || state.favOnly;
    const featured = state.apps.filter((a) => a.featured);
    if (hideRail || featured.length === 0) {
      dom.featuredSection.hidden = true;
      return;
    }

    dom.featuredSection.hidden = false;
    dom.featuredRail.innerHTML = featured
      .map((app, idx) => {
        const [glowColor] = getAppAccent(app, idx);
        const dl = analytics.formatNumber(getAppDownloads(app));
        return `
          <button type="button" class="spotlight-card liquid-surface" data-app-id="${escapeHtml(app.id)}" aria-label="查看精选软件 ${escapeHtml(app.name)}">
            <div class="spotlight-top">
              <div class="app-icon-box" style="--icon-glow:${escapeHtml(glowColor)}">
                <div class="app-icon-inner">${renderIconMarkup(app, idx)}</div>
              </div>
              <div class="spotlight-copy">
                <h3>${escapeHtml(app.name)}</h3>
                <span class="mono">v${escapeHtml(app.version || "1.0")} · ${escapeHtml(app.iosMin || "iOS 14+")}</span>
              </div>
            </div>
            <p class="spotlight-desc">${escapeHtml(app.subtitle || app.description || "")}</p>
            <div class="spotlight-foot">
              <span class="mono" data-spot-dl="${escapeHtml(app.id)}">下载 ${dl}</span>
              <span class="spotlight-cta">查看详情 →</span>
            </div>
          </button>
        `;
      })
      .join("");
  }

  function renderCategories() {
    const counts = { 全部: state.apps.length };
    state.apps.forEach((app) => {
      const cat = (app.category || "").trim();
      if (cat) counts[cat] = (counts[cat] || 0) + 1;
    });
    const categories = Object.keys(counts);
    if (!categories.includes(state.category)) state.category = "全部";

    dom.categoryBar.innerHTML = categories
      .map((cat) => {
        const active = cat === state.category && !state.favOnly ? "is-active" : "";
        return `
          <button type="button" role="tab" aria-selected="${Boolean(active)}" class="cat-pill ${active}" data-cat="${escapeHtml(cat)}">
            <span>${escapeHtml(cat)}</span>
            <span class="cat-count mono">${counts[cat]}</span>
          </button>
        `;
      })
      .join("");
  }

  function getFilteredApps() {
    const q = state.query.trim().toLowerCase();
    let list = state.apps.filter((app) => {
      if (state.favOnly && !state.favorites.has(app.id)) return false;
      if (!state.favOnly && state.category !== "全部" && app.category !== state.category) return false;
      if (!q) return true;
      const haystack = [
        app.name,
        app.subtitle,
        app.category,
        app.version,
        app.description,
        app.warning,
        ...(Array.isArray(app.tags) ? app.tags : [])
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    list = list.slice();
    if (state.sort === "downloads") {
      list.sort((a, b) => getAppDownloads(b) - getAppDownloads(a));
    } else if (state.sort === "newest") {
      list.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    } else {
      list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    }
    return list;
  }

  function renderAppGrid() {
    renderFeaturedRail();
    const list = getFilteredApps();
    dom.listHeading.textContent = state.favOnly
      ? "我的收藏"
      : state.category === "全部"
      ? "全部资源"
      : state.category;
    dom.resultCount.textContent = `${list.length} 项`;

    if (list.length === 0) {
      dom.appGrid.innerHTML = "";
      dom.emptyTitle.textContent = state.favOnly ? "还没有收藏任何 IPA" : "未找到匹配的 IPA 资源";
      dom.emptyDesc.textContent = state.favOnly
        ? "点击任意软件卡片右上角的星星即可加入本机收藏夹"
        : "换个关键词或切换「全部」分类试试看";
      dom.emptyState.hidden = false;
      return;
    }

    dom.emptyState.hidden = true;
    dom.appGrid.innerHTML = list
      .map((app, idx) => {
        const dl = analytics.formatNumber(getAppDownloads(app));
        const tags = Array.isArray(app.tags) ? app.tags.slice(0, 2) : [];
        const [glowColor] = getAppAccent(app, idx);
        const isFaved = state.favorites.has(app.id);

        return `
          <div role="button" tabindex="0" class="ipa-card liquid-surface" style="--card-idx:${Math.min(idx, 8)}" data-app-id="${escapeHtml(app.id)}" aria-label="查看 ${escapeHtml(app.name)} 详情">
            <div class="card-main">
              <div class="app-icon-box" style="--icon-glow:${escapeHtml(glowColor)}">
                <div class="app-icon-inner">${renderIconMarkup(app, idx)}</div>
              </div>
              <div class="card-info">
                <div class="card-title-row">
                  <h3 class="card-name">${escapeHtml(app.name)}</h3>
                  ${app.featured ? '<span class="featured-chip">精选</span>' : ""}
                </div>
                <div class="card-specs-inline mono">
                  <span class="version-pill">v${escapeHtml(app.version || "1.0")}</span>
                  <span>${escapeHtml(app.size || "IPA")}</span>
                  <span>${escapeHtml(app.iosMin || "iOS 14+")}</span>
                </div>
              </div>
              <button type="button" class="fav-star-btn ${isFaved ? "is-faved" : ""}" data-fav-id="${escapeHtml(app.id)}" aria-label="${isFaved ? "取消收藏" : "收藏"}" aria-pressed="${isFaved}" title="${isFaved ? "取消收藏" : "加入收藏"}">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                </svg>
              </button>
            </div>

            <p class="card-subtitle">${escapeHtml(app.subtitle || app.description || "")}</p>

            <div class="card-footer">
              <div class="card-tags">
                ${app.category ? `<span class="tag-chip tag-chip--cat">${escapeHtml(app.category)}</span>` : ""}
                ${tags.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join("")}
              </div>
              <span class="dl-pill mono" data-dl-badge="${escapeHtml(app.id)}">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 3v12m0 0-4-4m4 4 4-4M4 20h16"/>
                </svg>
                <span>${dl}</span>
              </span>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function updateSingleAppDownloadUI(appId, bump) {
    const app = state.apps.find((a) => a.id === appId);
    if (!app) return;
    const formatted = analytics.formatNumber(getAppDownloads(app));
    const badge = dom.appGrid.querySelector(`[data-dl-badge="${CSS.escape(appId)}"]`);
    if (badge) {
      const span = badge.querySelector("span");
      if (span) span.textContent = formatted;
      if (bump) {
        badge.classList.add("is-bumped");
        setTimeout(() => badge.classList.remove("is-bumped"), 420);
      }
    }
    const spotDl = dom.featuredRail.querySelector(`[data-spot-dl="${CSS.escape(appId)}"]`);
    if (spotDl) spotDl.textContent = `下载 ${formatted}`;
    if (state.activeAppId === appId) dom.modalDownloads.textContent = formatted;
    updateTotalDownloadsDisplay(bump);
  }

  // ========================================================================
  // Modals (Detail, Announcement, Guestbook)
  // ========================================================================

  function openModalEl(overlay) {
    overlay.hidden = false;
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => overlay.classList.add("is-open"));
  }

  function closeModalEl(overlay) {
    if (overlay.hidden) return;
    overlay.classList.remove("is-open");
    setTimeout(() => {
      if (!overlay.classList.contains("is-open")) overlay.hidden = true;
      const anyOpen = [dom.detailModal, dom.announceModal, dom.guestbookModal].some((m) => !m.hidden);
      if (!anyOpen) document.body.classList.remove("modal-open");
    }, 240);
  }

  function openDetailModal(appId) {
    const idx = state.apps.findIndex((a) => a.id === appId);
    if (idx === -1) return;
    const app = state.apps[idx];
    state.activeAppId = app.id;

    dom.modalAppIcon.innerHTML = renderIconMarkup(app, idx);
    dom.modalAppName.textContent = app.name;
    dom.modalAppSubtitle.textContent = app.subtitle || "";
    dom.modalFavBtn.classList.toggle("is-faved", state.favorites.has(app.id));

    const allTags = [];
    if (app.category) allTags.push(`<span class="tag-chip tag-chip--cat">${escapeHtml(app.category)}</span>`);
    if (Array.isArray(app.tags)) app.tags.forEach((t) => allTags.push(`<span class="tag-chip">${escapeHtml(t)}</span>`));
    dom.modalTagRow.innerHTML = allTags.join("");

    dom.modalVersion.textContent = `v${app.version || "1.0"}`;
    dom.modalSize.textContent = app.size || "未知";
    dom.modalIos.textContent = app.iosMin || "iOS 14+";
    dom.modalDownloads.textContent = analytics.formatNumber(getAppDownloads(app));
    dom.modalUpdatedAt.textContent = app.updatedAt ? `更新于 ${app.updatedAt}` : "";
    dom.modalDescription.textContent = app.description || "暂无详细介绍。";

    if (app.warning && app.warning.trim()) {
      dom.modalWarningText.textContent = app.warning.trim();
      dom.modalWarningBox.hidden = false;
    } else {
      dom.modalWarningBox.hidden = true;
    }

    if (app.changelog && app.changelog.trim()) {
      dom.modalChangelog.textContent = app.changelog.trim();
      dom.modalChangelogWrap.hidden = false;
    } else {
      dom.modalChangelogWrap.hidden = true;
    }

    const code = (app.extractCode || "").trim();
    const quarkUrl = (app.quarkUrl || "").trim();
    const githubUrl = (app.githubUrl || "").trim();

    if (code && quarkUrl) {
      dom.modalExtractCode.textContent = code;
      dom.modalCodeRow.hidden = false;
    } else {
      dom.modalCodeRow.hidden = true;
    }

    dom.quarkDownloadBtn.className = "dl-channel-btn dl-channel-btn--quark";
    dom.githubDownloadBtn.className = "dl-channel-btn dl-channel-btn--github";

    if (quarkUrl) {
      dom.quarkDownloadBtn.classList.add("is-primary");
      dom.quarkBtnLabel.textContent = code ? "网盘下载 (含码)" : "网盘下载";
    } else {
      dom.quarkDownloadBtn.classList.add("is-empty");
      dom.quarkBtnLabel.textContent = "网盘待补充";
    }

    if (githubUrl) {
      dom.githubDownloadBtn.classList.add(quarkUrl ? "is-secondary" : "is-primary");
      dom.githubBtnLabel.textContent = "GitHub 下载";
    } else {
      dom.githubDownloadBtn.classList.add("is-empty");
      dom.githubBtnLabel.textContent = "无 GitHub 源";
    }

    openModalEl(dom.detailModal);
  }

  function closeDetailModal() {
    state.activeAppId = null;
    closeModalEl(dom.detailModal);
  }

  function openAnnounceModal() {
    const text = (state.site.announcementText || FALLBACK_DATA.site.announcementText).trim();
    dom.announceBody.textContent = text;
    openModalEl(dom.announceModal);
  }

  function closeAnnounceModal(recordSeen) {
    if (recordSeen && dom.dontShowAnnounceChk.checked) {
      const ver = state.site.announcementVersion || "v2.0";
      try { localStorage.setItem(ANNOUNCE_STORAGE_KEY, ver); } catch (_) {}
    }
    closeModalEl(dom.announceModal);
  }

  function maybeShowStartupAnnouncement() {
    const ver = (state.site.announcementVersion || "").trim();
    const text = (state.site.announcementText || "").trim();
    if (!ver || !text) return;
    try {
      if (localStorage.getItem(ANNOUNCE_STORAGE_KEY) === ver) return;
    } catch (_) {}
    setTimeout(openAnnounceModal, 420);
  }

  const GB_COOLDOWN_KEY = "ipahub_gb_last_post_at";
  const GB_COOLDOWN_MS = 30 * 1000;

  function getContactEmail() {
    return ((state.site && state.site.contactEmail) || "412616516@qq.com").trim();
  }

  function getSupabaseConfig() {
    const url = ((state.site && state.site.supabaseUrl) || (config.supabase && config.supabase.url) || "").trim().replace(/\/+$/, "");
    const anonKey = ((state.site && state.site.supabaseAnonKey) || (config.supabase && config.supabase.anonKey) || "").trim();
    return { url, anonKey, enabled: Boolean(url && anonKey) };
  }

  function buildSupabaseHeaders(anonKey, extra) {
    const headers = Object.assign({ apikey: anonKey }, extra || {});
    if (anonKey && anonKey.startsWith("eyJ")) {
      headers.Authorization = `Bearer ${anonKey}`;
    }
    return headers;
  }

  function formatRelativeTime(isoStr) {
    if (!isoStr) return "";
    const ts = Date.parse(isoStr);
    if (Number.isNaN(ts)) return "";
    const diff = Date.now() - ts;
    if (diff < 60 * 1000) return "刚刚";
    if (diff < 60 * 60 * 1000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 24 * 60 * 60 * 1000) return `${Math.floor(diff / 3600000)} 小时前`;
    if (diff < 7 * 24 * 60 * 60 * 1000) return `${Math.floor(diff / 86400000)} 天前`;
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function updateGuestbookHint() {
    const sb = getSupabaseConfig();
    const hasKey = Boolean((state.site.guestbookWeb3FormsKey || "").trim());
    const email = getContactEmail();
    const isLegal = state.guestbookType === "版权 / 侵权联系";
    if (sb.enabled) {
      dom.gbSubmitBtn.textContent = "发布公开留言";
      dom.gbModeHint.textContent = isLegal
        ? `版权侵权证明或隐私联系，建议直接发邮件至 ${email}（24 小时内核实处理）。`
        : "已启用公开实时留言墙：提交后立即展示在下方列表，请勿在公开内容中填写手机号或密码。";
    } else if (hasKey) {
      dom.gbSubmitBtn.textContent = "提交留言给站长";
      dom.gbModeHint.textContent = `公开留言墙待接入 Supabase；当前提交将静默发至 ${email}。`;
    } else {
      dom.gbSubmitBtn.textContent = "复制并发送邮件";
      dom.gbModeHint.textContent = `公开留言墙待接入 Supabase；当前提交将自动复制内容并唤起邮件发至 ${email}。`;
    }
  }

  function renderPublicGuestbook(errorMsg) {
    if (!dom.gbList) return;
    const sb = getSupabaseConfig();
    const email = getContactEmail();
    if (!sb.enabled) {
      if (dom.gbCount) dom.gbCount.textContent = "0";
      dom.gbList.innerHTML = `<div class="gb-empty-box">公开实时留言墙正在等待站长接入云端数据库（Supabase）。<br/>如需许愿软件、反馈失效链接或侵权下架，请直接联系 QQ 邮箱：<strong>${escapeHtml(email)}</strong></div>`;
      return;
    }
    if (state.guestbookLoading) {
      dom.gbList.innerHTML = `<div class="gb-empty-box">正在加载最新公开留言...</div>`;
      return;
    }
    if (errorMsg) {
      dom.gbList.innerHTML = `<div class="gb-empty-box">加载失败：${escapeHtml(errorMsg)}<br/>请稍后点击「刷新」，或直接发邮件至 <strong>${escapeHtml(email)}</strong></div>`;
      return;
    }
    const all = state.guestbookMessages || [];
    const filtered = state.guestbookFilter === "全部"
      ? all
      : all.filter((item) => item.category === state.guestbookFilter);
    if (dom.gbCount) dom.gbCount.textContent = String(all.length);
    if (filtered.length === 0) {
      dom.gbList.innerHTML = `<div class="gb-empty-box">暂无该分类下的公开留言，欢迎成为第一位发言的朋友！</div>`;
      return;
    }
    dom.gbList.innerHTML = filtered.map((item) => {
      const nick = escapeHtml(item.nickname || "匿名访客");
      const cat = escapeHtml(item.category || "交流反馈");
      const catCls = item.category === "版权 / 侵权联系" ? "gb-item-cat gb-item-cat--legal" : "gb-item-cat";
      const timeStr = escapeHtml(formatRelativeTime(item.created_at));
      const body = escapeHtml(item.message || "");
      const replyHtml = item.owner_reply && String(item.owner_reply).trim()
        ? `<div class="gb-owner-reply"><strong>站长回复：</strong>${escapeHtml(item.owner_reply)}</div>`
        : "";
      return `<article class="gb-item">
        <div class="gb-item-head">
          <span class="gb-item-nick">${nick}</span>
          <span class="${catCls}">${cat}</span>
          <span class="gb-item-time mono">${timeStr}</span>
        </div>
        <p class="gb-item-body">${body}</p>
        ${replyHtml}
      </article>`;
    }).join("");
  }

  async function fetchPublicGuestbook(force) {
    const sb = getSupabaseConfig();
    if (!sb.enabled) {
      renderPublicGuestbook();
      return;
    }
    if (state.guestbookLoading) return;
    if (state.guestbookLoaded && !force) {
      renderPublicGuestbook();
      return;
    }
    state.guestbookLoading = true;
    renderPublicGuestbook();
    try {
      const endpoint = `${sb.url}/rest/v1/guestbook_messages?select=id,category,nickname,message,owner_reply,created_at&is_hidden=eq.false&order=created_at.desc&limit=50`;
      const res = await fetch(endpoint, {
        headers: buildSupabaseHeaders(sb.anonKey, { Accept: "application/json" })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      state.guestbookMessages = Array.isArray(rows) ? rows : [];
      state.guestbookLoaded = true;
      state.guestbookLoading = false;
      renderPublicGuestbook();
    } catch (err) {
      state.guestbookLoading = false;
      renderPublicGuestbook(err.message || "网络异常");
    }
  }

  function openGuestbookModal(defaultType, prefillText) {
    if (defaultType) {
      state.guestbookType = defaultType;
      dom.gbTypeBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.gbType === defaultType));
    }
    if (typeof prefillText === "string") {
      dom.gbMessage.value = prefillText;
      dom.gbCharCount.textContent = `${prefillText.length} / 300`;
    }
    const email = getContactEmail();
    if (dom.gbEmailText) dom.gbEmailText.textContent = email;
    if (dom.gbMailtoLink) dom.gbMailtoLink.href = `mailto:${encodeURIComponent(email)}`;
    updateGuestbookHint();
    openModalEl(dom.guestbookModal);
    fetchPublicGuestbook(false);
  }

  async function handleGuestbookSubmit(e) {
    e.preventDefault();
    const msg = dom.gbMessage.value.trim();
    if (!msg) {
      showToast("请先填写留言内容", "error");
      return;
    }
    if (msg.length < 2) {
      showToast("留言内容请至少输入 2 个字符", "error");
      return;
    }
    const nickname = dom.gbName.value.trim() || "匿名访客";
    const type = state.guestbookType;
    const sb = getSupabaseConfig();

    if (sb.enabled) {
      try {
        const last = Number(localStorage.getItem(GB_COOLDOWN_KEY) || 0);
        const remain = Math.ceil((last + GB_COOLDOWN_MS - Date.now()) / 1000);
        if (remain > 0) {
          showToast(`发言太快啦，请 ${remain} 秒后再试`, "error");
          return;
        }
      } catch (_) {}

      dom.gbSubmitBtn.disabled = true;
      dom.gbSubmitBtn.textContent = "正在发布...";
      try {
        const res = await fetch(`${sb.url}/rest/v1/guestbook_messages`, {
          method: "POST",
          headers: buildSupabaseHeaders(sb.anonKey, {
            "Content-Type": "application/json",
            Prefer: "return=representation"
          }),
          body: JSON.stringify({
            category: type,
            nickname: nickname.slice(0, 32),
            message: msg.slice(0, 300)
          })
        });
        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          throw new Error(errText ? `HTTP ${res.status}` : `提交失败 (${res.status})`);
        }
        const inserted = await res.json().catch(() => []);
        const row = Array.isArray(inserted) && inserted[0]
          ? inserted[0]
          : { id: Date.now(), category: type, nickname, message: msg, owner_reply: null, created_at: new Date().toISOString() };
        state.guestbookMessages = [row, ...(state.guestbookMessages || [])];
        state.guestbookLoaded = true;
        if (state.guestbookFilter !== "全部" && state.guestbookFilter !== type) {
          state.guestbookFilter = "全部";
          if (dom.gbFilterRow) {
            dom.gbFilterRow.querySelectorAll(".gb-filter-pill").forEach((b) => {
              b.classList.toggle("is-active", b.dataset.gbFilter === "全部");
            });
          }
        }
        renderPublicGuestbook();
        try { localStorage.setItem(GB_COOLDOWN_KEY, String(Date.now())); } catch (_) {}
        dom.guestbookForm.reset();
        dom.gbCharCount.textContent = "0 / 300";
        showToast("公开留言发布成功！", "success");
      } catch (err) {
        showToast(`发布失败：${err.message}，亦可发邮件至 ${getContactEmail()}`, "error");
      } finally {
        dom.gbSubmitBtn.disabled = false;
        updateGuestbookHint();
      }
      return;
    }

    const key = (state.site.guestbookWeb3FormsKey || "").trim();
    if (key) {
      dom.gbSubmitBtn.disabled = true;
      dom.gbSubmitBtn.textContent = "正在发送...";
      try {
        const res = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            access_key: key,
            subject: `[${state.site.title || "IPA Glass"}][${type}] 来自 ${nickname}`,
            from_name: nickname,
            message: `分类：${type}\n昵称：${nickname}\n\n留言内容：\n${msg}`
          })
        });
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || "提交失败");
        showToast("留言已送达站长收件箱，感谢反馈！", "success");
        dom.guestbookForm.reset();
        dom.gbCharCount.textContent = "0 / 300";
        closeModalEl(dom.guestbookModal);
      } catch (err) {
        showToast(`直投失败：${err.message}，请改用邮件发送`, "error");
      } finally {
        dom.gbSubmitBtn.disabled = false;
        updateGuestbookHint();
      }
      return;
    }

    const email = getContactEmail();
    const formatted = `【${type}】\n昵称：${nickname}\n内容：${msg}`;
    await copyToClipboard(formatted);
    showToast(`留言已复制，正在打开邮件发至 ${email}`, "success");
    const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`[IPA站留言][${type}] ${nickname}`)}&body=${encodeURIComponent(formatted)}`;
    window.location.href = mailto;
    closeModalEl(dom.guestbookModal);
  }

  async function handleChannelDownload(channel) {
    const app = state.apps.find((a) => a.id === state.activeAppId);
    if (!app) return;

    const isQuark = channel === "quark";
    const url = (isQuark ? app.quarkUrl : app.githubUrl || "").trim();

    if (!url) {
      showToast(
        isQuark ? "站长暂未上传该软件的网盘链接，请点击 GitHub 下载" : "该软件未提供 GitHub 开源地址，请使用网盘下载",
        "error"
      );
      return;
    }

    const code = isQuark ? (app.extractCode || "").trim() : "";
    let copied = false;
    if (code) copied = await copyToClipboard(code);

    const currentCloud = Number(state.cloudDownloads[app.id]) || 0;
    const res = await analytics.recordAppDownload(app.id, currentCloud);
    state.cloudDownloads[app.id] = res.cloudCount;
    updateSingleAppDownloadUI(app.id, res.incremented);

    if (copied) {
      showToast(`提取码 ${code} 已复制，正在前往夸克网盘...`, "success");
    } else {
      showToast(isQuark ? "正在前往网盘下载页..." : "正在前往 GitHub 官方发布页...", "success");
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function handleCopyCode() {
    const app = state.apps.find((a) => a.id === state.activeAppId);
    if (!app || !app.extractCode) return;
    const ok = await copyToClipboard(app.extractCode.trim());
    showToast(ok ? `提取码 ${app.extractCode.trim()} 已复制` : "复制失败", ok ? "success" : "error");
  }

  async function handleCopyLink() {
    const app = state.apps.find((a) => a.id === state.activeAppId);
    if (!app) return;
    const parts = [`${app.name} (v${app.version})`];
    if (app.quarkUrl && app.quarkUrl.trim()) {
      parts.push(`网盘链接：${app.quarkUrl.trim()}`);
      if (app.extractCode && app.extractCode.trim()) parts.push(`提取码：${app.extractCode.trim()}`);
    }
    if (app.githubUrl && app.githubUrl.trim()) parts.push(`GitHub：${app.githubUrl.trim()}`);
    if (parts.length === 1) {
      showToast("暂无可复制的下载链接", "error");
      return;
    }
    const ok = await copyToClipboard(parts.join("\n"));
    showToast(ok ? "下载链接已复制，可粘贴到浏览器或网盘打开" : "复制失败", ok ? "success" : "error");
  }

  // ========================================================================
  // Event Binding
  // ========================================================================

  function switchToExplore() {
    state.favOnly = false;
    syncNavStates();
    renderCategories();
    renderAppGrid();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleFavView() {
    state.favOnly = !state.favOnly;
    syncNavStates();
    renderCategories();
    renderAppGrid();
    if (state.favOnly) {
      const target = document.getElementById("catalogSection");
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function bindEvents() {
    // Desktop & Mobile nav sync
    [dom.deskExploreBtn, dom.mobExploreBtn].forEach((b) => b && b.addEventListener("click", switchToExplore));
    [dom.deskFavBtn, dom.mobFavBtn].forEach((b) => b && b.addEventListener("click", toggleFavView));
    [dom.deskGuestbookBtn, dom.mobGuestbookBtn, dom.footerGuestbookBtn].forEach(
      (b) => b && b.addEventListener("click", () => openGuestbookModal())
    );
    [dom.topAnnounceBtn, dom.openAnnounceBtn].forEach((b) => b && b.addEventListener("click", openAnnounceModal));
    if (dom.footerEmailBtn) {
      dom.footerEmailBtn.addEventListener("click", async () => {
        const email = getContactEmail();
        await copyToClipboard(email);
        showToast(`已复制站长 QQ 邮箱：${email}`, "success");
      });
    }

    // Pause ticker on hover/focus (Accessibility rule)
    if (dom.heroTickerWrap) {
      dom.heroTickerWrap.addEventListener("mouseenter", () => { state.tickerPaused = true; });
      dom.heroTickerWrap.addEventListener("mouseleave", () => { state.tickerPaused = false; });
    }

    // Search & quick suggestions
    dom.searchInput.addEventListener("input", (e) => {
      state.query = e.target.value;
      dom.clearSearchBtn.hidden = !state.query;
      renderAppGrid();
    });

    dom.clearSearchBtn.addEventListener("click", () => {
      state.query = "";
      dom.searchInput.value = "";
      dom.clearSearchBtn.hidden = true;
      dom.searchInput.focus();
      renderAppGrid();
    });

    dom.quickChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        const val = chip.dataset.quickQ || "";
        state.query = val;
        dom.searchInput.value = val;
        dom.clearSearchBtn.hidden = !val;
        renderAppGrid();
        const target = document.getElementById("catalogSection");
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    // Featured Rail Controls
    if (dom.featPrevBtn && dom.featuredRail) {
      dom.featPrevBtn.addEventListener("click", () => {
        dom.featuredRail.scrollBy({ left: -310, behavior: "smooth" });
      });
    }
    if (dom.featNextBtn && dom.featuredRail) {
      dom.featNextBtn.addEventListener("click", () => {
        dom.featuredRail.scrollBy({ left: 310, behavior: "smooth" });
      });
    }
    if (dom.featuredRail) {
      dom.featuredRail.addEventListener("click", (e) => {
        const card = e.target.closest("[data-app-id]");
        if (card) openDetailModal(card.dataset.appId);
      });
    }

    // Sort & Category
    dom.sortBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sort = btn.dataset.sort;
        dom.sortBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        renderAppGrid();
      });
    });

    dom.categoryBar.addEventListener("click", (e) => {
      const btn = e.target.closest(".cat-pill");
      if (!btn) return;
      state.favOnly = false;
      syncNavStates();
      state.category = btn.dataset.cat;
      renderCategories();
      renderAppGrid();
    });

    dom.resetFiltersBtn.addEventListener("click", () => {
      state.favOnly = false;
      syncNavStates();
      state.category = "全部";
      state.query = "";
      dom.searchInput.value = "";
      dom.clearSearchBtn.hidden = true;
      renderCategories();
      renderAppGrid();
    });

    // Grid Card & Star Clicks
    dom.appGrid.addEventListener("click", (e) => {
      const favBtn = e.target.closest("[data-fav-id]");
      if (favBtn) {
        e.stopPropagation();
        toggleFavorite(favBtn.dataset.favId);
        return;
      }
      const card = e.target.closest(".ipa-card");
      if (!card) return;
      openDetailModal(card.dataset.appId);
    });

    dom.appGrid.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const card = e.target.closest(".ipa-card");
      if (!card || e.target.closest("[data-fav-id]")) return;
      e.preventDefault();
      openDetailModal(card.dataset.appId);
    });

    // Detail Modal
    dom.closeModalBtn.addEventListener("click", closeDetailModal);
    dom.modalFavBtn.addEventListener("click", () => toggleFavorite(state.activeAppId));
    dom.modalReportBtn.addEventListener("click", () => {
      const app = state.apps.find((a) => a.id === state.activeAppId);
      const prefill = app ? `涉及软件：${app.name} (v${app.version})\n反馈说明：` : "";
      closeDetailModal();
      setTimeout(() => openGuestbookModal("版权 / 侵权联系", prefill), 260);
    });
    dom.detailModal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-modal='true']")) closeDetailModal();
    });
    dom.quarkDownloadBtn.addEventListener("click", () => handleChannelDownload("quark"));
    dom.githubDownloadBtn.addEventListener("click", () => handleChannelDownload("github"));
    dom.copyCodeBtn.addEventListener("click", handleCopyCode);
    dom.copyLinkBtn.addEventListener("click", handleCopyLink);

    // Announcement Modal
    dom.closeAnnounceBtn.addEventListener("click", () => closeAnnounceModal(false));
    dom.confirmAnnounceBtn.addEventListener("click", () => closeAnnounceModal(true));
    dom.announceModal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-announce='true']")) closeAnnounceModal(false);
    });

    // Guestbook Modal
    dom.closeGuestbookBtn.addEventListener("click", () => closeModalEl(dom.guestbookModal));
    dom.guestbookModal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-guestbook='true']")) closeModalEl(dom.guestbookModal);
    });
    dom.gbTypeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.guestbookType = btn.dataset.gbType;
        dom.gbTypeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        updateGuestbookHint();
      });
    });
    if (dom.gbCopyEmailBtn) {
      dom.gbCopyEmailBtn.addEventListener("click", async () => {
        const email = getContactEmail();
        await copyToClipboard(email);
        showToast(`已复制站长 QQ 邮箱：${email}`, "success");
      });
    }
    if (dom.gbRefreshBtn) {
      dom.gbRefreshBtn.addEventListener("click", () => fetchPublicGuestbook(true));
    }
    if (dom.gbFilterRow) {
      dom.gbFilterRow.addEventListener("click", (e) => {
        const btn = e.target.closest(".gb-filter-pill");
        if (!btn) return;
        state.guestbookFilter = btn.dataset.gbFilter || "全部";
        dom.gbFilterRow.querySelectorAll(".gb-filter-pill").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
        });
        renderPublicGuestbook();
      });
    }
    dom.gbMessage.addEventListener("input", () => {
      dom.gbCharCount.textContent = `${dom.gbMessage.value.length} / 300`;
    });
    dom.guestbookForm.addEventListener("submit", handleGuestbookSubmit);

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      if (!dom.guestbookModal.hidden) closeModalEl(dom.guestbookModal);
      else if (!dom.announceModal.hidden) closeAnnounceModal(false);
      else if (!dom.detailModal.hidden) closeDetailModal();
    });
  }

  async function init() {
    loadFavorites();
    bindEvents();
    startHeroTicker();

    const catalog = await loadCatalog();
    state.site = catalog.site || {};
    state.apps = (Array.isArray(catalog.apps) ? catalog.apps : []).filter((a) => a.visible !== false);

    renderSiteMeta();
    renderCategories();
    renderAppGrid();
    maybeShowStartupAnnouncement();

    analytics.trackAndFetchVisits(state.site.baseVisits || 0).then((res) => {
      if (dom.topVisits) dom.topVisits.textContent = analytics.formatNumber(res.totalVisits);
    });

    analytics.fetchAllAppDownloads(state.apps).then((dlMap) => {
      state.cloudDownloads = dlMap;
      state.apps.forEach((app) => updateSingleAppDownloadUI(app.id, false));
      if (state.sort === "downloads") renderAppGrid();
    });
  }

  init();
})();
