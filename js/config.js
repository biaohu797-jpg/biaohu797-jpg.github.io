/* ==========================================================================
   IPA Glass Hub — Site Configuration
   无需构建，直接修改这里即可自定义站点默认参数与可选统计源
   ========================================================================== */

window.IPAHub = window.IPAHub || {};

window.IPAHub.config = {
  // 默认站点标题（若 data/apps.json 中设置了 site.title，会自动以 JSON 为准）
  defaultSiteTitle: "IPA Lab · 液态玻璃仓库",
  defaultTagline: "纯净 iOS 侧载资源站 · 夸克极速直连",

  // 数据文件路径（相对路径，兼容 GitHub Pages 子路径部署）
  dataUrl: "./data/apps.json",

  // 统计命名空间：留空时自动根据当前域名 + 路径生成唯一命名空间
  // 若希望自定义固定统计空间，可填入仅含字母数字短横线的唯一标识，例如 "my-ipa-hub-2026"
  analyticsNamespace: "",

  // 是否启用 Vercount 辅助统计全站 PV/UV（对 GitHub Pages 免费免注册）
  enableVercount: true,

  // 是否启用 Abacus 云端计数（免费免注册，用于全站访问量与单软件下载量跨设备累加）
  enableAbacus: true,

  // 单设备重复点击同一软件下载按钮的防刷冷却时间（毫秒），默认 5 分钟
  downloadCooldownMs: 5 * 60 * 1000,

  // 【进阶可选】若未来想迁移到自己专属的 Supabase 免费数据库做统计，填入以下两项即可自动接管
  // 留空时默认使用免注册云端计数 + 本地防刷降级，开箱即用
  supabase: {
    url: "",
    anonKey: ""
  }
};
