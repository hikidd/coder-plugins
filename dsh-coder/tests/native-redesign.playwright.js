// Run in a logged-in local dsh preview: playwright-cli -s=<session> run-code --filename=tests/native-redesign.playwright.js
// All mutations below are browser-boundary fixtures, never a production Coder deployment.
async page => {
  const checks = [], errors = []
  const assert = (condition, name) => { if (!condition) throw new Error(name); checks.push(name) }
  page.on('pageerror', error => errors.push(error.message))
  const root = page.locator('.dc-workbench')
  const listRoute = '**/api/coder.workspaces?*'
  const refresh = page.getByRole('button', { name: '刷新', exact: true })
  await page.setViewportSize({ width: 1600, height: 1050 })
  await root.getByRole('button', { name: '亮色主题', exact: true }).click()
  await root.evaluate(el => el.scrollTo(0, 0))
  await page.locator('.dc-slot-exists').waitFor()
  assert(await page.getByRole('heading', { name: /优先处理 · 需要关注/ }).isVisible(), '0.2.6 priority heading is preserved')
  const headingBox = await page.locator('.dc-attention-heading').boundingBox()
  const quietBox = await page.locator('.dc-attention-quiet').boundingBox()
  const sceneBox = await page.locator('.dc-work-scene').boundingBox()
  assert(quietBox.y >= headingBox.y + headingBox.height && quietBox.y + quietBox.height < sceneBox.y, 'zero-issue state remains a separate priority region above workspaces')
  assert((await page.locator('.dc-attention-quiet').textContent()).includes('暂无已获取的待决策事项'), 'priority empty state refers to retrieved decisions rather than environment alerts')
  assert(await root.locator('.dc-page-heading, .dc-scene-heading, .dc-slot-legend, .dc-page-note, .dc-attention-note').count() === 0, 'redundant headings, legends and technical notes are removed')
  assert(await page.locator('.dc-topbar').getByRole('heading', { name: '工作指挥台', exact: true }).isVisible(), 'workbench title is integrated into the top bar')
  assert(await page.locator('.dc-topbar').getByRole('button', { name: '大屏模式', exact: true }).isVisible() && await page.locator('.dc-topbar .dc-deployment').isVisible(), 'connection and core actions share the top bar')
  const timestamp = page.locator('.dc-fetch-status time')
  await timestamp.waitFor()
  assert(Number.isFinite(Date.parse(await timestamp.getAttribute('datetime'))), 'last retrieval displays a real machine-readable timestamp')
  const beforeRefresh = await timestamp.getAttribute('datetime')
  const refreshStartedAt = await page.evaluate(() => Date.now())
  const refreshResponse = page.waitForResponse(response => response.url().includes('/api/coder.workspaces?'))
  await refresh.click(); await refreshResponse
  await page.locator('.dc-slot-exists').waitFor()
  await page.waitForFunction(previous => document.querySelector('.dc-fetch-status time')?.getAttribute('datetime') !== previous, beforeRefresh)
  assert(Date.parse(await timestamp.getAttribute('datetime')) >= refreshStartedAt, 'global refresh advances the last successful retrieval time')
  assert(await page.getByRole('button', { name: /诊断日志|更新.*会话|^查看详情$/ }).count() === 0, 'temporary row controls are removed')
  const rows = await page.locator('.dc-workspace').evaluateAll(els => els.map(el => el.getBoundingClientRect().toJSON()))
  assert(rows.every((row, index) => index === 0 || row.top >= rows[index - 1].bottom), 'desktop workspaces are ordered rows, not feature cards')
  assert(await root.evaluate(el => [...el.querySelectorAll('*')].every(node => !getComputedStyle(node).backgroundImage.includes('gradient'))), 'no gradient on any workbench element')
  const rowBefore = await page.locator('.dc-workspace').first().boundingBox()
  await page.locator('.dc-workspace').first().hover()
  const rowAfter = await page.locator('.dc-workspace').first().boundingBox()
  assert(rowBefore.y === rowAfter.y && rowBefore.height === rowAfter.height, 'workspace hover never moves or scales content')
  await page.mouse.move(0, 0)
  const idle = await refresh.evaluate(el => getComputedStyle(el).backgroundColor)
  await refresh.hover()
  const hover = await refresh.evaluate(el => getComputedStyle(el).backgroundColor)
  assert(idle !== hover, 'core control has a visible hover state')
  await page.mouse.down()
  const active = await refresh.evaluate(el => getComputedStyle(el).backgroundColor)
  assert(active !== hover, 'core control has a distinct active state')
  await page.mouse.move(0, 0); await page.mouse.up()
  await refresh.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab')
  assert(await refresh.evaluate(el => el.matches(':focus-visible') && getComputedStyle(el).outlineStyle !== 'none'), 'keyboard focus remains visibly outlined')

  let release
  const gate = new Promise(resolve => { release = resolve })
  let started
  const requestStarted = new Promise(resolve => { started = resolve })
  await page.route(listRoute, async route => { started(); await gate; await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: { code: 'network', message: '预览测试：工作区服务暂时不可用。' } }) }) })
  await refresh.click(); await requestStarted
  const beforeWorkspaceFailure = await timestamp.getAttribute('datetime')
  const loading = page.getByRole('button', { name: '刷新中…', exact: true })
  try {
    assert(await loading.isDisabled(), 'loading refresh is disabled rather than double-submittable')
    assert(await page.getByText('正在读取工作区…', { exact: true }).isVisible(), 'loading has explicit readable feedback')
  } finally { release() }
  await page.getByRole('heading', { name: '工作区读取失败', exact: true }).waitFor()
  assert(await page.locator('.dc-attention-card[role=alert]').isVisible(), 'load failure is an actionable alert, not an empty successful state')
  assert(await page.getByText('正在读取工作区…', { exact: true }).count() === 0, 'failed requests stop showing a loading label')
  assert(await timestamp.getAttribute('datetime') === beforeWorkspaceFailure, 'failed workspace refresh preserves the last successful time')
  await root.evaluate(el => el.scrollTo(0, 0))
  await page.screenshot({ path: 'docs/screenshots/redesign-error.png', animations: 'disabled' })
  await page.unroute(listRoute)
  await page.getByRole('button', { name: /重新读取/ }).click()
  await page.locator('.dc-slot-exists').waitFor()
  assert(await page.locator('.dc-attention-card').count() === 0, 'retry restores the workspace list and clears the error')

  // Preserve the original priority behavior with multiple real environment failures.
  await page.route(listRoute, async route => {
    const response = await route.fetch(); const data = await response.json()
    data.workspaces = data.workspaces.map((workspace, index) => index === 0 ? workspace : { ...workspace, status: 'failed', healthy: false, agents: [] })
    await route.fulfill({ response, json: data })
  })
  await refresh.click()
  await page.waitForFunction(() => document.querySelectorAll('.dc-attention-card').length === 2)
  assert(await page.locator('.dc-priority-count').textContent() === '2', 'priority counter reflects both environment failures')
  const alerts = await page.locator('.dc-attention-card').evaluateAll(els => els.map(el => el.getBoundingClientRect().toJSON()))
  assert(Math.abs(alerts[0].y - alerts[1].y) < 1 && alerts[1].x > alerts[0].x, 'multiple priority items retain the 0.2.6 side-by-side desktop layout')
  await page.getByRole('combobox', { name: '状态筛选（本页）' }).selectOption('running')
  assert(await page.locator('.dc-attention-card').count() === 2, 'filtering workspaces never hides priority items')
  await root.evaluate(el => el.scrollTo(0, 0))
  await page.screenshot({ path: 'docs/screenshots/redesign-attention-light.png', animations: 'disabled' })
  await root.getByRole('button', { name: '暗色主题', exact: true }).click()
  await page.screenshot({ path: 'docs/screenshots/redesign-attention-dark.png', animations: 'disabled' })
  await root.getByRole('button', { name: '亮色主题', exact: true }).click()
  await page.getByRole('combobox', { name: '状态筛选（本页）' }).selectOption('all')
  await page.unroute(listRoute)
  const restored = page.waitForResponse(response => response.url().includes('/api/coder.workspaces?'))
  await refresh.click(); await restored
  await page.waitForFunction(() => document.querySelector('.dc-priority-count')?.textContent === '0' && document.querySelectorAll('.dc-workspace').length === 3 && !!document.querySelector('.dc-slot-exists'))
  await page.locator('.dc-attention-quiet').waitFor()

  for (const theme of ['light', 'dark']) {
    await root.getByRole('button', { name: theme === 'light' ? '亮色主题' : '暗色主题', exact: true }).click()
    for (const width of [1600, 1920]) {
      await page.setViewportSize({ width, height: 1050 })
      await root.evaluate(el => el.scrollTo(0, 0))
      await page.waitForFunction(() => { const element = document.querySelector('.dc-workbench'); return element && element.scrollWidth <= element.clientWidth }, undefined, { timeout: 5000 })
      assert(await root.evaluate(el => el.scrollWidth <= el.clientWidth), `${theme} ${width}px has no horizontal overflow`)
      if (width === 1600) {
        await page.screenshot({ path: `docs/screenshots/redesign-${theme}-${width}.png`, animations: 'disabled' })
      }
    }
  }
  await page.setViewportSize({ width: 1600, height: 1050 })
  await root.getByRole('button', { name: '亮色主题', exact: true }).click()
  await root.evaluate(el => el.scrollTo(0, 0))
  assert(errors.length === 0, `no uncaught page errors: ${errors.join('; ')}`)
  return { passed: checks.length, checks, errors }
}
