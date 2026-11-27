# 💎 宝可梦 紫 · 国家队智能选人助手

一款专为《宝可梦 朱／紫》（Pokémon Violet）量身打造的**移动端优先纯前端静态 Web App（H5 / PWA）**。零后端依赖、全离线静态图鉴与 NPC 阵容内置，保存在**微信收藏**中即可边玩 Switch 边 1 秒打开，实现**「太晶团体战 3 秒锁打手」**与**「NPC 剧情 / 蓝莓嘉宾战一键配队」**。

---

## ✨ 核心特性

- **太晶坑 3 秒锁打手（Tab 1）**：
  - 18 属性彩色太晶网格 + 中文/简拼 Boss 联想搜索（如输入 `txw` 秒出 `天蝎王`、`lyls` 秒出 `烈咬陆鲨`），也支持不搜怪直接点选原属性。
  - **双重避坑红榜硬规则**：凡防御端 `2×` 或 `4×` 弱「Boss 太晶属性」或「Boss 原属性任一属性」自动打入红榜严禁首发。
  - **深度机制建模**：内置破盾乘区（`×0.20 / ×0.35 / ×0.75`）、星晶太晶爆发恒 `2×` 克制、穿盾削弱招（`酸液炸弹` / `泼冷水` / `广域破坏`）与钢太晶免毒判定、清强化 1 回合特性失效预警、六维物特防差分及 `6★ / 4–5★`、`单刷 / 联机` 场景过滤。
- **NPC 剧情 / 蓝莓社团一键配队（Tab 2）**：
  - 完整内置 **蓝莓四天王（4人）**、**帕底亚特别讲师（全部 23 人）**、**蓝莓核心角色（席蓝/丹瑜/乌栗）**、**学院最强大赛** 共 34 套真实阵容。
  - 自动生成「**2 首发 ＋ 4 后排**」方案与专属避坑清单（如杜若持久力铝钢桥龙自动禁止鼠数儿、双打烈咬陆鲨地震误伤队友强制绑定闪光钢铠鸦提示等）。
- **我的国家队档案库（Tab 3）**：
  - 完整预置现役 **23 只 Lv.100 国家队主力** ＋ **3 只待启用候补模板**（波荡水 / 盖欧卡 / 唱反调星晶君主蛇）。
  - 支持本地 `localStorage` 自动保存，并提供微信内置浏览器友好的**「一键复制/粘贴 JSON 文本备份 ＋ 文件导入导出」**双保险。

---

## 🛠️ 本地开发与验证命令

```bash
# 1. 安装依赖
npm install

# 2. 运行 Vitest 核心规则引擎单元测试
npm test

# 3. 启动本地开发预览
npm run dev

# 4. 生产环境打包（生成纯静态 dist/ 目录）
npm run build
```

---

## 🚀 3 分钟免费部署拿 HTTPS 链接（存入微信收藏）

本项目已配置 `base: './'` 相对路径构建与自动部署脚本，任选以下**方案 A** 或 **方案 B** 即可免费获得永久 HTTPS 链接（国内微信内置浏览器推荐 **方案 A Cloudflare Pages**，访问速度更快）：

### 方案 A：Cloudflare Pages 免配置拖拽部署（最快 · 强烈推荐国内微信直连）

无需命令行或 Git 仓库，**2 分钟直接拿链接**：

1. 在本地项目根目录运行 `npm run build`，确认生成了 `dist` 文件夹。
2. 注册/登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → 左侧菜单点击 **Workers 和 Pages (Workers & Pages)**。
3. 点击 **创建 (Create)** → 切换到 **Pages** 标签页 → 选择 **上传资产 (Upload assets / Direct Upload)**。
4. 输入项目名称（例如 `pokemon-violet-helper`），点击创建项目。
5. 将本地生成的 **`dist` 文件夹** 直接拖入上传框，点击 **部署站点 (Deploy site)**。
6. 10 秒后即可获得形如 `https://pokemon-violet-helper.pages.dev` 的免费 HTTPS 链接！
   > *（可选自动更新：也可以在步骤 3 选择「连接到 Git」，关联 GitHub 仓库，构建命令填 `npm run build`，构建输出目录填 `dist`。）*

---

### 方案 B：GitHub Pages 全自动部署（内置 GitHub Actions）

本项目已内置 `.github/workflows/deploy.yml` 自动测试与发布流水线：

1. 登录 GitHub 确认仓库 [Xuyingz99/pokemon-violet-team](https://github.com/Xuyingz99/pokemon-violet-team) 已创建并设为 Public。
2. 在项目目录执行以下命令推送代码：
   ```bash
   git init
   git add .
   git commit -m "feat: init pokemon violet raid & npc assistant"
   git branch -M main
   git remote add origin https://github.com/Xuyingz99/pokemon-violet-team.git
   git push -u origin main
   ```
3. 打开 GitHub 仓库页面 → 点击顶部 **Settings** → 左侧菜单点击 **Pages**。
4. 在 **Build and deployment -> Source** 下拉框中，将默认的 `Deploy from a branch` 改为 **`GitHub Actions`**。
5. 等待约 1 分钟（可在顶部 **Actions** 标签页查看绿色勾号），页面顶部即会显示你的专属 HTTPS 地址：
   `https://xuyingz99.github.io/pokemon-violet-team/`

---

## 📱 微信收藏秒开技巧

1. 复制上面拿到的 `https://...` 链接，发送到微信**「文件传输助手」**。
2. 在微信内点击打开链接 → 点击右上角 **`···`** → 选择 **「收藏」**（也可同时选择「浮窗」或「添加到桌面」）。
3. 打 Switch 刷坑时，打开微信 **「我 → 收藏」** 一键秒进；若在「我的国家队」修改了配招，建议点一次**「备份/导入 → 一键复制 JSON」**粘贴进微信收藏笔记，清理微信缓存也不怕丢失！
