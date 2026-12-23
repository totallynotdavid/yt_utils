import type { Chunk, Source } from './types'

export type Stage = 'fetch' | 'probe' | 'split'

export type RunEvent =
  | { type: 'stage:start'; stage: Stage }
  | { type: 'stage:done'; stage: Stage }
  | { type: 'fetch:progress'; percent: number; receivedBytes: number; totalBytes: number | null }
  | { type: 'probed'; source: Source }
  | { type: 'split:progress'; percent: number; processedSeconds: number; totalSeconds: number }
  | { type: 'chunk'; chunk: Chunk }

export type OnProgress = (event: RunEvent) => void
