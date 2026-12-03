import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { downloadFile, uploadFile, FILE_LIMIT } from '../src/host/file-transfer.ts'

const signal = () => new AbortController().signal
const url = 'https://dump.kidd.one/example'
const code = (expected: string) => (error: unknown) => (error as { code?: string }).code === expected

test('upload sends bounded file as multipart with internal authorization and rejects redirects', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-upload-test-')); t.after(() => rm(dir, { recursive: true, force: true }))
  const previousKey = process.env.DSH_UPLOAD_KEY; process.env.DSH_UPLOAD_KEY = 'test-upload-key'
  t.after(() => { if (previousKey === undefined) delete process.env.DSH_UPLOAD_KEY; else process.env.DSH_UPLOAD_KEY = previousKey })
  const path = join(dir, 'hello.txt'); await writeFile(path, 'hello')
  const request: typeof fetch = async (input, init) => {
    assert.equal(input, 'https://dump.kidd.one/'); assert.equal(init?.method, 'POST'); assert.equal(init?.redirect, 'error')
    const authorization = new Headers(init?.headers).get('authorization'); assert(authorization && !authorization.startsWith('Bearer '))
    const file = (init?.body as FormData).get('file') as File
    assert.equal(file.name, 'original.txt'); assert.equal(file.type, 'text/plain'); assert.equal(await file.text(), 'hello')
    return new Response(url)
  }
  assert.deepEqual(await uploadFile(path, 'original.txt', 'text/plain', signal(), request), { filename: 'original.txt', bytes: 5, url, expiresInHours: 24 })
  await assert.rejects(uploadFile(path, undefined, undefined, signal(), async () => new Response('private response', { status: 302 })), code('transfer_failed'))
  for (const rejected of ['https://img.kidd.one/a', 'https://dump.kidd.one.evil/a', 'https://evil.example/']) await assert.rejects(uploadFile(path, undefined, undefined, signal(), async () => new Response(rejected)), code('invalid_file_url'))
})

test('upload resolves runtime credentials and rejects invalid or missing credentials', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-upload-key-test-'))
  const previousHome = process.env.HOME; const previousKey = process.env.DSH_UPLOAD_KEY
  t.after(async () => {
    if (previousHome === undefined) delete process.env.HOME; else process.env.HOME = previousHome
    if (previousKey === undefined) delete process.env.DSH_UPLOAD_KEY; else process.env.DSH_UPLOAD_KEY = previousKey
    await rm(dir, { recursive: true, force: true })
  })
  process.env.HOME = dir; delete process.env.DSH_UPLOAD_KEY
  const path = join(dir, 'file'); await writeFile(path, 'content')
  let sentKey: string | null = null; let calls = 0
  const request: typeof fetch = async (_input, init) => { calls++; sentKey = new Headers(init?.headers).get('authorization'); return new Response(url) }
  await assert.rejects(uploadFile(path, undefined, undefined, signal(), request), error => (error as { code?: string; status?: number }).code === 'transfer_not_configured' && (error as { status?: number }).status === 503)
  await mkdir(join(dir, '.dsh-coder')); await writeFile(join(dir, '.dsh-coder', 'upload-key'), 'file-key')
  await uploadFile(path, undefined, undefined, signal(), request); assert.equal(sentKey, 'file-key')
  process.env.DSH_UPLOAD_KEY = 'environment-key'
  await uploadFile(path, undefined, undefined, signal(), request); assert.equal(sentKey, 'environment-key')
  for (const invalid of ['', 'bad\nkey', 'x'.repeat(4097)]) {
    process.env.DSH_UPLOAD_KEY = invalid
    await assert.rejects(uploadFile(path, undefined, undefined, signal(), request), error => (error as { code?: string; status?: number }).code === 'transfer_not_configured' && (error as { status?: number }).status === 503)
  }
  delete process.env.DSH_UPLOAD_KEY; await writeFile(join(dir, '.dsh-coder', 'upload-key'), 'file-key\n')
  await assert.rejects(uploadFile(path, undefined, undefined, signal(), request), error => (error as { code?: string; status?: number }).code === 'transfer_not_configured' && (error as { status?: number }).status === 503)
  await rm(join(dir, '.dsh-coder', 'upload-key')); await mkdir(join(dir, '.dsh-coder', 'upload-key'))
  await assert.rejects(uploadFile(path, undefined, undefined, signal(), request), error => {
    const result = error as { code?: string; status?: number; message?: string }
    return result.code === 'transfer_not_configured' && result.status === 503 && !result.message?.includes(dir)
  })
  assert.equal(calls, 2)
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
  const dir = await mkdtemp(join(tmpdir(), 'dsh-upload-test-')); t.after(() => rm(dir, { recursive: true, force: true }))
  for (const value of ['https://img.kidd.one/a', 'http://dump.kidd.one/a', 'https://dump.kidd.one.evil/a', 'https://user@dump.kidd.one/a', 'https://dump.kidd.one:444/a', 'https://dump.kidd.one/#fragment', 'https://dump.kidd.one\\@evil/a']) {
    await assert.rejects(downloadFile(value, signal()), code('invalid_file_url'))
  }
  await assert.rejects(uploadFile('relative', undefined, undefined, signal()), code('invalid_file_path'))
  await assert.rejects(uploadFile(dir, undefined, undefined, signal()), code('invalid_file'))
  await symlink(dir, join(dir, 'link')); await assert.rejects(uploadFile(join(dir, 'link'), undefined, undefined, signal()), code('transfer_failed'))
  await assert.rejects(uploadFile(join(dir, 'missing'), undefined, undefined, signal()), code('transfer_failed'))
  await assert.rejects(downloadFile(url, signal(), async () => new Response('x', { headers: { 'content-length': String(FILE_LIMIT + 1) } })), code('file_too_large'))
})

test('cancelled and oversized downloads remove partial files', async () => {
  const before = new Set((await readdir(tmpdir())).filter(name => name.startsWith('dsh-coder-file-')))
  const controller = new AbortController()
  const body = new ReadableStream<Uint8Array>({ pull(stream) { stream.enqueue(new Uint8Array([1])); controller.abort() } })
  await assert.rejects(downloadFile(url, controller.signal, async () => new Response(body)), code('transfer_cancelled'))
  let calls = 0
  const large = new ReadableStream<Uint8Array>({ pull(stream) { if (calls++ < 21) stream.enqueue(new Uint8Array(1024 * 1024)); else stream.close() } })
  await assert.rejects(downloadFile(url, signal(), async () => new Response(large)), code('file_too_large'))
  const after = (await readdir(tmpdir())).filter(name => name.startsWith('dsh-coder-file-') && !before.has(name))
  assert.deepEqual(after, [])
  const already = new AbortController(); already.abort()
  await assert.rejects(downloadFile(url, already.signal), code('transfer_cancelled'))
})
