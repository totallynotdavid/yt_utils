import { describe, expect, it } from 'vitest'

import { YtUtilsError } from '@ytutils/core'

import type { NormalizedProcessVideoRequest } from '../../src/domain/normalize'
import type { CommandRunner } from '../../src/infra/command'
import { downloadWithYtDlp } from '../../src/infra/ytdlp'

const audioRequest: NormalizedProcessVideoRequest = {
  videoId: 'dQw4w9WgXcQ',
  kind: 'audio',
  format: 'opus',
  quality: 'best',
  outputDir: '/tmp/out',
}
const videoRequest = { ...audioRequest, kind: 'video', format: 'webm' } as const

function captureRunner(stdout: string): { runner: CommandRunner; calls: string[][] } {
  const calls: string[][] = []
  const runner: CommandRunner = {
    async run(argv) {
      calls.push(argv)
      return { stdout, stderr: '' }
    },
  }
  return { runner, calls }
}

function failingRunner(stderr: string): CommandRunner {
  return {
    run: async () => {
      throw new YtUtilsError('PROCESS_EXEC_ERROR', 'Command failed', { exitCode: 1, stderr })
    },
  }
}

function flagValue(argv: string[] | undefined, flag: string): string | undefined {
  return argv?.[argv.indexOf(flag) + 1]
}

describe('downloadWithYtDlp', () => {
  it('returns the path yt-dlp prints', async () => {
    const { runner } = captureRunner('  /tmp/out/dQw4w9WgXcQ.opus  \n')

    expect(await downloadWithYtDlp(audioRequest, runner)).toBe('/tmp/out/dQw4w9WgXcQ.opus')
  })

  it.each([
    ['the audio format', audioRequest, '--audio-format', 'opus'],
    ['the worst audio', { ...audioRequest, quality: 'worst' }, '-f', 'worstaudio'],
    ['the video format', videoRequest, '--recode-video', 'webm'],
    [
      'the worst video',
      { ...videoRequest, quality: 'worst' },
      '-f',
      'worstvideo*+worstaudio/worst',
    ],
    [
      'a video size cap',
      { ...videoRequest, videoSizeMb: 50 },
      '-f',
      'bv*[ext=mp4][filesize<=50M]+ba[ext=m4a]/b[ext=mp4][filesize<=50M]',
    ],
  ] as const)('asks yt-dlp for %s', async (_name, request, flag, expected) => {
    const { runner, calls } = captureRunner('/tmp/out/file\n')

    await downloadWithYtDlp(request, runner)

    expect(flagValue(calls[0], flag)).toBe(expected)
  })

  it.each([
    ['a closed range', { startTimeSec: 10, endTimeSec: 20 }, '*10-20', '10-20'],
    ['an open start', { endTimeSec: 30 }, '*-30', '0-30'],
    ['an open end', { startTimeSec: 30 }, '*30-inf', '30-end'],
  ])('trims %s into a file of its own', async (_name, range, section, suffix) => {
    const { runner, calls } = captureRunner('/tmp/out/file\n')

    await downloadWithYtDlp({ ...audioRequest, ...range }, runner)

    expect(flagValue(calls[0], '--download-sections')).toBe(section)
    expect(flagValue(calls[0], '-o')).toBe(`dQw4w9WgXcQ_${suffix}.%(ext)s`)
  })

  it.each([
    ['the video is unavailable', failingRunner('This video is unavailable'), 'NOT_FOUND'],
    ['the video is private', failingRunner('Private video. Sign in if'), 'NOT_FOUND'],
    ['yt-dlp fails otherwise', failingRunner('ERROR: HTTP Error 403'), 'PROCESS_EXEC_ERROR'],
    ['yt-dlp prints no path', captureRunner('').runner, 'PARSING_ERROR'],
  ])('throws when %s', async (_name, runner, code) => {
    await expect(downloadWithYtDlp(audioRequest, runner)).rejects.toMatchObject({ code })
  })
})
