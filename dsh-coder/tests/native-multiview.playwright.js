// 前置：真实 DSH 测试宿主，mock 工作区详情可见，尚未打开终端。
async page => {
  await page.getByRole('button', { name: '打开终端', exact: true }).click()
  await page.getByText('已连接', { exact: true }).waitFor()
  const action = page.waitForRequest(request => {
    if (!request.url().includes('coder.terminal.action')) return false
    try { return request.postDataJSON().data === '\x1b' } catch { return false }
  })
  await page.getByRole('textbox', { name: 'Terminal input' }).press('Escape')
  await action
  if (!(await page.locator('.dc-terminal-dialog').isVisible())) throw new Error('Focused terminal Escape must go to remote, not close dialog')
  const other = await page.context().newPage()
  try {
    await other.goto(page.url().split('/').slice(0, 3).join('/'))
    const started = other.getByRole('dialog', { name: 'Get started' })
    try { await started.waitFor({ timeout: 3000 }); await started.getByRole('button', { name: 'Close', exact: true }).click() } catch {}
    await other.getByRole('button', { name: 'Coder', exact: true }).click()
    await other.getByRole('button', { name: '查看 terminal-lab 详情', exact: true }).click()
    await other.getByRole('button', { name: '打开终端', exact: true }).click()
    await other.getByText('已连接', { exact: true }).waitFor()
    await page.getByText('已连接', { exact: true }).waitFor()
    for (const view of [page, other]) {
      if (!(await view.getByRole('button', { name: '中断', exact: true }).isEnabled())) throw new Error('Both terminals must remain writable')
      if (await view.getByRole('button', { name: '取得输入权', exact: true }).count()) throw new Error('Shared terminals must not require control transfer')
    }
    await other.getByRole('textbox', { name: 'Terminal input' }).pressSequentially('status')
    await other.getByRole('textbox', { name: 'Terminal input' }).press('Enter')
    await other.getByRole('button', { name: '关闭终端', exact: true }).click()
  } finally { await other.close() }
  await page.getByText('已连接', { exact: true }).waitFor()
  await page.getByRole('textbox', { name: 'Terminal input' }).pressSequentially('status')
  await page.getByRole('textbox', { name: 'Terminal input' }).press('Enter')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(() => {
    const screen = document.querySelector('.dc-terminal-container .xterm-screen')?.getBoundingClientRect()
    const container = document.querySelector('.dc-terminal-container')?.getBoundingClientRect()
    return screen && container && Math.abs(container.height - screen.height) < 45 && Math.abs(container.width - screen.width) < 32
  })
  await page.screenshot({ path: 'docs/screenshots/08-native-narrow-terminal.png', animations: 'disabled' })
  await page.getByRole('button', { name: '关闭终端', exact: true }).click()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1440, height: 960 })
  await page.getByRole('button', { name: '退出登录', exact: true }).click()
  await page.getByRole('heading', { name: '连接你的开发空间' }).waitFor()
}
