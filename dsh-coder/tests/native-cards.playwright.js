// Real DSH shell and Host + local synthetic Coder. Browser routes vary metadata only.
// Precondition: signed in to the mock, no terminal open. Run through playwright-cli run-code.
async page => {
  const checks = [], errors = [], mutations = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (/terminal\.(open|action)/.test(request.url())) mutations.push(request.url()) })
  const assert = (ok, label) => { if (!ok) throw Error(label); checks.push(label) }
  const root = page.locator('.dc-workbench')
  const screenshot = name => page.screenshot({ path: `/home/coder/workspace/dsh-coder/docs/screenshots/${name}.png` })
  const listRoute = '**/api/coder.workspaces?*', sessionsRoute = '**/api/coder.sessions?*', previewsRoute = '**/api/coder.sessions.previews?*'
  await page.unroute(listRoute); await page.unroute(sessionsRoute); await page.unroute(previewsRoute)
  await page.setViewportSize({ width: 1600, height: 1050 })
  const existingDialog = page.getByRole('button', { name: '关闭终端', exact: true })
  if (await existingDialog.count()) await existingDialog.click()
  const start = await page.evaluate(async () => {
    const response = await fetch('/api/coder.terminal.open', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ workspaceId: '22222222-2222-4222-8222-222222222222', agentId: '33333333-3333-4333-8333-333333333333', slot: 2, start: true, readonly: true }) })
    if (!response.ok) return false
    const handle = await response.json(); await fetch('/api/coder.terminal.close', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: handle.id }) }); return true
  })
  assert(start, 'explicitly start only synthetic cc2 for navigation')
  await page.route(listRoute, async route => {
    const response = await route.fetch(), data = await response.json()
    data.workspaces.push({ ...data.workspaces[0], id: '66666666-6666-4666-8666-666666666666', name: 'design-lab' }); data.count = data.workspaces.length
    await route.fulfill({ response, json: data })
  })
  await page.route(sessionsRoute, async route => {
    const response = await route.fetch(), data = await response.json()
    const design = route.request().url().includes('workspaceId=6666')
    for (const session of data) { if (session.slot === 1) session.title = design ? '✅ | 1 | 组件交互检查' : '⏳ | 1 | 会话卡片开发'; if (session.slot === 2) session.title = '❓ | 2 | 等待输入的测试会话' }
    await route.fulfill({ response, json: data })
  })
  await page.route(previewsRoute, async route => {
    const response = await route.fetch(), data = await response.json()
    const design = route.request().url().includes('workspaceId=6666')
    for (const preview of data) preview.directory = design ? '/workspace/design-system' : '/workspace/dsh-coder'
    await route.fulfill({ response, json: data })
  })
  const refresh = async () => { await root.getByRole('button', { name: '刷新', exact: true }).click(); await page.waitForFunction(() => document.querySelectorAll('.dc-session-card').length === 4 && document.querySelectorAll('.dc-mark-attention').length === 2 && new Set([...document.querySelectorAll('.dc-project-tag')].map(el => el.textContent)).size === 2) }
  await refresh()
  const baseline = mutations.length
  assert(await page.locator('.dc-session-card').count() === 4, 'one card per existing workspace/agent/slot')
  assert(await page.locator('.dc-card-output').first().innerText().then(text => text.includes('合成测试')), 'actual Host screen snapshot appears in card')
  assert(await page.locator('.dc-mark-attention').count() === 2, 'title attention marks across projects')
  assert(await root.locator('.dc-board-metrics').count() === 1 && await root.locator('.dc-topbar-title').innerText() === '工作指挥台', 'one compact header plus statistics')
  assert(await page.locator('.dc-session-card').first().evaluate(el => getComputedStyle(el, '::before').content) === 'none', 'no thick left stripe')
  await root.getByRole('button', { name: '处理待办', exact: true }).click()
  assert(await page.locator('.dc-session-card').count() === 2, 'attention view filters sessions across projects')
  await page.getByRole('combobox', { name: '按项目筛选', exact: true }).selectOption('dsh-coder')
  assert(await page.locator('.dc-session-card').count() === 1, 'status and project filters combine')
  await page.getByRole('textbox', { name: '搜索会话', exact: true }).fill('does-not-exist')
  assert(await page.locator('.dc-session-card').count() === 0, 'empty search result')
  await root.getByRole('button', { name: '清除筛选', exact: true }).last().click()
  await page.getByRole('combobox', { name: '会话分组', exact: true }).selectOption('project')
  assert(await page.locator('.dc-card-group > h2').count() === 2, 'project grouping')
  await page.getByRole('button', { name: '列表视图', exact: true }).click()
  assert(await page.locator('.dc-cards-list').count() === 1, 'list view')
  assert(mutations.length === baseline, 'browsing cards does not attach or send terminal input')
  await page.getByRole('button', { name: '卡片视图', exact: true }).click()
  await page.getByRole('combobox', { name: '会话分组', exact: true }).selectOption('none')
  for (const theme of ['light', 'dark']) {
    await root.getByRole('button', { name: theme === 'light' ? '亮色主题' : '暗色主题', exact: true }).click()
    await screenshot(`v031-cards-${theme}`)
    assert(await root.evaluate(el => el.scrollWidth <= el.clientWidth), `${theme} cards fit plugin container`)
  }
  await page.getByRole('button', { name: '打开控制台', exact: true }).first().click()
  await page.getByText('已连接 · 可输入', { exact: true }).waitFor()
  assert(await page.locator('.dc-viewer-bar').innerText().then(text => text.includes('1 / 4')), 'preview counter')
  assert(await page.getByRole('button', { name: '上一个会话', exact: true }).isDisabled(), 'first preview boundary')
  const panel = await page.locator('.dc-terminal-panel').boundingBox()
  assert(Math.abs(panel.x + panel.width / 2 - 800) < 2, 'terminal panel centered in window')
  assert(await page.locator('.dc-terminal-container .xterm').count() === 1, 'real xterm rather than simulated approval form')
  const terminalInput = page.locator('.xterm-helper-textarea')
  await terminalInput.focus(); await page.keyboard.type('confirm'); await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('.xterm')?.textContent.includes('Allow fixture action?'))
  await page.keyboard.type('y'); await page.keyboard.press('Enter')
  await page.waitForFunction(() => document.querySelector('.xterm')?.textContent.includes('APPROVED'))
  assert(true, 'native terminal confirmation works through keyboard and Enter')
  const before = await page.locator('.dc-terminal-header .dc-eyebrow').innerText()
  await page.keyboard.press('ArrowRight')
  assert(await page.locator('.dc-terminal-header .dc-eyebrow').innerText() === before, 'terminal arrows do not switch preview')
  await page.getByRole('button', { name: '下一个会话', exact: true }).click()
  await page.getByText('已连接 · 可输入', { exact: true }).waitFor()
  assert(await page.locator('.dc-viewer-bar').innerText().then(text => text.includes('2 / 4')), 'next opens correct target')
  await screenshot('v031-terminal-dark')
  await page.getByRole('button', { name: '上一个会话', exact: true }).click()
  await page.getByText('已连接 · 可输入', { exact: true }).waitFor()
  assert(await page.locator('.dc-terminal-header .dc-eyebrow').innerText() === before, 'previous restores original target')
  await page.getByRole('button', { name: '关闭终端', exact: true }).click()
  await root.getByRole('button', { name: '工作区', exact: true }).click()
  assert(await page.locator('.dc-workspace').count() === 4, 'workspace management retained including offline environments')
  await page.getByRole('combobox', { name: '环境状态筛选（本页）', exact: true }).selectOption('stopped')
  assert(await page.locator('.dc-workspace').count() === 1, 'environment filter retained')
  await page.getByRole('combobox', { name: '环境状态筛选（本页）', exact: true }).selectOption('all')
  await root.locator('.dc-board-tabs button').first().click()
  for (const width of [390, 768, 1024, 1600]) {
    await page.setViewportSize({ width, height: 1000 })
    // Collapse the DSH sidebar only when necessary; plugin queries depend on actual content width.
    for (const name of ['卡片视图', '列表视图']) {
      await page.getByRole('button', { name, exact: true }).click()
      assert(await root.evaluate(el => el.scrollWidth <= el.clientWidth), `${width}px ${name} no plugin overflow`)
    }
  }
  await page.setViewportSize({ width: 390, height: 844 })
  const collapse = page.getByRole('button', { name: 'Collapse sidebar', exact: true })
  if (await collapse.isVisible()) await collapse.click()
  await page.getByRole('button', { name: '卡片视图', exact: true }).click()
  await root.evaluate(el => el.scrollTo(0, 0)); await screenshot('v031-cards-mobile')
  await page.getByRole('button', { name: '打开控制台', exact: true }).first().click()
  await page.getByText('已连接 · 可输入', { exact: true }).waitFor()
  const mobile = await page.locator('.dc-terminal-panel').boundingBox()
  assert(mobile.x >= 0 && mobile.x + mobile.width <= 390, 'mobile terminal fits viewport')
  await screenshot('v031-terminal-mobile')
  await page.getByRole('button', { name: '关闭终端', exact: true }).click()
  await page.setViewportSize({ width: 1600, height: 1050 })
  assert(errors.length === 0, `no page errors: ${errors.join('; ')}`)
  await page.unroute(listRoute); await page.unroute(sessionsRoute); await page.unroute(previewsRoute)
  return { passed: checks.length, checks, errors }
}
