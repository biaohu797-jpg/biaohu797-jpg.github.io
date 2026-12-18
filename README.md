# IPA Glass · 深空液态玻璃 iOS 侧载分享站

面向手机端访问优化的 **iOS 侧载 IPA 资源分享站**，采用 **深空暗黑科技风 × iOS 液态玻璃（Liquid Glass）** 设计，**零构建纯前端**（原生 HTML / CSS / ES6 JS），专为 **GitHub Pages 免费静态托管 + 夸克网盘外链分享** 打造。

---

## 核心特性

- **普通访客完全免登录**：打开即浏览、搜索、分类筛选、排序，点击液态玻璃卡片弹出底部详情抽屉。
- **夸克网盘专属优化**：支持配置夸克分享链接与提取码；点击「前往夸克网盘下载」时自动复制提取码并跳转，同时提供「一键复制链接」照顾微信内置浏览器。
- **跨设备实时统计（零配置开箱即用）**：
  - 全站访问量（PV / UV）与单软件下载量接入免注册云端计数（Abacus + Vercount），并内置同设备防刷冷却与离线优雅降级。
  - 支持在后台设置初始基数（显示数 = 初始基数 + 云端真实计数）。
- **手机端也能用的隐藏管理后台 (`admin.html`)**：
  - **GitHub Token 直连发布**：仅站长登录，凭证只存于站长自己手机/电脑浏览器本地，绝不写入仓库代码。
  - **夸克分享文案智能解析**：直接粘贴夸克 App 复制的整段分享口令，自动拆出网盘链接、提取码甚至软件名。
  - **图标三选一**：支持填 URL、手机本地选图自动压缩上传到 `assets/icons/`、或自动生成深空科技风渐变图标。
  - **离线导出兜底**：不配 Token 也能可视化编辑并一键复制/下载 `apps.json`。

---

## 保姆级 GitHub Pages 部署步骤（3 分钟上线）

### 第一步：上传代码到 GitHub
1. 登录 [GitHub](https://github.com/)，点击右上角 `+` → **New repository** 创建一个新仓库（例如命名为 `ipa-glass-hub`，选择 **Public** 公开仓库）。
2. 将本项目文件夹内的所有文件（`index.html`、`admin.html`、`css/`、`js/`、`data/`、`assets/`）上传到该仓库根目录（可直接网页拖拽上传，或用 Git 推送）。

### 第二步：开启 GitHub Pages
1. 进入你的仓库，点击顶部 **Settings** → 左侧菜单 **Pages**。
2. 在 **Build and deployment → Source** 下选择 **Deploy from a branch**。
3. **Branch** 选择 `main`，目录选择 `/ (root)`，点击 **Save**。
4. 等待约 30 秒刷新页面，顶部会出现你的公开访问地址，例如：
   - 前台地址：`https://你的用户名.github.io/ipa-glass-hub/`
   - 后台地址：`https://你的用户名.github.io/ipa-glass-hub/admin.html`（建议收藏到手机浏览器书签）

---

## 管理员后台配置指南（5 步申请单仓库安全 Token）

> **为什么安全？** Fine-Grained Token 可以严格限制**只能修改这一个仓库的内容**，且只保存在你自己浏览器的 `localStorage` 中，不会提交到公开代码里，别人即使知道 `admin.html` 地址也无法修改任何数据。

1. 登录 GitHub，点击右上角头像 → **Settings** → 拉到左侧最底部点击 **Developer settings**。
2. 点击 **Personal access tokens** → **Fine-grained tokens** → **Generate new token**。
3. 填写 Token 名称（如 `ipa-admin`），选择有效期（如 `No expiration` 或 `1 year`）。
4. 在 **Repository access** 中选择 **Only select repositories**，下拉勾选你的 `ipa-glass-hub` 仓库。
5. 展开 **Permissions → Repository permissions**，找到 **Contents**，将其权限改为 **Read and write**，点击底部 **Generate token** 并复制生成的 `github_pat_...`。
6. 在手机或电脑打开 `你的网址/admin.html`，填入你的 GitHub 用户名、仓库名和刚复制的 Token，点击「**验证并连接 GitHub 仓库**」即可开始可视化增删改软件！

每次在后台编辑完成后，点击右上角「**发布到 GitHub**」，约 15~30 秒后前台页面刷新即可看到最新软件。

---

## 项目目录说明

```text
ipa-glass-hub/
├── index.html          # 前台主页（手机优先 · 液态玻璃 IPA 分享站）
├── admin.html          # 管理员独立后台（GitHub 直连 + 离线导出双模式）
├── data/apps.json      # 站点信息与 IPA 软件数据（内置 6 条示例数据，可随时在后台删除替换）
├── css/
│   ├── tokens.css      # 深空液态玻璃设计令牌、极光背景、折射高光与安全区样式
│   ├── style.css       # 前台移动端样式与底部液态玻璃抽屉弹窗
│   └── admin.css       # 后台双端适配样式
├── js/
│   ├── config.js       # 站点默认配置与统计命名空间
│   ├── analytics.js    # 访问量与下载量跨设备统计引擎（防刷 + 离线降级）
│   ├── app.js          # 前台搜索、分类、排序、详情弹窗与夸克网盘交互
│   └── admin.js        # 后台 GitHub REST API 读写、图标压缩上传、夸克口令智能提取
└── assets/icons/       # 站点图标与后台上传的软件图标
```
