# Hermes 桌面入口与 MacBook 显示排查

本说明随 hermes-coder 1.1.9 修复包提供。当前文件服务为 `https://dump.kidd.one`；下方 1.1.2 的截图来源保留为历史记录。桌面界面在 MacBook 显示，插件后端仍遵循 README 中已声明的运行条件；不能把本次 Linux 浏览器夹具验证当作真实 macOS/Electron 验收。

## 1.1.9 secondary profile 与 launch TMPDIR

当 profile host 的 TMPDIR 在 profile cache/scratch，而同一 profile 的既有 sidecar 使用 launch cache/scratch 时，1.1.8 会在路径候选检查处拒绝。1.1.9 仅为严格的 `launch/profiles/<name>` 增加可信 launch scratch 根，并使用实际选中父目录做相同的属主、类型和权限校验。稳定 identity 和 legacy package hash 不改；不同 profile、无关目录、符号链接父目录仍拒绝。

本轮开发环境中，用户指定的三份历史备份、Hermes 安装目录和目标 gateway/sidecar PID 均不可见，无法执行安装前备份、安装或定向 reload。未修改 enabled 决策、provider 或 gateway 配置；生产 API、native tools 与 health 均未实测。不得将隔离回归通过当成部署通过。

## 1.1.8 同 profile 多副本的 sidecar 身份

旧版本的 metadata 由 profile 共用，socket hash 却包含 package root，因此从 default package 和 profile package 加载会出现 `runtime_conflict`。1.1.8 改为由 profile 私有 data directory 决定新 socket identity；旧路径只在严格推导的候选集内、真实 Unix peer/Node host、文件身份、健康协议和 fingerprint 均匹配时兼容复用。跨 profile 路径、任意 metadata socket、伪造健康 JSON 及文件/符号链接替换仍会被拒绝。自 1.1.12 起，记录进程已退出且文件身份匹配的 socket 在实际连接返回 `ECONNREFUSED` 后可自动回收。

本次没有连接、重启或修改用户指定的已有 sidecar。当前开发环境看不到目标 PID 和 socket，运行兼容性由真实临时 Node sidecar 的隔离回归验证，不能据此声称目标运行实例已复用。无需为本次源码构建执行部署或 reload。

## 1.1.7 host 终端快照与 reload

host 模式下 `/api/plugins/hermes-coder/state` 应返回 `terminalTransport: "snapshot"`，终端页面每 1.5 秒读取 `terminal/state?id=...`，不应请求 `terminal/stream`。in_process 返回 `"sse"`，继续原 NDJSON 终端流。桌面 bundle 可与旧版后端共用：`terminalTransport` 缺失、null 或空串时回退到原 SSE/NDJSON 通路；仅明确 `"snapshot"` 才轮询，未知非空模式仍报错。标识来自宿主的 `hosted_http_authenticated` 认证状态；不要依据 host 子进程报告的 `isolation_mode` 判断通路，也无需切换宿主隔离策略。

升级时完整替换目标 profile 的插件包，按宿主提供的方式卸载旧插件实例并 reload，随后刷新页面；只替换 Python 或只刷新浏览器不能更新已加载的后端/Node 核心。核对下文统一包与 desktop 副本的版本、哈希，避免旧页面继续请求流接口。已有核心版本不一致会返回 `runtime_version`，应由部署管理员安排旧实例退出后再 reload，不强杀已有会话。

快照模式显示活动视口纯文本及光标，不包含原 ANSI 配色和终端滚动历史。其认证、home/profile/owner、只读视图及按键 action 校验保持不变。本次源码交付不修改 oracle-a 安装副本，也不执行任何部署或进程重启。

## 1.1.2 字体修复与截图确认

已从用户指定的 img.kidd.one 链接获取并查看截图，与工作区 `artifacts/macbook-sidebar-20261125.png` 的 SHA256 一致。截图裁切到了左侧导航与少量右侧内容，没有展示会话终端正文，无法由此判断终端实际使用的字体。

源码检查发现原等宽字体栈缺少 Menlo/Monaco，含 Linux 的 Liberation Mono；xterm 初始化还删除了 `monospace` 并拼入界面字体。1.1.2 将完整终端字体栈改为：

```css
ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas,
"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Apple Symbols", monospace
```

xterm 直接使用该栈，保留最终通用等宽回退；普通界面继续使用系统无衬线字体。安装者无需安装额外 Linux 字体。浏览器回归已检查真实 xterm 行容器的字体栈及 ASCII 等宽测量，但 Linux Chromium 测量不能证明 MacBook 上具体选中了哪款字体。升级应替换完整插件包并按 Hermes 要求重载，随后核对桌面副本哈希，避免旧 desktop half 仍在生效。

## 先确认画面属于哪里

“新建会话、技能与工具、消息平台、产物、定时任务、看板、搜索会话”以及 `⌃ ⌘ N` 属于 Hermes 宿主侧边栏。它们可见，不代表 Coder 插件已经加载。插件页面应有“Coder / 工作指挥台”、Coder 登录表单或会话卡片，路由为 `/hermes-coder`。

中文和符号没有缺字方框时，不能仅凭低对比度或内容裁切认定字体缺失。宿主侧边栏的搜索占位符和快捷键按钮不属于本插件的样式作用域，插件不应通过全局 CSS 覆盖它们。

## 核对后端和桌面两层启用

1. 在实际运行 Hermes 的对应 profile 环境用 `hermes --profile default plugins list`（coder-manager 改用 `--profile coder-manager`） 确认后端 `hermes-coder` 已启用，按宿主要求重载。
2. 在实际 Hermes 窗口的插件管理界面检查 Coder 的桌面界面部分已启用。统一包的 desktop half 有独立的前端启用决策；后端 enable 不等于桌面入口自动显示。
3. 若选择过禁用，应通过插件管理界面重新启用。不要清空所有插件决策，也不要让插件自行覆盖用户的选择。

已核对参考 Hermes 源码：`8c0fe7fe9af01ffbbdc718bc8e30e76e9a6e7316`。前端 localStorage 的 `hermes.desktop.pluginDecisions.v2` 是插件 ID 到 boolean 的映射；统一半包默认受宿主的关闭开关约束，单改插件 `defaultEnabled` 不能绕过。

如果该版本提供开发者工具，可在**出现问题的同一个 Hermes 窗口**只读检查：

```js
(() => {
  const raw = localStorage.getItem('hermes.desktop.pluginDecisions.v2');
  try {
    const value = raw === null ? null : JSON.parse(raw);
    return { path: location.pathname, coderDecision: value?.['hermes-coder'] ?? null };
  } catch {
    return { path: location.pathname, decisionDataInvalid: true };
  }
})()
```

`false` 表示显式禁用；`true` 表示允许，但仍需检查模块是否加载成功。`null` 表示该 key 下没有决定，旧版迁移或宿主默认规则仍可能影响启用；不能单凭 null 判定已启用。只分享这段输出，不导出完整 localStorage、Cookie 或身份信息。

## 核对桌面半包是否同步

统一包和桌面副本应分别存在：

```text
<实际 Hermes home>/plugins/hermes-coder/desktop/plugin.js
<实际 desktop-plugins 根>/hermes-coder/plugin.js
<实际 desktop-plugins 根>/hermes-coder/.hermes-package.json
```

默认位置通常是 `~/.hermes` 下对应目录，但应以运行中的实例及其实际插件根为准，尤其是不同机器、profile 或远程后端。

在安装包目录执行随包的只读诊断（使用可用的 Python 3）：

```bash
python3 -I /插件完整路径/hermes-coder/scripts/diagnose-desktop.py \
  --hermes-home /实际的Hermes主目录
```

桌面目录不同可增加 `--desktop-root /实际的desktop-plugins根目录`。脚本只读取入口和包标记的元数据、计算哈希，不加载 JavaScript、不读取登录凭证、不修改文件或启用状态。

重点查看：

- `sourceEntry.status`、`desktopEntry.status`：是否都有可读的入口。
- `entriesMatch`：源入口和桌面副本的 SHA256 是否一致。
- `marker.packageMatches`、`marker.sourceMatches`：`.hermes-package.json` 是否属于当前统一包。
- `warnings`：是否可能因旧副本、缺少标记或来源时间戳导致宿主跳过同步。

`.hermes-package.json` 由 Hermes 协调器写入，不由本插件伪造。参考宿主会保留部分没有标记的手工安装副本；非开发链接还可能按 `sourceMtimeMs` 跳过复制。因此仅覆盖后端目录并不能证明桌面已升级。优先通过宿主插件管理流程重载、核对同步和来源，保留旧目录供回退，不要盲删整个 desktop-plugins 目录。

## 窄条、裁切和低对比度仍存在时

先通过插件管理确认 Coder 已加载，再打开 `/hermes-coder`。插件的窄布局以实际可用容器宽度适配；仅缩小浏览器 viewport 不能替代侧边栏占宽后的剩余空间测试。

若问题只出现在 Hermes 原生侧边栏，而 Coder 页面未加载，需要排查宿主布局/主题或加载失败。请提供以下信息，便于继续定位：

1. 出现问题的完整截图，含选中导航项、右侧内容及窗口边界；遮住聊天、Token 和其他私有内容。
2. Hermes 版本、macOS 版本，使用原生 Desktop 还是浏览器 Webapp、窗口缩放比例，以及 Hermes 后端运行在本机 Mac 还是远端 Linux。
3. Coder 桌面部分的启用状态、上述只读决策输出、诊断脚本输出。
4. 开发者工具中首条与 `hermes-coder` / `plugin.js` 有关的加载错误；只提供脱敏错误，不提供完整网络记录或存储。

1.1.1 排查时尚未收到图片；1.1.2 已查看用户补充的截图。现有裁切范围仍不足以确认窄条布局或终端字符间距的现场根因；发行记录分别说明已修复的字体配置与仍待真实 MacBook 验收的部分。
