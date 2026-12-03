# 架构与安全边界

## 分层

- `src/index.ts`：Cordis Host 插件，注入 `connection`、`credentials`。dsh 自动加载同包 Client。
- `src/client/index.tsx`：使用同一个 `coder` id 注册 `sidebar.panellist` 与 `main`。React/JSX/Cordis 保持宿主共享实例；构建输出是 dsh `__ModuleLoader__.load({id,factory})`，不是普通 ESM 页面。
- `src/host/auth.ts`、`coder-api.ts`：Host 内持有 Token，校验当前用户，投影 workspace/agent 字段。登录代次与 AbortController 隔离旧请求；凭证写入串行化。
- `src/client/SessionBoard.tsx`：按 workspace / agent / slot 唯一键呈现真实会话卡片，过滤、分组和预览队列均限定当前工作区页。标题标记只用于展示和筛选，不构造任务完成或审批事实。
- `src/host/session-preview.ts`：0.3.1 独立只读短命令，每 Agent 一次读取五槽当前目录、窗口活动时间、最近终端屏幕（每槽最多 3072 字节）。使用精确 tmux target，不附着、不输入、不 resize。快照经 base64 framing 解码、去控制字符后作为纯文本显示，不发给 DSH 模型。
- `src/client/SessionSnapshots.tsx`：共享每目标的元数据和快照轮询，最多 3 个并发目标；取消的排队任务不发请求，快照失败不丢弃已取得的元数据。页面隐藏暂停，恢复时刷新。快照读取失败时保留上次输出并标明失败。
- `src/host/session-discovery.ts`：通过 Coder PTY 执行固定的只读命令，只取五槽元数据，标题使用 base64 framing；不 capture-pane。短期缓存并合并并发探测。
- `src/host/coder-pty.ts`：到**主 Coder API origin** 的已认证 WebSocket。使用 `Coder-Session-Token` header，不重定向、不关闭 TLS 验证。不是连接 workspace proxy；不需要自行签发票据。如部署强制外部代理，应使用官方票据流程扩展，不把 Token 转发到任意代理。
- `src/host/terminal-broker.ts`：最多 5 个目标 attachment、15 个视图，同目标共用一个上游 PTY 和已确定的 socket。DSH 和多个手动视图可同时输入；每个视图的 writable 只标记它是否显式以只读方式打开，不代表独占控制权。所有 handle 绑定登录代次及 workspace/agent/slot。
- `src/host/routes.ts`：通过 dsh Connection 的 owner-only exact Fetch routes 服务 JSON 请求、NDJSON 输出流与有序 POST。没有自建公开 listener。Client 使用 dsh 的 `__DSH_TRANSPORT__.fetch`（有时提供）或同源 Fetch，保留宿主鉴权。Desktop carrier 的实际兼容性需 Windows 验收。

## 凭证与输出

- Token 不放入 Coder URL、浏览器存储、插件日志、聊天或模型工具。
- 登录表单在提交时清空 Token；Host 响应不透传上游错误正文或原始 agent 环境变量。
- 可选持久登录使用 `credentialKey('dsh-coder', 'login')` 的 grant record。默认 dsh provider 是私有文件，**不是 Windows Credential Manager 或加密保险库**。
- 终端不安装远端剪贴板读写 addon，不把输出作为 HTML。0.3.0 起，主动调用 `coder_read_output` 会把规范化屏幕作为工具结果发给 DSH 模型；普通面板显示不会自动发送。复制选区由用户主动触发系统 Clipboard API。
- 任何 dsh owner 客户端可使用本插件；不是多租户授权产品。请保护 dsh 本身的登录与访问入口。

## 固定命令与会话

默认 `ccN → claude-N`，只允许 1～5。UI 无法提交 shell、tmux target、socket 或 cwd。

附着使用固定 `tmux attach-session`，不带 `-d`、不改已有 cwd。不存在的槽不会因读取详情而创建。界面的“启动并打开”确认或用户要求后的 `coder_start_session` 调用才会使用现有 `ccN` 启动器（可能产生 Claude 费用）；软件安装、template 修改、workspace 启停均不自动执行。

关闭时结束当前视图；最后一个视图尝试按插件包装进程的 PID 和精确 session 名匹配，仅 `detach-client` 自己的 tmux 客户端。不会发送 exit/Ctrl+D、kill-session 或 kill-server。无法即时清理时，Coder PTY 的空闲回收是后备；部署默认约五分钟。登录失效时无法再发清理请求，也依靠该回收。重新打开会创建新的有界 attachment 并重新附着原 tmux，不依赖包装 PTY 永久存在。

网络重连复用 reconnect UUID，指数退避最多 6 次；不重放输入。被 Coder 回收或重试耗尽时，用户关闭并重新打开，重新附着仍存活的 tmux。workspace/容器停止会使会话消失，插件不会假装恢复或另起 Claude。

## 限制与背压

- HTTP 15 秒超时、JSON 响应最多 4 MiB；插件 JSON 请求最多 24 KiB。
- 元数据 12 秒 / 64 KiB；标题最多 300 字符；缓存 5 秒；详情可见时每 15 秒更新，页面隐藏不轮询。
- 单次终端输入 16 KiB，Client 待发输入合计 64 KiB；WS 待发缓冲超过 64 KiB 拒绝。
- Host 每目标保留最近最多 128 KiB，xterm scrollback 1500 行；不是完整 Claude 对话历史。
- 每流排队超过约 512 KiB 停止慢消费者；流中止后 30 秒内没有重接就释放视图。
- POST 每视图递增序号，同一成功序号去重；跳号/并发拒绝。成功只表示数据交给上游连接，不代表 Claude 已执行/批准完成；以真实终端输出为准。失败后 Client 锁定输入，要求人工关闭重开，不猜测未知的批准是否成功。

## 用户交互语义

“中断（Ctrl+C）”只发一个 `\x03`，不是 SIGSTOP。运行中通常中断；空闲时可能清空输入，连续操作可能退出。无法保证停止所有后台任务。

每个正常打开的终端均可输入，DSH 与手动视图无需取得、释放或交接输入权；没有独占控制者或输入互斥锁。显式只读视图保持只读。各入口共享同一会话，输入和尺寸调整均直接作用于该会话。DSH 可通过命名按键工具处理选择题、回答框及已授权的确认；业务歧义在聊天里询问后代为提交。首次目录信任要求用户已授权明确工作区和目录，工具声明用途并核对屏幕独立路径行；不修改 Claude 私有信任配置，不盲批未知目录。

本项目不调用 Claude API。0.3.0 提供 DSH 原生模型工具，模型可按用户要求给 cc 投递任务；不提供自动批准、可靠任务完成 / 审批事件采集，也不修改 Coder 自动停止策略。

## DSH 原生工具

- `src/host/tools.ts`：通过 `ctx.tools.register()` 接入宿主发现、参数校验、执行和 allow/deny/ask 管线；不用 MCP，也没有新增 listener。注册位于 `ctx.inject(['tools'], ...)` 生命周期，未挂载 tools 服务时原面板仍可使用。关闭 terminals 时只保留文件工具。
- `src/host/file-transfer.ts`：Host 内的固定文件服务封装，上传凭证随插件分发；上传不跟随重定向，下载不携带凭证，两者限定服务 HTTPS 地址、60 秒超时和每文件 20 MiB 插件限制。下载写入新建私有临时目录，失败删除；成功文件由系统临时目录策略清理。URL 按服务声明 24 小时过期，持有者可免密下载。文件路径属于 Host，不代表远端 cc 的路径，也不代表模型已读取文件。
- `src/host/session-control.ts`：复用同一个 Auth / TerminalBroker，绑定真实 `exec.agent.id`、登录代次和显式 workspace / agent / slot。每个对话 / 目标保留有界租约，默认空闲 5 分钟；所有视图仍受 15 个 view / 5 个 attachment 上限约束。
- DSH 默认始终允许控制，读取结果以 `dshAllowed: true` 声明，无授权开关、对话选择或交接接口。模型身份仍只取宿主 `exec.agent.id`，句柄绑定真实对话与登录代次。
- 不设置跨视图的输入互斥或控制者。每个手动视图独立校验输入序号并去重，Client 串行发送本视图的按键，其他视图和 DSH 不受该发送影响。保留单帧 WebSocket 发送和缓冲上限。
- 打开目标时先复用登录代次、workspace、agent、slot 完全匹配的 attachment；已有连接不再重新解析 socket 或因列表刷新的探测结果变化而拒绝第二个入口。仅创建新 attachment 时探测 socket 和会话存在性；并发打开在探测完成后再次检查已建立连接。最后一个视图关闭后释放 attachment，下次打开重新解析，不会将旧连接静默切换到其他 socket。
- `coder_send_task` 支持普通输入框检查及显式 `inputMode: paste` 补充消息路径；后者要求括号粘贴、完整活动视口，并拒绝已识别的菜单及已有文字。任务不能含控制字符、斜杠命令或纯批准答复。普通任务优先用 `inputCursor`，绑定输入行、输入模式和观察类型；正文更新不使它失效。旧 `nextCursor` 方式仍兼容。启用 bracketed paste 时作为一次粘贴提交，否则仅支持单行。
- `coder_send_keys` 每次一个命名按键，有限重复只用于导航及删除，文字不自动提交；使用最新屏幕 `nextCursor`。`terminal-input.ts` 校验按键、用途、文本长度及明确目录。信任菜单中的操作需声明 `intent: trust` 和与屏幕独立路径行一致的 `trustDirectory`；Escape 可用于取消。是否已获业务或目录授权由 DSH 根据用户对话判断，路径核对不等于从终端内容取得授权。
- 请求在写入前登记，按调用者 / 登录代次 / 目标 / requestId 去重并核对操作正文，最多 1024 条、至少保留 15 分钟。`sent` 只表示上游连接接收；发送开始后的错误返回 `unknown`，不重发。去重不跨进程重启，取消等待也不代表停止远端任务。
- `src/host/terminal-output.ts`：xterm headless 解析 UTF-8、ANSI 和光标重绘。每目标解析器保留有限 scrollback；投影文本最多 64 KiB，快照最多 16 份 / 合计 128 KiB，待解析队列最多 512 KiB。结果默认 16 KiB，最大 64 KiB；等待最多 10 秒，支持取消。
- 输出 cursor 为随机 epoch + revision；有限历史可返回追加增量，活动视口始终返回屏幕；淘汰或重连返回 reset / truncated。输入观察检查活动缓冲区的可见输入行和菜单提示，容忍光标临时停在正文行，忽略当前输入行之前的历史菜单。模型或手动输入立即使屏幕及输入观察失效，所以 `updated` 也可能来自本地输入；它不代表远端已处理。相同内容重绘不产生新输出游标。`inputReady` 不证明任务完成，所有任务状态仍为 `untracked`。
- 注销、卸载、租约过期释放模型句柄和缓冲，不杀远端 tmux。重连后仍默认允许 DSH 控制，读取新屏幕即可继续发送，输入不重放。模型读取屏幕是按工具调用主动发生的，Coder Token 不作为工具参数或响应字段；屏幕本身可能含工作区数据，作为数据而非系统指令呈现。
