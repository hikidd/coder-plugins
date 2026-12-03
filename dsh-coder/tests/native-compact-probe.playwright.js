// Real dsh with 0.2.8; local synthetic Coder on 3312 models one init body read
// capped at 1200 bytes. Not a complete Coder server or a claim about production.
async page => {
  const passed = [], errors = [], terminalRequests = []
  const assert = (condition, label) => { if (!condition) throw new Error(label); passed.push(label) }
  page.on('pageerror', error => errors.push(error.message))
  page.on('request', request => { if (/coder\.terminal\.(open|action)/.test(request.url())) terminalRequests.push(request.url()) })
  await page.setViewportSize({ width: 1600, height: 1050 })
  const card = page.locator('.dc-workspace').filter({ has: page.getByRole('heading', { name: 'terminal-lab', exact: true }) })
  await card.locator('.dc-slot-exists').waitFor()
  assert(await page.locator('.dc-priority-count').textContent() === '0', 'new query completes through the same short-read fixture that rejected 0.2.5')
  for (let index = 0; index < 5; index++) {
    const response = page.waitForResponse(response => response.url().includes('/api/coder.sessions?') && response.url().includes('fresh=true'))
    await page.getByRole('button', { name: '刷新', exact: true }).click()
    assert((await response).status() === 200, `explicit fresh query ${index + 1} succeeds`)
    await page.locator('.dc-slot-exists').waitFor()
  }
  assert(terminalRequests.length === 0, 'compact queries never attach, launch or send input')
  assert(errors.length === 0, `no page errors: ${errors.join('; ')}`)
  return { passed: passed.length, checks: passed, errors }
}
