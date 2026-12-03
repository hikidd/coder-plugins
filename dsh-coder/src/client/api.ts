import { ROUTES, type ApiErrorBody, type AuthState, type Workspace, type WorkspacePage, type WorkspaceAction, type WorkspaceOperation, type Session, type SessionPreview, type Target, type TerminalHandle, type TerminalAction, type SessionStopResult } from '../shared/contracts.ts'
import type { ClientTransportHooks } from '@deepseek-ai/dsh-client-connection/client'
export class ClientError extends Error { constructor(message: string, readonly code = 'network') { super(message) } }
function transport(input: string, init?: RequestInit): Promise<Response> {
  const hooks = (globalThis as { __DSH_TRANSPORT__?: ClientTransportHooks }).__DSH_TRANSPORT__
  const path = input.replace(/^\//, '')
  return (hooks?.fetch ?? ((input, init) => globalThis.fetch(input, init)))(path, { credentials: 'same-origin', ...init })
}
export async function request<T>(path: string, data?: object, signal?: AbortSignal): Promise<T> {
  let response: Response
  try { response = await transport(path, { method: data ? 'POST' : 'GET', headers: data ? { 'Content-Type': 'application/json' } : undefined, body: data ? JSON.stringify(data) : undefined, signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(25_000)]) : AbortSignal.timeout(25_000) }) }
  catch { throw new ClientError('无法连接 dsh Host，请检查连接后重试。') }
  if (!response.ok) {
    const body = await response.json().catch(() => undefined) as ApiErrorBody | undefined
    throw new ClientError(body?.error?.message ?? `请求失败（HTTP ${response.status}）。`, body?.error?.code)
  }
  return response.json() as Promise<T>
}
export const api = {
  state: () => request<AuthState>(ROUTES.state),
  login: (url: string, token: string, remember: boolean) => request<AuthState>(ROUTES.login, { url, token, remember }),
  logout: () => request<AuthState>(ROUTES.logout, {}),
  workspaces: (scope: string, search: string, offset: number, signal?: AbortSignal) => request<WorkspacePage>(`${ROUTES.workspaces}?${new URLSearchParams({ scope, search, offset: String(offset) })}`, undefined, signal),
  workspace: (id: string, signal?: AbortSignal) => request<Workspace>(`${ROUTES.workspace}?id=${encodeURIComponent(id)}`, undefined, signal),
  workspaceAction: (workspaceId: string, action: WorkspaceAction) => request<{ operation: WorkspaceOperation }>(ROUTES.workspaceAction, { workspaceId, action }),
  workspaceOperation: (workspaceId: string, signal?: AbortSignal) => request<{ operation?: WorkspaceOperation }>(`${ROUTES.workspaceOperation}?workspaceId=${encodeURIComponent(workspaceId)}`, undefined, signal),
  sessions: (workspaceId: string, agentId: string, fresh = false, signal?: AbortSignal) => request<Session[]>(`${ROUTES.sessions}?${new URLSearchParams({ workspaceId, agentId, fresh: String(fresh) })}`, undefined, signal),
  previews: (workspaceId: string, agentId: string, fresh = false, signal?: AbortSignal) => request<SessionPreview[]>(`${ROUTES.previews}?${new URLSearchParams({ workspaceId, agentId, fresh: String(fresh) })}`, undefined, signal),
  open: (target: Target, readonly: boolean, start: boolean) => request<TerminalHandle>(ROUTES.open, { ...target, readonly, start }),
  action: (action: TerminalAction) => request<{ seq: number; writable: boolean }>(ROUTES.action, action),
  close: (id: string) => request<{ closed: boolean }>(ROUTES.close, { id }),
  stop: (handle: TerminalHandle, requestId: string) => request<SessionStopResult>(ROUTES.stop, { id: handle.id, ...handle.target, requestId }),
  stream: (id: string, signal: AbortSignal) => transport(`${ROUTES.stream}?id=${encodeURIComponent(id)}`, { signal }),
}
export function errorMessage(error: unknown): string { return error instanceof Error ? error.message : '操作失败，请重试。' }
