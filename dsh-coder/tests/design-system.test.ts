import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const foundation = readFileSync(new URL('../src/client/styles.css', import.meta.url), 'utf8')
const workbench = readFileSync(new URL('../src/client/workbench.css', import.meta.url), 'utf8')
const css = foundation + workbench

test('workbench uses an 8px spacing scale and a bounded type/radius system', () => {
  for (const [step, value] of [[1, 8], [2, 16], [3, 24], [4, 32], [5, 40], [6, 48], [8, 64]]) {
    assert(css.includes(`--dc-space-${step}: ${value}px;`))
  }
  assert(css.includes('--dc-radius-sm: 4px;'))
  assert(css.includes('--dc-radius: 8px;'))
  for (const role of ['caption', 'body', 'subheading', 'section', 'title']) {
    assert(css.includes(`--dc-type-${role}:`))
  }
  assert(css.includes('--dc-space-half: 4px;'))
  assert.match(foundation, /\.dc-root button, \.dc-root \.dc-button\s*\{[^}]*gap:\s*var\(--dc-space-1\)/)
  assert.match(workbench, /\.dc-ws-session-list\s*\{[^}]*gap:\s*var\(--dc-space-half\)/)
})

test('plugin surfaces have no decorative gradients, glass or moving cards', () => {
  assert(!/(?:linear|radial|conic)-gradient\s*\(/.test(css))
  assert(!/backdrop-filter\s*:/.test(css))
  const transforms = [...css.matchAll(/([^{}]+)\{[^{}]*\btransform\s*:/g)].map(match => match[1]!.trim())
  assert.deepEqual(transforms, ['.dc-root.dc-confirm'])
  assert.match(foundation, /\.dc-root\.dc-confirm\s*\{[^}]*transform:\s*translate\(-50%,\s*-50%\)/)
  assert(!/transition\s*:/.test(css))
  assert(!/repeat\(3,/.test(workbench), 'workspaces are rows rather than a three-card grid')
  for (const line of css.split('\n')) {
    if (/#[a-f\d]{3,8}\b/i.test(line)) assert(/^\s*--dc-/.test(line), `color outside theme tokens: ${line}`)
  }
})

test('both palettes keep text and the primary action readable', () => {
  const light = foundation.split('.dc-root[data-coder-theme="dark"]')[0]!
  const dark = foundation.split('.dc-root[data-coder-theme="dark"]')[1]!.split('}')[0]!
  const luminance = (hex: string) => hex.match(/../g)!.map(value => parseInt(value, 16) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index]!, 0)
  for (const palette of [light, dark]) {
    const token = (name: string) => {
      const hex = palette.match(new RegExp(`--dc-${name}: #([a-f\\d]{6});`, 'i'))?.[1]
      assert(hex, `missing ${name}`)
      return luminance(hex)
    }
    for (const [ink, surface] of [['text', 'bg'], ['muted', 'bg'], ['muted', 'surface'], ['primary-ink', 'blue'], ['warning-ink', 'warning-bg'], ['error-ink', 'error-bg']]) {
      const a = token(ink!), b = token(surface!)
      assert((Math.max(a, b) + .05) / (Math.min(a, b) + .05) >= 4.5, `${ink} on ${surface} fails WCAG AA`)
    }
  }
})

test('会话总览按标题标记展示关注状态，不伪造审批操作', () => {
  const panel = readFileSync(new URL('../src/client/CoderPanel.tsx', import.meta.url), 'utf8')
  const board = readFileSync(new URL('../src/client/SessionBoard.tsx', import.meta.url), 'utf8')
  const titles = readFileSync(new URL('../src/client/session-title.ts', import.meta.url), 'utf8')
  assert(panel.includes('<SessionBoard'))
  assert(board.includes("title: '需要关注'"))
  assert(board.includes("['attention', 'error'].includes(sessionTitle(card.session).mark)"))
  assert(board.includes('workspaceAttention(workspaces)'))
  assert(board.includes('snapshots[sourceKey(workspace, agent)]?.error'))
  assert(titles.includes('标题标记：需关注'))
  assert(!panel.includes('dc-attention-title'))
  assert(!board.includes('允许并继续'))
})

test('workbench keeps one integrated header and removes redundant explanatory chrome', () => {
  const panel = readFileSync(new URL('../src/client/CoderPanel.tsx', import.meta.url), 'utf8')
  const workbench = panel.slice(panel.indexOf('function CoderWorkbench'))
  const header = workbench.slice(workbench.indexOf('<header className="dc-topbar">'), workbench.indexOf('</header>'))
  for (const content of ['dc-topbar-title', 'auth.url', '自动刷新', '退出登录']) assert(header.includes(content))
  assert(workbench.includes('aria-label={busy ? \'刷新中\' : \'刷新\'}'))
  for (const removed of ['dc-page-heading', 'dc-scene-heading', 'dc-slot-legend', 'dc-page-note', 'dc-attention-note', '未发现环境告警']) assert(!panel.includes(removed), `${removed} must stay removed`)
  assert(panel.includes('上次获取：'))
  assert(panel.includes('dateTime={new Date(lastFetchedAt).toISOString()}'))
})

test('工作区列表展示状态和会话，不暴露临时诊断', () => {
  const row = readFileSync(new URL('../src/client/WorkspaceList.tsx', import.meta.url), 'utf8')
  for (const removed of ['ProbeDiagnostics', 'dc-ws-card-footer', 'dc-ws-build', 'dc-ws-task-label', '标题不代表任务执行状态', '更新会话']) assert(!row.includes(removed), `${removed} must stay out of row code`)
  assert(row.includes('existing.map(session =>'))
  assert(row.includes('dc-template-badge'))
  assert(row.includes('`${revision}:${workspace.build}`'))
  assert(row.includes('aria-label={`${workspace.name} 的会话槽位`}'))
  const api = readFileSync(new URL('../src/client/api.ts', import.meta.url), 'utf8')
  const routes = readFileSync(new URL('../src/shared/contracts.ts', import.meta.url), 'utf8')
  assert(!api.includes('diagnostics'))
  assert(!routes.includes('sessions.diagnostics'))
})

test('插件字体为 macOS 等宽字符、中文和符号保留回退', () => {
  for (const token of ['sans', 'mono']) {
    const font = foundation.match(new RegExp(`--dc-font-${token}:\\s*([^;]+);`))?.[1]
    assert(font, '插件字体声明必须存在')
    assert(font.includes('"PingFang SC"'))
    assert(font.includes('"Hiragino Sans GB"'))
    assert(font.includes('"Apple Symbols"'))
    if (token === 'mono') {
      const families = font.split(',').map(value => value.trim().replaceAll('"', ''))
      assert.deepEqual(families.slice(0, 5), ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas'])
      assert.equal(families.at(-1), 'monospace')
      assert(!font.includes('Liberation Mono'))
    }
  }
})

test('终端使用完整等宽字体栈', () => {
  const dialog = readFileSync(new URL('../src/client/TerminalDialog.tsx', import.meta.url), 'utf8')
  assert.match(dialog, /getPropertyValue\('--dc-font-mono'\)\.trim\(\) \|\| 'monospace'/)
  assert.match(dialog, /fontFamily: mono/)
})
