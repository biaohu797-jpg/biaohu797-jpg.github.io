/* ==========================================================================
   IPA Glass Hub — Storefront Controller
   数据加载、搜索筛选、液态玻璃卡片渲染、详情弹窗与夸克网盘一键交互
   ========================================================================== */

(function () {
  const { config, analytics } = window.IPAHub;

  // Embedded emergency fallback in case index.html is opened directly via file://
  const FALLBACK_DATA = {
    site: {
      title: "IPA Glass",
      tagline: "iOS 侧载精选库 · 夸克网盘直连分发",
      notice: "当前处于本地直开预览模式，部署至 GitHub Pages 后将自动读取仓库 data/apps.json 并启用全站跨设备统计。",
      baseVisits: 1280
    },
    apps: [
      {
        id: "trollstore-helper",
        name: "TrollStore 巨魔助手",
        subtitle: "永久免签核心安装器 · 支持 iOS 14.0 - 17.0",
        version: "2.0.15",
        size: "4.8 MB",
        iosMin: "iOS 14.0+",
        category: "系统实用",
        tags: ["巨魔核心", "永久免签", "开源纯净"],
        icon: "",
        accent: ["#22d3ee", "#2563eb"],
        description: "基于 CoreTrust 漏洞实现的永久签名工具，支持符合版本条件的 iPhone / iPad 直接永久安装任意 IPA，无需 7 天续签。",
        changelog: "v2.0.15：修复部分设备图标缓存刷新延迟问题。",
        quarkUrl: "https://pan.quark.cn/s/exampleTrollStore",
        extractCode: "8K2P",
        updatedAt: "2026-12-15",
        featured: true,
        visible: true,
        baseDownloads: 462
      }
    ]
  };

  const state = {
    site: {},
    apps: [],
    cloudDownloads: {}, // appId -> cloud increment count
    category: "全部",
    sort: "featured",
    query: "",
    activeAppId: null
  };

  // DOM References
  const dom = {
    siteTitle: document.getElementById("siteTitle"),
    siteTagline: document.getElementById("siteTagline"),
    topVisits: document.getElementById("topVisits"),
    topDownloads: document.getElementById("topDownloads"),
    noticeText: document.getElementById("noticeText"),
    heroTickerText: document.getElementById("heroTickerText"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearchBtn"),
    sortBtns: Array.from(document.querySelectorAll(".sort-btn")),
    categoryBar: document.getElementById("categoryBar"),
    listHeading: document.getElementById("listHeading"),
    resultCount: document.getElementById("resultCount"),
    appGrid: document.getElementById("appGrid"),
    emptyState: document.getElementById("emptyState"),
    resetFiltersBtn: document.getElementById("resetFiltersBtn"),
    detailModal: document.getElementById("detailModal"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    modalAppIcon: document.getElementById("modalAppIcon"),
    modalAppName: document.getElementById("modalAppName"),
    modalAppSubtitle: document.getElementById("modalAppSubtitle"),
    modalTagRow: document.getElementById("modalTagRow"),
    modalVersion: document.getElementById("modalVersion"),
    modalSize: document.getElementById("modalSize"),
    modalIos: document.getElementById("modalIos"),
    modalDownloads: document.getElementById("modalDownloads"),
    modalUpdatedAt: document.getElementById("modalUpdatedAt"),
    modalDescription: document.getElementById("modalDescription"),
    modalChangelogWrap: document.getElementById("modalChangelogWrap"),
    modalChangelog: document.getElementById("modalChangelog"),
    modalCodeRow: document.getElementById("modalCodeRow"),
    modalExtractCode: document.getElementById("modalExtractCode"),
    copyCodeBtn: document.getElementById("copyCodeBtn"),
    quarkDownloadBtn: document.getElementById("quarkDownloadBtn"),
    quarkBtnLabel: document.getElementById("quarkBtnLabel"),
    githubDownloadBtn: document.getElementById("githubDownloadBtn"),
    githubBtnLabel: document.getElementById("githubBtnLabel"),
    copyLinkBtn: document.getElementById("copyLinkBtn"),
    toastContainer: document.getElementById("toastContainer")
  };

  // ========================================================================
  // Utilities
  // ========================================================================

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getAppDownloads(app) {
    const base = Number(app.baseDownloads) || 0;
    const cloud = Number(state.cloudDownloads[app.id]) || 0;
    return base + cloud;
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
    } catch (_) {
      // Fallback below
    }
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
    ["#22d3ee", "#2563eb"],
    ["#60a5fa", "#7c3aed"],
    ["#f472b6", "#9333ea"],
    ["#34d399", "#0ea5e9"],
    ["#fb923c", "#e11d48"],
    ["#818cf8", "#06b6d4"]
  ];

  function getAppAccent(app, idx) {
    if (Array.isArray(app.accent) && app.accent.length >= 2) {
      return app.accent;
    }
    let hash = idx || 0;
    const idStr = String(app.id || app.name || "");
    for (let i = 0; i < idStr.length; i++) {
      hash = (hash * 31 + idStr.charCodeAt(i)) >>> 0;
    }
    return FALLBACK_ACCENTS[hash % FALLBACK_ACCENTS.length];
  }

  function getMonogram(name) {
    const clean = String(name || "IPA").trim();
    const asciiMatch = clean.match(/[A-Za-z0-9]+/);
    if (asciiMatch && asciiMatch[0].length >= 2) {
      return asciiMatch[0].slice(0, 2).toUpperCase();
    }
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
  // Data Loading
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

  // ========================================================================
  // Rendering
  // ========================================================================

  const TICKER_MESSAGES = [
    "所有资源均来源于开源社区与网络搬运，安装前请注意甄别文件安全",
    "开源工具优先直连 GitHub 官方发布页，其余分享资源托管于夸克网盘",
    "点击任意液态玻璃卡片查看适配系统、说明与一键复制提取码",
    "侧载软件切勿轻易登录重要 Apple ID 或涉及资金的私人账号"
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
    }, 4200);
  }

  function renderSiteMeta() {
    const title = state.site.title || config.defaultSiteTitle;
    const tagline = state.site.tagline || config.defaultTagline;
    document.title = `${title} · ${tagline}`;
    dom.siteTitle.textContent = title;
    dom.siteTagline.textContent = tagline;

    if (dom.noticeText && state.site.notice && state.site.notice.trim()) {
      dom.noticeText.textContent = state.site.notice.trim();
    }

    updateTotalDownloadsDisplay();
  }

  function updateTotalDownloadsDisplay(bump) {
    if (!dom.topDownloads) return;
    const total = getTotalDownloads();
    dom.topDownloads.textContent = analytics.formatNumber(total);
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
      if (app.category && app.category.trim()) {
        set.add(app.category.trim());
      }
    });
    const categories = Array.from(set);
    if (!categories.includes(state.category)) {
      state.category = "全部";
    }

    dom.categoryBar.innerHTML = categories
      .map((cat) => {
        const active = cat === state.category ? "is-active" : "";
        return `<button type="button" role="tab" aria-selected="${cat === state.category}" class="cat-pill ${active}" data-cat="${escapeHtml(cat)}">${escapeHtml(cat)}</button>`;
      })
      .join("");
  }

  function getFilteredApps() {
    const q = state.query.trim().toLowerCase();
    let list = state.apps.filter((app) => {
      if (state.category !== "全部" && app.category !== state.category) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        app.name,
        app.subtitle,
        app.category,
        app.version,
        app.description,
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
      // Featured first, then keep curated JSON order
      list.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
    }
    return list;
  }

  function renderAppGrid() {
    const list = getFilteredApps();
    dom.listHeading.textContent = state.category === "全部" ? "全部资源" : state.category;
    dom.resultCount.textContent = `${list.length} 项`;

    if (list.length === 0) {
      dom.appGrid.innerHTML = "";
      dom.emptyState.hidden = false;
      return;
    }

    dom.emptyState.hidden = true;
    dom.appGrid.innerHTML = list
      .map((app, idx) => {
        const dl = analytics.formatNumber(getAppDownloads(app));
        const tags = Array.isArray(app.tags) ? app.tags.slice(0, 2) : [];
        return `
          <button type="button" class="ipa-card liquid-surface" data-app-id="${escapeHtml(app.id)}" aria-label="查看 ${escapeHtml(app.name)} 详情">
            <div class="card-main">
              <div class="app-icon-box">${renderIconMarkup(app, idx)}</div>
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
              <span class="card-arrow" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="m9 18 6-6-6-6"/>
                </svg>
              </span>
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
          </button>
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

    if (state.activeAppId === appId) {
      dom.modalDownloads.textContent = formatted;
    }

    updateTotalDownloadsDisplay(bump);
  }

  // ========================================================================
  // Detail Modal
  // ========================================================================

  function openDetailModal(appId) {
    const idx = state.apps.findIndex((a) => a.id === appId);
    if (idx === -1) return;
    const app = state.apps[idx];
    state.activeAppId = app.id;

    dom.modalAppIcon.innerHTML = renderIconMarkup(app, idx);
    dom.modalAppName.textContent = app.name;
    dom.modalAppSubtitle.textContent = app.subtitle || "";

    const allTags = [];
    if (app.category) allTags.push(`<span class="tag-chip tag-chip--cat">${escapeHtml(app.category)}</span>`);
    if (Array.isArray(app.tags)) {
      app.tags.forEach((t) => allTags.push(`<span class="tag-chip">${escapeHtml(t)}</span>`));
    }
    dom.modalTagRow.innerHTML = allTags.join("");

    dom.modalVersion.textContent = `v${app.version || "1.0"}`;
    dom.modalSize.textContent = app.size || "未知";
    dom.modalIos.textContent = app.iosMin || "iOS 14+";
    dom.modalDownloads.textContent = analytics.formatNumber(getAppDownloads(app));
    dom.modalUpdatedAt.textContent = app.updatedAt ? `更新于 ${app.updatedAt}` : "";
    dom.modalDescription.textContent = app.description || "暂无详细介绍。";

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

    // Dual Download Channels: Quark Netdisk & GitHub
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

    dom.detailModal.hidden = false;
    document.body.classList.add("modal-open");
    requestAnimationFrame(() => dom.detailModal.classList.add("is-open"));
  }

  function closeDetailModal() {
    if (dom.detailModal.hidden) return;
    dom.detailModal.classList.remove("is-open");
    document.body.classList.remove("modal-open");
    state.activeAppId = null;
    setTimeout(() => {
      if (!dom.detailModal.classList.contains("is-open")) {
        dom.detailModal.hidden = true;
      }
    }, 280);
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
    if (code) {
      copied = await copyToClipboard(code);
    }

    // Record download count (optimistic + cloud)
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
    showToast(ok ? `提取码 ${app.extractCode.trim()} 已复制` : "复制失败，请手动长按复制", ok ? "success" : "error");
  }

  async function handleCopyLink() {
    const app = state.apps.find((a) => a.id === state.activeAppId);
    if (!app) return;
    const parts = [`${app.name} (v${app.version})`];
    if (app.quarkUrl && app.quarkUrl.trim()) {
      parts.push(`网盘链接：${app.quarkUrl.trim()}`);
      if (app.extractCode && app.extractCode.trim()) {
        parts.push(`提取码：${app.extractCode.trim()}`);
      }
    }
    if (app.githubUrl && app.githubUrl.trim()) {
      parts.push(`GitHub：${app.githubUrl.trim()}`);
    }
    if (parts.length === 1) {
      showToast("暂无可复制的下载链接", "error");
      return;
    }
    const ok = await copyToClipboard(parts.join("\n"));
    showToast(ok ? "下载链接已复制，可粘贴到浏览器或网盘 App 打开" : "复制失败", ok ? "success" : "error");
  }

  // ========================================================================
  // Event Binding
  // ========================================================================

  function bindEvents() {
    // Search input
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

    // Sort buttons
    dom.sortBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.sort = btn.dataset.sort;
        dom.sortBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        renderAppGrid();
      });
    });

    // Category tabs
    dom.categoryBar.addEventListener("click", (e) => {
      const btn = e.target.closest(".cat-pill");
      if (!btn) return;
      state.category = btn.dataset.cat;
      renderCategories();
      renderAppGrid();
    });

    // Reset filters
    dom.resetFiltersBtn.addEventListener("click", () => {
      state.category = "全部";
      state.query = "";
      dom.searchInput.value = "";
      dom.clearSearchBtn.hidden = true;
      renderCategories();
      renderAppGrid();
    });

    // Card click + desktop pointer specular sheen tracking
    dom.appGrid.addEventListener("click", (e) => {
      const card = e.target.closest(".ipa-card");
      if (!card) return;
      openDetailModal(card.dataset.appId);
    });

    dom.appGrid.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const card = e.target.closest(".ipa-card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty("--mx", `${x.toFixed(1)}%`);
      card.style.setProperty("--my", `${y.toFixed(1)}%`);
    });

    // Modal close triggers
    dom.closeModalBtn.addEventListener("click", closeDetailModal);
    dom.detailModal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-modal='true']")) {
        closeDetailModal();
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !dom.detailModal.hidden) {
        closeDetailModal();
      }
    });

    // Modal dock actions
    dom.quarkDownloadBtn.addEventListener("click", () => handleChannelDownload("quark"));
    dom.githubDownloadBtn.addEventListener("click", () => handleChannelDownload("github"));
    dom.copyCodeBtn.addEventListener("click", handleCopyCode);
    dom.copyLinkBtn.addEventListener("click", handleCopyLink);
  }

  // ========================================================================
  // Bootstrap
  // ========================================================================

  async function init() {
    bindEvents();
    startHeroTicker();

    const catalog = await loadCatalog();
    state.site = catalog.site || {};
    state.apps = (Array.isArray(catalog.apps) ? catalog.apps : []).filter((a) => a.visible !== false);

    renderSiteMeta();
    renderCategories();
    renderAppGrid();

    // Load analytics asynchronously so first paint stays instant
    analytics.trackAndFetchVisits(state.site.baseVisits || 0).then((res) => {
      const text = analytics.formatNumber(res.totalVisits);
      if (dom.topVisits) dom.topVisits.textContent = text;
    });

    analytics.fetchAllAppDownloads(state.apps).then((dlMap) => {
      state.cloudDownloads = dlMap;
      state.apps.forEach((app) => updateSingleAppDownloadUI(app.id, false));
      if (state.sort === "downloads") {
        renderAppGrid();
      }
    });
  }

  init();
})();
