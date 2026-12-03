// Real dsh + local synthetic Coder; global refresh and shared polling, no per-card update button.
async page => {
  const checks = [], errors = [], terminalRequests = []
  const assert = (condition, label) => { if (!condition) throw new Error(label); checks.push(label) }
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (/coder\.terminal\.(open|action)/.test(request.url())) terminalRequests.push(request.url()) })
  const path = '**/api/coder.sessions?*'
  let fail = true, requests = 0, title = 'recovered-from-global-refresh'
  await page.unroute(path)
  await page.route(path, async route => {
    ++requests
    if (fail) { await route.fulfill({ status: 502, contentType: 'application/json', body: JSON.stringify({ error: { code: 'probe_closed', message: '读取会话元数据时连接断开（已接收 42 字节，但未收到完整结束标记；WebSocket 1000）。' } }) }); return }
    const response = await route.fetch(), sessions = await response.json()
    sessions[0].title = title
    await route.fulfill({ response, json: sessions })
  })
  const refresh = page.getByRole('button', { name: '刷新', exact: true })
  const card = page.locator('.dc-workspace').filter({ has: page.getByRole('heading', { name: 'terminal-lab', exact: true }) })
  await page.setViewportSize({ width: 1600, height: 1050 })
  await refresh.click()
  await page.getByRole('heading', { name: '会话元数据未读取完成', exact: true }).waitFor()
  assert((await page.locator('.dc-attention-card p').textContent()).includes('WebSocket 1000'), 'incomplete frame still displays a safe and actionable connection error')
  assert(await card.locator('.dc-slot-unknown').count() === 0 || await card.locator('.dc-slot-exists').count() === 1, 'existing snapshot is not replaced by five unstarted slots')
  assert(await card.locator('.dc-slot-unstarted').count() < 5, 'failed reads never fabricate an entirely unstarted workspace')
  fail = false
  const before = requests
  await refresh.click()
  await card.locator('.dc-ws-title').filter({ hasText: title }).waitFor()
  await page.waitForFunction(() => document.querySelectorAll('.dc-attention-card').length === 0)
  assert(requests === before + 1, 'global refresh makes one metadata request per target')
  assert(await page.locator('.dc-priority-count').textContent() === '0', 'connection issue clears after recovery')
  const afterRecovery = requests
  await page.getByRole('button', { name: '查看 terminal-lab 详情', exact: true }).click()
  await page.locator('.dc-session-info strong').filter({ hasText: title }).waitFor()
  assert(requests === afterRecovery, 'workspace details reuse the recovered snapshot without another probe')
  await page.getByRole('button', { name: '关闭详情', exact: true }).click()

  fail = true
  await refresh.click()
  await page.getByRole('heading', { name: '会话元数据未读取完成', exact: true }).waitFor()
  assert(await card.locator('.dc-slot-exists').count() === 1, 'later failure preserves known sessions')
  assert((await card.locator('.dc-ws-stale').textContent()).includes('上次成功读取'), 'stale state is retained even after removing the command caption')
  fail = false; title = 'recovered-without-row-actions'
  await refresh.click()
  await card.locator('.dc-ws-title').filter({ hasText: title }).waitFor()
  await page.waitForFunction(() => document.querySelectorAll('.dc-attention-card').length === 0)
  assert(await card.locator('.dc-ws-stale').count() === 0, 'successful recovery clears stale metadata indicator')
  assert(terminalRequests.length === 0, 'metadata refresh never attaches, starts or inputs to a terminal')
  assert(errors.length === 0, `no uncaught page errors: ${errors.join('; ')}`)
  await page.unroute(path)
  return { passed: checks.length, checks, errors }
}
