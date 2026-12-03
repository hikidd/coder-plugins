// Real dsh shell, Coder selected and logged in to a local synthetic mock.
// Run from the repository with playwright-cli run-code --filename=tests/native-theme.playwright.js.
async page => {
  const passed = [], errors = [], actions = []
  const assert = (condition, name) => { if (!condition) throw new Error(name); passed.push(name) }
  const key = 'dsh-coder.theme'
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (/coder\.terminal\.(open|close|action)/.test(request.url())) actions.push(request.url()) })
  const root = page.locator('.dc-workbench')
  const choose = async (scope, theme) => {
    await scope.getByRole('button', { name: theme === 'light' ? '亮色主题' : '暗色主题', exact: true }).click()
    await page.waitForFunction(value => document.querySelector('.dc-workbench')?.getAttribute('data-coder-theme') === value, theme)
  }
  const refresh = async () => {
    const response = page.waitForResponse(response => response.url().includes('/api/coder.workspaces?'))
    await page.getByRole('button', { name: '刷新', exact: true }).click(); await response
    await page.locator('.dc-slot-exists').waitFor()
    await page.waitForFunction(() => document.querySelector('.dc-priority-count')?.textContent !== '…')
  }
  const restoreHost = await page.evaluate(() => ({ dark: document.body.hasAttribute('data-ds-dark-theme') }))
  const listRoute = '**/api/coder.workspaces?*'
  await page.setViewportSize({ width: 1600, height: 1050 })
  await page.unroute(listRoute)
  // With no explicit choice, follow the host; never write a host theme attribute ourselves.
  await page.evaluate(storageKey => { localStorage.removeItem(storageKey); document.body.removeAttribute('data-ds-dark-theme'); window.dispatchEvent(new StorageEvent('storage', { key: storageKey })) }, key)
  await page.waitForFunction(() => document.querySelector('.dc-workbench')?.getAttribute('data-coder-theme') === 'light')
  assert(await root.getAttribute('data-coder-theme') === 'light', 'initial choice follows light host')
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
  await page.waitForFunction(() => document.querySelector('.dc-workbench')?.getAttribute('data-coder-theme') === 'dark')
  assert(await root.getAttribute('data-coder-theme') === 'dark', 'host changes followed before explicit selection')
  await choose(root, 'light')
  assert(await page.evaluate(() => document.body.hasAttribute('data-ds-dark-theme')), 'plugin switch does not alter host marker')
  const lightColors = await root.evaluate(element => ({ ink: getComputedStyle(element).color, scheme: getComputedStyle(element).colorScheme, filter: getComputedStyle(element).filter }))
  assert(lightColors.ink === 'rgb(41, 46, 43)' && lightColors.scheme === 'light' && lightColors.filter === 'none', 'light palette overrides dark host without inversion')
  assert(await page.evaluate(storageKey => localStorage.getItem(storageKey), key) === 'light', 'explicit choice persisted')
  await page.evaluate(() => { document.body.removeAttribute('data-ds-dark-theme'); document.body.setAttribute('data-ds-dark-theme', '') })
  assert(await root.getAttribute('data-coder-theme') === 'light', 'explicit choice remains independent of host')

  // Demonstrate an actual environment alert in both themes, not a simulated approval.
  await page.route(listRoute, async route => {
    const response = await route.fetch(); const data = await response.json()
    data.workspaces[1] = { ...data.workspaces[1], status: 'failed', healthy: false }
    await route.fulfill({ response, json: data })
  })
  await refresh()
  await page.getByRole('heading', { name: '工作区构建失败，需要检查', exact: true }).waitFor()
  await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
  await page.screenshot({ path: 'docs/screenshots/15-native-theme-light.png', animations: 'disabled' })
  const cardsBefore = await page.locator('.dc-workspace').count()
  await choose(root, 'dark')
  const darkColors = await root.evaluate(element => ({ ink: getComputedStyle(element).color, scheme: getComputedStyle(element).colorScheme }))
  assert(darkColors.ink === 'rgb(231, 233, 225)' && darkColors.scheme === 'dark', 'dark palette uses selected dark surface and ink')
  assert(await page.locator('.dc-workspace').count() === cardsBefore && await page.locator('.dc-attention-card').count() === 1, 'theme switch preserves workspace and attention state')
  assert(await root.getByRole('button', { name: '暗色主题', exact: true }).getAttribute('aria-pressed') === 'true', 'theme selection has accessible pressed state')
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''))
  await page.screenshot({ path: 'docs/screenshots/16-native-theme-dark.png', animations: 'disabled' })
  await page.unroute(listRoute); await refresh()

  // Details, confirmation and xterm are part of the same theme context.
  await choose(root, 'light')
  await page.getByRole('button', { name: '查看 terminal-lab 详情', exact: true }).click()
  const detail = page.locator('.dc-details')
  await page.getByRole('button', { name: '打开终端', exact: true }).waitFor()
  assert(await detail.getAttribute('data-coder-theme') === 'light', 'details inherit selected light theme')
  await choose(detail, 'dark')
  assert(await detail.getAttribute('data-coder-theme') === 'dark', 'details can switch all plugin surfaces')
  await page.getByRole('button', { name: '启动并打开', exact: true }).first().click()
  await page.getByRole('heading', { name: '启动 cc2？', exact: true }).waitFor()
  assert(await page.locator('.dc-confirm').getAttribute('data-coder-theme') === 'dark', 'start confirmation inherits dark theme')
  await page.getByRole('button', { name: '取消', exact: true }).click()
  await choose(detail, 'light')
  await page.getByRole('button', { name: '只读', exact: true }).click()
  await page.getByText('已连接 · 只读', { exact: true }).waitFor()
  const terminalDialog = page.locator('.dc-terminal-dialog')
  const terminalNode = await page.locator('.dc-terminal-container .xterm').elementHandle()
  const trafficBefore = actions.length
  assert(await terminalDialog.getAttribute('data-coder-theme') === 'light', 'terminal opens with light theme')
  assert(await page.locator('.dc-terminal-container').evaluate(element => getComputedStyle(element).backgroundColor) === 'rgb(245, 244, 240)', 'terminal surface is light, not a dark leftover')
  await choose(terminalDialog, 'dark')
  assert(await terminalDialog.getAttribute('data-coder-theme') === 'dark', 'open terminal switches to dark')
  assert(await terminalNode.evaluate(element => element === document.querySelector('.dc-terminal-container .xterm')), 'same terminal instance retained on theme switch')
  assert(actions.length === trafficBefore, 'theme change sends no terminal open, close or input')
  assert(await page.getByRole('button', { name: '中断（Ctrl+C）', exact: true }).isDisabled(), 'read-only state retained')
  await page.screenshot({ path: 'docs/screenshots/17-native-theme-terminal-dark.png', animations: 'disabled' })
  await choose(terminalDialog, 'light')
  assert(actions.length === trafficBefore, 'switching back still does not reconnect')
  await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'))
  await page.screenshot({ path: 'docs/screenshots/18-native-theme-terminal-light.png', animations: 'disabled' })
  await page.getByRole('button', { name: '关闭终端', exact: true }).click()
  await page.getByRole('button', { name: '关闭详情', exact: true }).click()

  for (const theme of ['light', 'dark']) {
    await choose(root, theme)
    for (const width of [1440, 1600, 1920]) {
      await page.setViewportSize({ width, height: 1050 })
      await page.waitForFunction(() => { const element = document.querySelector('.dc-workbench'); return element && element.scrollWidth <= element.clientWidth })
    assert(await root.evaluate(element => element.scrollWidth <= element.clientWidth), `${theme} ${width}px no horizontal overflow`)
    }
    await page.screenshot({ path: `docs/screenshots/${theme === 'light' ? '19' : '20'}-native-theme-${theme}-desktop.png`, animations: 'disabled' })
  }
  await page.setViewportSize({ width: 1600, height: 1050 })
  await page.getByRole('button', { name: '大屏模式', exact: true }).click()
  await choose(root, 'light')
  assert(await root.getAttribute('data-coder-theme') === 'light', 'theme switch remains available in focus mode')
  await page.keyboard.press('Escape')

  // Reload: persistence is an actual browser round trip, not only a mocked getter.
  await page.reload()
  const intro = page.getByRole('dialog', { name: 'Get started' })
  try { await intro.waitFor({ timeout: 4000 }); await intro.getByRole('button', { name: 'Close', exact: true }).click() } catch {}
  await page.getByRole('button', { name: 'Coder', exact: true }).click()
  await page.locator('.dc-slot-exists').waitFor()
  assert(await root.getAttribute('data-coder-theme') === 'light', 'explicit theme survives reload')
  const other = await page.context().newPage()
  try {
    await other.goto(page.url().split('/').slice(0, 3).join('/'))
    await other.evaluate(storageKey => localStorage.setItem(storageKey, 'dark'), key)
    await page.waitForFunction(() => document.querySelector('.dc-workbench')?.getAttribute('data-coder-theme') === 'dark')
    assert(await root.getAttribute('data-coder-theme') === 'dark', 'theme preference syncs across browser tabs')
  } finally { await other.close() }
  await page.evaluate(value => { if (value.dark) document.body.setAttribute('data-ds-dark-theme', ''); else document.body.removeAttribute('data-ds-dark-theme') }, restoreHost)
  await choose(root, 'light')
  assert(errors.length === 0, `no page errors: ${errors.join('; ')}`)
  return { passed: passed.length, checks: passed, errors }
}
