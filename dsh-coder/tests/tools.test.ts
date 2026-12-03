import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Context } from '@deepseek-ai/cordis'
import ToolsService, { type ToolBatchInput } from '@deepseek-ai/dsh-tools'
import { NativeToolExecutor } from '@deepseek-ai/dsh-tool-executor-native'
import { registerTools } from '../src/host/tools.ts'
import { apply } from '../src/index.ts'
import { controlContext, owner, signal, target } from './fixtures/control-context.ts'
import { TEST_TOKEN } from './fixtures/mock-coder.ts'

test('real DSH registry and native pipeline discover, validate, dispatch and dispose Coder tools', async t => {
  const c = await controlContext(); t.after(c.close)
  const ctx = new Context(); t.after(() => ctx.fiber.dispose())
  let provider: unknown
  ctx.provide('systemPrompt', { tools: (value: unknown) => { provider = value } })
  await ctx.plugin(ToolsService)
  ctx.tools.setExecutor(new NativeToolExecutor(ctx))
  const plugin = ctx.inject(['tools'], (ctx: Context) => registerTools(ctx, c.control)); await plugin
  assert.equal(typeof provider, 'function')
  const schemas = ctx.tools.schemas()
  assert.equal(schemas.length, 10)
  for (const name of ['coder_upload_file', 'coder_download_file']) assert(schemas.some(schema => schema.name === name))
  const fileSchemas = JSON.stringify(schemas.filter(schema => schema.name === 'coder_upload_file' || schema.name === 'coder_download_file'))
  assert(fileSchemas.includes('Host')); assert(fileSchemas.includes('coder_send_task')); assert(!fileSchemas.includes('dump.kidd.one')); assert(!fileSchemas.includes('Authorization'))
  assert(schemas.some(schema => schema.name === 'coder_send_task'))
  assert(!JSON.stringify(schemas).includes('execute'))
  let number = 0
  const call = async (name: string, args: object, caller: string | null = owner) => {
    const input = { calls: [{ type: 'tool-call', id: `call-${++number}`, name, arguments: JSON.stringify(args) }], signal: signal(), ...(caller ? { agent: { id: caller } } : {}) } as unknown as ToolBatchInput
    const result = await ctx.tools.execute(input)
    assert.equal(result.results.length, 1)
    return result.results[0]!.result
  }
  const listing = await call('coder_list_workspaces', {})
  assert(!listing.isError); assert(JSON.stringify(listing).includes('terminal-lab')); assert(!JSON.stringify(listing).includes(TEST_TOKEN))
  const read = await call('coder_read_output', target)
  assert(!read.isError)
  const page = JSON.parse(read.content.map(block => block.type === 'text' ? block.text : '').join(''))
  assert(page.text.includes('fixture'))
  assert.equal(page.control.dshAllowed, true)
  assert.equal(c.broker.control().dshAllowed, true)
  const args = { ...target, requestId: 'native-0001', task: 'implement native tool support', cursor: page.nextCursor }
  const sent = await call('coder_send_task', args)
  assert(!sent.isError); assert.equal(JSON.parse(sent.content.map(block => block.type === 'text' ? block.text : '').join('')).delivery, 'sent')
  await call('coder_send_task', args)
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(c.mock.messages.filter(frame => frame.data === 'implement native tool support\r').length, 1)
  const invalid = await call('coder_read_output', { ...target, slot: 6 })
  assert(invalid.isError)
  const standalone = await call('coder_list_workspaces', {}, null)
  assert(JSON.stringify(standalone).includes('owner_required'))
  assert(JSON.stringify(await call('coder_upload_file', { path: '/nonexistent' }, null)).includes('owner_required'))
  assert(JSON.stringify(await call('coder_download_file', { url: 'https://dump.kidd.one/example' }, null)).includes('owner_required'))
  const deny = ctx.tools.guard(exec => exec.name === 'coder_interrupt' ? 'synthetic policy deny' : undefined)
  const denied = await call('coder_interrupt', { ...target, requestId: 'denied-001' })
  assert(denied.isError); assert(!c.mock.messages.some(frame => frame.data === '\x03')); deny()
  assert((await call('coder_send_task', { ...args, slot: 6 })).isError)
  assert(JSON.stringify(await call('coder_send_task', args, null)).includes('owner_required'))
  await c.input('status\r')
  const other = await call('coder_interrupt', { ...target, requestId: 'other-default' }, 'other-conversation')
  assert(!other.isError); assert.equal(JSON.parse(other.content.map(block => block.type === 'text' ? block.text : '').join('')).delivery, 'sent')
  assert.equal(c.broker.control().dshAllowed, true)
  assert((await call('coder_send_keys', { ...target, requestId: 'invalid-key', cursor: page.nextCursor, key: '\x1b[B', intent: 'answer' })).isError)
  await c.input('confirm\r')
  let menu = await c.control.read(owner, target, undefined, 16384, 0, signal())
  const until = Date.now() + 3000
  while (!menu.text.includes('Allow fixture action?') && Date.now() < until) {
    await c.control.read(owner, target, menu.nextCursor, 16384, 500, signal())
    menu = await c.control.read(owner, target, undefined, 16384, 0, signal())
  }
  assert.equal(menu.input.kind, 'menu')
  const keyArgs = { ...target, requestId: 'native-key-text', cursor: menu.nextCursor, key: 'text', text: 'y', intent: 'permission' }
  const keyGuard = ctx.tools.guard(exec => exec.name === 'coder_send_keys' ? 'synthetic policy deny' : undefined)
  assert((await call('coder_send_keys', keyArgs)).isError); keyGuard()
  const answer = await call('coder_send_keys', keyArgs)
  assert.equal(JSON.parse(answer.content.map(block => block.type === 'text' ? block.text : '').join('')).delivery, 'sent')
  await call('coder_send_keys', keyArgs)
  await new Promise(resolve => setTimeout(resolve, 20))
  assert.equal(c.mock.messages.filter(frame => frame.data === 'y').length, 1)
  const stopArgs = { ...target, requestId: 'native-stop-001', mode: 'force', waitMs: 1000 }
  const stopGuard = ctx.tools.guard(exec => exec.name === 'coder_stop_session' ? 'synthetic policy deny' : undefined)
  assert((await call('coder_stop_session', stopArgs)).isError); stopGuard()
  assert(!c.mock.commands.some(command => command.includes('kill-session')))
  assert((await call('coder_stop_session', { ...stopArgs, mode: 'restart' })).isError)
  assert((await call('coder_stop_session', { ...stopArgs, slot: 6 })).isError)
  assert(JSON.stringify(await call('coder_stop_session', stopArgs, null)).includes('owner_required'))
  const stopped = await call('coder_stop_session', stopArgs)
  assert(!stopped.isError)
  assert.equal(JSON.parse(stopped.content.map(block => block.type === 'text' ? block.text : '').join('')).sessionState, 'stopped')
  await call('coder_stop_session', stopArgs)
  assert.equal(c.mock.commands.filter(command => command.includes('kill-session')).length, 1)
  await plugin.dispose(); assert.equal(ctx.tools.schemas().length, 0)
})
test('panel survives absent tools service; late injection and terminals switch control tool visibility', async t => {
  for (const terminals of [false, true]) {
    const ctx = new Context(); t.after(() => ctx.fiber.dispose())
    const routes: unknown[] = []
    ctx.provide('connection', { fetch: { register: (route: unknown) => { routes.push(route) } } })
    ctx.provide('credentials', { readRecord: async () => undefined, modifyRecord: async () => {}, deleteRecord: async () => {} })
    const panel = ctx.plugin(apply, { terminals }); await panel
    assert(routes.length > 0)
    ctx.provide('systemPrompt', { tools() {} }); await ctx.plugin(ToolsService)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(ctx.tools.schemas().length, terminals ? 10 : 2)
    assert(ctx.tools.schemas().some(schema => schema.name === 'coder_upload_file'))
    await panel.dispose(); assert.equal(ctx.tools.schemas().length, 0)
  }
})
