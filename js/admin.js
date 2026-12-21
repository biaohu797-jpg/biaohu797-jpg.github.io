/* ==========================================================================
   IPA Glass Hub — Admin Dashboard Controller
   GitHub REST API 直连发布 + 夸克网盘分享文案智能解析 + 离线 JSON 导出
   ========================================================================== */

(function () {
  const { config, analytics } = window.IPAHub;
  const AUTH_STORAGE_KEY = "ipahub_admin_github_auth_v1";

  const ACCENT_PRESETS = [
    ["#22d3ee", "#2563eb"],
    ["#60a5fa", "#7c3aed"],
    ["#f472b6", "#9333ea"],
    ["#34d399", "#0ea5e9"],
    ["#fb923c", "#e11d48"],
    ["#818cf8", "#06b6d4"]
  ];

  const state = {
    mode: "offline", // "github" | "offline"
    gh: { owner: "", repo: "", branch: "main", dataPath: "data/apps.json", token: "", sha: "" },
    data: { site: {}, apps: [] },
    cloudDownloads: {},
    dirty: false,
    search: "",
    selectedAccent: ACCENT_PRESETS[0],
    pendingIconUpload: null // { base64, ext } when uploading a local file to GitHub
  };

  const dom = {
    authView: document.getElementById("authView"),
    dashboardView: document.getElementById("dashboardView"),
    githubAuthForm: document.getElementById("githubAuthForm"),
    ghOwner: document.getElementById("ghOwner"),
    ghRepo: document.getElementById("ghRepo"),
    ghBranch: document.getElementById("ghBranch"),
    ghDataPath: document.getElementById("ghDataPath"),
    ghToken: document.getElementById("ghToken"),
    toggleTokenBtn: document.getElementById("toggleTokenBtn"),
    connectGithubBtn: document.getElementById("connectGithubBtn"),
    offlineModeBtn: document.getElementById("offlineModeBtn"),

    connBadge: document.getElementById("connBadge"),
    syncRemoteBtn: document.getElementById("syncRemoteBtn"),
    publishBtn: document.getElementById("publishBtn"),
    publishBtnText: document.getElementById("publishBtnText"),
    dirtyDot: document.getElementById("dirtyDot"),
    logoutBtn: document.getElementById("logoutBtn"),

    adminTotalApps: document.getElementById("adminTotalApps"),
    adminVisibleApps: document.getElementById("adminVisibleApps"),
    adminTotalDl: document.getElementById("adminTotalDl"),
    adminSyncState: document.getElementById("adminSyncState"),

    tabs: Array.from(document.querySelectorAll(".admin-tab")),
    tabPanels: {
      apps: document.getElementById("tab-apps"),
      site: document.getElementById("tab-site"),
      backup: document.getElementById("tab-backup")
    },

    adminSearch: document.getElementById("adminSearch"),
    addAppBtn: document.getElementById("addAppBtn"),
    adminAppList: document.getElementById("adminAppList"),

    siteSettingsForm: document.getElementById("siteSettingsForm"),
    setSiteTitle: document.getElementById("setSiteTitle"),
    setSiteTagline: document.getElementById("setSiteTagline"),
    setSiteNotice: document.getElementById("setSiteNotice"),
    setFooterNote: document.getElementById("setFooterNote"),
    setContactEmail: document.getElementById("setContactEmail"),
    setWeb3FormsKey: document.getElementById("setWeb3FormsKey"),
    setSupabaseUrl: document.getElementById("setSupabaseUrl"),
    setSupabaseAnonKey: document.getElementById("setSupabaseAnonKey"),
    setAnnounceVersion: document.getElementById("setAnnounceVersion"),
    setAnnounceText: document.getElementById("setAnnounceText"),
    setBaseVisits: document.getElementById("setBaseVisits"),

    copyJsonBtn: document.getElementById("copyJsonBtn"),
    downloadJsonBtn: document.getElementById("downloadJsonBtn"),
    importJsonInput: document.getElementById("importJsonInput"),
    jsonPreview: document.getElementById("jsonPreview"),

    editorModal: document.getElementById("editorModal"),
    editorTitle: document.getElementById("editorTitle"),
    closeEditorBtn: document.getElementById("closeEditorBtn"),
    appEditorForm: document.getElementById("appEditorForm"),
    quarkRawInput: document.getElementById("quarkRawInput"),
    parseQuarkBtn: document.getElementById("parseQuarkBtn"),
    iconPreviewBox: document.getElementById("iconPreviewBox"),
    iconFileInput: document.getElementById("iconFileInput"),
    searchIconBtn: document.getElementById("searchIconBtn"),
    iconSearchResults: document.getElementById("iconSearchResults"),
    accentPalette: document.getElementById("accentPalette"),
    tagQuickChips: document.getElementById("tagQuickChips"),

    editId: document.getElementById("editId"),
    editIcon: document.getElementById("editIcon"),
    editName: document.getElementById("editName"),
    editCategory: document.getElementById("editCategory"),
    editSubtitle: document.getElementById("editSubtitle"),
    editVersion: document.getElementById("editVersion"),
    editSize: document.getElementById("editSize"),
    editIosMin: document.getElementById("editIosMin"),
    editQuarkUrl: document.getElementById("editQuarkUrl"),
    editExtractCode: document.getElementById("editExtractCode"),
    editGithubUrl: document.getElementById("editGithubUrl"),
    editTags: document.getElementById("editTags"),
    editWarning: document.getElementById("editWarning"),
    editDescription: document.getElementById("editDescription"),
    editChangelog: document.getElementById("editChangelog"),
    editUpdatedAt: document.getElementById("editUpdatedAt"),
    editBaseDownloads: document.getElementById("editBaseDownloads"),
    editFeatured: document.getElementById("editFeatured"),
    editVisible: document.getElementById("editVisible"),

    toastContainer: document.getElementById("toastContainer")
  };

  // ========================================================================
  // Helpers (UTF-8 Safe Base64, Escape, Toast, Smart Quark Parser)
  // ========================================================================

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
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
    }, 2800);
  }

  function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const clean = String(b64 || "").replace(/\s+/g, "");
    const binary = atob(clean);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder("utf-8").decode(bytes);
  }

  function todayIso() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function slugifyId(name) {
    const ascii = String(name || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 28);
    const suffix = Math.random().toString(36).slice(2, 6);
    return ascii ? `${ascii}-${suffix}` : `ipa-${Date.now().toString(36).slice(-5)}-${suffix}`;
  }

  function getMonogram(name) {
    const clean = String(name || "IPA").trim();
    const m = clean.match(/[A-Za-z0-9]+/);
    if (m && m[0].length >= 2) return m[0].slice(0, 2).toUpperCase();
    return clean.slice(0, 1).toUpperCase();
  }

  /**
   * 智能解析夸克网盘完整分享文案，自动提取链接、提取码和可选软件名称
   */
  function parseQuarkShareText(rawText) {
    const text = String(rawText || "").trim();
    if (!text) return null;

    const urlMatch = text.match(/https?:\/\/pan\.quark\.cn\/[sg]\/[A-Za-z0-9_-]+(?:\?[^\s，,。；;]*)?/i)
      || text.match(/https?:\/\/[^\s，,。；;]+/i);

    const codeMatch = text.match(/(?:提取码|密码|口令|pwd)\s*[:：=]?\s*([A-Za-z0-9]{4,8})/i);
    const titleMatch = text.match(/[「《【“"]([^」》】”"\n]{2,40})[」》】”"]/);

    return {
      url: urlMatch ? urlMatch[0].trim() : "",
      code: codeMatch ? codeMatch[1].trim() : "",
      name: titleMatch ? titleMatch[1].trim() : ""
    };
  }

  // ========================================================================
  // GitHub REST API Client
  // ========================================================================

  async function githubRequest(path, options) {
    const { owner, repo, token } = state.gh;
    const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${path}`;
    const res = await fetch(
      url,
      Object.assign({}, options || {}, {
        headers: Object.assign(
          {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${token}`,
            "X-GitHub-Api-Version": "2022-11-28"
          },
          (options && options.headers) || {}
        )
      })
    );
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = json.message || `GitHub API 错误 (${res.status})`;
      throw new Error(msg);
    }
    return json;
  }

  async function loadFromGithub() {
    const { dataPath, branch } = state.gh;
    const file = await githubRequest(
      `contents/${dataPath.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(branch)}`
    );
    state.gh.sha = file.sha;
    const decoded = base64ToUtf8(file.content);
    const parsed = JSON.parse(decoded);
    return normalizeCatalog(parsed);
  }

  async function pushToGithub(commitMessage) {
    const { dataPath, branch } = state.gh;
    const encodedPath = dataPath.split("/").map(encodeURIComponent).join("/");

    // Always re-read latest sha if missing
    if (!state.gh.sha) {
      try {
        const latest = await githubRequest(`contents/${encodedPath}?ref=${encodeURIComponent(branch)}`);
        state.gh.sha = latest.sha;
      } catch (_) {
        // File may not exist yet
      }
    }

    const contentText = JSON.stringify(state.data, null, 2) + "\n";
    const body = {
      message: commitMessage || `chore(ipa): update apps catalog (${todayIso()})`,
      content: utf8ToBase64(contentText),
      branch
    };
    if (state.gh.sha) {
      body.sha = state.gh.sha;
    }

    const res = await githubRequest(`contents/${encodedPath}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    if (res && res.content && res.content.sha) {
      state.gh.sha = res.content.sha;
    }
  }

  async function uploadIconToGithub(appId, base64Data, ext) {
    const safeExt = ext || "png";
    const repoPath = `assets/icons/${appId}.${safeExt}`;
    const encodedPath = repoPath.split("/").map(encodeURIComponent).join("/");
    let existingSha = "";

    try {
      const existing = await githubRequest(`contents/${encodedPath}?ref=${encodeURIComponent(state.gh.branch)}`);
      existingSha = existing.sha || "";
    } catch (_) {
      // New icon file
    }

    const body = {
      message: `chore(icon): upload icon for ${appId}`,
      content: base64Data,
      branch: state.gh.branch
    };
    if (existingSha) body.sha = existingSha;

    await githubRequest(`contents/${encodedPath}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    return `./${repoPath}`;
  }

  // ========================================================================
  // Data Normalization & UI State
  // ========================================================================

  function normalizeCatalog(raw) {
    const site = Object.assign(
      {
        title: config.defaultSiteTitle,
        tagline: config.defaultTagline,
        notice: "",
        baseVisits: 0
      },
      (raw && raw.site) || {}
    );
    const apps = Array.isArray(raw && raw.apps) ? raw.apps : [];
    return { site, apps };
  }

  async function loadLocalJsonFile() {
    try {
      const res = await fetch(`${config.dataUrl}?t=${Date.now()}`, { cache: "no-cache" });
      if (!res.ok) throw new Error("fetch failed");
      return normalizeCatalog(await res.json());
    } catch (_) {
      return normalizeCatalog({ site: {}, apps: [] });
    }
  }

  function setDirty(isDirty) {
    state.dirty = Boolean(isDirty);
    dom.dirtyDot.hidden = !state.dirty;
    dom.adminSyncState.textContent = state.dirty ? "待发布" : "已同步";
    dom.adminSyncState.className = state.dirty ? "state-dirty" : "state-ok";
    refreshJsonPreview();
  }

  function refreshStats() {
    const apps = state.data.apps || [];
    const visibleCount = apps.filter((a) => a.visible !== false).length;
    const totalDl = apps.reduce((sum, app) => {
      return sum + (Number(app.baseDownloads) || 0) + (Number(state.cloudDownloads[app.id]) || 0);
    }, 0);

    dom.adminTotalApps.textContent = String(apps.length);
    dom.adminVisibleApps.textContent = String(visibleCount);
    dom.adminTotalDl.textContent = analytics.formatNumber(totalDl);
  }

  function refreshJsonPreview() {
    dom.jsonPreview.textContent = JSON.stringify(state.data, null, 2);
  }

  function fillSiteSettingsForm() {
    dom.setSiteTitle.value = state.data.site.title || "";
    dom.setSiteTagline.value = state.data.site.tagline || "";
    dom.setSiteNotice.value = state.data.site.notice || "";
    if (dom.setFooterNote) dom.setFooterNote.value = state.data.site.footerNote || "";
    if (dom.setContactEmail) dom.setContactEmail.value = state.data.site.contactEmail || "";
    if (dom.setWeb3FormsKey) dom.setWeb3FormsKey.value = state.data.site.guestbookWeb3FormsKey || "";
    if (dom.setSupabaseUrl) dom.setSupabaseUrl.value = state.data.site.supabaseUrl || "";
    if (dom.setSupabaseAnonKey) dom.setSupabaseAnonKey.value = state.data.site.supabaseAnonKey || "";
    if (dom.setAnnounceVersion) dom.setAnnounceVersion.value = state.data.site.announcementVersion || "v2.0";
    if (dom.setAnnounceText) dom.setAnnounceText.value = state.data.site.announcementText || "";
    dom.setBaseVisits.value = String(Number(state.data.site.baseVisits) || 0);
  }

  function renderAppList() {
    const q = state.search.trim().toLowerCase();
    const list = state.data.apps.filter((app) => {
      if (!q) return true;
      return [app.name, app.category, app.subtitle, app.extractCode, ...(app.tags || [])]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });

    if (list.length === 0) {
      dom.adminAppList.innerHTML = `<div class="settings-card liquid-surface"><p class="hint-text">暂无匹配的 IPA 软件，点击上方「+ 添加 IPA」开始录入。</p></div>`;
      return;
    }

    dom.adminAppList.innerHTML = list
      .map((app) => {
        const realIdx = state.data.apps.findIndex((x) => x.id === app.id);
        const dl = (Number(app.baseDownloads) || 0) + (Number(state.cloudDownloads[app.id]) || 0);
        const accent = Array.isArray(app.accent) && app.accent.length >= 2 ? app.accent : ACCENT_PRESETS[0];
        const bg = `linear-gradient(135deg, ${accent[0]}, ${accent[1]})`;
        const iconHtml = app.icon
          ? `<img src="${escapeHtml(app.icon)}" alt="" onerror="this.outerHTML='<span class=\\'admin-item-glyph\\' style=\\'background:${bg}\\'>${escapeHtml(getMonogram(app.name))}</span>'" />`
          : `<span class="admin-item-glyph" style="background:${bg}">${escapeHtml(getMonogram(app.name))}</span>`;
        const isVisible = app.visible !== false;

        return `
          <article class="admin-item liquid-surface ${isVisible ? "" : "is-hidden-app"}" data-id="${escapeHtml(app.id)}">
            <div class="admin-item-top">
              <div class="admin-item-icon">${iconHtml}</div>
              <div class="admin-item-info">
                <div class="admin-item-title-row">
                  <h3 class="admin-item-title">${escapeHtml(app.name)}</h3>
                  <span class="status-pill ${isVisible ? "status-pill--on" : "status-pill--off"}">${isVisible ? "已上架" : "已下架"}</span>
                  ${app.featured ? '<span class="status-pill status-pill--hot">精选</span>' : ""}
                </div>
                <div class="admin-item-meta mono">
                  <span>v${escapeHtml(app.version || "1.0")}</span>
                  <span>${escapeHtml(app.category || "未分类")}</span>
                  <span>下载 ${analytics.formatNumber(dl)}</span>
                  ${app.quarkUrl ? "<span>网盘</span>" : ""}
                  ${app.githubUrl ? "<span>GitHub</span>" : ""}
                  ${app.extractCode ? `<span>码:${escapeHtml(app.extractCode)}</span>` : ""}
                </div>
              </div>
            </div>
            <div class="admin-item-actions">
              <button type="button" class="act-btn act-btn--primary" data-action="edit">编辑</button>
              <button type="button" class="act-btn" data-action="toggle">${isVisible ? "下架" : "上架"}</button>
              <button type="button" class="act-btn" data-action="up" ${realIdx === 0 ? "disabled" : ""}>上移</button>
              <button type="button" class="act-btn" data-action="down" ${realIdx === state.data.apps.length - 1 ? "disabled" : ""}>下移</button>
              <button type="button" class="act-btn act-btn--danger" data-action="delete">删除</button>
            </div>
          </article>
        `;
      })
      .join("");
  }

  function enterDashboard() {
    dom.authView.hidden = true;
    dom.dashboardView.hidden = false;

    if (state.mode === "github") {
      dom.connBadge.textContent = `${state.gh.owner}/${state.gh.repo}`;
      dom.syncRemoteBtn.hidden = false;
      dom.publishBtnText.textContent = "发布到 GitHub";
    } else {
      dom.connBadge.textContent = "离线导出模式";
      dom.syncRemoteBtn.hidden = true;
      dom.publishBtnText.textContent = "导出 JSON";
    }

    fillSiteSettingsForm();
    refreshStats();
    renderAppList();
    setDirty(false);

    // Fetch live cloud download numbers for dashboard stats
    analytics.fetchAllAppDownloads(state.data.apps).then((map) => {
      state.cloudDownloads = map;
      refreshStats();
      renderAppList();
    });
  }

  // ========================================================================
  // Editor Modal Logic
  // ========================================================================

  function renderAccentPalette() {
    dom.accentPalette.innerHTML = ACCENT_PRESETS.map((pair, i) => {
      const active =
        state.selectedAccent &&
        state.selectedAccent[0] === pair[0] &&
        state.selectedAccent[1] === pair[1];
      return `<button type="button" class="accent-dot ${active ? "is-active" : ""}" data-accent-idx="${i}" style="background:linear-gradient(135deg,${pair[0]},${pair[1]})" aria-label="配色方案 ${i + 1}"></button>`;
    }).join("");
  }

  function updateIconPreview() {
    const url = dom.editIcon.value.trim();
    const name = dom.editName.value.trim() || "IPA";
    const [c1, c2] = state.selectedAccent || ACCENT_PRESETS[0];
    const bg = `linear-gradient(135deg, ${c1}, ${c2})`;
    const glyph = escapeHtml(getMonogram(name));

    if (url) {
      dom.iconPreviewBox.innerHTML = `<img src="${escapeHtml(url)}" alt="" onerror="this.outerHTML='<span class=\\'admin-item-glyph\\' style=\\'background:${bg}\\'>${glyph}</span>'" />`;
    } else {
      dom.iconPreviewBox.innerHTML = `<span class="admin-item-glyph" style="background:${bg}">${glyph}</span>`;
    }
  }

  function openEditor(app) {
    state.pendingIconUpload = null;
    dom.quarkRawInput.value = "";
    dom.iconFileInput.value = "";
    if (dom.iconSearchResults) {
      dom.iconSearchResults.innerHTML = "";
      dom.iconSearchResults.hidden = true;
    }

    if (app) {
      dom.editorTitle.textContent = `编辑 · ${app.name}`;
      dom.editId.value = app.id;
      dom.editIcon.value = app.icon || "";
      dom.editName.value = app.name || "";
      dom.editCategory.value = app.category || "系统实用";
      dom.editSubtitle.value = app.subtitle || "";
      dom.editVersion.value = app.version || "1.0.0";
      dom.editSize.value = app.size || "";
      dom.editIosMin.value = app.iosMin || "iOS 14.0+";
      dom.editQuarkUrl.value = app.quarkUrl || "";
      dom.editExtractCode.value = app.extractCode || "";
      dom.editGithubUrl.value = app.githubUrl || "";
      dom.editTags.value = Array.isArray(app.tags) ? app.tags.join(", ") : "";
      if (dom.editWarning) dom.editWarning.value = app.warning || "";
      dom.editDescription.value = app.description || "";
      dom.editChangelog.value = app.changelog || "";
      dom.editUpdatedAt.value = app.updatedAt || todayIso();
      dom.editBaseDownloads.value = String(Number(app.baseDownloads) || 0);
      dom.editFeatured.checked = Boolean(app.featured);
      dom.editVisible.checked = app.visible !== false;
      state.selectedAccent = Array.isArray(app.accent) && app.accent.length >= 2 ? app.accent : ACCENT_PRESETS[0];
    } else {
      dom.editorTitle.textContent = "添加新 IPA 软件";
      dom.editId.value = "";
      dom.editIcon.value = "";
      dom.editName.value = "";
      dom.editCategory.value = "系统实用";
      dom.editSubtitle.value = "";
      dom.editVersion.value = "1.0.0";
      dom.editSize.value = "";
      dom.editIosMin.value = "iOS 15.0+";
      dom.editQuarkUrl.value = "";
      dom.editExtractCode.value = "";
      dom.editGithubUrl.value = "";
      dom.editTags.value = "巨魔 TrollStore, 自签推荐";
      if (dom.editWarning) dom.editWarning.value = "";
      dom.editDescription.value = "";
      dom.editChangelog.value = "";
      dom.editUpdatedAt.value = todayIso();
      dom.editBaseDownloads.value = "0";
      dom.editFeatured.checked = false;
      dom.editVisible.checked = true;
      state.selectedAccent = ACCENT_PRESETS[Math.floor(Math.random() * ACCENT_PRESETS.length)];
    }

    renderAccentPalette();
    updateIconPreview();
    dom.editorModal.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeEditor() {
    dom.editorModal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function applyQuarkParse() {
    const parsed = parseQuarkShareText(dom.quarkRawInput.value);
    if (!parsed || (!parsed.url && !parsed.code)) {
      showToast("未识别到夸克网盘链接或提取码，请检查粘贴内容", "error");
      return;
    }
    if (parsed.url) dom.editQuarkUrl.value = parsed.url;
    if (parsed.code) dom.editExtractCode.value = parsed.code;
    if (parsed.name && !dom.editName.value.trim()) {
      dom.editName.value = parsed.name;
      updateIconPreview();
    }
    showToast(
      `提取成功${parsed.code ? `（提取码：${parsed.code}）` : "（无提取码）"}`,
      "success"
    );
  }

  function searchAppStoreIconsJsonp(term) {
    return new Promise((resolve, reject) => {
      const cbName = `ipaIconCb_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const script = document.createElement("script");
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("请求超时"));
      }, 6500);

      function cleanup() {
        clearTimeout(timer);
        if (script.parentNode) script.parentNode.removeChild(script);
        try { delete window[cbName]; } catch (_) { window[cbName] = undefined; }
      }

      window[cbName] = (payload) => {
        cleanup();
        resolve((payload && payload.results) || []);
      };

      script.onerror = () => {
        cleanup();
        reject(new Error("无法连接 App Store 图标接口"));
      };

      script.src = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=software&country=cn&limit=6&callback=${cbName}`;
      document.head.appendChild(script);
    });
  }

  function resizeImageToPngBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const size = 160;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          // Center-crop square
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          const dataUrl = canvas.toDataURL("image/png", 0.9);
          resolve({
            dataUrl,
            base64: dataUrl.replace(/^data:image\/png;base64,/, "")
          });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ========================================================================
  // Events & Bootstrap
  // ========================================================================

  function prefillAuthFromEnvironment() {
    // 1. Saved credentials in local browser
    try {
      const saved = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || "null");
      if (saved) {
        dom.ghOwner.value = saved.owner || "";
        dom.ghRepo.value = saved.repo || "";
        dom.ghBranch.value = saved.branch || "main";
        dom.ghDataPath.value = saved.dataPath || "data/apps.json";
        dom.ghToken.value = saved.token || "";
        return;
      }
    } catch (_) {}

    // 2. Auto-detect from GitHub Pages URL (e.g., https://alice.github.io/ipa-glass-hub/)
    const host = window.location.hostname || "";
    const m = host.match(/^([a-z0-9-]+)\.github\.io$/i);
    if (m) {
      dom.ghOwner.value = m[1];
      const segs = window.location.pathname.split("/").filter(Boolean);
      if (segs.length > 0 && !segs[0].endsWith(".html")) {
        dom.ghRepo.value = segs[0];
      } else {
        dom.ghRepo.value = `${m[1]}.github.io`;
      }
    }
  }

  function bindEvents() {
    dom.toggleTokenBtn.addEventListener("click", () => {
      const isPwd = dom.ghToken.type === "password";
      dom.ghToken.type = isPwd ? "text" : "password";
      dom.toggleTokenBtn.textContent = isPwd ? "隐藏" : "显示";
    });

    // Connect GitHub Form
    dom.githubAuthForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      state.gh = {
        owner: dom.ghOwner.value.trim(),
        repo: dom.ghRepo.value.trim(),
        branch: dom.ghBranch.value.trim() || "main",
        dataPath: dom.ghDataPath.value.trim() || "data/apps.json",
        token: dom.ghToken.value.trim(),
        sha: ""
      };

      dom.connectGithubBtn.disabled = true;
      dom.connectGithubBtn.textContent = "正在验证仓库连接...";

      try {
        const catalog = await loadFromGithub();
        state.mode = "github";
        state.data = catalog;
        localStorage.setItem(
          AUTH_STORAGE_KEY,
          JSON.stringify({
            owner: state.gh.owner,
            repo: state.gh.repo,
            branch: state.gh.branch,
            dataPath: state.gh.dataPath,
            token: state.gh.token
          })
        );
        showToast("已成功连接 GitHub 仓库", "success");
        enterDashboard();
      } catch (err) {
        showToast(`连接失败：${err.message}`, "error");
      } finally {
        dom.connectGithubBtn.disabled = false;
        dom.connectGithubBtn.textContent = "验证并连接 GitHub 仓库";
      }
    });

    // Offline Mode
    dom.offlineModeBtn.addEventListener("click", async () => {
      state.mode = "offline";
      state.data = await loadLocalJsonFile();
      showToast("已进入离线编辑模式，修改后可导出 apps.json", "success");
      enterDashboard();
    });

    // Sync Remote
    dom.syncRemoteBtn.addEventListener("click", async () => {
      if (state.mode !== "github") return;
      if (state.dirty && !confirm("当前有尚未发布的修改，重新同步线上数据会覆盖本地改动，确定继续吗？")) {
        return;
      }
      try {
        state.data = await loadFromGithub();
        fillSiteSettingsForm();
        refreshStats();
        renderAppList();
        setDirty(false);
        showToast("已同步 GitHub 最新线上数据", "success");
      } catch (err) {
        showToast(`同步失败：${err.message}`, "error");
      }
    });

    // Publish / Export Button
    dom.publishBtn.addEventListener("click", async () => {
      if (state.mode !== "github") {
        // Switch to Backup tab in offline mode
        switchTab("backup");
        showToast("离线模式：请在下方复制或下载 apps.json 更新到仓库");
        return;
      }

      dom.publishBtn.disabled = true;
      dom.publishBtnText.textContent = "发布中...";
      try {
        await pushToGithub(`chore(ipa): publish ${state.data.apps.length} apps via admin`);
        setDirty(false);
        showToast("已推送到 GitHub！Pages 约 15~30 秒自动生效", "success");
      } catch (err) {
        showToast(`发布失败：${err.message}`, "error");
      } finally {
        dom.publishBtn.disabled = false;
        dom.publishBtnText.textContent = "发布到 GitHub";
      }
    });

    // Logout
    dom.logoutBtn.addEventListener("click", () => {
      if (state.dirty && !confirm("有尚未发布的改动，确定要退出管理后台吗？")) return;
      if (state.mode === "github" && confirm("是否同时清除本机保存的 GitHub Token？\n点击「取消」则保留本机记住状态仅返回登录页。")) {
        localStorage.removeItem(AUTH_STORAGE_KEY);
        dom.ghToken.value = "";
      }
      dom.dashboardView.hidden = true;
      dom.authView.hidden = false;
    });

    // Tabs
    dom.tabs.forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // Search & Add
    dom.adminSearch.addEventListener("input", (e) => {
      state.search = e.target.value;
      renderAppList();
    });

    dom.addAppBtn.addEventListener("click", () => openEditor(null));

    // App List Actions (delegation)
    dom.adminAppList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const item = btn.closest(".admin-item");
      const id = item && item.dataset.id;
      const idx = state.data.apps.findIndex((a) => a.id === id);
      if (idx === -1) return;

      const action = btn.dataset.action;
      if (action === "edit") {
        openEditor(state.data.apps[idx]);
      } else if (action === "toggle") {
        const cur = state.data.apps[idx].visible !== false;
        state.data.apps[idx].visible = !cur;
        refreshStats();
        renderAppList();
        setDirty(true);
        showToast(cur ? "已设为下架（需发布生效）" : "已重新上架（需发布生效）");
      } else if (action === "up" && idx > 0) {
        const tmp = state.data.apps[idx - 1];
        state.data.apps[idx - 1] = state.data.apps[idx];
        state.data.apps[idx] = tmp;
        renderAppList();
        setDirty(true);
      } else if (action === "down" && idx < state.data.apps.length - 1) {
        const tmp = state.data.apps[idx + 1];
        state.data.apps[idx + 1] = state.data.apps[idx];
        state.data.apps[idx] = tmp;
        renderAppList();
        setDirty(true);
      } else if (action === "delete") {
        const name = state.data.apps[idx].name;
        if (confirm(`确定要删除「${name}」吗？`)) {
          state.data.apps.splice(idx, 1);
          refreshStats();
          renderAppList();
          setDirty(true);
          showToast(`已移除「${name}」（记得点击发布）`);
        }
      }
    });

    // Site Settings Save
    dom.siteSettingsForm.addEventListener("submit", (e) => {
      e.preventDefault();
      state.data.site = {
        title: dom.setSiteTitle.value.trim() || config.defaultSiteTitle,
        tagline: dom.setSiteTagline.value.trim(),
        notice: dom.setSiteNotice.value.trim(),
        footerNote: dom.setFooterNote ? dom.setFooterNote.value.trim() : "",
        contactEmail: dom.setContactEmail ? dom.setContactEmail.value.trim() : "",
        guestbookWeb3FormsKey: dom.setWeb3FormsKey ? dom.setWeb3FormsKey.value.trim() : "",
        supabaseUrl: dom.setSupabaseUrl ? dom.setSupabaseUrl.value.trim().replace(/\/+$/, "") : "",
        supabaseAnonKey: dom.setSupabaseAnonKey ? dom.setSupabaseAnonKey.value.trim() : "",
        announcementVersion: dom.setAnnounceVersion ? dom.setAnnounceVersion.value.trim() : "v2.0",
        announcementText: dom.setAnnounceText ? dom.setAnnounceText.value.trim() : "",
        baseVisits: Math.max(0, Number(dom.setBaseVisits.value) || 0)
      };
      setDirty(true);
      showToast("站点配置已暂存，点击右上角即可发布", "success");
    });

    // Backup Tab Actions
    dom.copyJsonBtn.addEventListener("click", async () => {
      const text = JSON.stringify(state.data, null, 2);
      try {
        await navigator.clipboard.writeText(text);
        showToast("已复制完整 apps.json 到剪贴板", "success");
      } catch (_) {
        showToast("复制失败，请点击下载文件", "error");
      }
    });

    dom.downloadJsonBtn.addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(state.data, null, 2) + "\n"], {
        type: "application/json;charset=utf-8"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "apps.json";
      a.click();
      URL.revokeObjectURL(url);
      showToast("apps.json 已开始下载", "success");
    });

    dom.importJsonInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = normalizeCatalog(JSON.parse(text));
        state.data = parsed;
        fillSiteSettingsForm();
        refreshStats();
        renderAppList();
        setDirty(true);
        showToast(`已导入 ${parsed.apps.length} 条 IPA 数据`, "success");
      } catch (_) {
        showToast("JSON 文件格式无效，导入失败", "error");
      } finally {
        dom.importJsonInput.value = "";
      }
    });

    // Editor Modal Events
    dom.closeEditorBtn.addEventListener("click", closeEditor);
    dom.editorModal.addEventListener("click", (e) => {
      if (e.target.closest("[data-close-editor='true']")) closeEditor();
    });

    dom.parseQuarkBtn.addEventListener("click", applyQuarkParse);
    dom.quarkRawInput.addEventListener("paste", () => {
      setTimeout(applyQuarkParse, 30);
    });

    dom.editIcon.addEventListener("input", updateIconPreview);
    dom.editName.addEventListener("input", updateIconPreview);

    dom.accentPalette.addEventListener("click", (e) => {
      const dot = e.target.closest("[data-accent-idx]");
      if (!dot) return;
      state.selectedAccent = ACCENT_PRESETS[Number(dot.dataset.accentIdx)] || ACCENT_PRESETS[0];
      renderAccentPalette();
      updateIconPreview();
    });

    dom.iconFileInput.addEventListener("change", async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const resized = await resizeImageToPngBase64(file);
        if (state.mode === "github") {
          state.pendingIconUpload = { base64: resized.base64, ext: "png" };
          dom.editIcon.value = resized.dataUrl;
          updateIconPreview();
          showToast("图标已压缩就绪，保存软件时将自动上传到仓库", "success");
        } else {
          dom.editIcon.value = resized.dataUrl;
          updateIconPreview();
          showToast("图标已压缩为内联格式（离线模式生效）", "success");
        }
      } catch (_) {
        showToast("图片处理失败，请更换图片", "error");
      }
    });

    if (dom.searchIconBtn) {
      dom.searchIconBtn.addEventListener("click", async () => {
        const defaultTerm = dom.editName.value.trim();
        const term = prompt("输入要搜索图标的 App 名称（如 微信、哔哩哔哩、Delta）：", defaultTerm);
        if (!term || !term.trim()) return;

        dom.searchIconBtn.disabled = true;
        dom.searchIconBtn.textContent = "搜索中...";
        try {
          const results = await searchAppStoreIconsJsonp(term.trim());
          if (!results.length) {
            dom.iconSearchResults.hidden = true;
            showToast("未在 App Store 搜到匹配图标，可换英文名或改用本地选图", "error");
            return;
          }
          dom.iconSearchResults.innerHTML = results
            .map((item) => {
              const icon = (item.artworkUrl512 || item.artworkUrl100 || "").replace("100x100bb", "256x256bb");
              const title = item.trackName || "App";
              return `
                <button type="button" class="icon-pick-item" data-pick-icon="${escapeHtml(icon)}" title="${escapeHtml(title)}">
                  <img src="${escapeHtml(icon)}" alt="${escapeHtml(title)}" loading="lazy" />
                  <span>${escapeHtml(title)}</span>
                </button>
              `;
            })
            .join("");
          dom.iconSearchResults.hidden = false;
          showToast(`找到 ${results.length} 个官方图标，点击即可选用`, "success");
        } catch (err) {
          showToast(`搜索失败：${err.message}`, "error");
        } finally {
          dom.searchIconBtn.disabled = false;
          dom.searchIconBtn.textContent = "搜 App Store 图标";
        }
      });
    }

    if (dom.iconSearchResults) {
      dom.iconSearchResults.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-pick-icon]");
        if (!btn) return;
        state.pendingIconUpload = null;
        dom.editIcon.value = btn.dataset.pickIcon;
        updateIconPreview();
        dom.iconSearchResults.hidden = true;
        showToast("已应用官方 App Store 图标", "success");
      });
    }

    dom.tagQuickChips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tag]");
      if (!btn) return;
      const tag = btn.dataset.tag;
      const current = dom.editTags.value
        .split(/[,，]/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!current.includes(tag)) {
        current.push(tag);
        dom.editTags.value = current.join(", ");
      }
    });

    // Save App Form
    dom.appEditorForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const existingId = dom.editId.value.trim();
      const name = dom.editName.value.trim();
      const quarkUrl = dom.editQuarkUrl.value.trim();
      const githubUrl = dom.editGithubUrl.value.trim();

      if (!quarkUrl && !githubUrl) {
        showToast("请至少填写「夸克网盘链接」或「GitHub 下载链接」其中之一", "error");
        return;
      }

      const appId = existingId || slugifyId(name);

      let iconUrl = dom.editIcon.value.trim();
      if (state.mode === "github" && state.pendingIconUpload) {
        try {
          showToast("正在上传软件图标到 GitHub...");
          iconUrl = await uploadIconToGithub(appId, state.pendingIconUpload.base64, state.pendingIconUpload.ext);
          state.pendingIconUpload = null;
        } catch (err) {
          showToast(`图标上传失败（已保留其它修改）：${err.message}`, "error");
          iconUrl = "";
        }
      }

      const tags = dom.editTags.value
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean);

      const appObj = {
        id: appId,
        name,
        subtitle: dom.editSubtitle.value.trim(),
        version: dom.editVersion.value.trim() || "1.0.0",
        size: dom.editSize.value.trim() || "IPA",
        iosMin: dom.editIosMin.value.trim() || "iOS 14.0+",
        category: dom.editCategory.value.trim() || "系统实用",
        tags,
        warning: dom.editWarning ? dom.editWarning.value.trim() : "",
        icon: iconUrl,
        accent: state.selectedAccent,
        description: dom.editDescription.value.trim(),
        changelog: dom.editChangelog.value.trim(),
        quarkUrl,
        extractCode: dom.editExtractCode.value.trim(),
        githubUrl,
        updatedAt: dom.editUpdatedAt.value || todayIso(),
        featured: dom.editFeatured.checked,
        visible: dom.editVisible.checked,
        baseDownloads: Math.max(0, Number(dom.editBaseDownloads.value) || 0)
      };

      const idx = state.data.apps.findIndex((a) => a.id === appId);
      if (idx >= 0) {
        state.data.apps[idx] = appObj;
        showToast(`已更新「${name}」（记得点击发布上线）`, "success");
      } else {
        state.data.apps.unshift(appObj);
        showToast(`已添加「${name}」（记得点击发布上线）`, "success");
      }

      refreshStats();
      renderAppList();
      setDirty(true);
      closeEditor();
    });
  }

  function switchTab(name) {
    dom.tabs.forEach((b) => b.classList.toggle("is-active", b.dataset.tab === name));
    Object.keys(dom.tabPanels).forEach((k) => {
      dom.tabPanels[k].hidden = k !== name;
    });
    if (name === "backup") refreshJsonPreview();
  }

  prefillAuthFromEnvironment();
  bindEvents();
})();
