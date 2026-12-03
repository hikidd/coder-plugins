async page => {
  const terminal = page.getByRole('textbox', { name: 'Terminal input' })
  const until = async text => { await page.waitForFunction(expected => document.querySelector('.dc-terminal-container')?.textContent?.includes(expected), text) }
  await terminal.pressSequentially('confirm'); await terminal.press('Enter'); await until('Allow fixture action?')
  await terminal.pressSequentially('y'); await terminal.press('Enter'); await until('APPROVED')
  await terminal.pressSequentially('confirm'); await terminal.press('Enter'); await terminal.pressSequentially('n'); await terminal.press('Enter'); await until('REJECTED')
  await terminal.pressSequentially('long'); await terminal.press('Enter'); await until('Working')
  await page.getByRole('button', { name: '中断', exact: true }).click(); await until('Interrupted fixture operation')
  await page.getByRole('button', { name: '最大化终端', exact: true }).click()
  if (!(await page.locator('.dc-terminal-dialog').getAttribute('class')).includes('dc-maximized')) throw new Error('Maximize failed')
  await page.waitForFunction(() => {
    const screen = document.querySelector('.dc-terminal-container .xterm-screen')?.getBoundingClientRect()
    const container = document.querySelector('.dc-terminal-container')?.getBoundingClientRect()
    return screen && container && Math.abs(container.height - screen.height) < 45 && Math.abs(container.width - screen.width) < 32
  })
  await page.screenshot({ path: 'docs/screenshots/07-native-terminal.png', animations: 'disabled' })
  await page.getByRole('button', { name: '关闭终端', exact: true }).click()
  await page.getByRole('button', { name: '打开终端', exact: true }).click()
  await page.getByText('已连接', { exact: true }).waitFor()
  if (!(await page.getByRole('button', { name: '中断', exact: true }).isEnabled())) throw new Error('Reopened terminal must be directly writable')
  if (await page.getByRole('button', { name: '取得输入权', exact: true }).count()) throw new Error('Shared terminal must not require control transfer')
  await page.getByRole('button', { name: '关闭终端', exact: true }).click()
  console.log({ nativeTerminal: 'PASS', approval: 'PASS', rejection: 'PASS', ctrlC: 'PASS', resize: 'PASS', directInput: 'PASS' })
}
