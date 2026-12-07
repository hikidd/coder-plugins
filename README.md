# dsh-coder 发布分支

`dsh` 分支包含 DeepSeek Harness 的 Coder 插件和 Release 工作流。版本标签从 `dsh` 分支的发布提交创建。Hermes 插件包位于同仓的 `main` 分支。

## 安装 DSH 插件

`dsh-coder` 1.0.13 需要 Node.js `>=24.9.0` 和 DeepSeek Harness `>=0.2.2-rc.1,<0.3.0`。从源码构建获取 `dsh-coder-1.0.13.tgz` 和 `dsh-coder-1.0.13.tgz.sha256`，也可在对应版本发布后从 GitHub Release 下载。在归档所在目录校验后安装。命令中的 `YOUR_PROFILE` 和安装包路径须替换为实际值。 [GitHub Releases](https://github.com/hikidd/coder-plugins/releases)

```sh
sha256sum -c dsh-coder-1.0.13.tgz.sha256
# macOS 可使用 shasum -a 256 -c dsh-coder-1.0.13.tgz.sha256

dsh plugin --profile YOUR_PROFILE add /absolute/path/dsh-coder-1.0.13.tgz
```

## 构建与发布

从 `dsh` 分支选定发布提交并创建 `dsh-coder-v1.0.13` 格式的标签。标签版本须与 `dsh-coder/package.json` 一致。GitHub 收到标签后，工作流从该标签检出源码，在 `dsh-coder/` 中构建，将 tgz 和 SHA256 文件附到对应 Release。 [Release 工作流](.github/workflows/dsh-release.yml)

`dump.kidd.one` 上传和下载均免密，下载链接 30 分钟后过期。本地开发和运行条件见插件文档。 [DSH README](dsh-coder/README.md)
