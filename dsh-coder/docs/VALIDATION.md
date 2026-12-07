# DSH 插件验证

此公开候选不携带私有环境的验收记录或截图。源码测试仅使用合成数据，不能替代目标 DSH 宿主验收。

在本目录的上一级 `dsh-coder/` 使用 Node >=24.9.0 执行：

```sh
npm ci --registry=https://registry.npmjs.org/
npm run check
npm run test:integration
npm run pack:current
python3 -I scripts/verify-package.py artifacts/dsh-coder-1.0.13.tgz
```

集成测试需要 Python 3、tmux 及隔离的测试会话。文件服务单元测试使用模拟响应，检查请求不携带鉴权头、旧上传环境变量不影响行为，以及链接 30 分钟过期的提示。可选的真实文件服务验证只传输合成数据。版本升级后，包文件名应与 `package.json` 保持一致。
