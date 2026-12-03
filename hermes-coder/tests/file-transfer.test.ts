import { test, type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { downloadFile, uploadFile, FILE_LIMIT } from '../src/host/file-transfer.ts'

const signal = () => new AbortController().signal
const url = 'https://dump.kidd.one/example'
const code = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected
function configureUpload(t: TestContext, value: string | undefined) {
  const previous = process.env.HERMES_CODER_UPLOAD_KEY
  const previousHome = process.env.HERMES_HOME
  delete process.env.HERMES_HOME
  t.after(() => { if (previousHome === undefined) delete process.env.HERMES_HOME; else process.env.HERMES_HOME = previousHome })
  if (value === undefined) delete process.env.HERMES_CODER_UPLOAD_KEY
  else process.env.HERMES_CODER_UPLOAD_KEY = value
  t.after(() => { if (previous === undefined) delete process.env.HERMES_CODER_UPLOAD_KEY; else process.env.HERMES_CODER_UPLOAD_KEY = previous })
}

test('upload sends bounded file as multipart with internal authorization and rejects redirects', async t => {
  configureUpload(t, 'synthetic-upload-key')
  const dir = await mkdtemp(join(tmpdir(), 'hermes-upload-test-')); t.after(() => rm(dir, { recursive: true, force: true }))
  const path = join(dir, 'hello.txt'); await writeFile(path, 'hello')
  const request: typeof fetch = async (input, init) => {
    assert.equal(input, 'https://dump.kidd.one/'); assert.equal(init?.method, 'POST'); assert.equal(init?.redirect, 'error')
    const authorization = new Headers(init?.headers).get('authorization'); assert.equal(authorization, 'synthetic-upload-key')
    const file = (init?.body as FormData).get('file') as File
    assert.equal(file.name, 'original.txt'); assert.equal(file.type, 'text/plain'); assert.equal(await file.text(), 'hello')
    return new Response(url)
  }
  assert.deepEqual(await uploadFile(path, 'original.txt', 'text/plain', signal(), request), { filename: 'original.txt', bytes: 5, url, expiresInHours: 24 })
  await assert.rejects(uploadFile(path, undefined, undefined, signal(), async () => new Response('private response', { status: 302 })), code('transfer_failed'))
  for (const returnedUrl of ['https://evil.example/', 'https://img.kidd.one/old.txt', 'https://dump.kidd.one.evil/file', 'https://dump.kidd.one@evil.example/file']) {
    await assert.rejects(uploadFile(path, undefined, undefined, signal(), async () => new Response(returnedUrl)), code('invalid_file_url'))
  }
})

test('上传凭证缺失或非法时在读取文件和发请求前明确拒绝，下载不依赖上传凭证', async t => {
  configureUpload(t, undefined)
  let requested = false
  const request: typeof fetch = async () => { requested = true; throw new Error('不应请求网络') }
  for (const value of [undefined, '', 'bad\r\nheader', 'bad key', 'bad\u007fkey', 'x'.repeat(4097)]) {
    if (value === undefined) delete process.env.HERMES_CODER_UPLOAD_KEY
    else process.env.HERMES_CODER_UPLOAD_KEY = value
    await assert.rejects(uploadFile('/nonexistent', undefined, undefined, signal(), request), code('transfer_not_configured'))
  }
  assert.equal(requested, false)
  const result = await downloadFile(url, signal(), async (_input, init) => {
    assert.equal(new Headers(init?.headers).has('authorization'), false)
    return new Response('download')
  })
  t.after(() => rm(join(result.path, '..'), { recursive: true, force: true }))
  assert.equal(await readFile(result.path, 'utf8'), 'download')
})

test('上传运行时优先环境变量，再读取当前 Hermes home 私有文件，且每次重新读取', async t => {
  configureUpload(t, undefined)
  const home = await mkdtemp(join(tmpdir(), 'hermes-upload-home-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  process.env.HERMES_HOME = home
  const directory = join(home, 'plugin-data', 'hermes-coder')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const keyPath = join(directory, 'upload-key')
  const path = join(home, 'synthetic.txt'); await writeFile(path, 'hello')
  const seen: string[] = []
  const request: typeof fetch = async (_input, init) => {
    seen.push(new Headers(init?.headers).get('authorization')!)
    return new Response(url)
  }
  await assert.rejects(uploadFile(path, undefined, undefined, signal(), request), code('transfer_not_configured'))
  await writeFile(keyPath, 'synthetic-file-key', { mode: 0o600 })
  await uploadFile(path, undefined, undefined, signal(), request)
  process.env.HERMES_CODER_UPLOAD_KEY = 'synthetic-env-key'
  await uploadFile(path, undefined, undefined, signal(), request)
  for (const value of ['', 'bad\nkey']) {
    process.env.HERMES_CODER_UPLOAD_KEY = value
    await assert.rejects(uploadFile(path, undefined, undefined, signal(), request), code('transfer_not_configured'))
  }
  delete process.env.HERMES_CODER_UPLOAD_KEY
  await writeFile(keyPath, 'synthetic-replaced-key')
  await uploadFile(path, undefined, undefined, signal(), request)
  for (const value of ['', 'bad\nkey', 'bad key', 'x'.repeat(4097)]) {
    await writeFile(keyPath, value)
    await assert.rejects(uploadFile(path, undefined, undefined, signal(), request), code('transfer_not_configured'))
  }
  await rm(keyPath); await mkdir(keyPath)
  await assert.rejects(uploadFile(path, undefined, undefined, signal(), request), code('transfer_not_configured'))
  assert.deepEqual(seen, ['synthetic-file-key', 'synthetic-env-key', 'synthetic-replaced-key'])
})

test('downloads without authorization into private temporary location', async t => {
  const request: typeof fetch = async (input, init) => {
    assert.equal(input, url); assert.equal(init?.method, 'GET'); assert.equal(init?.redirect, 'error'); assert.equal(new Headers(init?.headers).has('authorization'), false)
    return new Response('downloaded', { headers: { 'content-type': 'text/plain; charset=utf-8' } })
  }
  const result = await downloadFile(url, signal(), request)
  t.after(() => rm(join(result.path, '..'), { recursive: true, force: true }))
  assert.equal(await readFile(result.path, 'utf8'), 'downloaded'); assert.equal(result.bytes, 10); assert.equal(result.contentType, 'text/plain')
})

test('rejects invalid service URLs, paths, file types and oversize files', async t => {
  configureUpload(t, 'synthetic-upload-key')
  const dir = await mkdtemp(join(tmpdir(), 'hermes-upload-test-')); t.after(() => rm(dir, { recursive: true, force: true }))
  for (const value of ['https://img.kidd.one/old.txt', 'http://dump.kidd.one/a', 'https://dump.kidd.one.evil/a', 'https://user@dump.kidd.one/a', 'https://dump.kidd.one:444/a', 'https://dump.kidd.one/#fragment', 'https://dump.kidd.one\\@evil/a']) {
    await assert.rejects(downloadFile(value, signal()), code('invalid_file_url'))
  }
  await assert.rejects(uploadFile('relative', undefined, undefined, signal()), code('invalid_file_path'))
  await assert.rejects(uploadFile(dir, undefined, undefined, signal()), code('invalid_file'))
  await symlink(dir, join(dir, 'link')); await assert.rejects(uploadFile(join(dir, 'link'), undefined, undefined, signal()), code('transfer_failed'))
  await assert.rejects(uploadFile(join(dir, 'missing'), undefined, undefined, signal()), code('transfer_failed'))
  await assert.rejects(downloadFile(url, signal(), async () => new Response('x', { headers: { 'content-length': String(FILE_LIMIT + 1) } })), code('file_too_large'))
})

test('cancelled and oversized downloads remove partial files', async () => {
  const before = new Set((await readdir(tmpdir())).filter(name => name.startsWith('hermes-coder-file-')))
  const controller = new AbortController()
  const body = new ReadableStream<Uint8Array>({ pull(stream) { stream.enqueue(new Uint8Array([1])); controller.abort() } })
  await assert.rejects(downloadFile(url, controller.signal, async () => new Response(body)), code('transfer_cancelled'))
  let calls = 0
  const large = new ReadableStream<Uint8Array>({ pull(stream) { if (calls++ < 21) stream.enqueue(new Uint8Array(1024 * 1024)); else stream.close() } })
  await assert.rejects(downloadFile(url, signal(), async () => new Response(large)), code('file_too_large'))
  const after = (await readdir(tmpdir())).filter(name => name.startsWith('hermes-coder-file-') && !before.has(name))
  assert.deepEqual(after, [])
  const already = new AbortController(); already.abort()
  await assert.rejects(downloadFile(url, already.signal), code('transfer_cancelled'))
})
