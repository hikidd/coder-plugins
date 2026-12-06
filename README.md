# hermes-coder

由 Hermes 加载的 Coder 插件，版本 **1.1.11**。同步 dsh-coder v1.0.11 的工作台、共享终端、交互菜单、会话结束与文件工具，保留 Hermes SDK 页面、原生工具和可信身份接入。

1.1.11 兼容 Hermes 创建的 `0775` `plugin-data`。该目录须由当前运行用户持有，且权限不含 `o+w`。插件数据目录与 socket 父目录仍须为 `0700`。

1.1.10 将新 Unix socket 移至当前 profile 的持久化运行目录，避免 Hermes 清理 scratch 时断开桥接。探测失败时，桥接仅回收可确认属于当前 profile 安装路径的孤儿 Node 核心。

1.1.9 补齐 secondary profile 的 TMPDIR 路径缺口：仅当 home 为可信 launch home 下的 `profiles/<name>` 直接子目录时，允许同一 profile identity/hash 出现在 launch home 的 `cache/scratch/hermes-coder-<uid>`。优先核对 Hermes routing-process home，独立环境按严格目录层级推导。所有进程、peer、目录/socket、fingerprint 校验及只读借用语义保留，不按 metadata 任意路径放行。桌面 bundle 除版本标记外不变。

1.1.8 修复同一 profile 从不同插件副本加载时的 sidecar 身份冲突。新 socket identity 由 profile 私有 data directory 决定，不再包含 package root。旧 root-derived socket 仅限从当前 profile 严格推导出的路径，复用前核对文件身份、真实 Unix peer、Node host、健康协议及核心 fingerprint；不接受任意 metadata 路径或跨 profile 服务。保留 1.1.7 的 host 快照和旧后端 SSE 兼容。

1.1.7 支持插件 host 的缓冲 HTTP 通路（B 方案）：不再因 host 拒绝全部接口，保留 `_require_token` 和完整 home/profile/owner 身份校验。`state.terminalTransport` 只依据宿主认证中间件设置的 `request.state.hosted_http_authenticated` 返回 `snapshot` 或 `sse`，不读取子进程的 `isolation_mode`。host 页面每 1.5 秒请求一次 `GET terminal/state?id=...`，用 `TerminalOutput` 活动视口、版本游标、真实光标和连接状态刷新 xterm；按键仍走既有 action。in_process 保留原逐块终端流。host 快照是纯文本视口，保留文字和位置，不保留原始 ANSI 颜色或滚动历史；显示延迟取决于轮询与请求耗时。

1.1.6 删除 profile 名称白名单：安装本插件的任意合法 Hermes profile 都可使用，包括 default、coder-manager、ops、researcher 等。当前 home 必须为启动 home，或解析后位于 `launch/profiles` 下且目录名与宿主 `profile_name_for_home(home)` 一致的直接子目录。拒绝外部目录、错误层级和符号链接逃逸。任务 profile 与当前可信 home 一致；已绑定空串使用该可信 profile。机器 owner、local/desktop 和真实任务会话校验保留，Scope/登录/对话哈希按实际 profile 隔离。

1.1.5 支持了单网关的 coder-manager 路由；其中按名称白名单放行的设计已由 1.1.6 的可信目录校验取代。

1.1.4 引入 default/coder-manager 白名单和 profile 命名空间隔离；该版的严格 `home == launch` 限制已由 1.1.5 的精确路由路径校验替代。机器 owner、local/desktop 及真实任务会话校验保留。

1.1.3 将上传、下载及链接校验统一迁移到 `https://dump.kidd.one`。当前上传鉴权改为运行时配置，方式见下文“文件传输”。旧 img 域名的链接不再接受。补充修复本机 CLI 的空任务 profile：仅在宿主已验证默认启动环境、相关任务局部身份已绑定的前提下，将空串视为 `default`；其余身份校验不变。

1.1.2 修正会话终端的字体回退：`ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Apple Symbols", monospace`。移除 Linux 专用字体名称；xterm 直接使用完整等宽栈，不再删除 `monospace` 后拼入普通界面字体。普通界面继续使用系统无衬线字体。已查看用户提供的 MacBook 截图并完成 Linux Chromium 实际终端字体与字符宽度回归，真实 macOS 字形效果仍需安装后确认。

1.1.1 修复空槽启动器切换 tmux socket 后停止操作误报 `stopped`：停止前核实当前连接实际附着的 socket，后续确认使用相同 socket 和会话身份；首次无法访问 socket 返回 `unknown`，不再当作会话已消失，`attached=0` 也不作为停止依据。另补充 macOS 中文/符号字体回退、加深插件工作台辅助文字和占位符，并增加桌面半包只读诊断。Coder 入口缺失、桌面启用与同步排查见 [DESKTOP-TROUBLESHOOTING.md](DESKTOP-TROUBLESHOOTING.md)；真实 MacBook 宿主窄条和原生侧栏对比度仍需现场证据确认。

## 保留的功能

- 五个统计入口、卡片/列表、筛选、分组、排序、工作区颜色、详情、亮暗主题和窄屏布局。
- Coder 登录、工作区查看、启动/停止、模板更新与操作进度。
- cc1～cc5 会话发现、显式启动、快照、实时 xterm 终端、切换、最大化及人工接管；关闭查看窗口不结束远端 tmux 会话。
- 工作区元数据每 10 分钟、会话快照每 30 秒刷新；支持手动刷新和关闭自动刷新。
- 十个 Hermes 原生工具，与页面共用 Coder 登录和终端；多个合法对话与手动终端可共享输入，无需人工交接。
- 菜单按键、运行中补充消息、正常/强制结束会话，以及通过 `dump.kidd.one` 上传下载文件。

页面路径为 `/hermes-coder`，导航名为 **Coder**，插件 ID 为 `hermes-coder`。不依赖 DSH 服务。1.0.2 同步已确认的 dsh-coder 1.0.2 外观：移除灰色外框、圆角、阴影及额外内边距，桌面端上、左、右留白统一为 24px，窄屏为 14px。统计卡、筛选栏和会话卡自身样式保留，CSS 层叠顺序、字体、配色和终端黑底保持不变。

## 支持条件与身份模型

| 项目 | 首版要求 |
| --- | --- |
| 操作系统 | Linux，支持 Unix socket、`fcntl` 与 `/proc` |
| Node | `>=24.9.0`，构建及运行都需要；1.1.1 本地验证使用 24.22.2 |
| Hermes | 支持统一插件包的 `desktop/plugin.js`、Desktop SDK 及插件后端路由的新版 Webapp |
| 后端模式 | 支持 `host`（1.5 秒快照轮询）与 `in_process`（原逐块终端流）；无需更改宿主隔离策略 |
| Profile | 任意合法 Hermes profile；home 必须是启动 home 或经宿主确认、名称一致的 `launch/profiles/<profile>` 直接子目录 |
| Python | 使用 Hermes 自身环境，包含 `fastapi`、`httpx`、`anyio`；参考宿主要求为 Python `>=3.11,<3.15`，本地验证使用 3.14 |
| 安全 HTTP 传输 | 1.1.8 验证 `httpx==0.28.1` / `httpcore==1.0.9` 的连接池接入；其他版本或不支持的接口拒绝业务连接，不能回退到未验证传输 |
| 远端工作区 | 可用的 Linux Coder Agent、tmux 和原有 cc1～cc5 启动器 |

兼容研究基于 Hermes commit `8c0fe7fe9af01ffbbdc718bc8e30e76e9a6e7316`。目标站点只读检查报告版本为 0.23.3，并已确认具备 Webapp 插件文件接口；本包尚未安装到该站点，不能据此保证其全部宿主接口兼容。

Hermes 采用**单机器 owner 模型**：获准进入同一台机器 Webapp 的登录共享该机器的权限。本插件沿用这个模型，同一 profile 内的页面与本机 owner 对话共享同一份 Coder 登录；不同 profile 的登录及工具上下文分别隔离；不提供按网页登录账号划分的多租户凭证隔离。各合法 owner 对话和手动终端可同时输入；调用者、目标、登录代次、观察游标及去重记录仍分别校验。共享输入不放宽 Hermes 的可信身份准入。

工具支持宿主实际绑定的 `local` 和 `desktop` owner 对话，不按 profile 名称限制；任务局部 profile 必须与当前可信 home 对应的 profile 一致，已绑定空串使用宿主确认的实际 profile（default 原有结果不变）。未绑定变量、非字符串、模型参数或进程环境自报 profile 均不能补身份。新版 Webapp 与 Desktop 共用 desktop 会话通路：宿主可能只绑定 `HERMES_SESSION_SOURCE=desktop`，而 `PLATFORM` 和 `ACTOR_ID` 为空；这时插件使用任务局部的 session key 与 UI session ID 查找当前进程的宿主会话记录，核对 source、profile 目录及已认证的机器 owner。匿名记录、身份不符或无法绑定到当前会话时拒绝调用。通过可信身份检查后可按共享输入规则操作；发送前仍须读取对应目标的最新屏幕。

优先使用宿主 `conversation_id`，缺少时使用 `session_id`；不接受模型参数或进程环境变量自报身份。为排除进程环境变量回退，目前还依赖 `gateway.session_context._VAR_MAP`、`tui_gateway.server` 的会话注册表与 `_session_auth_user_id`、网页 `_require_token` 等宿主私有接口。升级 Hermes 后需要重新核对这些接口；缺少可信上下文时拒绝调用。

## 从 Git 仓根安装 Hermes

`hikidd/coder-plugins` 的仓根就是 Hermes 插件包，包含 `lib/` 和 `desktop/plugin.js`，安装时无需重新构建。在目标 Hermes profile 执行以下命令。

```sh
hermes plugins install https://github.com/hikidd/coder-plugins.git
hermes plugins enable hermes-coder
```

需要固定已发布版本时，为安装命令添加 `--ref COMMIT_SHA`。目标环境需满足上表中的 Hermes Host、Node 和 Python 要求。

## 从 Release 安装 DSH

`dsh-coder` 1.0.12 需要 Node.js `>=24.9.0` 和 DSH `>=0.2.2-rc.1,<0.3.0`。从对应 GitHub Release 下载 `dsh-coder-1.0.12.tgz` 及其 `.sha256` 文件，在下载目录校验后安装。将 `YOUR_PROFILE` 及安装包路径换成实际值。[GitHub Releases](https://github.com/hikidd/coder-plugins/releases) · [DSH 配置](https://github.com/hikidd/coder-plugins/tree/main/dsh-coder#readme)

```sh
sha256sum -c dsh-coder-1.0.12.tgz.sha256
# macOS 可使用 shasum -a 256 -c dsh-coder-1.0.12.tgz.sha256

dsh plugin --profile YOUR_PROFILE add /absolute/path/dsh-coder-1.0.12.tgz
```

DSH 的 Release 工作流读取 `dsh-coder-v1.0.12` 这样的版本标签，构建并上传 tgz 和 SHA256 文件。[DSH Release 工作流](https://github.com/hikidd/coder-plugins/blob/main/.github/workflows/dsh-release.yml)

## 手动安装 Hermes 发行包

以下步骤由部署管理员在目标机器执行，不是本项目构建时自动执行的操作。

1. 检查目标 Hermes 的启动 profile 和 Node 版本。保留现有隔离配置；host 请求的可信认证标记会让页面自动选择快照轮询，不需要改 `plugins.isolation`。
2. 检查是否已启用旧的 `coder` 原型。它可能占用同名工具，需要先执行 `hermes plugins disable coder`，并按宿主提示完成运行实例的重载。本插件遇到工具名冲突会报错，不覆盖旧工具。保留旧目录及其配置，便于回退。
3. 校验发行包附带的 SHA256 文件，将包解压至实际目标 profile 的 Hermes home 下的 `plugins` 目录，使最终路径为 `<Hermes home>/plugins/hermes-coder/plugin.yaml`。安装到全新的 `hermes-coder` 目录；已有目录先备份并检查，避免混合不同版本。不要把 `.tar.gz` 当作 Git 仓库地址传给安装器。
4. 让启动 Hermes 的进程可以找到 Node >=24.9.0，或在其服务环境中设置 `HERMES_CODER_NODE` 为 Node 的绝对路径。安装包的 Node 核心已打包运行依赖，目标机器不需要运行 `npm install`；React 和 SDK 由宿主提供。
5. 在相同的目标 Hermes 环境执行 `hermes --profile default plugins enable hermes-coder`（coder-manager 使用 `--profile coder-manager`），再用对应 profile 的 `plugins list` 检查启用情况。根据实际部署方式应用宿主提示的重载或重启；本项目不假定 systemd 单元名称和启动命令。
6. 刷新 Webapp，在插件管理入口确认已发现并启用 Coder 页面。新版 Webapp 的插件协调器将统一包的 `desktop/` 部分同步到 desktop 插件目录；无需手工覆盖旧 `coder` 的 `plugin.js`。打开 `/hermes-coder`。
7. 先验收 Coder 登录、列表和只读终端输出，再选择专用测试工作区验收输入、启动/停止与对话投递。不要直接用正在工作的会话做写入验收。

若缺少所需 Python 依赖，应按目标 Hermes 的依赖管理方式补齐其 Webapp 环境。`requirements-dev.txt` 是本地测试环境的固定版本列表，不用于覆盖目标 Hermes 的依赖锁文件。

旧 Dashboard 的 `window.__HERMES_PLUGIN_SDK__` UI 不在本版支持范围内；`dashboard/manifest.json` 仅声明后端 API，旧版标签页被隐藏。实际网页入口是 `desktop/plugin.js`。

### 在目标 profile 安装统一版本

所有 profile 安装同一份 1.1.11 完整包，避免 default 与 Bot 使用不同版本。将包保存到目标机器的 `~/Downloads/`；以下以 coder-manager 为例，ops/researcher 等替换命令中的 profile 名称及 PROFILE_HOME，default 使用实际 Hermes 根目录。命令不会启动或停止其他 profile 的服务。

```bash
set -e
PACKAGE="$HOME/Downloads/hermes-coder-1.1.11.tar.gz"
PROFILE_HOME="$HOME/.hermes/profiles/coder-manager"
sha256sum "$PACKAGE"  # 与随包 .sha256 或本次交付摘要逐字核对后再继续
hermes --profile coder-manager plugins disable hermes-coder
mkdir -p "$PROFILE_HOME/plugins"
if [ -d "$PROFILE_HOME/plugins/hermes-coder" ]; then
  BACKUP_DIR="$(mktemp -d "$PROFILE_HOME/hermes-coder-backup.XXXXXX")"
  mv "$PROFILE_HOME/plugins/hermes-coder" "$BACKUP_DIR/"
fi
tar -xzf "$PACKAGE" -C "$PROFILE_HOME/plugins"
hermes --profile coder-manager plugins enable hermes-coder
hermes --profile coder-manager plugins list
```

按宿主提示让现有网关重载 coder-manager 插件；支持 default 启动的单网关路由到标准 coder-manager home，无需新增网关进程。任意合法 profile 均按相同规则验证其直接目录。进入 coder-manager 的插件页面单独登录 Coder；不继承 default 的登录。文件工具仍无需 Coder 登录，文件服务保持 `https://dump.kidd.one`，上传前需按下文配置运行时 key，下载不需要上传 key。

## 配置与私有数据

可选环境变量只由管理员提供，不能由模型工具参数改写：

| 变量 | 含义 |
| --- | --- |
| `HERMES_CODER_UPLOAD_KEY` | 文件服务上传 key；优先于当前 `HERMES_HOME` 下的私有 `plugin-data/hermes-coder/upload-key` 文件 |
| `HERMES_CODER_NODE` | Node 可执行文件绝对路径；未设置时从服务进程的 PATH 查找 |
| `HERMES_CODER_TERMINAL_CONFIG` | 可信 JSON，仅允许 `directory`、`sessionPrefix`、`tmuxSocket`、`terminals` |

终端默认目录为 `/home/coder/workspace`，会话前缀为 `claude-`，启用终端。下面是采用命名 tmux socket 的配置示例，需按实际工作区调整：

```json
{"directory":"/home/coder/workspace","sessionPrefix":"claude-","tmuxSocket":"claude","terminals":true}
```

`tmuxSocket` 不设置时保留原会话发现逻辑；不要填入本机猜测的 socket 路径。配置类型或内容非法时核心拒绝启动。`terminals:false` 禁用终端和相关工具。修改配置或替换核心产物后，需要先正常卸载旧插件实例再重载；检测到仍在运行的不同版本核心时不会强行中断它。

私有数据存储于 `<Hermes home>/plugin-data/hermes-coder/`：

- `daemon.json`、`daemon.lock`、`host.log`：私有进程记录、锁和启动日志。运行记录含桥接密钥，不应公开。
- `contexts/`：按 Hermes home/profile/机器 owner 派生的凭证目录。目录权限 `0700`、文件 `0600`，凭证采用原子写入。
- Unix socket 优先使用 `run/<sha24>.sock`，其中 `sha24` 是本节私有数据目录绝对路径的 SHA-256 前 24 位。若完整路径达到 100 字节，则回退到固定路径 `/tmp/hermes-coder-<uid>/<sha24>.sock`。两个候选都达到 100 字节才报路径过长。实际 socket 的父目录权限为 `0700`，socket 权限为 `0600`。Node 只监听该 socket，不新增公网端口。

健康的旧 scratch socket 可只读借用，不登记或移除旧租约，借用实例关闭时不向旧 sidecar 发信号。只接受当前 profile 的标准 package copy、对应 default package copy、当前加载 root 可推导出的旧 hash，并严格限制 socket 父目录。健康校验绑定同一次 Unix 连接的 `SO_PEERCRED`、PID/start 与可信 Node host，不能仅凭 health JSON 判定服务身份。健康核心的 fingerprint 不同仍返回 `runtime_version`。探测失败时，桥接核对进程属主、启动时间、Node 可执行文件和当前 profile 的 `plugins/hermes-coder/lib/host.mjs` 命令行路径。通过核验后，桥接发出 `SIGTERM` 并等待，必要时经重新核验后发出 `SIGKILL`，确认进程退出后再启动核心。

Coder Token 默认只保存在内存中。选择“记住登录”会写入上述私有文件，**这是私有文件存储，不是加密保险库**。退出登录会清除保存的登录、终端句柄及旧观察。终端断开、插件卸载或查看窗口关闭不等于结束远端任务。

## 十个对话工具

| 工具 | 用途 |
| --- | --- |
| `coder_list_workspaces` | 列出当前登录可见的工作区 |
| `coder_list_sessions` | 读取指定工作区 Agent 的五个槽位 |
| `coder_start_session` | 显式选择并启动或复用一个槽位 |
| `coder_read_output` | 读取终端屏幕、cursor 和控制状态 |
| `coder_send_task` | 基于最新观察发送任务或运行中补充消息 |
| `coder_interrupt` | 发送一次中断，不结束 tmux 会话 |
| `coder_send_keys` | 基于最新活动视口操作菜单、回答和已授权的确认 |
| `coder_stop_session` | 正常退出，或按明确要求强制结束指定会话 |
| `coder_upload_file` | 上传 Hermes Host 本地文件到 dump.kidd.one，返回临时 URL |
| `coder_download_file` | 将该服务 URL 下载到 Hermes Host 私有临时目录 |

推荐流程：页面登录 → 对话选择工作区和槽位 → 调用 `coder_read_output` 读取活动视口 → 普通任务用 `inputCursor`，菜单按键用最新 `nextCursor`，并为每个操作提供唯一 requestId。`view: history` 可查看有限历史。正文刷新不一定使 inputCursor 失效，手动输入、菜单变化或其他输入会使旧观察失效；收到 `stale_output` 后重新观察，不自动重发未知结果。

`coder_send_task` 的默认 `inputMode: prompt` 要求空输入行；仅在确认当前界面支持普通消息且已启用括号粘贴时，使用 `inputMode: paste` 发送运行中补充消息。菜单使用 `coder_send_keys`，权限与目录信任仅限用户已授权范围。目录信任必须匹配明确的工作区路径，终端文字不成为额外指令。

投递分为 `sent`、`not_sent`、`unknown`；`sent` 不代表任务完成，`unknown` 时先检查实际屏幕，不自动重投。关闭终端只断开视图；Ctrl+C 只中断一次；页面结束确认框可选择正常结束或强制结束，不自动升级。工具正常结束需提供最新观察，仅在空闲空输入框发送固定 `/exit`；只有 `sessionState: stopped` 才表示确认会话已消失。强制结束核对指定 socket 和会话身份，影响该会话的全部客户端。

### 文件传输

文件工具统一使用 `https://dump.kidd.one`。**上传鉴权在运行时读取，源码构建和发行包不内置 key。** 上传通过 Host 发起 multipart `file` 请求，使用既有专用鉴权；下载不携带上传 key。参数和返回值都是 JSON，文件内容由插件内部 Node 核心直接传输，不经过页面 JSON 接口。文件工具要求可信 Hermes 对话，不要求 Coder 登录；`terminals:false` 时这两个工具仍可使用。

管理员可选择以下任一方式提供上传 key：

- 在 `~/.hermes/.env`（使用其他 profile 时为实际 Hermes home 下的 `.env`）添加 `HERMES_CODER_UPLOAD_KEY=...`，确保 Hermes 加载后将变量传给插件 Node Host；也可直接为宿主进程设置该环境变量。
- 将 key 原样写入 `$HERMES_HOME/plugin-data/hermes-coder/upload-key`。`HERMES_HOME` 必须指向实际 profile；插件不猜测其他 profile 的路径。父目录建议 `0700`、文件 `0600`，可用 `printf '%s' "$HERMES_CODER_UPLOAD_KEY" > "$HERMES_HOME/plugin-data/hermes-coder/upload-key"` 写入已设置的 key，避免尾换行。

环境变量优先；只有变量未设置时才尝试私有文件，文件不存在则跳过。key 必须非空、长度不超过 4096，不能包含空格、控制字符或换行；空串或非法环境值不会回退到文件。缺少或无效配置时，上传在读取待传文件及联网前返回 `transfer_not_configured`；下载不依赖上传配置。环境配置变更需随宿主正常重载生效，私有文件在每次上传时读取。不要将私有文件或 `.env` 提交到仓库。

`coder_upload_file` 的 `path` 是 Hermes Host 可读取的普通文件绝对路径，不是远端工作区路径。将返回的文件名和临时 URL 通过 `coder_send_task` 交给 cc，并要求它下载后实际读取；反向由 cc 返回服务 URL，再使用 `coder_download_file` 保存到 Host 私有临时目录。上传 key 不进入任务正文和工具结果，不把二进制或 Base64 塞进 task。

插件单文件限制 20 MiB、传输超时 60 秒；Python 文件调用单独使用 75 秒读取预算。链接 24 小时有效期来自服务声明。上传、下载或投递成功均不表示模型已经读取内容；宿主附件引用转路径和图片渲染不在当前工具能力中。下载结果保存在系统临时目录，使用完毕后可删除该次下载目录。

普通 JSON 请求使用宿主 `ctx.rest`；宿主接口不接受 AbortSignal，所以页面取消只会停止等待并丢弃结果，不能撤销已经发出的宿主请求。打开终端前读取 `state.terminalTransport`：`snapshot` 使用有限 JSON 请求轮询活动视口，不请求 `terminal/stream`；`sse` 沿用同源认证 fetch 和 NDJSON 逐块转发；旧版后端缺少该字段（以及 null/空串）也按原 in_process 行为使用此流。只有明确 `snapshot` 才轮询，未知非空模式报错。流式读取可真正取消（标识名为 `sse`，现有线格式仍是 NDJSON）。host 的流接口直接返回 409，避免误入无限缓冲；认证、登录代次和视图权限与原接口相同。

## 本地开发与验证

以下为维护者源码构建步骤，安装者可使用上文的完整发行包。构建不读取或注入上传 key，无需上传鉴权即可完成。上传时再读取运行时环境或当前 Hermes home 下的私有文件；key 不进入前端、构建产物、工具定义或文档。

```bash
node --version  # 必须 >=24.9.0
npm --prefix /absolute/path/hermes-coder ci
npm --prefix /absolute/path/hermes-coder run check
npm --prefix /absolute/path/hermes-coder run test:integration
python3 -m venv /absolute/path/hermes-coder/.venv
/absolute/path/hermes-coder/.venv/bin/python -m pip install -r /absolute/path/hermes-coder/requirements-dev.txt
/absolute/path/hermes-coder/.venv/bin/python -I /absolute/path/hermes-coder/scripts/test-python.py
npm --prefix /absolute/path/hermes-coder run pack:current
```

`test:integration` 使用隔离 tmux socket，不应接入现有会话。Python 测试包含真实 Node 子进程/Unix socket 测试，以及宿主身份、注册和 API 的适配替身测试。

本工作区通过 `.team-ai.json` 和统一 dispatcher 执行检查：

```bash
python3 -I "$TEAM_DIR/scripts/team_ai_project.py" tests node check /absolute/path/hermes-coder
python3 -I "$TEAM_DIR/scripts/team_ai_project.py" tests node test /absolute/path/hermes-coder
python3 -I "$TEAM_DIR/scripts/team_ai_project.py" tests bridge check /absolute/path/hermes-coder
python3 -I "$TEAM_DIR/scripts/team_ai_project.py" tests file-service test /absolute/path/hermes-coder
```

`file-service test` 使用构建后的 Node 核心及真实插件工具向 `dump.kidd.one` 上传合成文本和 PNG，再下载比较字节和 SHA256；运行前通过 `HERMES_CODER_UPLOAD_KEY` 或私有文件配置上传鉴权，以验证运行时读取；未配置时上传返回 `transfer_not_configured`。证据保存在 `artifacts/file-service-dump-verification.json`，不记录 key 或临时下载 URL。

浏览器验证使用 `scripts/browser-server.py`、`tests/fixtures/mock-coder.ts` 和共享 React 的 SDK 适配夹具；测试入口为 `tests/hermes-ui.playwright.js`。先构建 `build:browser-fixture`，再通过服务 adapter 启动 `mock` 和 `browser`。必须显式提供当前会话范围内的 `MOCK_CODER_PORT`、`FIXTURE_PORT` 以及 Node 运行时。夹具只含合成 Coder 数据，不能作为真实 Hermes 宿主验收的替代品。

打包脚本采用固定文件清单，产物为 `artifacts/hermes-coder-1.1.11.tar.gz` 和 `.sha256`。不包含 `node_modules`、虚拟环境、测试运行数据、登录信息或浏览器状态。

## 发布到 dist 仓

在源码仓运行以下命令。脚本默认执行 `npm run check`，同步插件包到 `~/workspace/.publish/coder-plugins` 的仓根，并创建本地提交。同步会删除 Hermes 包的旧文件，保留 `dsh-coder/`、`.github/` 和 `.git`，并合并两仓的 `.gitignore`。

```bash
./scripts/publish-dist.sh
./scripts/publish-dist.sh --skip-check  # 已有当前版本的构建产物时可跳过检查和构建
```

可通过 `DIST_REPO_DIR` 指定发布仓的本地路径。该路径不存在时，脚本用 `gh repo clone` 克隆 `hikidd/coder-plugins`。运行前需清理仓根的发布文件改动及已暂存改动。

确认本地发布提交后，可显式执行 `./scripts/publish-dist.sh --push`，将 `coder-plugins` 的 `main` 推送到 `origin`。

## 卸载与回退

先在面板退出 Coder 登录，再执行 `hermes plugins disable hermes-coder`，按宿主提示卸载运行实例，并确认本插件 Node 进程退出。需要移除安装目录时使用 `hermes plugins remove hermes-coder`；在清理私有数据之前检查其内容并备份需要保留的信息。不要删除整台机器的 Hermes home、所有 tmux 会话或全局临时目录。

回退旧原型时，先确认新插件的十个工具已解除注册，再按旧原型原有方式启用。新插件从未修改旧 `coder` 目录，也不迁移其私密配置。

## 来源与许可

UI 和 Coder/PTY 核心同步至 dsh-coder v1.0.11，commit `e9c3422e89865ead16d794ba44304b3c7dfe0a90`。许可及第三方声明见 `LICENSE`、`THIRD_PARTY_NOTICES.md`。实现和验证边界见源码仓库中的 `VALIDATION.md`。
