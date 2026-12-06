# hermes-coder

Hermes 的 Coder 插件，版本 **1.1.11**。在 Hermes 页面查看工作区、监控 cc 会话、读取终端输出，并通过对话发送任务、操作交互菜单或结束会话。

本目录包含完整源码、测试及可直接加载的 `lib/`、`desktop/plugin.js`。Git 子目录安装方式见[仓库根 README](../README.md)。安装不需要 npm 构建，也不需要上传服务 key。

## 运行条件

- Hermes 宿主提供 Webapp 插件 API、共享 React 与 `@hermes/plugin-sdk`。
- Node.js >=24.9.0；Python 桥接使用 Hermes 宿主已有的 FastAPI、httpx、anyio 环境，不把开发依赖直接安装进宿主。
- Coder 工作区和终端功能使用使用者自己的 Coder 地址与访问授权；不需要文件服务上传 key。
- 需要保持终端会话的工作区应具备相应的 tmux 与启动器；`terminals:false` 可关闭终端能力。

## 配置

| 变量 | 用途 |
| --- | --- |
| `HERMES_CODER_NODE` | Node 可执行文件的绝对路径；未设置时从 Host 的 PATH 查找 |
| `HERMES_CODER_TERMINAL_CONFIG` | 可信 JSON，可设置 `directory`、`sessionPrefix`、`tmuxSocket`、`terminals` |
| `HERMES_CODER_UPLOAD_KEY` | 可选的文件服务上传授权，仅上传工具使用 |

终端配置示例：

```json
{"directory":"/absolute/workspace/path","sessionPrefix":"claude-","tmuxSocket":"claude","terminals":true}
```

终端目录、前缀及 socket 应与实际工作区相符。配置来自管理员，模型工具不能修改启动参数。配置或构建产物变更后按宿主流程正常重载插件；不应强行替换仍在运行的其他实例。

Hermes 创建的 `0775` `plugin-data` 可直接使用。该目录须由当前运行用户持有，且权限不含 `o+w`。插件数据目录与 socket 父目录仍须为 `0700`。

Unix socket 优先放在当前 profile 的 `plugin-data/hermes-coder/run/`，路径达到 100 字节时回退到固定的 `/tmp/hermes-coder-<uid>/`。健康的旧 scratch 服务仍可只读借用。探测失败后，桥接核对进程的启动时间、UID、Node 可执行文件和当前 profile 的核心脚本路径，身份匹配时才回收孤儿核心并重新启动。

Coder Token 默认保留在内存；选择记住登录时，由当前 profile 的私有数据目录保存。该存储不是加密保险库，不应加入 Git。退出登录清理已保存登录和连接，不撤销服务端 Token。

## 对话与文件工具

提供 `coder_list_workspaces`、`coder_list_sessions`、`coder_start_session`、`coder_read_output`、`coder_send_task`、`coder_interrupt`、`coder_send_keys`、`coder_stop_session`、`coder_upload_file`、`coder_download_file`。

操作前读取指定会话的最新输出；菜单按键使用最新控制游标，重复请求使用同一 requestId。`unknown` 表示投递结果未知，先观察实际终端再决定下一步。Ctrl+C 仅中断一次；关闭视图不等于结束远端会话。工具需要可信 Hermes 上下文，涉及 Coder 工作区时保留原有登录和权限校验。

文件服务为 `https://dump.kidd.one`，单文件上限 20 MiB，传输超时 60 秒。Host 本地路径不是远端工作区路径；上传、下载成功也不意味着模型已经读取内容。下载不携带上传 key，临时链接按服务声明 24 小时过期。

上传工具是可选能力。使用者必须自行取得并配置自己有权使用的服务授权，仓库和发行产物不包含 key，也不提供维护者共享 key。可选配置方式：

- 在 `~/.hermes/.env` 设置 `HERMES_CODER_UPLOAD_KEY=...`；其他 profile 使用实际 Hermes home 下的 `.env`，并确认宿主将变量传给插件 Host。
- 环境变量未设置时，读取 `$HERMES_HOME/plugin-data/hermes-coder/upload-key`。`HERMES_HOME` 必须指向实际 profile。父目录建议权限 `0700`、文件 `0600`，原样保存且不要加尾换行。

每次上传重新读取配置；环境变量优先。配置为空、超过 4096 字符、含空格或控制字符时，在读取待上传文件及联网前返回 `transfer_not_configured`（503），不会回退到另一来源。下载和 Coder 核心功能不依赖该配置。已配置的格式合法 key 若被远端服务拒绝，保留源快照的 `transfer_failed` 错误契约。

## 开发与排查

在本目录执行 `npm ci --registry=https://registry.npmjs.org/`、`npm run check`。完整说明见 [VALIDATION.md](VALIDATION.md)，桌面问题见 [DESKTOP-TROUBLESHOOTING.md](DESKTOP-TROUBLESHOOTING.md)。测试目录包含合成数据和宿主适配夹具，不能替代真实宿主验收。

许可证见 [LICENSE](LICENSE)，第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
