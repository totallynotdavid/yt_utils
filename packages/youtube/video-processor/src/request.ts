import { parseVideoId, YtUtilsError } from '@ytutils/core'

import type { MediaKind, OutputFormat, ProcessVideoRequest, Quality, VideoSize } from './types'

const FORMAT_KINDS: Record<OutputFormat, MediaKind> = {
  opus: 'audio',
  mp3: 'audio',
  m4a: 'audio',
  wav: 'audio',
  flac: 'audio',
  mp4: 'video',
  webm: 'video',
  mkv: 'video',
}

const SIZE_LIMIT_MB: Record<VideoSize, number> = { small: 14, medium: 50, large: 200 }

export type NormalizedRequest = {
  videoId: string
  kind: MediaKind
  format: OutputFormat
  quality: Quality
  outputDir: string
  startTimeSec?: number
  endTimeSec?: number
  maxSizeMb?: number
  cookies?: string
}

function assertTimeRange(startTimeSec?: number, endTimeSec?: number): void {
  if (startTimeSec !== undefined && !(Number.isFinite(startTimeSec) && startTimeSec >= 0)) {
    throw new YtUtilsError('INVALID_INPUT', 'startTimeSec must be a non-negative number')
  }
  if (endTimeSec !== undefined && !(Number.isFinite(endTimeSec) && endTimeSec > 0)) {
    throw new YtUtilsError('INVALID_INPUT', 'endTimeSec must be a positive number')
  }
  if (startTimeSec !== undefined && endTimeSec !== undefined && startTimeSec >= endTimeSec) {
    throw new YtUtilsError('INVALID_INPUT', 'startTimeSec must be lower than endTimeSec')
  }
}

export function normalizeRequest(request: ProcessVideoRequest): NormalizedRequest {
  const { startTimeSec, endTimeSec, format = 'opus', videoSize } = request
  assertTimeRange(startTimeSec, endTimeSec)
  if (!Object.hasOwn(FORMAT_KINDS, format)) {
    throw new YtUtilsError('INVALID_INPUT', `Unsupported format: ${format}`)
  }

  const kind = FORMAT_KINDS[format]
  return {
    videoId: parseVideoId(request.videoId),
    kind,
    format,
    quality: request.quality ?? 'best',
    outputDir: request.outputDir?.trim() || 'media',
    startTimeSec,
    endTimeSec,
    maxSizeMb: kind === 'video' && videoSize ? SIZE_LIMIT_MB[videoSize] : undefined,
    cookies: request.cookies || undefined,
  }
}
