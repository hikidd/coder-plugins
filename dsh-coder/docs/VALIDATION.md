# DSH 插件验证

此公开候选不携带私有环境的验收记录或截图。源码测试仅使用合成数据，不能替代目标 DSH 宿主验收。

在本目录的上一级 `dsh-coder/` 使用 Node >=24.9.0 执行：

```sh
npm ci --registry=https://registry.npmjs.org/
npm run check
npm run test:integration
npm run pack:current
python3 -I scripts/verify-package.py artifacts/dsh-coder-1.0.12.tgz
```

集成测试需要 Python 3、tmux 及隔离的测试会话。真实文件服务验证是可选操作，需要使用者自行配置上传授权，只允许传输合成数据；默认检查不依赖该授权。版本升级后，包文件名应与 `package.json` 保持一致。
