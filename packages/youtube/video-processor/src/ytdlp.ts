import { YtUtilsError } from '@ytutils/core'

import type { NormalizedRequest } from './request'
import type { DownloadProgress, OutputFormat, ProcessVideoOptions } from './types'

const UNAVAILABLE =
  /private video|video (?:is )?(?:unavailable|not available|private)|been removed/iu

const PROGRESS = 'progress|'
const RESULT = 'result|'

const COMMON_ARGS: readonly string[] = [
  // yt-dlp enables only Deno by default. It uses the first enabled runtime that is
  // installed to solve the JavaScript challenge that hides YouTube's formats.
  ...['deno', 'node', 'bun', 'quickjs'].flatMap((runtime) => ['--js-runtimes', runtime]),
  // Fetches the challenge solver when yt-dlp does not bundle it.
  '--remote-components',
  'ejs:github',
  // Printing the result silences yt-dlp, so progress is asked for by name.
  '--progress',
  '--newline',
  '--progress-template',
  `${PROGRESS}%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s`,
  '--print',
  `after_move:${RESULT}%(.{title,filepath})j`,
]

export type Download = { filepath: string; title: string }

function isDownload(value: unknown): value is Download {
  return (
    typeof value === 'object' &&
    value !== null &&
    'filepath' in value &&
    typeof value.filepath === 'string' &&
    'title' in value &&
    typeof value.title === 'string'
  )
}

function videoArgs({ format, quality, maxSizeMb }: NormalizedRequest): string[] {
  const [video, audio, single] = quality === 'worst' ? ['wv*', 'wa', 'w'] : ['bv*', 'ba', 'b']
  const cap = maxSizeMb === undefined ? '' : `[filesize<=${maxSizeMb}M]`
  const anyStreams = `${video}${cap}+${audio}/${single}${cap}`

  if (format === 'webm') {
    // WebM holds only some codecs. YouTube serves streams in it at most
    // resolutions, and only a video without them needs the slow re-encode.
    const webmStreams = `${video}[ext=webm]${cap}+${audio}[ext=webm]/${single}[ext=webm]${cap}`
    return [
      '-f',
      `${webmStreams}/${anyStreams}`,
      '--merge-output-format',
      'webm/mkv',
      '--recode-video',
      'webm',
    ]
  }

  // MP4 and Matroska hold every codec YouTube serves, so nothing is re-encoded.
  const preferMp4 = format === 'mp4' ? ['-S', 'res,fps,ext:mp4:m4a'] : []
  return ['-f', anyStreams, ...preferMp4, '--merge-output-format', format, '--remux-video', format]
}

/** Streams that already have the requested codec, which yt-dlp copies as they are. */
const NATIVE_AUDIO: Partial<Record<OutputFormat, string>> = {
  opus: '[acodec=opus]',
  m4a: '[ext=m4a]',
}

function audioArgs({ format, quality }: NormalizedRequest): string[] {
  const audio = quality === 'worst' ? 'wa' : 'ba'
  const native = NATIVE_AUDIO[format]
  const selector = native === undefined ? audio : `${audio}${native}/${audio}`
  return ['-f', selector, '--extract-audio', '--audio-format', format]
}

function trimArgs({ startTimeSec, endTimeSec }: NormalizedRequest): string[] {
  if (startTimeSec === undefined && endTimeSec === undefined) return []
  return [
    '--download-sections',
    `*${startTimeSec ?? ''}-${endTimeSec ?? 'inf'}`,
    // Without this the file starts at the keyframe before the requested start,
    // which can be many seconds early.
    '--force-keyframes-at-cuts',
  ]
}

/** Names each time range apart, so that one trim does not replace another. */
function outputName({ videoId, startTimeSec, endTimeSec }: NormalizedRequest): string {
  if (startTimeSec === undefined && endTimeSec === undefined) return videoId
  return `${videoId}_${startTimeSec ?? 0}-${endTimeSec ?? 'end'}`
}

function ytDlpCommand(request: NormalizedRequest, dir: string): string[] {
  return [
    'yt-dlp',
    ...COMMON_ARGS,
    ...(request.kind === 'video' ? videoArgs(request) : audioArgs(request)),
    ...trimArgs(request),
    ...(request.cookies === undefined ? [] : ['--cookies', request.cookies]),
    '-P',
    dir,
    '-o',
    `${outputName(request)}.%(ext)s`,
    `https://www.youtube.com/watch?v=${request.videoId}`,
  ]
}

function parseProgress(line: string): DownloadProgress | undefined {
  if (!line.startsWith(PROGRESS)) return undefined
  // yt-dlp writes NA for a number it does not know.
  const [received = 0, total, estimate] = line
    .slice(PROGRESS.length)
    .split('|')
    .map((value) => Number(value) || undefined)
  return { receivedBytes: received, totalBytes: total ?? estimate ?? null }
}

function parseResult(stdout: string): Download {
  const line = stdout.split('\n').find((candidate) => candidate.startsWith(RESULT))
  const result: unknown = line === undefined ? undefined : JSON.parse(line.slice(RESULT.length))
  if (!isDownload(result)) {
    throw new YtUtilsError('PARSING_ERROR', 'yt-dlp reported no output file')
  }
  return result
}

function reportsUnavailable(error: unknown): boolean {
  return (
    error instanceof YtUtilsError &&
    error.code === 'PROCESS_EXEC_ERROR' &&
    UNAVAILABLE.test(error.message)
  )
}

/** Downloads into `dir`, which must not hold files the caller wants to keep. */
export async function downloadWithYtDlp(
  request: NormalizedRequest,
  dir: string,
  {
    runner,
    signal,
    onProgress,
  }: ProcessVideoOptions & Required<Pick<ProcessVideoOptions, 'runner'>>
): Promise<Download> {
  const onLine = (line: string): void => {
    const progress = parseProgress(line)
    if (progress) onProgress?.(progress)
  }

  try {
    return parseResult(await runner(ytDlpCommand(request, dir), { signal, onLine }))
  } catch (error) {
    if (reportsUnavailable(error)) {
      throw new YtUtilsError('NOT_FOUND', 'YouTube video is unavailable', error)
    }
    throw error
  }
}
