# dsh-deepseek-web

在 DSH 的侧边栏里直接用 **DeepSeek 网页版**：左侧面板列表多一行 DeepSeek，点一下，右侧栏就开出一个浏览器标签，停在 `chat.deepseek.com`。

> [English](./README.en.md)

```
┌──────────────┬───────────────────────────┬──────────────────┐
│ 会话列表      │ 当前对话 / 工作区           │  ▣ DeepSeek       │
│              │                           │  chat.deepseek.com│
│ ▸ DeepSeek ◂ │                           │                   │
└──────────────┴───────────────────────────┴──────────────────┘
```

## 为什么写它

DSH 的右侧栏本来就支持浏览器标签，但没有 DeepSeek 的入口——每次都要先点开一个空白标签、再敲地址。这个插件把那一步省掉：一个面板行，点了就在当前会话旁边开聊，主栏还会自动让回给对话，不用手动切。

## 安装

插件装在 DSH 的 **profile** 里（默认 `desktop`）。任选一种：

**1. 插件页面（推荐）**

桌面端 → 设置 → 插件 → 安装，填：

```
github:Tracy-Coding/dsh-deepseek-web
```

装完重启 DSH，或打开插件页面里的开关。

**2. 本仓库的脚本**

```bash
git clone https://github.com/Tracy-Coding/dsh-deepseek-web.git
cd dsh-deepseek-web
node install.mjs
```

`node install.mjs --dry-run` 先看它要做什么，`--profile <名字>` 装进别的 profile。

**3. 手动**

把本目录复制到 `<DSH_HOME>/profiles/desktop/node_modules/dsh-deepseek-web`，然后在 profile 的 `package.json` 里：

```jsonc
"dependencies": { "dsh-deepseek-web": "file:C:/path/to/dsh-deepseek-web" },
"dsh": { "profile": { "bundles": [ "…", "dsh-deepseek-web" ] } }   // 漏了这行不会加载
```

## 使用

1. 打开任意一个会话（右侧栏是会话的表面，没会话时它不存在）。
2. 左侧面板列表点 **DeepSeek**。
3. 右侧栏出现浏览器标签，加载 `chat.deepseek.com`；主栏退回对话本身。

浏览器里的登录状态由你自己的 DSH 窗口 cookie 决定，第一次可能要在标签里登录一次。

## 工作方式

整个插件是**纯浏览器侧**的：`lib/index.js` 只是一个空壳，作用是让这个包在 profile 的启动图里占一个位子（`cordis.patch.yml` 里那一行 `insert`）。真正的行为都在 `lib/client.js`，由 `package.json` 的 `dsh.client` 字段交给 `dsh-client-modules` 注入页面。

它往两个 slot 注册东西：

| slot | 注册内容 |
| --- | --- |
| `main` | 面板本体（`key: 'deepseek-web'`），点进来时先渲染一个标题 + 说明，然后尝试打开网页 |
| `sidebar.panellist` | 左侧面板列表里的那一行，画一个 svg 图标 |

点开时的顺序很关键：

```js
layout.selectPanel(null)                       // 先把主栏让回给对话
right.openTab('browser', { params: { url } })  // 再在右栏开标签
```

右侧栏刚挂到界面上时，它的 store 还没接管，任何导航命令都会抛错。所以插件先让出主栏，再**重试打开**：最多 24 次、每次间隔 60ms（约 1.4 秒）。如果全部失败，面板会带着失败原因回来，并给一个「重试」按钮，而不是留一个永远空白的标签页。

Web 版（浏览器打开 DSH）里，网页版可能因为 `X-Frame-Options` / 第三方 cookie 加载不出来，这种情况下面板会提示你直接用浏览器打开同一地址。

## 已知限制

- **必须先有一个会话**：右侧栏属于会话，没有会话时插件会显示「暂时打不开」并说明原因。
- **不注入 cookie**：标签页用的是同一个浏览器上下文，登录状态和你在 DSH 里别的网页标签共享，插件不碰凭证。
- **只开标签页**：关闭、切换、清除站点数据都交给 DSH 自带的浏览器标签管理。

## 目录

```
dsh-deepseek-web/
├── install.mjs           # 装进 profile 的小脚本（clone 后跑它）
├── lib/index.js          # 宿主侧空壳（让 bundle 有位子）
├── lib/client.js         # 面板 + 面板列表行 + 打开逻辑
├── cordis.patch.yml      # bundle 补丁
├── icon.svg              # 侧边栏行图标
├── test/smoke.mjs        # 离线冒烟测试
├── .github/workflows/test.yml
└── package.json
```

## 开发

```bash
npm test        # SMOKE OK —— 不需要 DSH，也不需要网络
npm run check   # node --check 两个入口文件
```

测试会伪造 `slots` / `locale` / `layout` / `sidebarRight` 四个服务和 React 的 hooks，把 `lib/client.js` 当作 DSH 那样加载一遍，然后走两条路径：有会话时点开（断言先 `selectPanel(null)`、再 `openTab('browser', …chat.deepseek.com…)`），没会话时点开（断言面板在约 1.4 秒后带着重试按钮回来）。

改完 `lib/client.js` 后重新跑一次 `node install.mjs`，刷新窗口（`Ctrl+R`）即可看到效果——`dsh.client.immediately: true` 让它在启动阶段就加载，不用等面板被点开。

## 许可

[MIT](./LICENSE)
