// Actual dsh shell; only browser API fixtures are modified. Run after local mock login.
async page => {
  const checks = [], errors = []
  const assert = (condition, name) => { if (!condition) throw new Error(name); checks.push(name) }
  page.on('pageerror', error => errors.push(error.message))
  const root = page.locator('.dc-workbench')
  const listRoute = '**/api/coder.workspaces?*', sessionsRoute = '**/api/coder.sessions?*'
  await page.setViewportSize({ width: 1600, height: 1050 })
  await page.unroute(listRoute); await page.unroute(sessionsRoute)
  const titles = ['✅ | 1 | runtime-source-update', '⏳ | 2 | 知识图谱修复与索引重建', '❓ | 3 | 工作台会话概览改版', '❌ | 4 | API 集成测试结果核对', '✳ | 5 | 长标题：会话标题清理、状态标记与工作区入口的完整回归验证']
  await page.route(listRoute, async route => {
    const response = await route.fetch(), data = await response.json()
    data.workspaces[0].template = 'coder-plus-workspace'
    data.workspaces[2].template = 'cortex-ai-workspace'
    await route.fulfill({ response, json: data })
  })
  const fulfilled = existing => async route => {
    const response = await route.fetch(), sessions = await response.json()
    sessions.forEach((session, index) => { session.exists = existing.includes(session.slot); session.title = titles[index]; session.paneTitle = titles[index]; session.command = 'claude' })
    await route.fulfill({ response, json: sessions.reverse() })
  }
  await page.route(sessionsRoute, fulfilled([1, 2, 3, 4, 5]))
  await page.getByRole('button', { name: '刷新', exact: true }).click()
  const row = page.locator('.dc-workspace').filter({ has: page.getByRole('heading', { name: 'terminal-lab', exact: true }) })
  await row.locator('.dc-session-preview').nth(4).waitFor()
  assert(await row.locator('.dc-session-preview').count() === 5, 'all five existing sessions are listed, not only the first')
  assert(JSON.stringify(await row.locator('.dc-session-preview-slot').allTextContents()) === JSON.stringify(['cc1','cc2','cc3','cc4','cc5']), 'slot ordering is stable even when the API returns reverse order')
  const boxes = await row.locator('.dc-session-preview').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()))
  assert(boxes.every((box,index) => !index || box.y >= boxes[index-1].y + boxes[index-1].height), 'five titles are vertically stacked with no overlap')
  const texts = await row.locator('.dc-ws-title').allTextContents()
  assert(texts[0] === 'runtime-source-update' && texts[4].startsWith('长标题'), 'launcher icon and redundant slot prefix are removed while the title remains')
  assert(await row.locator('.dc-session-title-icon svg').count() === 5 && !/[✅⏳❓❌✳]/u.test(texts.join('')), 'old emoji become consistent linear SVG icons')
  const marks = await row.locator('.dc-session-title-icon').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')))
  assert(marks.every(mark => mark.startsWith('标题标记：')), 'icons explicitly represent source title markers rather than invented approval state')
  assert(!/标题不代表任务执行状态|claude ·|已存在|构建 #|#12/.test(await row.locator('.dc-ws-task').innerText()), 'overview removes command, count and build number captions')
  assert(await root.locator('.dc-ws-card-footer, .dc-ws-build, .dc-ws-task-label, .dc-ws-caption').count() === 0, 'obsolete row footer, count and build markup are deleted')
  assert(await page.getByRole('button', { name: /诊断日志|更新.*会话|^查看详情$/ }).count() === 0, 'temporary row actions are not present')
  const running = await row.locator('.dc-status').evaluate(el => { const style=getComputedStyle(el); return {bg:style.backgroundColor,radius:style.borderRadius} })
  const stopped = await page.locator('.dc-status-stopped').evaluate(el => getComputedStyle(el).backgroundColor)
  const starting = await page.locator('.dc-status-starting').evaluate(el => getComputedStyle(el).backgroundColor)
  assert(running.radius === '4px' && new Set([running.bg,stopped,starting]).size === 3, 'running, stopped and starting use distinct rounded solid badge backgrounds')
  const template = row.locator('.dc-template-badge')
  assert(await template.textContent() === 'coder-plus-workspace' && await template.evaluate(el => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'), 'template is a readable badge with a solid subtle background')
  for (const theme of ['light','dark']) {
    await root.getByRole('button', { name: theme === 'light' ? '亮色主题' : '暗色主题', exact: true }).click()
    await root.evaluate(el => el.scrollTo(0,0))
    assert(await root.evaluate(el => el.scrollWidth <= el.clientWidth), `${theme} desktop has no horizontal overflow with five long titles`)
    await page.screenshot({ path: `docs/screenshots/v028-sessions-${theme}.png`, animations: 'disabled' })
  }
  await root.getByRole('button', { name: '亮色主题', exact: true }).click()
  // Only cc1 exists in the underlying fixture; opening it validates the real read-only route.
  await row.getByRole('button', { name: '打开 terminal-lab cc1：runtime-source-update', exact: true }).click()
  await page.getByText('已连接 · 只读', { exact: true }).waitFor()
  assert(await page.getByRole('button', { name: '中断（Ctrl+C）', exact: true }).isDisabled(), 'clicking a title opens the existing real fixture read-only')
  assert(await page.locator('.dc-terminal-header .dc-session-title-icon svg').count() === 1, 'terminal header uses the same cleaned title icon')
  await page.getByRole('button', { name: '关闭终端', exact: true }).click()
  await page.getByRole('button', { name: '关闭详情', exact: true }).click()

  await page.unroute(sessionsRoute); await page.route(sessionsRoute, fulfilled([1,3,5]))
  await page.getByRole('button', { name: '刷新', exact: true }).click()
  await page.waitForFunction(() => document.querySelectorAll('.dc-session-preview').length === 3)
  assert(JSON.stringify(await row.locator('.dc-session-preview-slot').allTextContents()) === JSON.stringify(['cc1','cc3','cc5']), 'only existing sessions are shown; empty slots are not fabricated titles')
  await page.unroute(sessionsRoute); await page.route(sessionsRoute, fulfilled([]))
  await page.getByRole('button', { name: '刷新', exact: true }).click()
  await page.getByText('暂无已启动会话', { exact: true }).waitFor()
  assert(await row.locator('.dc-session-preview').count() === 0, 'zero-session state does not leave old or fabricated rows')
  assert(await row.locator('.dc-slot-unstarted').count() === 5, 'all five explicit launch controls remain available')
  await page.unroute(listRoute); await page.unroute(sessionsRoute)
  await page.getByRole('button', { name: '刷新', exact: true }).click(); await page.locator('.dc-slot-exists').waitFor()
  assert(errors.length === 0, `no page errors: ${errors.join('; ')}`)
  return { passed: checks.length, checks, errors }
}
