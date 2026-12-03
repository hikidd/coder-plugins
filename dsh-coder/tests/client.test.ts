import { test } from 'node:test'
import assert from 'node:assert/strict'
import { api } from '../src/client/api.ts'
import { TerminalClient } from '../src/client/terminal-client.ts'
import type { TerminalFrame } from '../src/shared/contracts.ts'
import { AGENT, WORKSPACE } from './fixtures/mock-coder.ts'
const globals = globalThis as unknown as { __DSH_TRANSPORT__?: { fetch: (input: string | URL, init: RequestInit) => Promise<Response> } }
const handle = { id: '77777777-7777-4777-8777-777777777777', target: { workspaceId: WORKSPACE, agentId: AGENT, slot: 1 as const }, writable: true }
test('Client carrier receives a relative route, preserving Desktop/custom mount resolution', async t => {
  t.after(() => { delete globals.__DSH_TRANSPORT__ })
  globals.__DSH_TRANSPORT__ = { fetch: async (input, init) => { assert.equal(input, 'api/coder.state'); assert.equal(init.credentials, 'same-origin'); return Response.json({ authenticated: false, directory: '/home/coder/workspace', terminals: true }) } }
  assert.equal((await api.state()).authenticated, false)
})
test('failed/unknown input locks the queue; approval is never retried', async t => {
  t.after(() => { delete globals.__DSH_TRANSPORT__ })
  let posts = 0; let failed = ''; const bodies: string[] = []
  globals.__DSH_TRANSPORT__ = { fetch: async (input, init) => {
    if (String(input).includes('terminal.close')) return Response.json({ closed: true })
    ++posts; bodies.push(String(init.body)); throw new Error('simulated lost acknowledgement')
  } }
  const client = new TerminalClient(handle, { reset() {}, frame() {}, error: message => { failed = message } })
  client.action({ action: 'input', data: 'y\r' }); client.action({ action: 'input', data: '\x03' })
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(posts, 1); assert(failed.includes('输入已锁定')); assert(bodies[0]?.includes('"seq":1')); client.close()
})
test('结束请求等待已发送输入，丢弃未发送输入，重复点击只提交一次', async t => {
  t.after(() => { delete globals.__DSH_TRANSPORT__ })
  let entered!: () => void; let finish!: () => void
  const started = new Promise<void>(resolve => { entered = resolve }), pending = new Promise<void>(resolve => { finish = resolve })
  const posts: { path: string; body: Record<string, unknown> }[] = []
  globals.__DSH_TRANSPORT__ = { fetch: async (input, init) => {
    const path = String(input), body = JSON.parse(String(init.body))
    posts.push({ path, body })
    if (path.includes('terminal.action')) { entered(); await pending; return Response.json({ seq: 1, writable: true }) }
    return Response.json({ delivery: 'sent', sessionState: 'stopped', message: '已结束' })
  } }
  const client = new TerminalClient(handle, { reset() {}, frame() {}, error: message => { throw new Error(message) } })
  client.action({ action: 'input', data: 'already in flight\r' }); await started
  client.action({ action: 'input', data: 'queued input\r' })
  const first = client.stop(), second = client.stop()
  assert.equal(first, second)
  client.action({ action: 'input', data: 'after stop\r' })
  try { assert.equal(posts.length, 1) } finally { finish() }
  assert.equal((await first).sessionState, 'stopped'); await second
  assert.equal(posts.length, 2); assert.equal(posts[1]?.path, 'api/coder.terminal.stop')
  assert.equal(posts[1]?.body.id, handle.id); assert.equal(posts[1]?.body.slot, 1)
  assert.equal(typeof posts[1]?.body.requestId, 'string')
  assert(!JSON.stringify(posts).includes('queued input')); assert(!JSON.stringify(posts).includes('after stop'))
})
test('结束结果未知时不重新生成请求或恢复输入', async t => {
  t.after(() => { delete globals.__DSH_TRANSPORT__ })
  let requests = 0
  globals.__DSH_TRANSPORT__ = { fetch: async () => { ++requests; throw new Error('synthetic lost response') } }
  const client = new TerminalClient(handle, { reset() {}, frame() {}, error() {} })
  await assert.rejects(client.stop(), /无法连接/)
  await assert.rejects(client.stop(), /无法连接/)
  client.action({ action: 'input', data: 'not sent\r' })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(requests, 1)
})
test('NDJSON output survives chunk boundaries, supports bounded binary/UTF-8 payloads, and ends cleanly', async t => {
  t.after(() => { delete globals.__DSH_TRANSPORT__ })
  const frames: TerminalFrame[] = [{ type: 'state', connected: true, writable: true }, { type: 'output', data: Buffer.from('汉字🙂\x1b[31m').toString('base64') }, { type: 'end', message: 'closed' }]
  const wire = new TextEncoder().encode(frames.map(frame => JSON.stringify(frame) + '\n').join(''))
  globals.__DSH_TRANSPORT__ = { fetch: async input => String(input).includes('terminal.close') ? Response.json({ closed: true }) : new Response(new ReadableStream({ start(controller) { for (let i = 0; i < wire.length; i += 7) controller.enqueue(wire.subarray(i, i + 7)); controller.close() } })) }
  const received: TerminalFrame[] = []; let resets = 0
  const client = new TerminalClient(handle, { reset: () => { ++resets }, frame: frame => { received.push(frame) }, error: message => { throw new Error(message) } })
  await client.read(); assert.equal(resets, 1); assert.deepEqual(received, frames); client.close()
})
