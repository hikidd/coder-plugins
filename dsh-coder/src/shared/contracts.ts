export type Slot = 1 | 2 | 3 | 4 | 5
export const SLOTS: readonly Slot[] = [1, 2, 3, 4, 5]
export interface User { id: string; username: string; name: string }
export interface Agent { id: string; name: string; status: string; os: string; arch: string; directory: string; expandedDirectory: string; lifecycle: string }
export interface Workspace {
  id: string; name: string; owner: string; template: string; status: string; healthy: boolean
  build: number; updatedAt: string; agents: Agent[]; outdated?: boolean
}
export type WorkspaceAction = 'start' | 'stop' | 'update'
export interface WorkspaceOperation {
  action: WorkspaceAction; phase: 'preparing' | 'stopping' | 'starting' | 'completed' | 'failed'
  workspace?: Workspace; build?: number; error?: string
}
export interface AuthState { authenticated: boolean; url?: string; user?: User; remembered?: boolean; restoreError?: string; terminals: boolean; directory: string }
export interface WorkspacePage { workspaces: Workspace[]; count: number; limit: number; offset: number }
export interface Session { slot: Slot; exists: boolean; title: string; paneTitle: string; command: string; attached: number; preview?: string; previewError?: string; directory?: string; activityAt?: number }
export interface SessionPreview { slot: Slot; text: string; directory: string; activityAt?: number; error?: string }
export interface Target { workspaceId: string; agentId: string; slot: Slot }
export interface ControlState { dshAllowed: boolean }
export interface TerminalHandle { id: string; writable: boolean; target: Target }
export interface SessionStopResult { delivery: 'not_sent' | 'sent' | 'unknown'; sessionState: 'stopped' | 'running' | 'unknown'; message: string; code?: string }
export type TerminalFrame = { type: 'output'; data: string } | { type: 'state'; connected: boolean; writable: boolean; message?: string; control?: ControlState } | { type: 'reset' } | { type: 'heartbeat' } | { type: 'end'; message: string }
export interface TerminalAction { id: string; seq: number; action: 'input' | 'resize'; data?: string; cols?: number; rows?: number }
export interface ApiErrorBody { error: { code: string; message: string } }
export const ROUTES = {
  state: '/api/coder.state', login: '/api/coder.login', logout: '/api/coder.logout',
  workspaces: '/api/coder.workspaces', workspace: '/api/coder.workspace', workspaceAction: '/api/coder.workspace.action', workspaceOperation: '/api/coder.workspace.operation', sessions: '/api/coder.sessions', previews: '/api/coder.sessions.previews',
  open: '/api/coder.terminal.open', stream: '/api/coder.terminal.stream', action: '/api/coder.terminal.action', close: '/api/coder.terminal.close', stop: '/api/coder.terminal.stop',
} as const
