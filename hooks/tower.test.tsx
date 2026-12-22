import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'control-tower',
  component: 'Pane',
  requestId: 'control-tower',
  props: {
    title: 'מגדל פיקוח',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const NOW = Date.now()
const CARD = {
  id: 'other-1',
  project: 'shop-site',
  folder: '/h/shop-site',
  title: 'תקן את הצ׳קאאוט',
  status: 'reply',
  activity: 'לשנות גם את הכפתור?',
  waitingSince: NOW - 12 * 60_000,
  startedAt: NOW - 90 * 60_000,
  updatedAt: NOW - 5_000,
  costUsd: 2,
  contextPercent: 41,
  stage: { done: 3, total: 7, current: 'דף תשלום', file: 'PLAN.md' },
}

test('the panel draws a waiting session with its stage and cost', async ($, on) => {
  const written: Record<string, string> = {}
  on('env.get', () => ({ value: '/h' }))
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.notify', () => ({ value: { isSent: false, reason: 'disabled' } }))
  on('fs.list', () => ({
    value: [{ name: 'other-1.json', kind: 'file', size: 1, mtimeMs: NOW, isLink: false }],
  }))
  on('fs.read', (_, e) => {
    const path = String((e as { path: string }).path)
    if (path.endsWith('other-1.json')) return { value: JSON.stringify(CARD) }
    if (written[path] !== undefined) return { value: written[path] }
    throw new Error('ENOENT')
  })
  on('fs.write', (_, e) => {
    const w = e as unknown as { path: string; data: string }
    written[w.path] = w.data
    return { value: undefined }
  })
  on('fs.exists', () => ({ value: false }))
  on('fs.remove', () => ({ value: undefined }))
  on('session.id', () => ({ value: 'me-1' }))
  on('session.root', () => ({ value: '/h/tower-test' }))
  on('session.turns', () => ({ value: 0 }))
  on('session.usage', () => ({
    value: { startedAt: NOW, context: { percent: 10 } as never, rateLimits: [], cost: { usd: 0.5 } },
  }))
  on('command.register', () => ({ value: { command: 'tower' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/h/tower-test', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'tower', args: '' } as never)

  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /shop-site/ }))?.text).toContain('shop-site')
    expect((await ui.find({ type: 'Text', text: /Waiting for your reply/ }))?.text).toContain('12')
    expect((await ui.find({ type: 'Text', text: /Step 4 of 7/ }))).toBeTruthy()
    expect((await ui.find({ type: 'Text', text: /\$2\.00/ }))).toBeTruthy()
    await ui.unmount()
  }
})
