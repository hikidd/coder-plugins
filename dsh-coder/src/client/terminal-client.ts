import type { TerminalAction, TerminalFrame, TerminalHandle, SessionStopResult } from '../shared/contracts.ts'
import { api, errorMessage } from './api.ts'
export interface TerminalCallbacks { frame(frame: TerminalFrame): Promise<void> | void; error(message: string): void; reset(): void }
export class TerminalClient {
  private seq = 0
  private stopped = false
  private brokenInput = false
  private queue: Promise<unknown> = Promise.resolve()
  private stopRequest?: Promise<SessionStopResult>
  private queuedBytes = 0
  private abort = new AbortController()
  constructor(readonly handle: TerminalHandle, private callbacks: TerminalCallbacks) {}
  async read(): Promise<void> {
    let retries = 0
    while (!this.stopped && retries <= 6) {
      try {
        const response = await api.stream(this.handle.id, this.abort.signal)
        if (!response.ok || !response.body) throw new Error('终端输出连接失败。')
        this.callbacks.reset()
        const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = ''
        try {
          while (!this.stopped) {
            const chunk = await reader.read(); if (chunk.done) break
            buffer += decoder.decode(chunk.value, { stream: true })
            if (buffer.length > 2 * 1024 * 1024) throw new Error('终端输出帧超出大小限制。')
            let boundary: number
            while ((boundary = buffer.indexOf('\n')) >= 0) {
              const line = buffer.slice(0, boundary); buffer = buffer.slice(boundary + 1)
              if (line) { const frame = JSON.parse(line) as TerminalFrame; await this.callbacks.frame(frame); if (frame.type === 'end') { this.stopped = true; break } }
            }
          }
        } finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
        if (!this.stopped) throw new Error('终端输出已断开。')
      } catch (error) {
        if (this.stopped) return
        this.callbacks.error(`${errorMessage(error)} 正在恢复查看；未确认输入不会重发。`)
        ++retries
        await new Promise<void>(resolve => { const timer = setTimeout(done, Math.min(10_000, 500 * 2 ** retries)); const signal = this.abort.signal; function done() { clearTimeout(timer); signal.removeEventListener('abort', done); resolve() }; signal.addEventListener('abort', done, { once: true }); if (signal.aborted) done() })
      }
    }
    if (!this.stopped) this.callbacks.error('多次重连失败。请关闭后重新打开终端；远端会话不会因此被终止。')
  }
  action(action: Omit<TerminalAction, 'id' | 'seq'>): void {
    if (this.stopped || this.brokenInput || this.stopRequest) return
    const bytes = action.data ? new TextEncoder().encode(action.data).length : 0
    if (bytes > 16 * 1024 || this.queuedBytes + bytes > 64 * 1024) { this.callbacks.error('粘贴/输入过大，已拒绝发送（单次上限 16 KiB）。请分段输入。'); return }
    this.queuedBytes += bytes
    this.queue = this.queue.then(async () => {
      this.queuedBytes -= bytes
      if (this.stopped || this.brokenInput || this.stopRequest) return
      try { await api.action({ ...action, id: this.handle.id, seq: ++this.seq }) }
      catch (error) { this.brokenInput = true; this.callbacks.error(`${errorMessage(error)} 为避免重复确认，输入已锁定；请关闭后重新附着。`) }
    })
  }
  stop(): Promise<SessionStopResult> {
    // 等待已发出的输入完成，丢弃尚未发送的队列；一次操作只产生一个请求 ID。
    this.stopRequest ??= this.queue.then(() => api.stop(this.handle, crypto.randomUUID()))
    return this.stopRequest
  }
  close(): void { if (this.stopped && this.abort.signal.aborted) return; this.stopped = true; this.abort.abort(); void api.close(this.handle.id).catch(() => {}) }
}
