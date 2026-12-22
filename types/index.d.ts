export type Status = 'approval' | 'reply' | 'stuck' | 'working' | 'done' | 'idle'

export type Stage = { done: number; total: number; current: string; file: string }

export type Card = {
  id: string
  project: string
  folder: string
  title: string
  status: Status
  activity: string
  waitingSince: number
  startedAt: number
  updatedAt: number
  costUsd: number
  contextPercent: number
  stage: Stage | null
  repo?: string
  branch?: string
  /** The desktop app's id for the conversation ("local_…"); '' outside the app. */
  appId?: string
}

export type FolderRow = {
  path: string
  /** Conversations Claude Code keeps for the folder. */
  count: number
  usedAt: number
  isThere: boolean
  hasGuide: boolean
}

export type FolderState = {
  home: string
  /** Conversations that ran in a temporary folder. */
  loose: number
  rows: FolderRow[]
}

declare module 'claude-code' {
  interface PluginState {
    'control-tower': {
      cards: Shaped<Card[]>
      writing: Shaped<string>
      selected: Shaped<string>
      folders: Shaped<FolderState | null>
    }
  }
}
