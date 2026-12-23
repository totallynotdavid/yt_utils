import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'

import { assertNonEmptyString, parseVideoId, runCommand, YtUtilsError } from '@ytutils/core'
import { processVideo } from '@ytutils/video-processor'

import type { OnProgress } from './events'
import { probe } from './probe'
import { splitVideo } from './split'
import type { ChunkRequest, ChunkResult, Source } from './types'

export type RunOptions = {
  signal?: AbortSignal
  onProgress?: OnProgress
}

function validateRequest(request: ChunkRequest): void {
  parseVideoId(request.url)
  assertNonEmptyString(request.outDir, 'outDir')
  if (!(Number.isFinite(request.chunkSeconds) && request.chunkSeconds > 0)) {
    throw new YtUtilsError('INVALID_INPUT', 'chunkSeconds must be greater than zero')
  }
}

function percentOf(done: number, total: number | null): number {
  if (total === null || total <= 0) return 0
  return Math.min(100, (done / total) * 100)
}

async function splitInto(
  sourceDir: string,
  request: ChunkRequest,
  { signal, onProgress: emit = () => {} }: RunOptions
): Promise<ChunkResult> {
  const { url, cookies, outDir, chunkSeconds } = request

  emit({ type: 'stage:start', stage: 'fetch' })
  const { path, title } = await processVideo(
    { videoId: url, format: 'mp4', outputDir: sourceDir, cookies },
    {
      signal,
      onProgress: ({ receivedBytes, totalBytes }) => {
        const percent = percentOf(receivedBytes, totalBytes)
        emit({ type: 'fetch:progress', percent, receivedBytes, totalBytes })
      },
    }
  )
  emit({ type: 'stage:done', stage: 'fetch' })

  emit({ type: 'stage:start', stage: 'probe' })
  const source: Source = { path, title, ...(await probe(path)) }
  emit({ type: 'probed', source })
  emit({ type: 'stage:done', stage: 'probe' })

  emit({ type: 'stage:start', stage: 'split' })
  const totalSeconds = source.durationSeconds
  const chunks = await splitVideo(path, {
    outDir,
    chunkSeconds,
    signal,
    onProgress: ({ processedSeconds }) => {
      const percent = percentOf(processedSeconds, totalSeconds)
      emit({ type: 'split:progress', percent, processedSeconds, totalSeconds })
    },
    onChunk: (chunk) => {
      emit({ type: 'chunk', chunk })
    },
  })
  emit({ type: 'stage:done', stage: 'split' })

  return { source, chunks, outDir }
}

export async function run(request: ChunkRequest, options: RunOptions = {}): Promise<ChunkResult> {
  validateRequest(request)
  // A missing tool should fail here, not after a long download.
  await Promise.all([runCommand(['ffmpeg', '-version']), runCommand(['ffprobe', '-version'])])
  await mkdir(request.outDir, { recursive: true })
  if (request.keepSource) return splitInto(request.outDir, request, options)

  // In a directory of its own, removing the download cannot remove a file that an
  // earlier run was asked to keep.
  const sourceDir = await mkdtemp(join(request.outDir, '.source-'))
  try {
    return await splitInto(sourceDir, request, options)
  } finally {
    await rm(sourceDir, { recursive: true, force: true })
  }
}
