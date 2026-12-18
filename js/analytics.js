/* ==========================================================================
   IPA Glass Hub — Zero-Backend Analytics Engine
   全站访问量（PV/UV）& 单软件下载量跨设备云端计数（Abacus + Vercount + 防刷降级）
   ========================================================================== */

(function () {
  window.IPAHub = window.IPAHub || {};

  const ABACUS_BASE = "https://abacus.jasoncameron.dev";
  const VERCOUNT_LOG_URL = "https://events.vercount.one/api/v2/log";
  const FETCH_TIMEOUT_MS = 4500;

  function sanitizeKey(raw) {
    return String(raw || "")
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 56) || "ipa-glass-default";
  }

  function getNamespace() {
    const cfg = (window.IPAHub && window.IPAHub.config) || {};
    if (cfg.analyticsNamespace && cfg.analyticsNamespace.trim()) {
      return sanitizeKey(cfg.analyticsNamespace.trim());
    }
    const host = (window.location.hostname || "local-preview").toLowerCase();
    const pathPart = (window.location.pathname || "/")
      .replace(/\/index\.html$/i, "")
      .replace(/\/admin\.html$/i, "")
      .replace(/^\/+|\/+$/g, "");
    return sanitizeKey(`ipahub-${host}-${pathPart || "root"}`);
  }

  async function fetchJsonWithTimeout(url, options) {
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS) : null;
    try {
      const res = await fetch(url, Object.assign({}, options || {}, controller ? { signal: controller.signal } : {}));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function readLocalJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeLocalJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore private browsing quota errors
    }
  }

  function isLocalOrFileEnv() {
    const proto = window.location.protocol;
    const host = window.location.hostname;
    return proto === "file:" || host === "localhost" || host === "127.0.0.1" || host === "";
  }

  // ========================================================================
  // Site Visits (PV / UV)
  // ========================================================================

  async function trackAndFetchVisits(baseVisits) {
    const base = Number(baseVisits) || 0;
    const ns = getNamespace();
    const cacheKey = `ipahub_visits_cache_${ns}`;
    const sessionHitKey = `ipahub_visit_hit_${ns}`;
    const uvStorageKey = `ipahub_uv_seen_${ns}`;
    const cached = readLocalJson(cacheKey, { cloud: 0, uv: 0 });
    const cfg = window.IPAHub.config || {};

    let cloudCount = Number(cached.cloud) || 0;
    let uvCount = Number(cached.uv) || 0;

    // On file:// or local dev preview, increment local counter without polluting public cloud namespace
    if (isLocalOrFileEnv()) {
      if (!sessionStorage.getItem(sessionHitKey)) {
        sessionStorage.setItem(sessionHitKey, "1");
        cloudCount += 1;
        if (!localStorage.getItem(uvStorageKey)) {
          localStorage.setItem(uvStorageKey, "1");
          uvCount += 1;
        }
        writeLocalJson(cacheKey, { cloud: cloudCount, uv: uvCount });
      }
      return { totalVisits: base + cloudCount, uv: uvCount, source: "local" };
    }

    const alreadyCountedThisSession = Boolean(sessionStorage.getItem(sessionHitKey));
    const isNewUv = !localStorage.getItem(uvStorageKey);

    const tasks = [];

    if (cfg.enableAbacus !== false) {
      const endpoint = alreadyCountedThisSession ? "get" : "hit";
      tasks.push(
        fetchJsonWithTimeout(`${ABACUS_BASE}/${endpoint}/${encodeURIComponent(ns)}/site_visits`)
          .then((data) => {
            if (data && typeof data.value === "number") {
              cloudCount = Math.max(cloudCount, data.value);
              sessionStorage.setItem(sessionHitKey, "1");
            }
          })
          .catch(() => {})
      );
    }

    if (cfg.enableVercount !== false) {
      const cleanUrl = window.location.origin + window.location.pathname;
      tasks.push(
        fetchJsonWithTimeout(VERCOUNT_LOG_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: cleanUrl, isNewUv })
        })
          .then((res) => {
            const payload = (res && res.data) || res || {};
            const sitePv = Number(payload.site_pv);
            const siteUv = Number(payload.site_uv);
            if (!Number.isNaN(sitePv) && sitePv > 0) {
              cloudCount = Math.max(cloudCount, sitePv);
            }
            if (!Number.isNaN(siteUv) && siteUv > 0) {
              uvCount = Math.max(uvCount, siteUv);
            }
            localStorage.setItem(uvStorageKey, "1");
          })
          .catch(() => {})
      );
    }

    await Promise.allSettled(tasks);

    // Fallback local increment if offline / blocked
    if (!alreadyCountedThisSession && !sessionStorage.getItem(sessionHitKey)) {
      sessionStorage.setItem(sessionHitKey, "1");
      cloudCount += 1;
    }

    writeLocalJson(cacheKey, { cloud: cloudCount, uv: uvCount });
    return { totalVisits: base + cloudCount, uv: uvCount, source: "cloud" };
  }

  // ========================================================================
  // Per-App Downloads
  // ========================================================================

  function getCachedDownloadMap() {
    return readLocalJson(`ipahub_dl_cache_${getNamespace()}`, {});
  }

  function saveCachedDownload(appId, cloudVal) {
    const ns = getNamespace();
    const map = readLocalJson(`ipahub_dl_cache_${ns}`, {});
    map[appId] = Math.max(Number(map[appId]) || 0, Number(cloudVal) || 0);
    writeLocalJson(`ipahub_dl_cache_${ns}`, map);
  }

  async function fetchAllAppDownloads(apps) {
    const ns = getNamespace();
    const cfg = window.IPAHub.config || {};
    const cached = getCachedDownloadMap();
    const result = {};

    apps.forEach((app) => {
      result[app.id] = Number(cached[app.id]) || 0;
    });

    if (isLocalOrFileEnv() || cfg.enableAbacus === false) {
      return result;
    }

    await Promise.allSettled(
      apps.map(async (app) => {
        const key = sanitizeKey(`dl_${app.id}`);
        try {
          const data = await fetchJsonWithTimeout(
            `${ABACUS_BASE}/get/${encodeURIComponent(ns)}/${encodeURIComponent(key)}`
          );
          if (data && typeof data.value === "number") {
            result[app.id] = Math.max(result[app.id] || 0, data.value);
            saveCachedDownload(app.id, result[app.id]);
          }
        } catch (_) {
          // 404 is normal for brand-new counter keys before first hit; keep 0 or cached value
        }
      })
    );

    return result;
  }

  async function recordAppDownload(appId, currentCloudCount) {
    const ns = getNamespace();
    const cfg = window.IPAHub.config || {};
    const cooldownMs = Number(cfg.downloadCooldownMs) || 5 * 60 * 1000;
    const coolKey = `ipahub_dl_cool_${ns}_${appId}`;
    const lastTs = Number(localStorage.getItem(coolKey) || 0);
    const now = Date.now();

    // Prevent artificial repeat-click inflation within cooldown window
    if (now - lastTs < cooldownMs) {
      return { incremented: false, cloudCount: currentCloudCount };
    }

    localStorage.setItem(coolKey, String(now));
    let nextCloud = (Number(currentCloudCount) || 0) + 1;
    saveCachedDownload(appId, nextCloud);

    if (isLocalOrFileEnv() || cfg.enableAbacus === false) {
      return { incremented: true, cloudCount: nextCloud };
    }

    try {
      const key = sanitizeKey(`dl_${appId}`);
      const data = await fetchJsonWithTimeout(
        `${ABACUS_BASE}/hit/${encodeURIComponent(ns)}/${encodeURIComponent(key)}`
      );
      if (data && typeof data.value === "number") {
        nextCloud = Math.max(nextCloud, data.value);
        saveCachedDownload(appId, nextCloud);
      }
    } catch (_) {
      // Keep optimistic local increment on network hiccup
    }

    return { incremented: true, cloudCount: nextCloud };
  }

  function formatNumber(num) {
    const n = Number(num) || 0;
    if (n >= 10000) {
      return (n / 10000).toFixed(1).replace(/\.0$/, "") + "w";
    }
    return n.toLocaleString("zh-CN");
  }

  window.IPAHub.analytics = {
    getNamespace,
    trackAndFetchVisits,
    fetchAllAppDownloads,
    recordAppDownload,
    formatNumber
  };
})();
