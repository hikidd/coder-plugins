// Actual dsh Web shell + synthetic mock Coder, never a production deployment.
// Precondition: onboarding dismissed, Coder selected, logged in to the local mock.
// Run from repository: playwright-cli -s=<session> run-code --filename=tests/native-workbench.playwright.js
async page => {
  const passed = [], errors = [], requests = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (request.url().includes('/api/coder.')) requests.push({ url: request.url(), method: request.method() }) })
  const assert = (condition, label) => { if (!condition) throw new Error(label); passed.push(label) }
  const screenshot = name => page.screenshot({ path: `docs/screenshots/${name}.png`, animations: 'disabled' })
  const refresh = async () => {
    const response = page.waitForResponse(response => response.url().includes('/api/coder.workspaces?'))
    await page.getByRole('button', { name: '刷新', exact: true }).click(); await response
    await page.getByRole('heading', { name: 'terminal-lab', exact: true }).waitFor()
    await page.waitForFunction(() => document.querySelector('.dc-priority-count')?.textContent !== '…')
  }
  const listRoute = '**/api/coder.workspaces?*'
  const sessionRoute = '**/api/coder.sessions?*'
  await page.setViewportSize({ width: 1600, height: 1050 })
  await page.unroute(listRoute); await page.unroute(sessionRoute); await refresh()
  await page.locator('.dc-slot-exists').waitFor()
  assert(await page.locator('.dc-workspace').count() === 3, 'three-card default')
  assert(await page.locator('.dc-ws-slot').count() === 15, 'five slots per workspace')
  assert(await page.locator('.dc-priority-count').textContent() === '0', 'no fabricated task approvals')
  assert((await page.locator('.dc-ws-title').first().textContent()).includes('终端交互验证'), 'actual tmux metadata is displayed')
  assert((await page.locator('.dc-attention-quiet').textContent()).includes('暂无已获取的待决策事项'), 'empty state is scoped to retrieved decision items, not a claim that no approvals exist')
  assert(await page.locator('.dc-workbench').evaluate(element => element.scrollWidth === element.clientWidth), 'desktop panel has no horizontal overflow')
  await screenshot('10-native-workbench')

  // Direct slot entry attaches an EXISTING session read-only, never blind approval.
  await page.getByRole('button', { name: 'terminal-lab cc1 已存在', exact: true }).click()
  await page.getByText('已连接 · 只读', { exact: true }).waitFor()
  assert(await page.getByRole('button', { name: '中断（Ctrl+C）', exact: true }).isDisabled(), 'direct slot opens read-only')
  await page.getByRole('button', { name: '关闭终端', exact: true }).click()
  await page.getByRole('button', { name: '关闭详情', exact: true }).click()
  await page.getByRole('button', { name: 'terminal-lab cc2 未启动', exact: true }).click()
  await page.getByRole('heading', { name: '启动 cc2？', exact: true }).waitFor()
  const opensBeforeCancel = requests.filter(request => request.url.includes('terminal.open')).length
  await page.getByRole('button', { name: '取消', exact: true }).click()
  assert(requests.filter(request => request.url.includes('terminal.open')).length === opensBeforeCancel, 'missing slot requires explicit start confirmation')
  assert(await page.locator('.dc-terminal-dialog').count() === 0, 'cancelling never opens/starts a session')
  await page.getByRole('button', { name: '关闭详情', exact: true }).click()
  await page.getByRole('combobox', { name: '状态筛选（本页）' }).selectOption('stopped')
  assert(await page.locator('.dc-workspace').count() === 1, 'environment status filter')
  await page.getByRole('combobox', { name: '状态筛选（本页）' }).selectOption('all')

  // Modify only the local mock API response at the browser boundary; real Host/Client stays loaded.
  await page.route(listRoute, async route => {
    const response = await route.fetch(); const data = await response.json()
    const failed = { ...data.workspaces[0], id: '66666666-6666-4666-8666-666666666666', name: 'needs-attention', status: 'failed', healthy: false, agents: [] }
    const extra = Array.from({ length: 3 }, (_, index) => ({ ...data.workspaces[1], id: `extra-${index}`, name: `archived-${index}` }))
    await route.fulfill({ response, json: { ...data, workspaces: [...data.workspaces, failed, ...extra], count: 7 } })
  })
  await refresh()
  await page.getByRole('heading', { name: '工作区构建失败，需要检查', exact: true }).waitFor()
  assert(await page.locator('.dc-workspace').count() === 3, 'additional workspaces collapsed, not deleted')
  const geometry = await page.evaluate(() => ({ attention: document.querySelector('.dc-attention').getBoundingClientRect().toJSON(), scene: document.querySelector('.dc-work-scene').getBoundingClientRect().toJSON() }))
  assert(geometry.attention.bottom < geometry.scene.top && geometry.attention.width === geometry.scene.width, 'attention spans main area ABOVE workspaces')
  assert(Math.abs((await page.locator('.dc-attention-card').boundingBox()).width - geometry.attention.width) < 1, 'single attention item uses the full main width')
  await page.getByRole('combobox', { name: '状态筛选（本页）' }).selectOption('stopped')
  assert(await page.locator('.dc-attention-card').count() === 1, 'workspace filter cannot hide environment alert')
  await page.getByRole('combobox', { name: '状态筛选（本页）' }).selectOption('all')
  await page.getByRole('button', { name: '展开本页其余 4 个工作区' }).click()
  assert(await page.locator('.dc-workspace').count() === 7, 'all remaining workspaces accessible')
  await page.getByRole('button', { name: '收起，仅展示 3 个工作区' }).click()
  await screenshot('11-native-workbench-attention')
  await page.unroute(listRoute)

  // A failed refresh keeps the last successful snapshot, marks it stale and promotes the error.
  await page.route(sessionRoute, route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'network', message: '测试：会话读取暂时不可用' } }) }))
  await refresh()
  await page.getByRole('heading', { name: '会话元数据未读取完成', exact: true }).waitFor()
  assert(await page.locator('.dc-workspace').first().locator('.dc-slot-exists').count() === 1, 'failed refresh preserves last known existing session')
  assert((await page.locator('.dc-workspace').first().locator('.dc-ws-stale').textContent()).includes('上次成功读取'), 'failed refresh explicitly marks retained metadata as stale')
  await page.unroute(sessionRoute)
  await refresh(); await page.locator('.dc-slot-exists').waitFor()

  // Multi-agent preview never picks a target or launches a discovery automatically.
  await page.route(listRoute, async route => {
    const response = await route.fetch(); const data = await response.json()
    data.workspaces[0].agents.push({ ...data.workspaces[0].agents[0], id: '77777777-7777-4777-8777-777777777777', name: 'second' })
    await route.fulfill({ response, json: data })
  })
  await refresh()
  await page.getByText('多 Agent · 进入详情选择目标', { exact: true }).waitFor()
  const beforeMulti = requests.filter(request => request.url.includes('coder.sessions')).length
  await page.clock.install(); await page.clock.runFor(16_000)
  assert(requests.filter(request => request.url.includes('coder.sessions')).length === beforeMulti, 'multi-agent preview requires explicit target')
  await page.clock.resume()
  await page.unroute(listRoute); await refresh(); await page.locator('.dc-slot-exists').waitFor()

  await page.getByRole('textbox', { name: '搜索工作区', exact: true }).fill('no-match-workbench')
  await page.getByRole('heading', { name: '没有匹配的工作区', exact: true }).waitFor()
  assert(await page.locator('.dc-workspace').count() === 0, 'search empty state')
  await page.getByRole('textbox', { name: '搜索工作区', exact: true }).fill('')
  await page.locator('.dc-slot-exists').waitFor()
  await page.getByRole('button', { name: '大屏模式', exact: true }).click()
  assert(await page.locator('.dc-workbench').evaluate(element => element.classList.contains('dc-focus')), 'focus mode entered')
  await page.keyboard.press('Escape')
  assert(await page.getByRole('button', { name: '大屏模式', exact: true }).isVisible(), 'Escape exits focus mode')
  for (const width of [1440, 1600, 1920]) {
    await page.setViewportSize({ width, height: 1050 })
    await page.waitForFunction(() => { const element = document.querySelector('.dc-workbench'); return element && element.scrollWidth <= element.clientWidth })
    assert(await page.locator('.dc-workbench').evaluate(element => element.scrollWidth <= element.clientWidth), `${width}px panel no horizontal overflow`)
  }
  await screenshot('12-native-workbench-desktop')
  await page.getByRole('button', { name: '查看 terminal-lab 详情', exact: true }).click()
  await page.getByRole('button', { name: '打开终端', exact: true }).waitFor()
  assert(await page.locator('.dc-slot').count() === 5, 'existing details and five-slot controls retained')
  await page.getByRole('button', { name: '关闭详情', exact: true }).click()
  await page.setViewportSize({ width: 1600, height: 1050 })
  const stored = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }))
  assert(!stored.includes('synthetic-test-token-not-a-credential'), 'no Coder token in browser storage')
  assert(errors.length === 0, `no page errors: ${errors.join('; ')}`)
  await page.clock.resume()
  return { passed: passed.length, checks: passed, errors }
}
