# dsh-coder

DeepSeek Harness 的原生 Coder 插件，版本 **1.0.13**。提供工作区卡片、会话状态、持久终端、多视图及对话控制工具。

本目录位于 `dsh` 分支，包含完整源码、测试和 `lib/`。安装时从 GitHub Release 下载 tgz，再在本地使用 `dsh plugin add`。 [安装与发布说明](../README.md)

## 运行条件与配置

- Node.js >=24.9.0，DeepSeek Harness >=0.2.2-rc.1 且 <0.3.0。
- Coder 工作区管理需要 Coder 地址与访问授权。
- 工作区的持久终端需要实际 tmux 和启动器配置。可信 Host 配置示例见 [examples/cordis.patch.yml](examples/cordis.patch.yml)。

Host 配置支持 `directory`、`sessionPrefix`、`tmuxSocket`、`terminals`。根据实际工作区修改目录和会话命名；前端不接受任意启动命令。Token 默认保留在内存，可通过 DSH Credentials 记住登录；其默认实现为私有文件，不是加密保险库，不应加入 Git。

## 使用

先选择明确工作区和会话，调用 `coder_read_output` 获取最新终端，再发送任务或按键。交互菜单使用最新控制游标；`unknown` 时先观察，不自动重投。`coder_interrupt` 发送一次 Ctrl+C，关闭终端视图不会结束远端会话。结束会话需要明确目标并保留原有确认和身份检查。

工作台提供列表/卡片、状态筛选、亮暗主题和多个终端视图。更多内部结构与交互说明见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) 和 [docs/TERMINAL-INTERACTION.md](docs/TERMINAL-INTERACTION.md)。

## 文件传输

上传和下载均使用 `https://dump.kidd.one`，均免密。上传成功会提示下载链接将在 30 分钟后过期，并返回 `expiresInHours: 0.5`。单文件上限为 20 MiB，传输超时 60 秒。Host 路径指 DSH 宿主上的文件。

## 开发与发行

在本目录执行：

```sh
npm ci --registry=https://registry.npmjs.org/
npm run check
npm run pack:current
```

`pack:current` 在本地生成 `artifacts/dsh-coder-1.0.13.tgz` 和对应 SHA256。公开候选不携带这些临时归档或截图。仓库根目录的 Release workflow 仅由 `dsh-coder-v*` tag 触发，校验 tag 与本目录版本一致后构建 tgz，并上传到该 tag 的 GitHub Release；不会发布到 npm。

测试说明见 [docs/VALIDATION.md](docs/VALIDATION.md)。许可证见 [LICENSE](LICENSE)，第三方声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
