import { randomUUID } from 'node:crypto'
import { readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

import { runCommand } from '@ytutils/core'

import { probe } from './probe'
import type { Chunk } from './types'

export type SplitOptions = {
  outDir: string
  chunkSeconds: number
  signal?: AbortSignal
  onProgress?: (progress: { processedSeconds: number }) => void
  onChunk?: (chunk: Chunk) => void
}

// ffmpeg's `-progress` stream writes one `key=value` per line. This one holds the
// output position in microseconds.
const OUT_TIME = 'out_time_us='

/**
 * Splits without re-encoding, so each cut waits for the first keyframe after its
 * target and a chunk is only about `chunkSeconds` long.
 */
export async function splitVideo(inputPath: string, options: SplitOptions): Promise<Chunk[]> {
  const { outDir, chunkSeconds, signal, onProgress, onChunk } = options
  const manifestPath = join(tmpdir(), `segments-${randomUUID()}.csv`)

  try {
    await runCommand(
      [
        'ffmpeg',
        '-hide_banner',
        '-nostats',
        '-i',
        inputPath,
        '-c',
        'copy',
        '-map',
        '0',
        '-f',
        'segment',
        '-segment_time',
        String(chunkSeconds),
        '-reset_timestamps',
        '1',
        '-segment_list',
        manifestPath,
        '-segment_list_type',
        'csv',
        '-progress',
        'pipe:1',
        join(outDir, `chunk_%03d${extname(inputPath) || '.mp4'}`),
      ],
      {
        signal,
        onLine: (line) => {
          if (!line.startsWith(OUT_TIME)) return
          const processedSeconds = Number(line.slice(OUT_TIME.length)) / 1_000_000
          if (Number.isFinite(processedSeconds)) onProgress?.({ processedSeconds })
        },
      }
    )

    const chunks: Chunk[] = []
    for (const [index, name] of (await writtenFiles(manifestPath)).entries()) {
      const path = join(outDir, name)
      const chunk = { index, path, ...(await probe(path)) }
      chunks.push(chunk)
      onChunk?.(chunk)
    }
    return chunks
  } finally {
    await rm(manifestPath, { force: true })
  }
}

/**
 * Reads the names from ffmpeg's own `filename,start,end` list. Scanning the
 * directory instead would pick up chunks left by an earlier run.
 */
async function writtenFiles(manifestPath: string): Promise<string[]> {
  const manifest = await readFile(manifestPath, 'utf8')
  return manifest
    .split('\n')
    .map((line) => line.split(',')[0]?.trim() ?? '')
    .filter(Boolean)
}
