import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import { credentialKey } from '@deepseek-ai/dsh-credentials'
import { Auth } from './host/auth.ts'
import { createRoutes } from './host/routes.ts'
import { configDefaults, type TerminalConfig } from './host/session-discovery.ts'
import { TerminalBroker } from './host/terminal-broker.ts'
import { SessionControl } from './host/session-control.ts'
import { registerTools } from './host/tools.ts'
declare const __CODER_TERMINALS__: boolean
export const name = 'dsh-coder'
export const inject = ['connection', 'credentials']
export function apply(ctx: Context, input: Partial<TerminalConfig> = {}): void {
  const config = configDefaults({ ...input, terminals: (typeof __CODER_TERMINALS__ === 'undefined' || __CODER_TERMINALS__) && input.terminals !== false })
  const key = credentialKey(name, 'login')
  const auth = new Auth({
    read: () => ctx.credentials.readRecord(key),
    write: async (url, token) => { await ctx.credentials.modifyRecord(key, async () => ({ kind: 'grant', payload: { url, token } })) },
    delete: () => ctx.credentials.deleteRecord(key),
  }, config)
  const broker = new TerminalBroker(auth, config)
  const control = new SessionControl(auth, broker)
  for (const route of createRoutes(auth, broker, control)) ctx.connection.fetch.register(route)
  ctx.inject(['tools'], ctx => {
    registerTools(ctx, control, config.terminals)
    ctx.effect(() => () => control.clear(), 'coder: model control lifecycle')
  })
  ctx.effect(() => () => { control.dispose(); broker.dispose(); auth.dispose() }, 'coder: auth and terminal lifecycle')
}
