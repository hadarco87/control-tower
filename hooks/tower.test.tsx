import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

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
    const w = e as unknown as { path: string; text: string }
    written[w.path] = w.text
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

// ---------- a press on a card opens that conversation in the app ----------

const APP_ID = 'local_0a1b2c3d-1111-4222-8333-444455556666'
const LINK = `claude://claude.ai/epitaxy/${APP_ID}`

type Seen = { ran: string[][]; prompts: string[]; written: Record<string, string> }

// The engine under the mod: one other conversation's card on disk, and what
// the desktop app answers when asked for its sessions (`rows`; null = the
// host keeps its session list from mods).
async function board(
  $: Parameters<TestBody>[0],
  on: Parameters<TestBody>[1],
  card: Record<string, unknown>,
  rows: unknown[] | null,
  exitCode = 0,
  files: Record<string, Record<string, unknown>> = { 'other-1.json': card },
  // The test's own hooks: they go in before the first call on `$`.
  more: (seen: Seen) => void = () => undefined,
  // Other folders on the disk: what each holds, a file by its text.
  disk: Record<string, Record<string, string | null>> = {},
): Promise<Seen> {
  const written: Record<string, string> = {}
  const seen: Seen = { ran: [], prompts: [], written }
  on('env.get', (_, e) => ({
    value: (e as { name: string }).name === 'HOME' ? '/h' : 'local_ffffffff-0000-4000-8000-000000000000',
  }))
  on('clock.now', () => ({ value: NOW }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.notify', () => ({ value: { isSent: false, reason: 'disabled' } }))
  on('fs.list', (_, e) => {
    const path = (e as { path: string }).path
    const held: [string, string | null][] = path.endsWith('/sessions')
      ? Object.keys(files).map(name => [name, ' '])
      : Object.entries(disk[path] ?? {})
    return {
      value: held.map(([name, text]) => ({
        name,
        kind: text === null ? ('dir' as const) : ('file' as const),
        size: text?.length ?? 0,
        mtimeMs: NOW,
        isLink: false,
      })),
    }
  })
  on('fs.read', (_, e) => {
    const path = String((e as { path: string }).path)
    const file = files[path.split('/').pop() ?? '']
    if (file) return { value: JSON.stringify(file) }
    if (written[path] !== undefined) return { value: written[path] }
    const cut = path.lastIndexOf('/')
    const text = disk[path.slice(0, cut)]?.[path.slice(cut + 1)]
    if (typeof text === 'string') return { value: text }
    throw new Error('ENOENT')
  })
  on('fs.write', (_, e) => {
    const w = e as unknown as { path: string; text: string }
    written[w.path] = w.text
    return { value: undefined }
  })
  on('fs.exists', (_, e) => {
    const path = (e as { path: string }).path
    const cut = path.lastIndexOf('/')
    return { value: path in disk || disk[path.slice(0, cut)]?.[path.slice(cut + 1)] !== undefined }
  })
  on('fs.remove', () => ({ value: undefined }))
  on('session.id', () => ({ value: 'me-1' }))
  on('session.root', () => ({ value: '/h/tower-test' }))
  on('session.turns', () => ({ value: 0 }))
  on('session.info', () => ({ value: { transcriptPath: '', platform: 'macos' } }))
  on('session.usage', () => ({
    value: { startedAt: NOW, context: { percent: 10 } as never, rateLimits: [], cost: { usd: 0.5 } },
  }))
  on('command.register', () => ({ value: { command: 'tower' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('mcp.call', (_, e) => {
    const call = e as unknown as { server: string; tool: string }
    if (rows === null || call.server !== 'ccd_session_mgmt' || call.tool !== 'list_sessions')
      throw new Error('no such server')
    const text = typeof rows[0] === 'string' ? rows[0] : JSON.stringify(rows)
    return { value: { content: [{ type: 'text', text }], isError: false } }
  })
  on('process.run', (_, e) => {
    seen.ran.push([...(e as unknown as { argv: string[] }).argv])
    return { value: { exitCode, stdout: '', stderr: '' } as never }
  })
  on('prompt.submit', (_, e) => {
    seen.prompts.push(e.text)
    return { text: e.text }
  })
  more(seen)

  await $.session.start({ cwd: '/h/tower-test', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'tower', args: '' } as never)
  return seen
}

test('a press on a card row opens that conversation with the link the app lists', async ($, on) => {
  const seen = await board($, on, { ...CARD, appId: APP_ID }, [
    { sessionId: 'local_other', cwd: '/elsewhere', link: 'claude://claude.ai/epitaxy/local_other' },
    { sessionId: APP_ID, cwd: CARD.folder, link: LINK },
  ])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'row-other-1' })
  await ui.press({ key: 'open-other-1' })
  expect(seen.ran).toEqual([
    ['open', LINK],
    ['open', LINK],
  ])
  expect(seen.prompts).toEqual([])
  await ui.unmount()
})

test('the row opens it where the app keeps its session list from the mod', async ($, on) => {
  const seen = await board($, on, { ...CARD, appId: APP_ID }, null)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'row-other-1' })
  expect(seen.ran).toEqual([['open', LINK]])
  await ui.unmount()
})

test('a card from before 0.4 is found by its folder when one conversation runs there', async ($, on) => {
  const seen = await board($, on, CARD, [{ sessionId: APP_ID, cwd: CARD.folder, link: LINK }])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'row-other-1' })
  expect(seen.ran).toEqual([['open', LINK]])
  await ui.unmount()
})

test('a card no link can be made for asks Claude to show it', async ($, on) => {
  // Two conversations share the folder: the card names neither.
  const seen = await board($, on, CARD, [
    { sessionId: APP_ID, cwd: CARD.folder, link: LINK },
    { sessionId: 'local_twin', cwd: CARD.folder, link: 'claude://claude.ai/epitaxy/local_twin' },
  ])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'row-other-1' })
  expect(seen.ran).toEqual([])
  expect(seen.prompts.length).toBe(1)
  expect(seen.prompts[0]).toContain('other-1')
  await ui.unmount()
})

test('an app id that is not one is never handed to the system', async ($, on) => {
  const seen = await board($, on, { ...CARD, appId: 'local_x; rm -rf ~' }, null)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'row-other-1' })
  expect(seen.ran).toEqual([])
  expect(seen.prompts.length).toBe(1)
  await ui.unmount()
})

test('a link the system cannot open falls back to asking Claude', async ($, on) => {
  const seen = await board($, on, { ...CARD, appId: APP_ID }, null, 1)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'row-other-1' })
  expect(seen.ran).toEqual([['open', LINK]])
  expect(seen.prompts.length).toBe(1)
  await ui.unmount()
})

test('a session list too long to come back whole still opens the card by its app id', async ($, on) => {
  // What the engine hands a mod in place of an oversized result.
  const seen = await board($, on, { ...CARD, appId: APP_ID }, [
    'Error: result (147,003 characters across 2,814 lines) exceeds maximum allowed tokens. Output has been saved to a file.',
  ])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'row-other-1' })
  expect(seen.ran).toEqual([['open', LINK]])
  expect(seen.prompts).toEqual([])
  await ui.unmount()
})

// ---------- names and places ----------

test('a card carries the name the app sidebar shows, over its first message', async ($, on) => {
  await board($, on, { ...CARD, appId: APP_ID }, [
    { sessionId: APP_ID, cwd: CARD.folder, link: LINK, title: 'Fix the checkout' },
  ])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Fix the checkout/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /תקן את/ })).toBeFalsy()
  await ui.unmount()
})

// ---------- the board: three columns of small squares, one shown large ----------

const keys = async (ui: unknown, lead: RegExp) =>
  (
    await (ui as { findAll: (m: { type: 'Button' }) => Promise<readonly { key?: string }[]> }).findAll({
      type: 'Button',
    })
  )
    .map(b => String(b.key))
    .filter(k => lead.test(k))

const SQUARES: Record<string, Record<string, unknown>> = {
  'c.json': { ...CARD, id: 'c', title: 'Asks', status: 'reply', stage: null, startedAt: NOW - 1000 },
  'b.json': { ...CARD, id: 'b', title: 'Needs approval', status: 'approval', startedAt: NOW - 2000 },
  'w.json': { ...CARD, id: 'w', title: 'Builds', status: 'working', startedAt: NOW - 4000 },
  'a.json': { ...CARD, id: 'a', title: 'Finished', status: 'done', startedAt: NOW - 3000 },
  'l.json': {
    ...CARD,
    id: 'l',
    title: 'Loose',
    status: 'idle',
    stage: null,
    folder: '/h/scratch-workspaces/x/scratch-1',
    startedAt: NOW - 500,
  },
}

test('squares sit in three columns by what they need, each in the order they started', async ($, on) => {
  await board($, on, CARD, null, 0, SQUARES)
  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    // waiting for you, then working, then done
    expect(await keys(ui, /^tile-/)).toEqual(['tile-b', 'tile-c', 'tile-w', 'tile-a', 'tile-l'])
    expect(await ui.find({ type: 'Text', text: /^Waiting for you$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^Working$/ })).toBeTruthy()
    expect(await ui.find({ type: 'Text', text: /^Done$/ })).toBeTruthy()
    await ui.unmount()
  }
  // A pane too narrow for three columns stacks them, in the same order.
  const narrow = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns: 30 }, surface: 'desktop' })
  expect(await keys(narrow, /^tile-/)).toEqual(['tile-b', 'tile-c', 'tile-w', 'tile-a', 'tile-l'])
  await narrow.unmount()
})

test('the square that waits longest is shown large; a press on another shows that one', async ($, on) => {
  await board($, on, CARD, null, 0, SQUARES)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // Waiting for an approval, with a plan file: "Take me there" leads.
  expect(await keys(ui, /^(go|open|write|plan|row)-/)).toEqual(['row-b', 'open-b', 'write-b'])

  await ui.press({ key: 'tile-c' })
  // Waiting for a reply, in a project folder with no plan file.
  expect(await keys(ui, /^(go|open|write|plan|row)-/)).toEqual(['row-c', 'go-c', 'open-c', 'write-c', 'plan-c'])

  await ui.press({ key: 'tile-l' })
  // No project folder: no plan button.
  expect(await keys(ui, /^(go|open|write|plan|row)-/)).toEqual(['row-l', 'open-l', 'write-l'])
  expect(await ui.find({ type: 'Text', text: /No plan file/ })).toBeFalsy()
  await ui.unmount()
})

test('with nothing waiting and nothing picked, the board asks to pick one', async ($, on) => {
  await board($, on, CARD, null, 0, { 'a.json': SQUARES['a.json'] ?? {} })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /Pick a conversation/ })).toBeTruthy()
  expect(await keys(ui, /^(open|row)-/)).toEqual([])
  await ui.unmount()
})

// ---------- what waits for you ----------

const mine = (seen: Seen) =>
  JSON.parse(seen.written['/h/.control-tower/sessions/me-1.json'] ?? '{}') as { status: string; activity: string; title: string }

test('a turn that ends on the app\'s own question shows that question', async ($, on) => {
  const seen = await board($, on, CARD, null, 0, undefined, () => {
    on('tool.call', () => ({ result: {} }))
    on('turn.complete', () => ({ text: '**All done.** Details are above.' }))
  })
  await $.prompt.submit({ text: '<system-reminder>ignore</system-reminder>\nFix the **checkout** page' } as never)
  expect(mine(seen).title).toBe('Fix the checkout page')
  await $.tool.call({ tool: 'mcp__ccd_turn__wrap_up', recap: 'Built it.', ask: 'Commit 0.5.0 and push it?' } as never)
  await $.turn.complete({ reason: 'answer', answer: '', isAborted: false, turnId: 't1' } as never)
  expect(mine(seen)).toMatchObject({ status: 'reply', activity: 'Commit 0.5.0 and push it?' })
})

test('a turn that ends on a plain line shows it without markdown marks', async ($, on) => {
  const seen = await board($, on, CARD, null, 0, undefined, () => {
    on('turn.complete', () => ({ text: '**Your Wi-Fi is faster now.**\nMore below.' }))
  })
  await $.prompt.submit({ text: 'check the wifi' } as never)
  await $.turn.complete({ reason: 'answer', answer: '', isAborted: false, turnId: 't1' } as never)
  expect(mine(seen)).toMatchObject({ status: 'done', activity: 'Your Wi-Fi is faster now.' })
})

test('an approval names the command that waits, and a question dialog its question', async ($, on) => {
  const during: string[] = []
  let waits = 'permission prompt'
  const seen = await board($, on, CARD, null, 0, undefined, seen => {
    on('session.redact', (_, e) => ({ value: (e as { text: string }).text.replace(/sk-\w+/g, '[masked]') }))
    on('session.state', (_, e) => ({ status: e.status }))
    // The engine asks the person while the call is open.
    on('tool.call', async () => {
      await $.session.state({ status: 'waiting', waitingFor: waits } as never)
      during.push(mine(seen).activity)
      return { result: {} }
    })
  })
  await $.tool.call({ tool: 'Bash', command: 'curl -H "key: sk-abc123"   https://example.com' } as never)
  waits = 'question'
  await $.tool.call({ tool: 'AskUserQuestion', questions: [{ question: 'Which folder should I use?' }] } as never)
  expect(during).toEqual(['Approve: curl -H "key: [masked]" https://example.com', 'Which folder should I use?'])
})

test('a card written by older code is shown without its tags and markdown marks', async ($, on) => {
  await board($, on, CARD, null, 0, {
    'old.json': { ...CARD, id: 'old', title: '<system-reminder>', activity: '**Your Wi-Fi is faster now.** One item is open' },
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /system-reminder|\*\*/ })).toBeFalsy()
  // No name of its own: the project folder stands in.
  expect(await ui.find({ type: 'Text', text: /^shop-site$/ })).toBeTruthy()
  expect(await ui.find({ type: 'Text', text: /^Your Wi-Fi is faster now\. One item is open$/ })).toBeTruthy()
  await ui.unmount()
})

// ---------- the folder state ----------

test('the setup card shows the folders as they are now, and hides them again', async ($, on) => {
  const top = '/h/.claude/projects'
  const seen = await board($, on, CARD, null, 0, undefined, undefined, {
    [top]: { '-h-my-shop': null, '-h-gone': null, '-h-Library-scratch-workspaces-x-scratch-1': null, '-private-tmp-t': null },
    // Began in a temporary folder and moved to the shop: the name decides.
    [`${top}/-h-my-shop`]: {
      'a.jsonl': '{"cwd":"/h/scratch-workspaces/x"}\n{"cwd":"/h/my shop"}\n',
      'b.jsonl': '{"cwd":"/h/my shop"}\n',
      'agent-1.jsonl': '{"cwd":"/h/my shop"}\n',
    },
    [`${top}/-h-gone`]: { 'a.jsonl': '{"cwd":"/h/gone"}\n' },
    [`${top}/-h-Library-scratch-workspaces-x-scratch-1`]: { 'a.jsonl': '{}', 'b.jsonl': '{}' },
    [`${top}/-private-tmp-t`]: { 'a.jsonl': '{}' },
    '/h/my shop': { 'CLAUDE.md': 'x' },
    '/h/Projects': { site: null },
  })
  for (const surface of ['desktop', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    const shows = async (text: RegExp) => Boolean(await ui.find({ type: 'Text', text }))
    expect(await shows(/with no project folder/)).toBe(false)
    await ui.press({ key: 'setup-folders' })
    expect(await shows(/^3 folders with 3 conversations · 3 conversations with no project folder$/)).toBe(true)
    expect(await shows(/^~\/my shop$/)).toBe(true)
    expect(await shows(/^2 conversations · used today · has CLAUDE\.md$/)).toBe(true)
    expect(await shows(/^1 conversation · used today · the folder no longer exists$/)).toBe(true)
    // A project folder no conversation has used yet.
    expect(await shows(/^~\/Projects\/site$/)).toBe(true)
    expect(await shows(/^0 conversations · no CLAUDE\.md$/)).toBe(true)
    await ui.press({ key: 'setup-folders' })
    expect(await shows(/with no project folder/)).toBe(false)
    await ui.unmount()
  }
  // Looking costs no turn.
  expect(seen.prompts).toEqual([])
})
