import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import { CoderPanel } from './CoderPanel.tsx'
import styles from './styles.css'
import workbenchStyles from './workbench.css'
import sessionBoardStyles from './session-board.css'
import xtermStyles from '@xterm/xterm/css/xterm.css'
export const inject = ['slots']
function CoderIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="4" stroke="currentColor" strokeWidth="1.7"/><path d="m7 9 3 3-3 3m6 0h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg> }
export function apply(ctx: Context): void {
  const id = 'coder' as MainPanelId
  ctx.effect(() => {
    const style = document.createElement('style'); style.dataset.dshCoder = ''; style.textContent = styles + workbenchStyles + sessionBoardStyles + '\n@scope (.dc-root) {\n' + xtermStyles + '\n}'; document.head.append(style)
    return () => style.remove()
  }, 'coder: scoped styles')
  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: id }, CoderPanel))
  ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id, label: 'Coder', order: 30 }, CoderIcon))
}
