// Precondition: v0.1 real dsh Web profile selected, onboarding dismissed, Coder logged out.
async page => {
  await page.getByRole('button', { name: 'Coder', exact: true }).click()
  await page.getByRole('textbox', { name: 'Coder 服务地址', exact: true }).fill('http://127.0.0.1:3111')
  await page.getByRole('textbox', { name: '2 粘贴访问 Token' }).fill('synthetic-test-token-not-a-credential')
  await page.getByRole('button', { name: '连接工作区 →' }).click()
  await page.getByRole('button', { name: '查看 terminal-lab 详情', exact: true }).click()
  await page.getByRole('heading', { name: 'Workspace Agent' }).waitFor()
  const state = await page.evaluate(async () => (await fetch('api/coder.state')).json())
  if (state.terminals !== false || await page.locator('.dc-sessions').count()) throw new Error('v0.1 must disable terminal')
  const status = await page.evaluate(async () => (await fetch('api/coder.sessions?workspaceId=22222222-2222-4222-8222-222222222222&agentId=33333333-3333-4333-8333-333333333333')).status)
  if (status !== 403) throw new Error('v0.1 terminal routes must deny access')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '退出登录', exact: true }).click()
  await page.getByRole('heading', { name: '连接你的开发空间' }).waitFor()
}
