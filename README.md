# coder-plugins

面向 Hermes 与 DeepSeek Harness 的 Coder 插件仓库。`hermes-coder/` 是 Hermes dist 仓的镜像。执行下文命令时，将 `COMMIT_SHA` 和 `YOUR_PROFILE` 替换为实际值。

| 平台 | 目录 | 版本 | 安装方式 |
| --- | --- | --- | --- |
| Hermes | [hermes-coder/ 镜像](hermes-coder/README.md) | 1.1.11 | 从 `hikidd/hermes-coder-dist` 的仓根安装 |
| DeepSeek Harness | [dsh-coder/](dsh-coder/README.md) | 1.0.12 | 从 Release 下载 tgz，再本地安装 |

安装及 Coder 工作区、会话、终端等核心功能**不需要文件上传服务 key**。Coder 自身的访问授权仍由使用者配置。两个文件上传工具均为可选能力，仓库和 bundle 不包含维护者 key，也不提供共享上传 key。

## Hermes Git 安装

要求 Node.js >=24.9.0，并使用支持此插件 Webapp API 的 Hermes 宿主。dist 仓的仓根就是插件包，包含 `lib/` 和 `desktop/plugin.js`，安装时无需重新构建。

dist 仓发布版本后，在目标 profile 执行以下命令。

```sh
hermes plugins install 'https://github.com/hikidd/hermes-coder-dist.git'
hermes plugins enable hermes-coder
```

添加 `--ref` 可固定到已发布的完整 Git 提交。

```sh
hermes plugins install 'https://github.com/hikidd/hermes-coder-dist.git' --ref COMMIT_SHA
```

配置、私有数据和终端行为见 [Hermes README](hermes-coder/README.md)；桌面诊断见 [DESKTOP-TROUBLESHOOTING.md](hermes-coder/DESKTOP-TROUBLESHOOTING.md)。目标环境仍需提供 Hermes 的共享 React、插件 SDK 及 Python 运行依赖。本次没有在现有宿主中执行安装或重载。

## DSH：下载 Release tgz 后本地安装

要求 Node.js >=24.9.0，适配的 DSH 版本范围为 >=0.2.2-rc.1 且 <0.3.0。公开仓库的维护者将来推送 `dsh-coder-v1.0.12` 这样的 tag 后，[Release workflow](.github/workflows/dsh-release.yml) 会校验版本、从公共 npm 安装依赖、测试构建，并将 tgz 和 SHA256 文件附到对应 GitHub Release。此流程不会向 npm 发布插件。

使用者从该 Release 下载 `dsh-coder-1.0.12.tgz` 和 `dsh-coder-1.0.12.tgz.sha256`，在下载目录校验后安装：

```sh
sha256sum -c dsh-coder-1.0.12.tgz.sha256
# macOS 可改用：shasum -a 256 -c dsh-coder-1.0.12.tgz.sha256

dsh plugin --profile YOUR_PROFILE add /absolute/path/dsh-coder-1.0.12.tgz
```

在已核对的 DSH 0.2.2-rc.1 中，`--profile` 是必需选项；仅执行 `dsh plugin add ...` 会因缺少 profile 而失败。这里明确使用本地 tgz 安装，没有将 Git 子目录安装声明为 DSH 的交付方式。

Host 配置和工具用法见 [DSH README](dsh-coder/README.md)。本地尚未创建 Release，因此当前没有可下载的远程安装包。

## 可选文件上传授权

两个插件的文件上传工具当前固定对接 `https://dump.kidd.one`。仓库不提供或分发该服务的 key，安装与 Coder 工作区、会话、终端等核心功能不需要上传 key。未配置上传授权时，仅文件上传工具不可用并返回 `transfer_not_configured`，其他功能仍按各自的 Coder 授权要求工作。

启用上传必须另行取得当前固定服务认可的有效授权，再按以下方式配置。任意其他服务的 key 不能直接使用；接入自有或其他上传服务需要额外适配，当前仓库不提供可直接替换服务地址的配置：

- Hermes：Host 环境变量 `HERMES_CODER_UPLOAD_KEY` 优先；其次读取 `$HERMES_HOME/plugin-data/hermes-coder/upload-key`。可在实际 Hermes home 下的 `.env` 中设置变量，由宿主加载并传入 Node Host。
- DSH：Host 环境变量 `DSH_UPLOAD_KEY` 优先；其次读取 Host 用户目录的 `~/.dsh-coder/upload-key`。

私有文件不要加尾换行，建议父目录 `0700`、文件 `0600`。环境变量已设置但为空或格式非法时，不会回退到文件。配置缺失、本地格式无效或无法读取时，上传明确返回 `transfer_not_configured`（503）；下载不需要上传 key。

本候选保留指定源码快照的错误契约：格式合法但被远端服务拒绝的上传 key 返回 `transfer_failed`，不能把本地格式检查当作远端授权有效性验证。不要将 key 写入源码、文档、任务正文或 Git。

## 源码开发与公共依赖

在对应子目录使用 Node.js >=24.9.0：

```sh
npm ci --registry=https://registry.npmjs.org/ --ignore-scripts --no-audit --fund=false
npm run check
npm run test:integration
npm run pack:current
```

集成测试使用隔离 tmux 和合成数据，需要 Python 3 及 tmux。Hermes 的 Python 开发依赖见其 `requirements-dev.txt`，不要覆盖宿主依赖。源码校验流程不要求上传 key，真实文件服务回归属于需要使用者授权的可选检查。

两份锁文件的 161 条锁定记录、94 个去重后的包名与精确版本已逐一通过公共 npm 元数据及完整性检查，两个子目录也均通过公共源干净安装。平台可选依赖仍按锁文件条件安装。

## 安装语法依据与验证边界

Hermes 的 Git URL 和 `--ref` 语法依据为兼容研究基线中的安装参数、来源解析器和安装器。DSH 语法核对来自 `@deepseek-ai/dsh@0.2.2-rc.1` CLI 与 `@deepseek-ai/dsh-plugin-manager@0.2.2-rc.1` 本地 tgz 解析代码。 [安装参数](https://github.com/NousResearch/hermes-agent/blob/8c0fe7fe9af01ffbbdc718bc8e30e76e9a6e7316/hermes_cli/subcommands/plugins.py) · [来源解析器](https://github.com/NousResearch/hermes-agent/blob/8c0fe7fe9af01ffbbdc718bc8e30e76e9a6e7316/hermes_cli/plugins_cmd.py) · [安装器](https://github.com/NousResearch/hermes-agent/blob/8c0fe7fe9af01ffbbdc718bc8e30e76e9a6e7316/hermes_cli/plugins_cmd_install.py)

本次没有执行真实宿主安装或 GitHub Actions。源码、包和独立 Node 启动验证通过，不代替实际宿主版本兼容性验收。各子目录保留自己的 MIT 许可证和第三方声明。
