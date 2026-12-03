# Hermes 插件验证

此公开候选不携带私有部署的验收记录或截图；本地候选检查结果见仓库根目录的核验报告。

在 `hermes-coder/` 使用 Node >=24.9.0 执行：

```sh
npm ci --registry=https://registry.npmjs.org/
npm run check
npm run test:integration
npm run pack:current
python3 -I scripts/verify-package.py artifacts/hermes-coder-1.1.9.tar.gz --node "$(command -v node)"
```

Python 桥接开发测试所需版本见 `requirements-dev.txt`，Python 测试使用隔离虚拟环境；不应覆盖 Hermes 宿主的依赖约束。浏览器夹具和真实 Hermes 宿主验收独立进行，不能由静态产物检查代替。

安装不需要执行 npm 构建：候选已包含 `lib/` 和 `desktop/plugin.js`。核心工作区与终端功能不需要上传服务 key；缺少上传配置时仅上传工具返回 `transfer_not_configured`，下载仍可独立使用。
