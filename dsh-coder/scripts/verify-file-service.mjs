// 仅上传合成数据，调用构建包的真实 DSH 工具管线，验证免密上传和下载，并核对链接有效期提示。
import { Context } from '@deepseek-ai/cordis'
import ToolsService from '@deepseek-ai/dsh-tools'
import { NativeToolExecutor } from '@deepseek-ai/dsh-tool-executor-native'
import { mkdtemp, writeFile, readFile, rm, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'

const root = fileURLToPath(new URL('../', import.meta.url))
const hostPath = resolve(process.argv[2] ?? join(root, 'lib/index.js'))
const outputPath = resolve(process.argv[3] ?? join(root, 'artifacts/file-service-dump-verification.json'))
const { apply } = await import(pathToFileURL(hostPath).href)
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const directory = await mkdtemp(join(tmpdir(), 'plugin-file-verification-'))
const ctx = new Context()
let number = 0
async function tool(name, args) {
  const batch = await ctx.tools.execute({ calls: [{ type: 'tool-call', id: `synthetic-${++number}`, name, arguments: JSON.stringify(args) }],
    agent: { id: 'synthetic-file-verification' }, signal: AbortSignal.timeout(75_000) })
  const result = batch.results[0]?.result
  if (!result || result.isError) throw new Error('文件工具执行失败')
  const value = JSON.parse(result.content.filter(block => block.type === 'text').map(block => block.text).join(''))
  if (value.error) throw new Error('文件工具失败：' + value.error.code)
  return value
}
const cases = [
  ['synthetic.txt', 'text/plain', Buffer.from('Synthetic plugin file roundtrip.\n', 'utf8')],
  ['synthetic.png', 'image/png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64')],
]
const results = []
try {
  ctx.provide('connection', { fetch: { register() {} } })
  ctx.provide('credentials', { readRecord: async () => undefined, modifyRecord: async () => {}, deleteRecord: async () => {} })
  ctx.provide('systemPrompt', { tools() {} })
  await ctx.plugin(ToolsService)
  ctx.tools.setExecutor(new NativeToolExecutor(ctx))
  await ctx.plugin(apply, { terminals: false })
  if (ctx.tools.schemas().length !== 2) throw new Error('文件工具注册不完整')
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
  await ctx.fiber.dispose()
  await rm(directory, { recursive: true, force: true })
}
