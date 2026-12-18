/* ==========================================================================
   IPA Glass Hub — Storefront Controller (V2: Warm Glass, Favorites, Notice, Guestbook)
   ========================================================================== */

(function () {
  const { config, analytics } = window.IPAHub;
  const FAV_STORAGE_KEY = "ipahub_favorites_v1";
  const ANNOUNCE_STORAGE_KEY = "ipahub_announce_seen_v1";

  const FALLBACK_DATA = {
    site: {
      title: "IPA Glass",
      tagline: "iOS 侧载精选库 · 开源与网盘索引",
      notice: "本站收录的 IPA 均整理自开源社区与互联网公开网盘搬运分享，仅供学习与技术交流。安装前请自行甄别安全风险，重要账号切勿随意登录。",
      footerNote: "本站所有资源均整理自开源社区及网络公开分享，仅作学习交流，请于下载后 24 小时内删除，支持正版。如涉侵权请联系删除。",
      contactEmail: "admin@example.com",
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
    guestbookType: "许愿上架"
  };

  const dom = {
    siteTitle: document.getElementById("siteTitle"),
    siteTagline: document.getElementById("siteTagline"),
    topVisits: document.getElementById("topVisits"),
    topDownloads: document.getElementById("topDownloads"),
    favFilterBtn: document.getElementById("favFilterBtn"),
    favCountBadge: document.getElementById("favCountBadge"),
    openGuestbookBtn: document.getElementById("openGuestbookBtn"),
    footerGuestbookBtn: document.getElementById("footerGuestbookBtn"),
    openAnnounceBtn: document.getElementById("openAnnounceBtn"),
    noticeText: document.getElementById("noticeText"),
    footerNote: document.getElementById("footerNote"),
    heroTickerText: document.getElementById("heroTickerText"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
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
    gbContact: document.getElementById("gbContact"),
    gbMessage: document.getElementById("gbMessage"),
    gbCharCount: document.getElementById("gbCharCount"),
    gbSubmitBtn: document.getElementById("gbSubmitBtn"),
    gbModeHint: document.getElementById("gbModeHint"),

    toastContainer: document.getElementById("toastContainer")
  };

  // ========================================================================
  // Utilities & Favorites Storage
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
    syncFavCountBadge();
  }

  function saveFavorites() {
    try {
      localStorage.setItem(FAV_STORAGE_KEY, JSON.stringify(Array.from(state.favorites)));
    } catch (_) {}
    syncFavCountBadge();
  }

  function syncFavCountBadge() {
    const count = state.favorites.size;
    if (dom.favCountBadge) {
      dom.favCountBadge.textContent = String(count);
      dom.favCountBadge.hidden = count === 0;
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
      setTimeout(() => el.remove(), 280);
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
    ["#ffb86c", "#f46674"],
    ["#ff9f43", "#ee5253"],
    ["#f6c453", "#e67e22"],
    ["#38bdf8", "#6366f1"],
    ["#34d399", "#0ea5e9"],
    ["#f472b6", "#9333ea"]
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
  // Data Loading & Hero Ticker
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
    "所有资源均来源于开源社区与公开网盘搬运，下载后请于 24 小时内删除测试",
    "每款应用支持「网盘下载」与「GitHub 开源直链」双通道，点星标即可本地收藏",
    "如您是版权方或原作者发现侵权链接，请联系站长，核实后 24 小时内立即移除",
    "切勿在未知修改版 IPA 中登录主力 Apple ID、微信主号或支付类重要账号"
  ];

  function startHeroTicker() {
    if (!dom.heroTickerText) return;
    let idx = 0;
    dom.heroTickerText.textContent = TICKER_MESSAGES[0];
    setInterval(() => {
      idx = (idx + 1) % TICKER_MESSAGES.length;
      dom.heroTickerText.classList.add("is-fading");
      setTimeout(() => {
        dom.heroTickerText.textContent = TICKER_MESSAGES[idx];
        dom.heroTickerText.classList.remove("is-fading");
      }, 320);
    }, 4400);
  }

  // ========================================================================
  // Rendering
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
    updateTotalDownloadsDisplay();
  }

  function updateTotalDownloadsDisplay(bump) {
    if (!dom.topDownloads) return;
    dom.topDownloads.textContent = analytics.formatNumber(getTotalDownloads());
    if (bump) {
      const pill = dom.topDownloads.closest(".mini-stat");
      if (pill) {
        pill.classList.remove("is-bumped");
        void pill.offsetWidth;
        pill.classList.add("is-bumped");
        setTimeout(() => pill.classList.remove("is-bumped"), 360);
      }
    }
  }

  function renderCategories() {
    const set = new Set(["全部"]);
    state.apps.forEach((app) => {
      if (app.category && app.category.trim()) set.add(app.category.trim());
    });
    const categories = Array.from(set);
    if (!categories.includes(state.category)) state.category = "全部";

    dom.categoryBar.innerHTML = categories
      .map((cat) => {
        const active = cat === state.category && !state.favOnly ? "is-active" : "";
        return `<button type="button" role="tab" aria-selected="${Boolean(active)}" class="cat-pill ${active}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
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
          <div role="button" tabindex="0" class="ipa-card liquid-surface" data-app-id="${escapeHtml(app.id)}" aria-label="查看 ${escapeHtml(app.name)} 详情">
            <div class="card-main">
              <div class="app-icon-box" style="--icon-glow:${escapeHtml(glowColor)}">
                <div class="app-icon-inner">${renderIconMarkup(app, idx)}</div>
              </div>
              <div class="card-info">
                <div class="card-title-row">
                  <h3 class="card-name">${escapeHtml(app.name)}</h3>
                  ${app.featured ? '<span class="featured-chip">精选</span>' : ""}
                </div>
                <p class="card-subtitle">${escapeHtml(app.subtitle || app.description || "")}</p>
                <div class="card-specs-inline mono">
                  <span class="version-pill">v${escapeHtml(app.version || "1.0")}</span>
                  <span>${escapeHtml(app.size || "IPA")}</span>
                  <span>${escapeHtml(app.iosMin || "iOS 14+")}</span>
                </div>
              </div>
              <button type="button" class="fav-star-btn ${isFaved ? "is-faved" : ""}" data-fav-id="${escapeHtml(app.id)}" aria-label="${isFaved ? "取消收藏" : "收藏"}" title="${isFaved ? "取消收藏" : "加入收藏"}">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                </svg>
              </button>
            </div>

            <div class="card-footer">
              <div class="card-tags">
                ${app.category ? `<span class="tag-chip tag-chip--cat">${escapeHtml(app.category)}</span>` : ""}
                ${tags.map((t) => `<span class="tag-chip">${escapeHtml(t)}</span>`).join("")}
              </div>
              <span class="dl-pill mono" data-dl-badge="${escapeHtml(app.id)}">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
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
    if (state.activeAppId === appId) dom.modalDownloads.textContent = formatted;
    updateTotalDownloadsDisplay(bump);
  }

  // ========================================================================
  // Modal Helpers (Detail, Announcement, Guestbook)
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
    }, 260);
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

  // Startup Announcement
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

  // Guestbook / Wishboard
  function openGuestbookModal(defaultType, prefillText) {
    if (defaultType) {
      state.guestbookType = defaultType;
      dom.gbTypeBtns.forEach((b) => b.classList.toggle("is-active", b.dataset.gbType === defaultType));
    }
    if (typeof prefillText === "string") {
      dom.gbMessage.value = prefillText;
      dom.gbCharCount.textContent = `${prefillText.length} / 300`;
    }
    const hasKey = Boolean((state.site.guestbookWeb3FormsKey || "").trim());
    const email = (state.site.contactEmail || "admin@example.com").trim();
    dom.gbModeHint.textContent = hasKey
      ? "已启用在线直投通道：提交后将静默发送至站长收件箱，无需登录。"
      : `提交后将自动复制留言内容并唤起邮件发至 ${email}（站长亦可在后台填入免费 Web3Forms Key 开启免邮箱客户端直投）。`;
    openModalEl(dom.guestbookModal);
  }

  async function handleGuestbookSubmit(e) {
    e.preventDefault();
    const msg = dom.gbMessage.value.trim();
    if (!msg) {
      showToast("请先填写留言内容", "error");
      return;
    }
    const nickname = dom.gbName.value.trim() || "匿名访客";
    const contact = dom.gbContact.value.trim() || "未填写";
    const type = state.guestbookType;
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
            message: `分类：${type}\n昵称：${nickname}\n联系方式：${contact}\n\n留言内容：\n${msg}`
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
        dom.gbSubmitBtn.textContent = "提交留言给站长";
      }
      return;
    }

    // Fallback: Copy formatted content & open mailto
    const email = (state.site.contactEmail || "admin@example.com").trim();
    const formatted = `【${type}】\n昵称：${nickname}\n联系方式：${contact}\n内容：${msg}`;
    await copyToClipboard(formatted);
    showToast("留言内容已复制，正在打开邮件客户端...", "success");
    const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(`[IPA站留言][${type}] ${nickname}`)}&body=${encodeURIComponent(formatted)}`;
    window.location.href = mailto;
    closeModalEl(dom.guestbookModal);
  }

  // Downloads & Copy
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
  // Events & Bootstrap
  // ========================================================================

  function bindEvents() {
    dom.favFilterBtn.addEventListener("click", () => {
      state.favOnly = !state.favOnly;
      dom.favFilterBtn.classList.toggle("is-active", state.favOnly);
      dom.favFilterBtn.setAttribute("aria-pressed", String(state.favOnly));
      renderCategories();
      renderAppGrid();
    });

    dom.openGuestbookBtn.addEventListener("click", () => openGuestbookModal());
    dom.footerGuestbookBtn.addEventListener("click", () => openGuestbookModal());
    dom.openAnnounceBtn.addEventListener("click", openAnnounceModal);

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
      dom.favFilterBtn.classList.remove("is-active");
      dom.favFilterBtn.setAttribute("aria-pressed", "false");
      state.category = btn.dataset.cat;
      renderCategories();
      renderAppGrid();
    });

    dom.resetFiltersBtn.addEventListener("click", () => {
      state.favOnly = false;
      dom.favFilterBtn.classList.remove("is-active");
      dom.favFilterBtn.setAttribute("aria-pressed", "false");
      state.category = "全部";
      state.query = "";
      dom.searchInput.value = "";
      dom.clearSearchBtn.hidden = true;
      renderCategories();
      renderAppGrid();
    });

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

    dom.appGrid.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const card = e.target.closest(".ipa-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${(((e.clientX - rect.left) / rect.width) * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${(((e.clientY - rect.top) / rect.height) * 100).toFixed(1)}%`);
    });

    // Detail Modal Events
    dom.closeModalBtn.addEventListener("click", closeDetailModal);
    dom.modalFavBtn.addEventListener("click", () => toggleFavorite(state.activeAppId));
    dom.modalReportBtn.addEventListener("click", () => {
      const app = state.apps.find((a) => a.id === state.activeAppId);
      const prefill = app ? `涉及软件：${app.name} (v${app.version})\n反馈说明：` : "";
      closeDetailModal();
      setTimeout(() => openGuestbookModal("版权 / 侵权联系", prefill), 280);
    });
    dom.detailModal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-modal='true']")) closeDetailModal();
    });

    dom.quarkDownloadBtn.addEventListener("click", () => handleChannelDownload("quark"));
    dom.githubDownloadBtn.addEventListener("click", () => handleChannelDownload("github"));
    dom.copyCodeBtn.addEventListener("click", handleCopyCode);
    dom.copyLinkBtn.addEventListener("click", handleCopyLink);

    // Announcement Modal Events
    dom.closeAnnounceBtn.addEventListener("click", () => closeAnnounceModal(false));
    dom.confirmAnnounceBtn.addEventListener("click", () => closeAnnounceModal(true));
    dom.announceModal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-announce='true']")) closeAnnounceModal(false);
    });

    // Guestbook Modal Events
    dom.closeGuestbookBtn.addEventListener("click", () => closeModalEl(dom.guestbookModal));
    dom.guestbookModal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-guestbook='true']")) closeModalEl(dom.guestbookModal);
    });
    dom.gbTypeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.guestbookType = btn.dataset.gbType;
        dom.gbTypeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
      });
    });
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
