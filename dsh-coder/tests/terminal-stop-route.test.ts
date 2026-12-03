import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRoutes } from '../src/host/routes.ts'
import { ROUTES } from '../src/shared/contracts.ts'
import { controlContext, owner, signal, target } from './fixtures/control-context.ts'

function post(route: ReturnType<typeof createRoutes>[number], body: object) {
  return route.fetch(new Request(`http://dsh${ROUTES.stop}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }))
}
test('面板结束接口复用结束逻辑与去重账本，重复确认只执行一次且关闭模型旧视图', async t => {
  const c = await controlContext(); t.after(c.close)
  await c.control.read(owner, target, undefined, 16384, 0, signal())
  const route = createRoutes(c.auth, c.broker, c.control).find(route => route.path === ROUTES.stop)!
  assert.deepEqual(route.methods, ['POST'])
  const args = { ...target, id: c.ui.id, requestId: 'panel-stop-request' }
  const [first, second] = await Promise.all([post(route, args), post(route, args)])
  const result = await first.json()
  assert.equal(first.status, 200); assert.equal(second.status, 200)
  assert.equal(result.sessionState, 'stopped'); assert.equal(result.delivery, 'sent')
  assert.deepEqual(await second.json(), result)
  assert.equal(c.mock.commands.filter(command => command.includes('kill-session')).length, 1)
  assert.deepEqual(await (await post(route, args)).json(), result, '视图释放后相同请求仍可取得缓存结果')
  assert.equal((await c.control.sessions(target.workspaceId, target.agentId, signal())).sessions[0]?.exists, false)
  const restarted = await c.control.start(owner, target, signal())
  assert(restarted.connected)
  await post(route, args)
  assert.equal((await c.control.sessions(target.workspaceId, target.agentId, signal())).sessions[0]?.exists, true)
})
test('面板结束接口拒绝只读、模型视图、伪造目标和无效句柄', async t => {
  const c = await controlContext(); t.after(c.close)
  const route = createRoutes(c.auth, c.broker, c.control).find(route => route.path === ROUTES.stop)!
  const readonly = await c.broker.open(target, true, false, 100, 30)
  const model = await c.broker.open(target, true, false, 100, 30, owner)
  for (const [index, args] of [
    { ...target, id: readonly.id },
    { ...target, id: model.id },
    { ...target, slot: 2, id: c.ui.id },
    { ...target, id: '77777777-7777-4777-8777-777777777777' },
  ].entries()) {
    const response = await post(route, { ...args, requestId: `invalid-panel-${index}` })
    const result = await response.json()
    assert.equal(result.delivery, 'not_sent'); assert.equal(result.sessionState, 'unknown')
    assert(['readonly', 'wrong_target', 'terminal_gone'].includes(result.code), JSON.stringify(result))
  }
  assert(!c.mock.commands.some(command => command.includes('kill-session')))
  assert.equal((await post(route, { ...target, id: c.ui.id })).status, 400)
  assert.equal((await post(route, { ...target, id: c.ui.id, requestId: 123456789 })).status, 400)
  const bad = await post(route, { ...target, slot: 6, id: c.ui.id, requestId: 'invalid-panel-slot' })
  assert.equal(bad.status, 400)
  await c.auth.logout()
  assert.equal((await post(route, { ...target, id: c.ui.id, requestId: 'logged-out-panel' })).status, 401)
})
