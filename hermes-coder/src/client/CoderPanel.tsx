import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { AuthState, WorkspacePage, Workspace, Agent, Slot } from '../shared/contracts.ts'
import { api, errorMessage } from './api.ts'
import { LoginForm } from './LoginForm.tsx'
import { type PreviewIssue } from './WorkspaceList.tsx'
import { WorkspaceDetails } from './WorkspaceDetails.tsx'
import { CoderThemeProvider, CoderThemeSwitch, useCoderTheme } from './CoderTheme.tsx'
import { SessionSnapshots } from './SessionSnapshots.tsx'
import { SessionBoard } from './SessionBoard.tsx'
import { WorkbenchIcon as Icon } from './WorkbenchIcon.tsx'
import { forgetPanel, panelMemory, PanelMemoryContext, usePanelMemory, usePanelState } from './panel-state.tsx'

declare const __HERMES_CODER_VERSION__: string
const fetchedAtFormatter = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
export function CoderPanel({ profile }: { profile: string }) { return <CoderThemeProvider><CoderPanelContent profile={profile}/></CoderThemeProvider> }
function CoderPanelContent({ profile }: { profile: string }) {
  const { theme } = useCoderTheme()
  const [auth, setAuth] = useState<AuthState>(); const [fatal, setFatal] = useState('')
  useEffect(() => { let active = true; void api.state().then(value => { if (active) setAuth(value) }).catch(error => { if (active) setFatal(errorMessage(error)) }); return () => { active = false } }, [])
  if (auth?.authenticated) {
    const identity = JSON.stringify([profile, auth.url, auth.user?.id])
    return <PanelMemoryContext.Provider value={panelMemory(identity)}><SessionSnapshots key={identity}><CoderWorkbench key={identity} auth={auth} onAuth={setAuth} identity={identity}/></SessionSnapshots></PanelMemoryContext.Provider>
  }
  return <section aria-label="Coder 工作指挥台" data-coder-theme={theme} className="dc-root">
    <header className="dc-topbar"><div className="dc-brand"><span aria-hidden="true">&gt;_</span><strong>Coder</strong><span className="dc-brand-divider" aria-hidden="true"/><span className="dc-brand-label">工作指挥台</span></div><CoderThemeSwitch compact/></header>
    {fatal && <div className="dc-error" role="alert">{fatal}<button onClick={() => { setFatal(''); void api.state().then(setAuth).catch(error => setFatal(errorMessage(error))) }}>重试</button></div>}
    {!auth && !fatal && <div className="dc-empty" role="status">正在连接 Hermes…</div>}
    {auth && <LoginForm onLogin={setAuth} restoreError={auth.restoreError}/>}
  </section>
}
function CoderWorkbench({ auth, onAuth, identity }: { auth: AuthState; onAuth: (value: AuthState) => void; identity: string }) {
  const { theme } = useCoderTheme(); const memory = usePanelMemory()
  const [scope, setScope] = usePanelState('scope', 'mine'); const [search, setSearch] = usePanelState('search', ''); const [filter, setFilter] = usePanelState('filter', 'all')
  const [cached, setCached] = usePanelState<{ key: string; page: WorkspacePage } | undefined>('page', undefined)
  const [offset, setOffset] = usePanelState('offset', 0); const [refresh, setRefresh] = usePanelState('refresh', 0)
  const [autoRefresh, setAutoRefresh] = usePanelState('autoRefresh', true); const [workspaceTick, setWorkspaceTick] = useState(0)
  const [busy, setBusy] = useState(false); const [error, setError] = useState('')
  const [detail, setDetail] = usePanelState<{ id: string; slot?: Slot; agentId?: string } | undefined>('detail', undefined)
  const [selected, setSelected] = usePanelState<{ workspace: Workspace; agent: Agent } | undefined>('selected', undefined)
  const [lastFetchedAt, setLastFetchedAt] = usePanelState<number | undefined>('lastFetchedAt', undefined)
  const onFetched = useCallback((at: number) => setLastFetchedAt(previous => previous === undefined ? at : Math.max(previous, at)), [setLastFetchedAt])
  const onIssue = useCallback((_id: string, _issue?: PreviewIssue) => {}, [])
  const onWorkspaceChanged = useCallback((workspace: Workspace) => {
    setCached(previous => previous ? { ...previous, page: { ...previous.page, workspaces: previous.page.workspaces.map(current => current.id === workspace.id && current.build <= workspace.build ? workspace : current) } } : previous)
    onFetched(Date.now())
  }, [setCached, onFetched])
  const detailTrigger = useRef<HTMLElement | null>(null), rootRef = useRef<HTMLElement | null>(null), restoredScroll = useRef(false), loadingRef = useRef<HTMLDialogElement>(null)
  const queryKey = JSON.stringify([scope, search, offset]), requestKey = JSON.stringify([queryKey, refresh, workspaceTick])
  const page = cached?.key === queryKey ? cached.page : undefined
  const loaded = useRef(page ? requestKey : '')
  const refreshAll = useCallback(() => setRefresh(value => value + 1), [setRefresh])
  useEffect(() => {
    const dialog = loadingRef.current!
    if (busy && !page) { if (!dialog.open) dialog.showModal() }
    else if (dialog.open) dialog.close()
  }, [busy, page])
  useEffect(() => {
    if (loaded.current === requestKey) return
    const controller = new AbortController(); setBusy(true); setError('')
    const timer = setTimeout(() => { void api.workspaces(scope, search, offset, controller.signal).then(value => { if (!controller.signal.aborted) { loaded.current = requestKey; setCached({ key: queryKey, page: value }); onFetched(Date.now()) } }).catch(error => { if (!controller.signal.aborted) setError(errorMessage(error)) }).finally(() => { if (!controller.signal.aborted) setBusy(false) }) }, 250)
    return () => { clearTimeout(timer); controller.abort() }
  }, [scope, search, offset, refresh, workspaceTick, requestKey, queryKey, setCached, onFetched])
  useEffect(() => {
    memory.sessions?.setAutoRefresh(autoRefresh)
    if (!autoRefresh) return
    const timer = setInterval(() => { if (!document.hidden) setWorkspaceTick(value => value + 1) }, 600_000)
    return () => clearInterval(timer)
  }, [autoRefresh, memory])
  useLayoutEffect(() => {
    if (page && !restoredScroll.current && rootRef.current) { rootRef.current.scrollTop = memory.scrollTop; restoredScroll.current = true }
  }, [page, memory])
  function openDetails(id: string, slot?: Slot, agentId?: string) { detailTrigger.current = document.activeElement as HTMLElement; setDetail({ id, slot, agentId }) }
  function closeDetails() {
    const trigger = detailTrigger.current; setDetail(undefined)
    requestAnimationFrame(() => { if (trigger?.isConnected && !document.querySelector('dialog[open]')) trigger.focus() })
  }
  async function logout() {
    setBusy(true)
    try { const state = await api.logout(); forgetPanel(identity); onAuth(state) }
    catch (error) { setError(errorMessage(error)) } finally { setBusy(false) }
  }
  const footer = (notices: ReactNode) => <footer className="dc-board-footer">
    {page && <span className="dc-list-meta">当前范围共 {page.count} 个工作区 · 第 {Math.floor(offset / page.limit) + 1} 页 · 本页 {page.workspaces.length} 个</span>}
    <div className="dc-fetch-status"><span>上次获取：</span>{lastFetchedAt !== undefined ? <time dateTime={new Date(lastFetchedAt).toISOString()}>{fetchedAtFormatter.format(lastFetchedAt)}</time> : <span>尚未获取</span>}<span>· v{__HERMES_CODER_VERSION__}</span>{notices}</div>
    {page && page.count > page.limit && <div className="dc-pagination"><button disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - page.limit))}>上一页</button><span>每页最多 {page.limit} 条</span><button disabled={offset + page.limit >= page.count} onClick={() => setOffset(offset + page.limit)}>下一页</button></div>}
  </footer>
  return <section ref={rootRef} onScroll={event => { if (restoredScroll.current) memory.scrollTop = event.currentTarget.scrollTop }} aria-label="Coder 工作指挥台" data-coder-theme={theme} className="dc-root dc-workbench">
    <header className="dc-topbar">
      <div className="dc-topbar-identity"><div className="dc-brand"><span aria-hidden="true">&gt;_</span><strong>Coder</strong><span className="dc-brand-divider" aria-hidden="true"/><h1 className="dc-topbar-title">工作指挥台</h1></div>
        <p className="dc-deployment"><span className="dc-connection-dot" aria-hidden="true"/><span className="dc-deployment-url">{auth.url}</span><span className="dc-connected">API 已连接</span></p>
      </div>
      <div className="dc-header-tools"><div className="dc-wb-actions"><button className="dc-auto-refresh" role="switch" aria-checked={autoRefresh} aria-label="自动刷新" title="会话列表每 10 分钟刷新，卡片文字每 30 秒刷新" onClick={() => setAutoRefresh(value => !value)}><span className="dc-switch-track" aria-hidden="true"/><span>自动刷新</span><small>10min / 30s</small></button></div><CoderThemeSwitch compact/><div className="dc-account"><button onClick={() => void logout()} disabled={busy}>退出登录</button></div></div>
    </header>
    <div className="dc-page">
      {error && <div className="dc-error" role="alert">工作区读取失败：{error}<button onClick={() => setRefresh(value => value + 1)}>重新读取</button></div>}
      {selected && <div className="dc-target"><span>当前目标 <strong>{selected.workspace.owner}/{selected.workspace.name}</strong> · {selected.agent.name}</span><button onClick={() => setSelected(undefined)} aria-label="清除当前目标">×</button></div>}
      <SessionBoard workspaces={page?.workspaces ?? []} terminals={auth.terminals} revision={refresh + workspaceTick} selected={selected?.workspace.id} scope={scope} onScope={value => { setScope(value); setOffset(0) }} search={search} onSearch={value => { setSearch(value); setOffset(0) }} environmentFilter={filter} onEnvironmentFilter={setFilter} onDetails={openDetails} onWorkspaceChanged={onWorkspaceChanged} onIssue={onIssue} onFetched={onFetched} workspaceCount={page?.count ?? 0} refreshAction={<button className="dc-board-refresh" onClick={refreshAll} title="刷新工作区、Agent、会话和操作状态" disabled={busy} aria-label={busy ? '刷新中' : '刷新'}><Icon name="refresh"/><span>{busy ? '刷新中…' : '刷新'}</span></button>} footer={footer}/>
    </div>
    <dialog ref={loadingRef} data-coder-theme={theme} className="dc-root dc-loading-dialog" aria-label="正在读取工作区" onCancel={event => event.preventDefault()}><div role="status" className="dc-loading-content"><span className="dc-loading-spinner" aria-hidden="true"/><span>正在读取工作区…</span></div></dialog>
    {detail && <WorkspaceDetails key={detail.id} id={detail.id} initialSlot={detail.slot} initialAgentId={detail.agentId} auth={auth} onClose={closeDetails}/>}
  </section>
}
