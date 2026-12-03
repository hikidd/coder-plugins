// Only mount in an isolated DSH test profile. This file is excluded from the plugin tarball.
export const name = 'coder-test-tools-driver'
export const inject = ['connection', 'tools', 'agents']
const allowed = new Set(['coder_list_workspaces', 'coder_list_sessions', 'coder_start_session', 'coder_send_task', 'coder_read_output', 'coder_send_keys', 'coder_interrupt', 'coder_stop_session'])
export function apply(ctx) {
  let handle
  const getAgent = async () => {
    handle ??= ctx.agents.create({ sessionId: `coder-tools-test-${crypto.randomUUID()}`, meta: { cwd: '/home/coder/workspace/dsh-coder/.test-runtime' } })
    return (await handle).agent
  }
  ctx.effect(() => async () => { if (handle) await (await handle).dispose() }, 'coder: test agent lifecycle')
  ctx.connection.fetch.register({
    path: '/api/coder.test.tools', methods: ['POST'], requestBody: 'buffered',
    async fetch(request) {
      const { name, args = {} } = await request.json()
      if (name === 'schemas') return Response.json(ctx.tools.schemas().filter(tool => allowed.has(tool.name)))
      if (!allowed.has(name)) return Response.json({ error: 'Unknown test tool' }, { status: 400 })
      const batch = await ctx.tools.execute({ calls: [{ type: 'tool-call', id: crypto.randomUUID(), name, arguments: JSON.stringify(args) }], agent: await getAgent(), signal: request.signal })
      return Response.json(batch)
    },
  })
}
