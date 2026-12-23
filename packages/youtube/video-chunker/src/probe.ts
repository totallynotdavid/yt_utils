import { stat } from 'node:fs/promises'

import { runCommand, YtUtilsError } from '@ytutils/core'

import type { MediaInfo } from './types'

export async function probe(path: string): Promise<MediaInfo> {
  const output = await runCommand([
    'ffprobe',
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    path,
  ])

  const durationSeconds = Number.parseFloat(output)
  if (!Number.isFinite(durationSeconds)) {
    throw new YtUtilsError('PARSING_ERROR', `ffprobe returned no duration for ${path}`)
  }
  return { durationSeconds, sizeBytes: (await stat(path)).size }
}
