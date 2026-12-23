import { YT_DLP_ARGS, YtUtilsError } from '@ytutils/core'

import type { NormalizedProcessVideoRequest } from '../domain/normalize'
import type { CommandOutput, CommandRunner } from './command'

const UNAVAILABLE =
  /private video|video (?:is )?(?:unavailable|not available|private)|been removed/iu

function videoSelector(request: NormalizedProcessVideoRequest): string {
  if (request.videoSizeMb !== undefined) {
    const cap = `[filesize<=${request.videoSizeMb}M]`
    return `bv*[ext=mp4]${cap}+ba[ext=m4a]/b[ext=mp4]${cap}`
  }

  return request.quality === 'worst' ? 'worstvideo*+worstaudio/worst' : 'bestvideo*+bestaudio/best'
}

function formatArgs(request: NormalizedProcessVideoRequest): string[] {
  if (request.kind === 'video') {
    return ['-f', videoSelector(request), '--recode-video', request.format]
  }

  const selector = request.quality === 'worst' ? 'worstaudio' : 'bestaudio'
  return ['-f', selector, '--extract-audio', '--audio-format', request.format]
}

function trimArgs({ startTimeSec, endTimeSec }: NormalizedProcessVideoRequest): string[] {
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
function outputName({ videoId, startTimeSec, endTimeSec }: NormalizedProcessVideoRequest): string {
  if (startTimeSec === undefined && endTimeSec === undefined) return videoId
  return `${videoId}_${startTimeSec ?? 0}-${endTimeSec ?? 'end'}`
}

function reportsUnavailable(error: unknown): boolean {
  if (!(error instanceof YtUtilsError) || error.code !== 'PROCESS_EXEC_ERROR') return false
  const { cause } = error
  return (
    cause !== null &&
    typeof cause === 'object' &&
    'stderr' in cause &&
    UNAVAILABLE.test(String(cause.stderr))
  )
}

async function runYtDlp(argv: string[], runner: CommandRunner): Promise<CommandOutput> {
  try {
    return await runner.run(argv)
  } catch (error) {
    if (reportsUnavailable(error)) {
      throw new YtUtilsError('NOT_FOUND', 'YouTube video is unavailable', error)
    }
    throw error
  }
}

export async function downloadWithYtDlp(
  request: NormalizedProcessVideoRequest,
  runner: CommandRunner
): Promise<string> {
  const { stdout } = await runYtDlp(
    [
      'yt-dlp',
      ...YT_DLP_ARGS,
      '--print',
      'after_move:filepath',
      ...formatArgs(request),
      ...trimArgs(request),
      '-P',
      request.outputDir,
      '-o',
      `${outputName(request)}.%(ext)s`,
      `https://www.youtube.com/watch?v=${request.videoId}`,
    ],
    runner
  )

  const path = stdout.trim().split('\n')[0]?.trim()
  if (!path) {
    throw new YtUtilsError('PARSING_ERROR', 'yt-dlp reported no output file')
  }

  return path
}
