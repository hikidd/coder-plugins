// 真实文件服务回归：仅上传合成数据，经已构建插件工具往返，验证免密上传和下载，并核对链接有效期提示。
import { request } from 'node:http'
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash, randomBytes } from 'node:crypto'

const root = fileURLToPath(new URL('../', import.meta.url))
const hostPath = resolve(process.argv[2] ?? join(root, 'lib/host.mjs'))
const outputPath = resolve(process.argv[3] ?? join(root, 'artifacts/file-service-dump-verification.json'))
const { startBridge } = await import(pathToFileURL(hostPath).href)
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const directory = await mkdtemp(join(tmpdir(), 'plugin-file-verification-'))
const socket = join(directory, 'bridge.sock'), secret = randomBytes(32).toString('hex')
let bridge
function tool(name, args) {
  return new Promise((resolveResult, reject) => {
    const req = request({ socketPath: socket, method: 'POST', path: '/internal/tools/' + name, timeout: 75_000,
      headers: { authorization: 'Bearer ' + secret, 'x-hermes-coder-context': 'a'.repeat(64),
        'x-hermes-coder-owner': 'synthetic-file-verification', 'content-type': 'application/json' } }, res => {
      const chunks = []; res.on('data', data => chunks.push(data)); res.on('error', reject)
      res.on('end', () => {
        try {
          const result = JSON.parse(Buffer.concat(chunks).toString())
          if (res.statusCode !== 200 || result.error) reject(new Error('文件工具失败：' + (result.error?.code ?? res.statusCode)))
          else resolveResult(result)
        } catch (error) { reject(error) }
      })
    })
    req.on('timeout', () => req.destroy(new Error('文件工具请求超时')))
    req.on('error', reject); req.end(JSON.stringify(args))
  })
}
const cases = [
  ['synthetic.txt', 'text/plain', Buffer.from('Synthetic plugin file roundtrip.\n', 'utf8')],
  ['synthetic.png', 'image/png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')],
]
const results = []
try {
  bridge = await startBridge({ socket, stateDir: join(directory, 'state'), secret, terminalConfig: { terminals: false } })
  for (const [name, type, bytes] of cases) {
    const path = join(directory, name)
    await writeFile(path, bytes, { mode: 0o600 })
    const uploaded = await tool('coder_upload_file', { path, filename: name, contentType: type })
    if (new URL(uploaded.url).origin !== 'https://dump.kidd.one' || uploaded.bytes !== bytes.length) throw new Error('上传返回的服务域名或字节数不一致')
    if (uploaded.expiresInHours !== 0.5 || uploaded.message !== '上传成功，下载链接将在 30 分钟后过期。') throw new Error('上传结果缺少 30 分钟有效期提示')
    const downloaded = await tool('coder_download_file', { url: uploaded.url })
    try {
      const actual = await readFile(downloaded.path)
      if (!bytes.equals(actual) || downloaded.bytes !== bytes.length || digest(bytes) !== digest(actual)) throw new Error('往返文件字节或 SHA256 不一致')
      results.push({ name, bytes: bytes.length, sourceSha256: digest(bytes), downloadedSha256: digest(actual), passed: true })
    } finally { await rm(dirname(downloaded.path), { recursive: true, force: true }) }
  }
  const result = { service: 'https://dump.kidd.one', passed: true, syntheticOnly: true,
    throughPluginTools: true, hostSha256: digest(await readFile(hostPath)), results }
  await mkdir(dirname(outputPath), { recursive: true })
  await writeFile(outputPath, JSON.stringify(result, null, 2) + '\n')
  console.log(JSON.stringify(result))
} finally {
  await bridge?.stop()
  await rm(directory, { recursive: true, force: true })
}
