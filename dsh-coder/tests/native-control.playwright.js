// Real DSH Web + mock Coder at 127.0.0.1:3111. Mount fixtures/tools-driver.mjs only in an isolated test profile.
async page => {
  const errors = []; page.on('pageerror', error => errors.push(error.message))
  const checks = []
  const check = (value, message) => { if (!value) throw new Error(message); checks.push(message) }
  await page.setViewportSize({ width: 1600, height: 1000 })
  const preview = page.getByRole('dialog', { name: 'Preview Notice', exact: true })
  if (await preview.isVisible()) await preview.getByRole('button', { name: 'Continue', exact: true }).click()
  const onboarding = page.getByRole('dialog', { name: 'Get started', exact: true })
  await onboarding.waitFor({ timeout: 1500 }).catch(() => {})
  if (await onboarding.isVisible()) await onboarding.getByRole('button', { name: 'Close', exact: true }).click()
  if (!await page.getByRole('region', { name: 'Coder 工作指挥台' }).isVisible()) await page.getByRole('button', { name: 'Coder', exact: true }).click()
  await page.getByLabel('Coder 服务地址', { exact: true }).or(page.getByRole('button', { name: '查看 terminal-lab 详情' })).first().waitFor()
  if (await page.getByLabel('Coder 服务地址', { exact: true }).count()) {
    await page.getByLabel('Coder 服务地址', { exact: true }).fill('http://127.0.0.1:3111')
    await page.getByPlaceholder('Token 仅通过 dsh Host 使用').fill('synthetic-test-token-not-a-credential')
    await page.getByRole('button', { name: '连接工作区' }).click()
  }
  await page.getByRole('button', { name: '查看 terminal-lab 详情' }).waitFor()
  const rawCall = (name, args = {}) => page.evaluate(async ({ name, args }) => {
    const response = await fetch('/api/coder.test.tools', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, args }) })
    if (!response.ok) throw new Error(`Test bridge HTTP ${response.status}`)
    return response.json()
  }, { name, args })
  const call = async (name, args) => {
    const batch = await rawCall(name, args); const result = batch.results[0].result
    if (result.isError) throw new Error(JSON.stringify(result))
    const value = JSON.parse(result.content.filter(block => block.type === 'text').map(block => block.text).join(''))
    if (value.error) throw new Error(JSON.stringify(value.error))
    return value
  }
  const schemas = await rawCall('schemas'); check(schemas.length === 6, '插件只注册六个实际操作工具')
  const workspaces = await call('coder_list_workspaces', { search: 'terminal-lab' })
  const workspace = workspaces.workspaces[0]; const agent = workspace.agents[0]
  const target = { workspaceId: workspace.id, agentId: agent.id, slot: 1 }
  const metadata = await call('coder_list_sessions', { workspaceId: workspace.id, agentId: agent.id })
  check(metadata.sessions.length === 5, 'native tool discovers five real mock session slots')
  let initial = await call('coder_read_output', target)
  for (let attempt = 0; !initial.text.includes('Persistent interactive fixture') && attempt < 4; attempt++) {
    await call('coder_read_output', { ...target, cursor: initial.nextCursor, waitMs: 1000 })
    initial = await call('coder_read_output', target)
  }
  check(initial.text.includes('Persistent interactive fixture'), 'native output parses the actual remote PTY screen')
  check(initial.control.dshAllowed === true, 'DSH 控制权限默认常开')
  const direct = await call('coder_send_task', { ...target, task: 'status', cursor: initial.nextCursor, requestId: 'browser-direct-1' })
  check(direct.delivery === 'sent', '不调用取得控制工具即可直接发送')
  await call('coder_read_output', { ...target, cursor: initial.nextCursor, waitMs: 1000 })
  await page.getByRole('button', { name: /^打开 terminal-lab cc1：/ }).click()
  const dialog = page.locator('dialog.dc-terminal-dialog[open]'); await dialog.waitFor()
  check(await dialog.getByRole('button', { name: '取得输入权', exact: true }).count() === 0, '共享终端无需取得输入权')
  check(await dialog.getByRole('button', { name: '中断', exact: true }).isEnabled(), 'DSH 默认允许且手动终端仍可输入')
  check(await dialog.getByRole('button', { name: '允许 DSH 控制', exact: true }).count() === 0, '移除允许 DSH 控制按钮')
  check(await dialog.getByLabel('允许控制的 DSH 对话').count() === 0, '移除对话授权下拉框')
  const fresh = await call('coder_read_output', target)
  const args = { ...target, task: 'status', cursor: fresh.nextCursor, requestId: 'browser-status-1' }
  const sent = await call('coder_send_task', args)
  check(sent.delivery === 'sent' && sent.taskStatus === 'untracked', 'native pipeline delivers task without claiming completion')
  const repeated = await call('coder_send_task', args)
  check(JSON.stringify(repeated) === JSON.stringify(sent), 'repeated request returns its existing delivery result')
  await call('coder_read_output', { ...target, cursor: fresh.nextCursor, waitMs: 1000 })
  const output = await call('coder_read_output', target)
  check(output.text.includes('status') && !output.text.includes('\x1b'), 'tool reads terminal feedback without ANSI control sequences')
  await page.screenshot({ path: '/home/coder/workspace/dsh-coder/docs/screenshots/v105-shared-terminal.png', fullPage: true })
  const interrupted = await call('coder_interrupt', { ...target, requestId: 'browser-default-interrupt' })
  check(interrupted.delivery === 'sent', '手动输入视图存在时 DSH 仍可直接中断')
  check(await dialog.getByRole('button', { name: '中断', exact: true }).isEnabled(), 'DSH 工具调用不占用手动输入视图')
  const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }))
  check(!storage.includes('synthetic-test-token-not-a-credential'), 'Coder credential is absent from browser storage')
  check(errors.length === 0, `no page errors: ${errors.join('; ')}`)
  await dialog.getByRole('button', { name: '关闭终端', exact: true }).click()
  return { checks, count: checks.length }
}
