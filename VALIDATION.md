# hermes-coder 1.1.9 实现与验证记录

## 发布前差异合并（2026-12-02）

本地主分支停在 `a11c83a`，远端 `dev` 已发布 `bd9b9a6`，导致多数相同修改仍显示为未提交。本次核对后合并双方有效内容：保留本地的可信 routing-process home 核对与稳定/legacy basename 候选组合，恢复远端完整路径的符号链接拒绝、scratch 祖先检查及文件系统异常转换，同时保留远端 `LaunchScratchTests` 全组和本地新增用例。

发布快照检查：TypeScript、166 项 Node 单元测试、14 项隔离 tmux 集成、95 项 Python 回归、Python compileall 与生产构建通过；远端桥接文件原有 42 项测试全部保留，另增 4 项。首轮 Python 使用系统 Node 22 而失败，改用项目已存在的 Node 24 后通过；恢复远端测试时曾遗漏 `contextmanager` 导入，补齐后全量通过。未削减测试或关闭检查。

下列两个 1.1.9 章节分别记录此前不同工作区的历史操作；其中“未 commit/push”及测试计数均指各自当时状态，不代表本次发布结果。此前本地“未发现新缺陷”的复核结论由本节所述跨工作区差异核对补充。当前工作不涉及安装部署或真实宿主验收。

## v1.1.9 本地主工作区的历史验证（2026-12-02，发布合并前）

直接在既有 dev 工作区续做，起始 HEAD 为 `a11c83ab74b6eff76ba2b4a32602034344c197dd`，未创建 commit 或 push。起始 27 个未提交文件、完整 status/diff 与 checksum 保存在私有 `.test-runtime/119-original-118/`；没有 reset/clean/checkout/stash。下方完整保留 1.1.8 与更早版本历史。

修复限定为 socket 候选根和对应父目录校验：home 为 `launch/profiles/<name>` 直接层级时，优先核对可信 routing-process home；独立环境只按严格 parent.parent 推导 launch home，将该 launch 的 `cache/scratch/hermes-coder-<uid>` 加入候选。稳定 basename 继续由当前 profile data directory 生成，legacy hash 继续由当前 data directory 加原可信 package roots 生成。目录/socket 的 owner/mode/inode/device、SO_PEERCRED、PID/start、Node host/protocol、fingerprint、只读借用和失效记录保留逻辑均不放宽。没有硬编码用户名、机器目录或 profile 名。

实际回归：Runtime 定向最终 29 通过、0 失败、0 跳过；全量 Python 78 通过、0 失败、0 跳过；Node 单元 166 通过、0 失败、0 跳过；隔离 tmux 集成 14 通过、0 失败、0 跳过。Python compileall、TypeScript 和生产构建均退出 0。定向首轮为 28 通过、1 失败，原因是新增测试误将 default 自己合法的 scratch 判为应拒绝，已修正断言，未为通过测试放宽实现。独立只读复核在本轮修改范围未发现新缺陷。

新增真实临时 Node 回归覆盖 stable 与 legacy socket 均在 launch scratch、profile host 使用不同 TMPDIR 时不启动第二个 Node，PID/start/inode/device 与 metadata 字节保持；其他 profile、无关 socket parent、非直接 secondary、可信 launch 不匹配及符号链接父目录拒绝。所有测试仅清理自身临时进程和 socket，不触及任何用户核心进程。

桌面 bundle 为 476104 bytes；相对保存的 1.1.8 bundle，只有一个 `1.1.8` 到 `1.1.9` 的版本标记替换，其他字节完全相同。发行版本清单、lock 根包和构建记录同步为 1.1.9。

部署阻断已实测：`/home/ubuntu/.hermes/backups/hermes-coder-{default,dev,desktop}-before-1.1.8.tar.gz` 三份均 ENOENT，当前环境看不到 `/home/ubuntu/.hermes`、default/dev 安装目录，以及 `/proc/1366518`、`/proc/2244376`。因此不能给出这三份备份大小/hash，未建立生产安装前备份、未安装、未修改 enabled、未定向 reload，也没有执行生产 dev/default/ops API、native tools 或 health。未使用 Coder CLI fallback。最终命令台账、源文件 SHA256 清单与部署未完成项保存在 `artifacts/1.1.9-验证与交付记录.md` 和 `artifacts/hermes-coder-1.1.9.source-manifest.json`。


## v1.1.9 launch-home scratch 兼容（2026-12-02）

### 同版本补正：稳定 basename 的 launch-home 候选

此前 1.1.9 只为 legacy hashes 扩展 launch-home 根，遗漏 `sha256(str(current_profile_data_directory))[:24]` 的稳定 basename。本轮仅在当前 worktree 的 `_socket_paths()` 加入 secondary profile 的 `launch_scratch / self.socket.name`，保持版本 1.1.9；`read_metadata`、`_socket_info`、`_host_identity`、`_preflight`、`_verify_peer` 和 `probe` 的函数源码摘要与补正前一致。

真实隔离测试先让 Runtime 以 launch-home TMPDIR 创建默认稳定 socket，再令同 profile borrower 使用 `TMPDIR=<dev home>/cache/scratch`，明确核对稳定 hash、`read_metadata()`、`_socket_info()`、真实 Unix peer 与业务 HTTP 请求、metadata 和 PID/start/inode/device 不变。补正前该测试在 read_metadata 报 runtime_conflict（退出 1）；补正后完整 Python 91 项通过、0 失败、0 跳过（退出 0）。新增稳定 identity 的跨 profile、外部/伪造路径、进程身份、protocol/fingerprint 和真实 peer 负例。日志为 `.test-runtime/119-stable-before.log`、`119-stable-python.log`。

本轮不连接真实主机、不部署、不上传、不操作共享 dev 源码，不 commit/push；只在 worktree 更新同名 1.1.9 artifact。新包摘要和构建/归档校验结果见 `artifacts/1.1.9-验证与交付记录.md`；此前上传的下载 URL 仍对应旧包。

以下为补正前的 1.1.9 验证历史。

本轮仅修改独立 worktree `/home/coder/workspace/.worktrees/hermes-coder-runtime-launch-scratch-minimal`，分支 `fix/runtime-launch-scratch-minimal`，基线为 `a11c83ab74b6eff76ba2b4a32602034344c197dd`。最初从共享树复制的 26 个 tracked 修改文件和 1 个 untracked 测试文件逐项字节一致；共享树后来发生的并行变化未回写、覆盖或合并到本任务。用户追加授权升版 1.1.9、构建和既有目标内的部署验收，仍禁止 commit/push 和向 gateway PID 1366518、sidecar PID 2244376 发信号。

### 修复与隔离验收

- `_socket_paths()` 仅在 `home.parent.name == "profiles"` 时加入 `home.parent.parent/cache/scratch/hermes-coder-<uid>`；legacy hash 仍由当前 profile data directory 与可信 package roots 计算。
- `_socket_info()` 校验实际 socket 路径经过的 cache/scratch 目录，不再固定检查 profile 的 cache；规范路径比较拒绝已有祖先符号链接，路径解析异常 fail closed。owner/mode、inode/device、PID/start、Node host/profile env、protocol、fingerprint 和真实 `SO_PEERCRED` 检查保留。规范路径比较不宣称提供原子的并发目录替换防护；现有连接前后身份复核仍执行。
- `test_real_runtime_reuses_launch_socket_with_profile_tmpdir` 使用构建后的真实 Node 核心和两个真实 Runtime。先以 launch scratch TMPDIR 启动测试专属 legacy sidecar，再明确设置 dev host `TMPDIR=<dev home>/cache/scratch`，重置 `tempfile.tempdir` 后按真实环境解析。断言同 profile 借用不创建新 Node、不修改 metadata、不发送关闭信号，PID/start/inode/device 不变，并通过真实 Unix HTTP 业务请求。
- 新增无 profile cache、外部/跨 profile 候选、目录符号链接、非标准 TMPDIR 祖先重定向及身份/权限负例。测试仅使用临时目录、合成记录和测试专属进程，不连接目标真实 daemon。
- 独立静态复核指出的实际目录衔接、高层祖先和测试夹具问题均已针对性处理；没有把静态复核描述为线上验收。

### 执行结果与历史失败

通过项目 dispatcher 对此 worktree 执行：`tests bridge test` 最终 86 通过、0 失败、0 跳过；`tests node check` 的 TypeScript 检查、166 项 Node 单元测试及构建退出 0；`tests node test` 的 14 项隔离 tmux 集成全部通过。日志位于 `.test-runtime/119-python-verified.log`、`119-node-check.log`、`119-integration.log`。

历史失败保留：补强后的首轮 86 项 Python 测试中有 1 个夹具错误，因外部临时目录在 dev TMPDIR 生效后创建而落入待移动目录内部；已修正目录创建顺序，并使用不随 launch 重定向改变的可信 current package root，确保负例实际进入路径校验。该轮退出 1，日志为 `.test-runtime/119-python-final.log`；随后最终 86 项全部通过。更早两行候选根补丁的 14 项通过不替代本轮完整验证。

通过复制既有依赖到任务 worktree 而非安装新版本，避免依赖符号链接改变 bundle 模块路径。重新构建的 `lib/host.mjs` 与共享树本地既有核心字节一致，SHA256 为 `6ce8a4e277bbdba249900d2858913bf7180768c0f0ecd38cdf95c40f25eb5d8c`；这不代替目标 sidecar fingerprint 的现场核验。发行包、归档校验及最终摘要见 `artifacts/1.1.9-验证与交付记录.md`。

### 部署与现场验收阻塞

当前环境不存在目标 `/home/ubuntu/.hermes` 或本机 Hermes 安装目录，看不到 PID 1366518/2244376；没有可用的 SSH 目标配置、私钥或 agent。按用户要求停止部署和现场 API/工具验收，不猜测其他机器、登录协议或接口地址。没有修改 default/ops/dev 的启用状态，也没有操作安装副本、回滚备份或任何现有 gateway/plugin host/sidecar。

因此尚未验证：dev 面板 HTTP 200 且 `terminalTransport=snapshot`、default/ops 面板 HTTP 404、仅 dev enabled，以及 dev profile 新会话调用 `coder_list_sessions` / `coder_list_workspaces`。没有将隔离回归或本地核心一致性冒充这些实际结果。

以下保留旧版本历史。

## v1.1.8 profile 级稳定 sidecar 身份（2026-12-01）

本轮从 `dev` / `a11c83ab74b6eff76ba2b4a32602034344c197dd` 开始，保留全部 1.1.7 未提交修改。初始 24 个未提交文件已逐字备份到私有 `.test-runtime/118-original-117/`，初始 patch/status 也已记录；不回退、不覆盖、不 stage/commit/push，不修改安装目录或任何现有运行态。

### 修改前的实际复现

对修改前的 `hermes_bridge.Runtime` 执行临时目录实验：同一 `profiles/dev` home，分别以 default 与 profile package root 创建两个 Runtime，写入格式有效的合成 metadata，再直接调用 `read_metadata()`。实测 metadata 路径一致、socket 路径不同，第二个 Runtime 抛出 `runtime_conflict`。旧命名公式为 `sha256(f"{directory}:{root}")[:24]`，失败点是旧 `read_metadata()` 第 146 行将 `metadata.socket` 与当前 `self.socket` 比较，随后在第 154 行转换为 `runtime_conflict`。实验只输出布尔结果、socket 文件名和错误码，不输出 secret；证据为 `.test-runtime/118-initial-diagnosis.log`。

当前开发环境看不到用户指定 PID `2135424` 和 `/home/ubuntu/.hermes/profiles/dev/cache/scratch/hermes-coder-1001/cc98fd5ee1ad0854719fd861.sock`。本次不会连接、改写 metadata、删除 socket、发信号、部署或 reload；目标实例实际复用情况不作已验证声明，兼容路径由隔离真实进程回归验证。

另外仅对用户已给定路径计算旧 hash：`<dev home>/plugin-data/hermes-coder:<dev home>/plugins/hermes-coder` 的结果确为 `cc98fd5ee1ad0854719fd861.sock`，证明所给旧 socket 名属于标准 profile package copy 的严格候选；对应 default copy 的结果为 `6ca662893ed7e2ca4e461830.sock`。这项计算未读取任何目标文件，也不代替目标服务的健康或 peer 校验。证据为 `.test-runtime/118-legacy-candidates.log`。

### 安全约束与验证入口

健康和业务请求均在连接前核对进程/profile，在实际连接上、发送任何 HTTP 字节前检查 `SO_PEERCRED` 与 socket inode。连接前检查与内核 connect 之间若发生并发替换，可能建立短暂连接，但实测伪服务收到 0 字节；不会发送 secret 或请求正文。业务连接使用经验证的 `httpx==0.28.1` / `httpcore==1.0.9` 内部连接池接口，其他版本或不支持的结构 fail closed；本地验证约束已显式记录 `httpcore` 版本，不安装新工具。legacy 失效、缺失或不健康时一律保留 metadata/socket，不启动替代核心。只读借用不登记旧租约，生命周期由原拥有者维护。

新 identity 由当前 profile 私有 data directory 决定，与 package root 无关。legacy 只允许当前 profile 严格可推导的旧路径，必须验证 socket 文件身份、Unix peer、可信 Node host、PID/start、health protocol 和 host fingerprint。健康 JSON 不能单独证明服务身份，任意外部路径、跨 profile socket、替换文件及失效记录面对活服务均保留并拒绝。fingerprint 不同仍拒绝，不能以升级为由强制复用旧核心。

本轮使用项目既有 npm 脚本执行 Node 全量单元与 TypeScript 类型检查，通过项目 dispatcher 执行隔离 tmux 集成、Python 全量回归、构建和发行包检查；另用现有 Python 标准库 `compileall` 检查语法，已在 `.team-ai.json` 声明 `python-syntax check`。项目没有配置独立 Python 静态类型检查器，不安装新工具或宣称通过不存在的检查。最终逐条命令、退出码、计数、完整 git status 和包摘要单独记录于 `artifacts/1.1.8-验证与交付记录.md`，包校验证据为 `artifacts/hermes-coder-1.1.8.verification.json`。

### 本轮已执行结果

- Node 全量单元：166 通过、0 失败、0 跳过，退出 0；TypeScript 类型检查退出 0。
- 隔离 tmux 集成：14 通过、0 失败、0 跳过，退出 0。
- Python 全量：首轮 70 通过；补强后最终 74 通过、0 失败、0 跳过，均退出 0。
- Runtime 定向：首轮 21 通过；补强后最终 25 通过、0 失败、0 跳过。真实覆盖同 profile 双 root 不新增 Node、不同 profile、外部/移动/替换 socket、伪造健康 JSON、失效记录保留、profile/default legacy 与 scratch 路径只读复用、fingerprint 拒绝及业务连接替换伪服务收到 0 字节。
- Python `compileall` 语法检查两次退出 0，最终范围包括源码、脚本、测试与夹具；未配置独立 Python 静态类型检查器。
- 既有合成文件服务回归：文本与 PNG 两项均通过，字节与 SHA256 往返一致，退出 0；仅发送合成数据，不含用户文件或运行记录。
- 初始 1.1.7 内容保留检查通过：16 个文件逐字一致，4 个仅版本升级，文档和适配器原绑定保留。

失败历史如实保留：最初用系统 Python 运行定向测试因缺少 `httpx` 在收集前退出 1，随后使用已有 `.venv`；第二轮新增回归首次因测试续行符语法错误在收集前退出 1，修正后定向运行依次 24、25、25 项通过。没有将这些收集前错误计入测试用例失败或隐藏为跳过。

独立只读复核曾指出连接前 profile 拒绝、业务新连接验证、失效 legacy 保留三项边界；修正后复核确认三项均已补强。最终发行包与完整命令台账见本节所列 artifacts，本文不将不可见的目标实例宣称为已复用。

以下保留完整 1.1.7 实现与验证历史。

## v1.1.7 host 缓冲 HTTP 的 B 方案（2026-12-01）

本次在干净的 `dev` 分支直接修改，不创建 worktree。仅修改 hermes-coder 插件仓库，不修改 Hermes 的 `hermes_cli` 或其他核心文件，不操作 oracle-a 安装副本，不重启现有进程，不 stage、commit 或 push。以下旧版本章节保留为历史，其中 `in_process` 限制已由本节替代。

### 实现与身份边界

- 删除 HTTP 身份入口对 host 的整体拒绝，仍先调用 `_require_token`，再核对当前 home、启动 home、profile 与机器 owner。工具会话、对话 owner 和 profile 隔离逻辑不变。
- Python `state` 成功响应覆盖 `terminalTransport`，只在 `request.state.hosted_http_authenticated is True` 时返回 `snapshot`，否则返回 `sse`；不导入或读取 `isolation_mode`。认证标记不能代替 `_require_token`，请求 query/header 不能提供该标记。
- 新增 `GET /api/plugins/hermes-coder/terminal/state?id=...`，读取已有 `TerminalOutput` 活动 viewport、版本 cursor、零基光标、尺寸与连接/可写/结束状态；有限 JSON 响应，不长轮询。读取刷新视图有效期，在输出 flush 后重验登录与视图；模型专用视图不能从页面快照接口读取，只读视图不能写入。
- 桌面打开终端前读取传输模式；host 每 1500ms 读取快照，重复 cursor 不重绘但连接状态照常更新。窗口尺寸改变时主动使快照失效，远端尺寸也参与版本指纹，避免只读窗口扩大后缺字。按键和 resize 使用既有 action，失败不重发输入。关闭后取消等待、丢弃迟到响应；结束、视图过期或登录失效后停止轮询并提示重新打开。旧后端字段缺失、null 或空串时兼容原 SSE/NDJSON 通路，仅明确 `snapshot` 才轮询，未知非空模式拒绝打开；host 流请求在打开上游前返回 409。
- in_process 保留同源认证 fetch 的 NDJSON 逐块传输，`sse` 是模式标识，未更改线格式。快照为纯文本活动视口，不含 ANSI 配色或滚动历史；渲染过滤控制字符并恢复真实光标，显示延迟包含轮询和请求耗时。

### 旧后端兼容补充验证

针对 default/dev 共用桌面 bundle 的场景，`TerminalDialog` 使用共享模式解析函数：旧后端 state 不含 `terminalTransport` 时回退到原 SSE/NDJSON；仅明确 `snapshot` 时选择轮询，明确未知非空值继续拒绝。新增回归实际模拟无该字段的 state 和流式响应，确认读取输出且不访问快照接口；同时覆盖空值、明确模式及未知值。使用下述 Node 24 运行 `--import /home/coder/workspace/hermes-coder/node_modules/tsx/dist/loader.mjs --test /home/coder/workspace/hermes-coder/tests/client.test.ts`：退出 0，17 通过、0 失败、0 跳过；`npm --prefix /home/coder/workspace/hermes-coder run typecheck`：退出 0。日志分别为 `.test-runtime/compat-117-client.log` 和 `compat-117-typecheck.log`。本轮保持 1.1.7，并重新执行原发行构建和包校验；最新摘要及结果以同名 `.sha256`、`.verification.json` 为准。未操作安装副本，未 commit/push。

### 实际验证（B 方案首轮记录）

默认 Node 为 `v22.23.5`，低于要求；使用工作区已有 `/home/coder/.local/share/dsh-coder-node24/node_modules/node/bin/node`（`v24.22.2`），没有安装新运行时。统一验证命令在进程环境中将该目录置于 `PATH` 首位，并设置 `HERMES_CODER_NODE` 为该绝对路径；不记录私有构建鉴权。

| 检查 | 退出码 | 结果 |
| --- | --- | --- |
| `tests bridge test`（首次与 1.1.7 构建后各一次） | 0 / 0 | 59/59 Python 测试通过，含可信 host 标记、认证、profile/home/owner、有限快照及原流取消 |
| `tests node check`（首轮、边界修正后、socket 路由修正后） | 0 / 0 / 0 | 依次 159/159、163/163、最终 164/164 单元测试，TypeScript 及生产构建均通过 |
| `tests node test`（首轮与修正后） | 0 / 0 | 两次均 14/14 隔离 tmux 集成测试通过；只使用测试专属 socket，不连接用户会话 |
| `node --import …/tsx/dist/loader.mjs --test tests/client.test.ts tests/terminal-snapshot.test.ts tests/terminal-output.test.ts`（实际为绝对路径） | 0 | 最终定向回归 29/29，含扩大视口重绘、过期停止轮询、未登录与禁用终端 |
| `git diff --check` | 0 | 无补丁格式错误 |
| 版本一致性检查 | 0 | plugin.yaml、package.json、package-lock.json（含根包）、dashboard/manifest.json、lib/build-info.json 均为 1.1.7 |

执行入口：`python3 -I /home/coder/team-ai-runtime/scripts/team_ai_project.py tests <role> <action> /home/coder/workspace/hermes-coder`。日志位于 `.test-runtime/b-plan-python.log`、`b-plan-node-check.log`、`b-plan-integration.log`。集成测试输出既有 PTY detach/找不到已清理会话的诊断；测试无失败、取消或跳过。

定向测试保留实际失败记录：后端首次快照测试因新增替身缺少初始 seq 退出 1，修正后 `terminal-snapshot.test.ts` + `terminal-output.test.ts` 共 12 项退出 0；前端首次因 `@xterm/headless` 不支持具名导入退出 1，改用项目既有默认导入后退出 0（12 项），追加窄视口用例后退出 0（13 项）。两条最终定向命令均使用上述 Node 的 `--import /home/coder/workspace/hermes-coder/node_modules/tsx/dist/loader.mjs --test` 加对应测试绝对路径；两侧限定文件的 `git diff --check` 均退出 0。

发行包命令为同一 dispatcher 的 `tests package build`，独立检查命令为 `tests package check`。归档路径 `artifacts/hermes-coder-1.1.7.tar.gz`，摘要文件同名加 `.sha256`；独立校验逐项结果单独保存在 `artifacts/hermes-coder-1.1.7.verification.json`。该校验检查版本、固定 18 个文件、十工具、SHA256、无 node_modules 的 Node 启动/退出与 socket 清理，并额外确认新快照接口无 Coder 登录时返回 401 `login_required`。

`tests package check` 前三次均退出 1（第三次增加状态码观测）：实际响应为 405 `method_not_allowed`，原因是 Node 服务单独维护的 GET 路由清单缺少 `terminalState`。补齐该清单并增加经过真实 Unix socket 的登录、方法、只读和 context 隔离回归；最终全量 164 项通过。排查期间也将 snapshot 入口的 `enabled()` 与 `auth.require()` 前置，保证未登录先返回 401，未放宽包校验断言。独立只读核验发现的窗口扩大不重绘和视图过期无限重试均已修正，定向及全量测试通过。最终发行包校验结果以同名 `.verification.json` 为准。

本次未部署、未启动浏览器服务、未执行真实 Hermes/Webapp 或 macOS/Electron 验收，也未向外部文件服务上传测试内容。安装方需完整更新目标 profile 插件包，按宿主流程卸载旧实例并 reload，刷新页面并核对统一包与 desktop 副本版本/哈希；出现 `runtime_version` 时由管理员安排旧实例退出，不强杀进程。不能只换 Python 文件或只刷新前端。

## v1.1.6 任意合法 Hermes profile（2026-11-26，历史）

删除 `ALLOWED_PROFILES` 及所有按 profile 名称授权的判断。一个统一的 1.1.6 包可用于 default、coder-manager、ops、researcher 和宿主确认的其他合法 profile，不再要求按角色另发版本。

### 当前安全边界

- 当前 home、启动 home 及实际 profile 均从 Hermes 可信接口读取。路径先解析符号链接；home 只允许等于 launch，或满足 `home.parent == launch / "profiles"` 且 `profile_name_for_home(home) == home.name`。不存在任意前缀或任意深度放行。
- profile 必须是宿主提供的非空字符串；不限制具体名字。错误层级、外部目录、profile 名与目录不匹配，以及指向外部的 profiles/profile 符号链接仍拒绝。
- 工具身份仍要求真实绑定的 ContextVar。非空任务 profile 必须与可信 home 对应的 profile 一致；已绑定空串采用该可信 profile，default 既有结果不变。缺失或非字符串变量仍拒绝，不从模型参数或进程环境补身份。
- 机器 owner、local/desktop、动态 actor、session key、真实 conversation、Desktop 认证记录、HTTP 认证及 in_process 要求保留。Scope 和 model_owner 哈希继续使用实际 profile；各 profile 的登录与对话命名空间分别隔离。

### 本轮实际验证

- **56/56 Python 测试通过**：保留原 51 个测试场景，按新设计调整旧的名称拒绝预期，新增 5 项测试。覆盖 ops/researcher 在启动 home、路由 home、空任务 profile、工具注册及 HTTP 入口正常；非法路径、符号链接逃逸、跨 profile、owner/platform/session/conversation 等边界仍拒绝。
- **151/151 Node 测试、TypeScript 和生产构建通过**。
- **39/39 浏览器业务回归通过**，`pageErrors: []`，控制台 0 error、0 warning；将旧的“other profile 被拒绝”预期改为合法 profile 使用独立登录，切回 default 保留原登录。证据：`artifacts/hermes-1.1.6-ui-verification.json`。
- 最终包独立检查记录：`artifacts/hermes-coder-1.1.6.verification.json`；检查版本、18 个发行文件、十工具、SHA256、dump 服务、旧文件域名拒绝、内置上传鉴权、独立 Node 启动与退出 socket 清理，并核对包内身份源码与测试源码一致。

### dsh-coder 核查与发布范围

只读检查 dsh-coder 的 `src/index.ts`、`src/host/tools.ts`、Auth、SessionControl 与路由调用链，没有 Hermes 的 profile 名称白名单、路由 home 或 Python identity 层。DSH 工具从实际宿主 `exec.agent.id` 取得调用身份，凭证由 `ctx.credentials` 注入；因此没有同类代码需要同步，保持 1.0.12，不创建空提交或新版本包。

按本次授权先发布 Hermes dev，再核验 DSH dev；实际提交和远端状态以会话中的发布结果为准。未在真实 Hermes 安装或实调，也未操作真实 Coder 会话。本任务命名浏览器 `hermes-profiles-116-cc1` 已关闭，3130/3131 夹具服务已通过适配器停止，无遗留监听。下方旧白名单、默认 profile 限制和禁止 push 的叙述均为历史，不代表本次行为。

## v1.1.5 单网关多 profile 路由（2026-11-26，历史）

用户实际部署为 default 启动的单个 gateway，由同一进程路由 coder-manager 会话；路由时当前 home 是启动 home 下的 `profiles/coder-manager`。1.1.4 对每个 profile 独立启动进程的假设不适用于此部署，本版替换严格相等判断。

### 路径和身份规则

- 保留显式白名单 `default` / `coder-manager`。启动 home 和当前 home 均先解析符号链接；当前 home 只允许是启动 home 本身，或精确的 `launch/profiles/<宿主确认的白名单 profile>`。
- 比较预期子路径时不再次解析符号链接，避免把指向外部的链接目的地也纳入允许目录。外部路径、直接 `launch/coder-manager`、额外层级、名称前缀相似目录、ops、路径名称与宿主 profile 不匹配均拒绝。
- `_host_identity()` 返回可信的当前 home、profile、机器 owner 及是否为路由场景；工具比较当前 home 的 profile，不再比较网关启动 profile。
- 非空任务 profile 必须匹配当前可信 home。对于已证明在本任务绑定的空 profile，仅在已验证的路由场景用可信 home 的 profile 补齐；非路由空串保持归一为 default 的兼容行为。未绑定/非字符串变量仍拒绝，不用模型参数或进程环境补身份。
- 工具 Scope、HTTP Scope 和 model_owner 继续使用同一个实际 profile，default 与 coder-manager 的登录和对话命名空间保持隔离。机器 owner、local/desktop、动态 actor、session key、真实 conversation、HTTP 认证与 in_process 要求保持有效。

### 本轮实际验证

- **51/51 Python 测试通过**：原 44 项未修改，新增 7 项；先在 1.1.4 代码上重现失败，再验证单网关工具/HTTP、路由空 profile、外部和错误路径、ops、符号链接逃逸、其他身份限制以及三种原生工具到桥接的注册入口。
- **151/151 Node 测试、TypeScript 和生产构建通过**。
- 发行包独立校验结果见 `artifacts/hermes-coder-1.1.5.verification.json`：版本、18 个文件、十工具、SHA256、dump 服务及旧链接拒绝、内置鉴权、独立 Node 启动和退出清理。包内身份源码与通过测试的源码逐字核对。
- 上述网关接口与原生工具身份回归使用现有宿主/桥接替身，尚未在用户运行中的网关安装实调。本轮未重跑 tmux/浏览器或真实文件往返，未修改这些实现。

发行包为 `artifacts/hermes-coder-1.1.5.tar.gz` 及同名 `.sha256`；README 已移除必须独立启动 coder-manager gateway 的说明，保留目标 profile 插件升级及重新启用步骤。本轮没有 stage、commit、push 或操作真实网关，没有修改 dsh-coder。以下各节均为历史，旧的 home==launch 限制不代表 1.1.5 行为。

## v1.1.4 显式允许 coder-manager（2026-11-26，历史）

`hermes_identity.py` 新增模块级 `ALLOWED_PROFILES = frozenset({"default", "coder-manager"})`。新增 profile 必须显式修改白名单，不接受任意 profile。

- `_host_identity()` 仍先核对 `home == launch`，通过白名单校验后一次性返回可信的 home、实际 profile 和机器 owner。
- 工具层保留 ContextVar 绑定、字符串类型、动态 actor、local/desktop、session key 和真实 conversation 校验。空 profile 仍只归一为 default；归一后的任务 profile 必须在白名单内且与宿主启动 profile 一致，不会把 coder-manager 的空 profile 自动解释成 coder-manager。
- `tool_scope()` 的 `Scope.profile` 和 model_owner 哈希均使用实际 profile。`http_scope()` 使用同一次宿主校验返回的实际 profile，保留 HTTP 认证与 in_process 要求，不从请求参数或进程环境中补身份。
- default 的既有 context 计算和对话 owner 哈希保持不变。测试固定 home、owner、conversation，仅改变 profile，确认 default 与 coder-manager 的 context 和 owner 均不同，且同一 profile 的 HTTP/工具 context 一致。不同 profile 不继承 Coder 登录。

### 本轮实际验证

| 检查 | 结果 | 范围 |
| --- | --- | --- |
| Python 桥接及身份回归 | **44/44 通过** | 保留原 38 项，新增 6 项；coder-manager 工具/HTTP、独立命名空间、ops 与跨 profile 拒绝、owner/platform/session/conversation、Desktop 会话核对 |
| TypeScript 与 Node 单元测试 | **151/151 通过** | `tests node check`，含类型检查与生产构建 |
| 发行包独立检查 | 结果见同名 `.verification.json` | 18 个文件、版本及十工具、当前 dump 服务、内置鉴权、无 node_modules 启动与退出清理 |

新增回归先在旧代码重现 coder-manager 被拒绝，修复后全部通过。API 与工具入口测试使用现有宿主/桥接替身，未在用户网关安装或实调；本轮没有修改终端或前端行为，没有重复 tmux、浏览器和真实文件服务往返。

发行包为 `artifacts/hermes-coder-1.1.4.tar.gz` 及 `.tar.gz.sha256`，安装命令见 README 的 coder-manager 安装段。仍须以允许的 profile 作为启动 profile；从 default 运行进程代理到不同 home 不在放行范围内。按本次明确要求，未 stage、commit 或 push，未修改 dsh-coder。下方均为历史记录，历史发布授权和 default-only 限制不代表本轮行为。

## v1.1.3 补充：本机 CLI 的空 profile（2026-11-26，历史）

根据用户在网关中的实际插桩，拒绝发生在 `tool_scope()` 的 profile 检查：任务局部的 `HERMES_SESSION_PROFILE` 已绑定为空串，同时 local 平台、机器 owner 与会话 key 已绑定。不是 `_host_identity()` 的 home/launch 判断失败。

保持 `_host_identity()` 不变：它仍先要求 home 等于 launch，且 `profile_name_for_home(home)` 为 `default`。通过该校验且证明相关 ContextVar 已在本任务绑定为字符串后，仅将读取到的空 profile 归一为 `default`。缺失变量、非字符串、空白字符或次级 profile 不作该归一；actor、platform、session_key、conversation_id 规则不变，不使用模型参数或进程环境变量补身份。

新增回归先在旧代码上重现拒绝，修复后 **38/38 Python 测试通过**。覆盖 local/desktop 的空 profile 与显式 default 作用域一致、不同对话隔离、home/launch 不一致与次级宿主拒绝、其他身份字段仍拒绝、缺失/非字符串 profile 不能由环境或参数补充，以及注册后的 `coder_upload_file` 能到达桥接调用。

注册入口回归使用宿主和桥接替身，不代表用户网关实调；真实网关 disable/enable 后的文件工具验收由用户执行。保持版本 1.1.3，重新生成同名安装包及 SHA256，因此旧 1.1.3 校验值已由新版替代。dsh-coder 未修改。

## v1.1.3 文件服务迁移（2026-11-26）

当前文件服务统一为 `https://dump.kidd.one`。上传请求、响应链接、下载链接的严格 URL 校验均已迁移；旧 img 域名及伪造 dump 子域名、用户信息、非 HTTPS/异常端口等继续在联网前拒绝。既有上传 key 保持不变，仍在构建时内置，安装者无需配置环境变量。1.1.1 的真实附着 socket 停止确认和 1.1.2 字体修复保持有效。

本轮实际结果：

- `tests node check`：TypeScript、**151/151 单元测试**及生产构建通过；文件传输测试覆盖新域名正向调用、旧域名和伪造域名拒绝。
- `tests bridge check`：**33/33 Python 测试**通过。
- `tests file-service test`：调用构建后的 `lib/host.mjs`，经私有 UDS 和真实插件工具完成 **2/2 dump 上传下载往返**。上传前清除 `HERMES_CODER_UPLOAD_KEY` 和 `DSH_CODER_UPLOAD_KEY`，`environmentKeyAbsent: true`、`builtInAuth: true`、`throughPluginTools: true`。
- 文本 33 字节，上传源与下载 SHA256 均为 `a39276c6eb0d22f4aa8928df1976dcdd33aefde03b23ce4d8c9ae6d55bfe42dc`；PNG 68 字节，均为 `6b1048f8a6d40bac0b2954c18fefa40c4ea7a96120fc2e54b7317c0e43c2bbec`。只上传合成数据，不记录 key 或临时 URL。
- 真实往返证据：`artifacts/file-service-dump-verification.json`，其中 `hostSha256` 用于与最终归档的 Node 核心逐字节核对。
- 最终发行包独立检查见 `artifacts/hermes-coder-1.1.3.verification.json`：版本、18 文件、十工具、SHA256、当前域名、旧链接拒绝、无 node_modules 启动、内置鉴权与退出 socket 清理。

新增可重复执行的维护者脚本 `scripts/verify-file-service.mjs` 和相应测试绑定；构建记录含 `fileService`，包检查同时校验实际构建核心的域名及旧链接拒绝。本轮未修改终端或浏览器代码，没有重复此前的 tmux/浏览器回归，未操作真实 Hermes/Coder 会话。按用户最新授权创建本地提交并推送当前分支及 dev；实际远端提交状态以发布后的核验结果为准。以下为历史记录，其中 img 域名不是当前用法。

## v1.1.2 MacBook 字体修复（2026-11-26，历史）

已从用户指定的 img.kidd.one 临时 URL 获取并查看截图，图片与工作区 `artifacts/macbook-sidebar-20261125.png` 字节哈希一致。图像可见左侧导航与少量右侧内容，未展示会话终端正文，不能根据这张图确定实际终端字体或字符间距根因。

源码中发现等宽栈缺少 Menlo/Monaco，使用了 Linux 字体 Liberation Mono；终端初始化删除了末尾 `monospace`，然后拼接界面字体，可能使缺少指定等宽字体的平台回退到比例字体。

本轮修复：

- `--dc-font-mono` 使用 `ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Apple Symbols", monospace`，移除 Linux 专用字体名称。
- xterm 直接采用完整等宽栈；变量为空时使用 `monospace`，不再拼接普通界面字体。普通页面保留系统无衬线字体。
- 更新现有字体契约测试；浏览器检查实际 xterm 行容器的字体栈、最终通用等宽回退与中文回退，并通过 Canvas 测量确认当前浏览器的 `iiii` 与 `WWWW` 宽度一致。
- 升级版本元数据和包验证绑定，更新桌面排查说明。保留 1.1.1 停止确认与配色修复，以及安装包内置文件鉴权。

| 检查 | 本轮结果 | 证据与边界 |
| --- | --- | --- |
| TypeScript、Node 单元测试和生产构建 | **151/151 通过** | `tests node check`，Node 24.22.2 |
| 浏览器业务与实际终端字体 | **39/39 通过** | `artifacts/hermes-1.1.2-ui-verification.json`；包括两个新增字体检查，`pageErrors: []` |
| 侧栏布局、样式隔离、亮暗对比度 | **23/23 通过** | `artifacts/hermes-1.1.2-shell-verification.json`，`pageErrors: []` |
| 最终布局回归后的控制台 | **0 error、0 warning** | 仅 React DevTools 信息；业务流程包含预期的 other profile HTTP 409 拒绝 |
| 发行包独立检查 | 见同名 `.verification.json` | 18 个固定文件、10 个工具、版本、SHA256、无 node_modules 启动、内置鉴权及退出清理 |

产物为 `artifacts/hermes-coder-1.1.2.tar.gz` 和 `.tar.gz.sha256`。本轮仅修改前端字体、测试与发行文档，没有重复执行后端 tmux/Python 或真实文件服务往返；它们的结果保留为下方历史记录。图片不随运行安装包分发。

本轮使用 Linux Chromium 与既有 Hermes SDK/Coder 夹具，未在真实 macOS/Electron 上验证最终字形，未操作真实 Hermes、Coder 会话或用户本机字体。命名浏览器 `hermes-font-112-cc1` 已关闭，本任务 3130/3131 服务已通过适配器停止并确认无监听。没有 stage、commit 或 push。

## v1.1.1 修复结果（2026-11-25，历史）

### 会话停止误报

空槽启动前自动探测可能选择 default socket，而 cc1 启动器随后实际连接 claude socket。旧连接保留启动前的 socket，停止操作在错误 socket 上探测，又把无法访问该 socket 当成会话不存在，造成假 `stopped`；`attached=0` 没有参与停止判断。

- 对空槽启动的连接，停止前通过 tmux client PID 的父进程链核对当前 PTY 实际附着的 socket，并固定后续命令和探测使用该 socket。缺失、歧义或无法验证的结果均拒绝当作成功。
- 停止前后校验同一 socket、server PID、session ID 和创建时间。初次无法访问 socket 返回 `unknown`；只有已经确认过原服务器身份，且可读取 `/proc` 并确认原 PID 消失时，才允许将最后一个会话退出后的服务器消失判定为 `stopped`。
- 停止后清理会话发现、预览及 socket 缓存。正常退出未生效仍返回 `running`；强制结束保留精确身份检查、同名重建保护与请求去重。

### 桌面界面检查与修复

- 插件字体增加 PingFang SC、Hiragino Sans GB 和 Apple Symbols 回退。Linux 上验证了字体栈声明，实际 macOS 字形渲染仍需现场验收。
- 浏览器测量发现工作台后加载的覆盖层使用过浅的辅助文字色；将亮色 `--dc-muted` 从 `#747e8f` 加深至 `#626d80`。新增最终覆盖层和实际输入占位符对比度回归，亮暗模式均达到 4.5。
- 验证 `/hermes-coder` 页面和 Coder 侧栏贡献的注册，以及卸载时的样式清理。合成宿主在 1280px、800px 下保留 240px 侧栏，插件占满剩余内容区且无横向溢出，插件 CSS 不改变该宿主控件。
- 核对参考 Hermes 的统一包 desktop half 同步、独立启用决定、`.hermes-package.json` 与时间戳判断。新增 `scripts/diagnose-desktop.py` 和 `DESKTOP-TROUBLESHOOTING.md`，只读核对入口哈希、marker 来源和版本，不修改用户决策或伪造宿主标记。

### 本轮实际验证

| 检查 | 结果 | 证据与边界 |
| --- | --- | --- |
| 类型检查、单元测试、生产构建 | **151/151 通过** | `tests node check`；Node 24.22.2；包括新插件注册与最终配色回归 |
| 真实隔离 tmux/PTY 集成 | **14/14 通过** | 覆盖陈旧 default/实际 claude、空槽启动器切换 socket、退出未生效、最后会话退出、初次 socket 缺失及同名重建保护 |
| Python 桥接、插件与诊断 | **33/33 通过** | 包含六项桌面只读诊断用例；无效或缺失 marker、自定义 desktop 根等 |
| 浏览器业务流程 | **37/37 通过** | `artifacts/hermes-1.1.1-ui-verification.json`；真实构建页面、Python API 与 Node 核心，合成 Coder/SDK；`pageErrors: []` |
| 合成侧栏布局、样式隔离与对比度 | **23/23 通过** | `artifacts/hermes-1.1.1-shell-verification.json`；1280px/800px、亮暗模式、实际占位符、卸载清理；`pageErrors: []` |
| 浏览器控制台 | **0 警告、0 未处理 JS 异常** | React DevTools 信息及拒绝 other profile 的预期 HTTP 409 资源错误各一条；不是实际加载故障 |
| 发行包独立检查 | 结果见同名 `.verification.json` | 校验 18 个文件、十工具、版本、SHA256；无 node_modules 启动及退出清理；删除上传 key 环境变量后检查内置鉴权 |

本轮完整业务回归最初因合成 Coder 未实现新的实际附着 socket 探测协议而超时；补齐夹具协议并重启本任务 mock 服务后，37 项全通过。未放宽生产停止确认。真实隔离 tmux 测试仍出现 PTY detach 无法确认/未认证 detach 的清理警告，依赖 Coder 空闲回收且未额外结束远端会话；所有断言通过。tmux 在测试检查已消失会话时输出 session/server 不存在信息。

亮暗合成宿主截图保存在 `.test-runtime/screenshots/hermes-1.1.1-shell-light.png` 和 `hermes-1.1.1-shell-dark.png`，不随安装包分发。命名浏览器 `hermes-fix-111-cc1` 已关闭；本任务服务 3130/3131 已核对监听归属、通过适配器停止并确认无监听。

### 交付与尚未验证

版本统一为 1.1.1，发行文件为 `artifacts/hermes-coder-1.1.1.tar.gz` 及同名 `.sha256`。保留构建时内置文件鉴权，安装者无需配置 key。本轮未重复真实文件服务往返，上一版的两种合成文件往返结果保留在下方历史记录；本轮检查包内鉴权不依赖安装环境变量。

用户描述的“新建会话、技能与工具、搜索会话”和 `⌃ ⌘ N` 属于 Hermes 原生侧栏。本轮没有实际附带截图，也没有真实 macOS/Electron 环境，不能声称已修复用户现场的宿主窄条或原生快捷键/搜索对比度。需要脱敏完整截图、Hermes/macOS 版本、Desktop/Webapp、缩放与后端所在机器、Coder 桌面启用状态、只读诊断输出及首条插件加载错误。具体操作见 `DESKTOP-TROUBLESHOOTING.md`。

没有安装或重载真实 Hermes，没有操作真实 coder-pro 会话，没有修改用户前端 localStorage 或宿主 desktop 插件目录。本轮未 stage、commit 或 push。以下各节是历史记录，不代表 1.1.1 的真实宿主验收。

## v1.1.0 同步结果（2026-11-25，历史）

当前版本是由 Hermes 安装和加载的统一插件，页面、后端 API 和十个原生工具均沿用 Hermes 插件接入方式。内部 Node 核心由插件经私有 Unix socket 管理。来源同步到 dsh-coder v1.0.11（`e9c3422e89865ead16d794ba44304b3c7dfe0a90`），保留既有 Hermes Webapp/Desktop 可信身份适配。

- 同步多终端/多对话共享输入，移除人工选择对话并交接独占输入权；仍校验可信身份、调用者/目标/登录代次、观察 cursor 和 requestId。
- 同步活动视口、有限历史、两类 cursor、菜单按键、运行中补充消息、精确会话停止和同优先级活动排序。
- 工具及页面均支持正常和强制结束，页面正常结束由服务端读取最新观察，不自动升级为强制结束；只有确认 stopped 才关闭窗口。
- 新增两个文件工具，固定使用 `https://img.kidd.one` 和既有鉴权；构建时将鉴权内置到发行包的 Node 核心，安装者无需填写 key 或设置环境变量。维护者私有构建输入不提交源码，缺少鉴权时拒绝构建。20 MiB、60 秒操作预算，Python 文件工具单独使用 75 秒读取预算，文件字节不经过 JSON 桥接。
- 工具、插件清单、Python 注册、构建和包校验统一为十个工具；`terminals:false` 保留文件工具，可信身份要求不变。

### 本次实际验证

| 检查 | 结果 | 证据与边界 |
| --- | --- | --- |
| 类型检查、Node 单元测试与生产构建 | **147/147 通过** | Node 24.22.2；`tests node check`，生成共享 React 页面、内部核心及十工具定义 |
| 隔离 tmux/PTY 集成 | **12/12 通过** | 独立 socket；共享输入、菜单、正常退出、精确强制结束及同名重建保护；不操作用户会话 |
| Python 桥接与插件契约 | **27/27 通过** | 真实 Node/UDS 生命周期及宿主替身；十工具注册、身份、stop 白名单、超时选择、断线 unknown、取消和卸载清理 |
| 浏览器流程 | **37/37 通过** | 真实插件构建入口、xterm、Python API 和 Node 核心，使用合成 Coder 与 Hermes SDK/身份夹具；结果见 `artifacts/hermes-ui-verification.json` |
| 浏览器未处理 JavaScript 异常 | **0** | `pageErrors: []`；浏览器控制台无警告，拒绝 other profile 的预期 HTTP 409 会产生资源错误记录 |
| img.kidd.one 真实文件往返 | **2/2 通过** | 清空上传 key 环境变量，调用构建产物的插件工具；仅合成文本 46 字节及 PNG 68 字节，上传下载字节与 SHA256 一致；`environmentKeyAbsent: true`、`builtInAuth: true`，见 `artifacts/file-service-verification.json` |
| 安装包独立验证 | **通过** | 16 个发行文件、10 个工具，前端入口 473,401 字节；无 node_modules 的内部核心启动及认证检查通过，退出后 socket 已清理；包的 SHA256 以同名 `.sha256` 和 `.verification.json` 为准 |

首次浏览器运行因手动输入尚未完成便读屏投递而收到 stale_output；修正测试的网络等待和稳定屏幕观察后，上述完整流程通过，未放宽产品的旧观察拒绝规则。集成测试清理已结束会话时出现预期的 tmux session/server 不存在提示，以及一次 PTY detach 无法确认的警告；全部集成断言通过，该警告没有作为真实宿主的成功证据。

### 本次边界

没有安装、启用或重载真实 Hermes 站点，没有对真实 Coder 工作区执行写操作。真实宿主的插件发现、SDK、反向代理流、对话绑定和外层工具超时仍需部署后验收。本次 Playwright 命名会话已关闭，夹具端口 3130/3131 已经核对进程归属并通过适配器停止，无遗留监听；Git 发布状态以实际提交及远端引用为准。下面的 v1.0.2 / v0.1.0 内容保留为历史记录，其中独占授权与六工具描述已经由本节的共享输入与十工具行为替代。

## Webapp/Desktop 工具身份修复（2026-11-24）

- 修复原先仅接受 `PLATFORM=local` 导致 Desktop owner 对话在 Python 层被拒绝的问题。
- 核对同一参考 Hermes commit `8c0fe7fe9af01ffbbdc718bc8e30e76e9a6e7316`：`tui_gateway/server.py::_set_session_context` 为 Webapp/Desktop 绑定 source、session key、UI session ID 和 profile，可能不填 platform 与 actor；`tui_gateway/session_transports.py::_session_auth_user_id` 从宿主会话记录读取认证后的机器 owner。
- 支持两条可信路径：显式绑定 local/desktop 的机器 owner；或 source=desktop 且任务局部 UI session ID、session key 与当前宿主认证记录匹配。第二条路径同时检查 profile 目录，不导入/启动新的 gateway，不接受模型参数或环境变量补身份。
- 匿名会话、其他 owner、错配 session key、其他 source/profile、动态清空 actor 后借用网页记录仍被拒绝。default 启动 profile 与 in_process 的原有限制保留。
- `coder_read_output` 新增 `handoff.owner`、`handoff.label`、`handoff.authorized`；label 与现有页面选择器一致。页面人工交接、跨对话隔离、人工接管撤权、最新 cursor 和投递去重保持有效。
- 当前 `tests node check`：类型检查、**99/99 Node 测试**与生产构建通过；`tests bridge check`：**22/22 Python 测试**通过，含新增 Webapp/Desktop 身份契约用例及真实 Node/Unix socket 桥接测试。
- 本次没有重跑浏览器或 tmux 集成，没有安装到真实 Hermes、重载线上插件或操作真实 Coder 会话。Webapp 身份测试使用按参考源码构造的宿主替身，不代表目标站点实际验收。
- dsh-coder 仅核对工具入口：其 owner 来自 DSH 宿主 `exec.agent.id`，没有 Hermes 的 platform/profile 准入检查；本次未修改 dsh-coder。

## 1.0.2 更新（2026-11-24）

- 版本号与 dsh-coder 统一为 1.0.2，包清单、插件清单、后端声明和构建注入的页面版本保持一致。
- 同步用户已确认的 dsh-coder 1.0.2 外观：去掉灰色外框及额外内边距，桌面端上、左、右留白为 24px，窄屏为 14px；页头对齐，卡片自身样式保留。
- `src/client/session-board.css` 与已确认的 dsh-coder 对应文件逐字节一致。
- 本次类型检查、99 项自动化测试和生产构建通过。未重跑历史 25 项浏览器业务流程、Python 和 tmux 集成；下文相关证据属于 0.1.0 基线记录。
- 既有的 Coder API 超时调整保留在当前工作区中，本次未改动该文件。
- 插件管理页描述改为面向使用者的能力介绍，统一写入 Python 插件、后端声明和包清单。
- 使用当前工作区构建 `artifacts/hermes-coder-1.0.2.tar.gz`，SHA256 见同名 `.sha256`。安装包独立解压与 Node 核心启动校验使用下文所述 `scripts/verify-package.py`。
- 新包未安装到目标 Hermes，真实站点效果仍需安装后确认；本次不提交或推送代码。

## 0.1.0 基线验收记录

以下为 2026-11-23 的初始实现证据与兼容限制，历史包名、截图及入口大小不代表 1.0.2 的当前产物。实施目录：`/home/coder/workspace/hermes-coder`。

## 实现结果

基于 dsh-coder 1.0.0（`86be6e68754d5533ed130e8ab69fa9e645ed9c10`）保留现有 UI、工作区逻辑、PTY 和会话控制。新增 Hermes Webapp 页面注册、原生 Python 工具、认证 API、私有 Unix socket 桥接、共享 Node 核心、构建和发行打包。

页面与工具共用机器 owner 的 Coder 登录和 SessionControl；不同对话的输入权单独授权。默认内存 Token，可选私有文件保存；未授权、跨对话、过期读屏及未知结果不自动重放的边界继续保留。

参考 Hermes 源码：`8c0fe7fe9af01ffbbdc718bc8e30e76e9a6e7316`。本地使用独立 Node 24.22.3 与项目 Python 3.14 虚拟环境，没有替换系统 Node 或安装另一套浏览器工具链。

## 自动化结果

| 检查 | 结果 | 证据与边界 |
| --- | --- | --- |
| TypeScript 类型检查 | 通过 | `tests node check` 执行 `tsc --noEmit` |
| Node / 前端状态 / 核心回归 | **99/99 通过** | 同次 `tests node check`，0 fail、0 skipped；含工具、sidecar、输入权、去重、凭证、协议与状态测试 |
| 生产构建 | 通过 | Node 核心、单 ESM 页面及六工具定义；检查共享 React、外部导入白名单、无 DSH transport 和入口大小 |
| 隔离 tmux 集成 | **6/6 通过** | 独立 socket，发现/启动/保留、预览及控制；未接入用户会话 |
| Python 桥接与宿主契约 | **19/19 通过** | 真实 Node/UDS 生命周期、多 Python 进程租约、权限、未知 socket 保留、流取消、身份、注册冲突和 API 白名单 |
| 本地浏览器流程 | **25/25 通过** | 真实构建入口、xterm、Python API 和 Node 核心，使用合成 Coder 与 SDK/宿主上下文适配夹具 |
| 浏览器未处理 JS 异常 | **0** | Playwright `pageerror` 监听，最终流程返回 `pageErrors: []` |
| 同数据 UI 采样对照 | 通过 | 同一浏览器、1600×1000、相同合成数据，对照当前 dsh-coder 源码渲染 |
| 390px 窄屏 | 通过 | 指挥台容器无横向溢出，已保存亮暗截图 |

Node、Python 和集成检查通过 `.team-ai.json` 声明的统一测试 dispatcher 执行。浏览器流程脚本为 `tests/hermes-ui.playwright.js`。

Python 宿主准入和 SDK 使用适配替身，不能称为完整真实 Hermes 0.23.3 验收。跨进程租约测试说明本桥可复用同一私有核心，不代表任意多 worker 的完整宿主部署已验收。

## 浏览器覆盖

1. 五个统计入口、会话卡片、卡片/列表切换、分组和筛选。
2. 跟随宿主暗色主题、手动主题覆盖。
3. 六个工具：工作区列表、五槽列表、已有槽复用、读屏、任务投递、中断。
4. xterm 真实挂载，输入输出经过 Coder 模拟 PTY → Node → Python → 浏览器链路。
5. 未人工交接前拒绝投递；页面选择对话并授权后可投递。
6. 重复 requestId 返回同一结果，另一对话不能借用授权。
7. 人工接管撤销工具输入权，最大化和关闭视图不删除会话。
8. 不支持的 profile 有明确错误，退出登录使工具登录失效并清空前端密码字段。

模拟的 `coder_start_session` 复用已有槽位；实际启动新 tmux 的行为由隔离集成测试覆盖。没有把模拟终端称为真实 Claude/LLM 调用。

## UI 对照证据

对照当前 dsh-coder 源码组件与三个原样式层，在同容器、同数据下采样五个区域：`.dc-topbar`、`.dc-board-metrics`、`.dc-board-controls`、首个 `article`、`.dc-board-footer`。

采样比较位置和尺寸（x/y/width/height）、文字色、背景色、字号与 padding，结果为 `geometryMatches: true`。这是有限区域的几何/样式检查，不是整页逐像素相等断言。

本地截图位于 `.test-runtime/screenshots/`，不随运行安装包分发：

- `hermes-light-wide.png`：新版亮色指挥台。
- `dsh-baseline-light-wide.png`：同数据 dsh-coder 基线。
- `hermes-dark-wide.png`：新版暗色指挥台。
- `hermes-terminal-dark-wide.png`：黑底实时终端。
- `hermes-dark-narrow.png`、`hermes-light-narrow.png`：390px 窄屏。

已实际查看亮色宽屏、暗色终端和暗色窄屏图，保留原有统计卡、筛选栏、会话卡及终端布局。

## 目标站点的检查范围

已使用用户提供的信息进行只读登录和检查：

- HTML 标记为新版 `webapp`，profile 为 `default`。
- `/api/status` 报告版本 0.23.3。
- `/api/desktop-plugins/root`、`list`、`read` 可用。
- 存在 ID 为 `coder` 的旧原型，UI 与本次保留的指挥台不同；其 overview API 可读。

未修改目标站点文件、配置或插件状态；未停用旧原型，未安装新包，未重启真实服务。真实 Coder 工作区未进行启动、停止、更新或输入投递。用户提供的密码、Token、Cookie 均未写入项目文档和安装包。

## 部署前尚未验收

- 目标实际安装后的共享 React、路由挂载、插件协调与启用。
- 目标的真实隔离模式和反向代理是否持续逐块传输终端输出。
- 真实 Hermes 对话是否绑定本插件要求的 owner/profile/platform ContextVar 及 conversation_id。
- 真实 Coder 的专用测试工作区写操作与真实模型工具调用。

当前实现要求 default 启动 profile 和 in_process 后端；host 隔离、次级 profile 及缺少可信身份接口会明确拒绝。工具依赖 `_VAR_MAP` 等私有宿主接口，Hermes 升级需要复核。普通 `ctx.rest` 请求取消只能停止等待，无法撤销宿主已发请求。

## 本次修复和清理

修正了旧测试与当前卡片 UI、刷新默认值的差异，以及模拟 cc 启动器兼容问题；没有为满足陈旧断言改回旧 UI。修复了 sidecar 关闭时 Unix socket 替换文件保护、Python 启动失败回收和最后租约清理、非法 JSON 代理、同名 ContextVar 冒充，以及浏览器夹具的共享 React 静态导出。

最终本任务 Playwright 会话已关闭，`playwright-cli list` 显示无浏览器；夹具 3230 与模拟 Coder 3231 已通过 adapter 停止且无监听；私有 sidecar 的 daemon 运行记录已清理。未执行 Git stage、commit、push 或任何线上发布。

## 发行包检查

发行包由 `scripts/pack-current.mjs` 生成，采用固定文件清单；SHA256 写入同名 `.sha256` 文件。独立解压校验已通过：16 个发行文件、六个工具、前端入口 471,317 字节；核心在没有 node_modules 的新目录中成功启动并正常停止，私有 socket 已清理。

`scripts/verify-package.py` 检查完整文件清单、无链接/路径越界、版本和六工具一致性、Python 语法，并在新的临时目录中直接启动打包后的 Node 核心，检查认证、健康、登录初始状态和工具定义后正常停止。该检查不需要解压目录中的 node_modules，也不操作真实工作区。最终包的具体 SHA256 以同名 `.sha256` 文件及 `artifacts/hermes-coder-0.1.0.verification.json` 为准。

执行时使用：

```bash
python3 -I /absolute/path/hermes-coder/scripts/verify-package.py \
  /absolute/path/hermes-coder/artifacts/hermes-coder-0.1.0.tar.gz \
  --node /absolute/path/node
```
