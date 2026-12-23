import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { YtUtilsError, type CommandRunner } from '@ytutils/core'

import { processVideo, type DownloadProgress, type ProcessVideoRequest } from '../src'

const videoId = 'dQw4w9WgXcQ'
let root: string
let outputDir: string

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'process-video-'))
  outputDir = join(root, 'media')
})

afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

function flagValue(argv: string[], flag: string): string {
  return argv[argv.indexOf(flag) + 1] ?? ''
}

/** Writes the file yt-dlp was asked for, and a leftover next to it. */
const fakeYtDlp: CommandRunner = async (argv, options) => {
  const dir = flagValue(argv, '-P')
  const format = argv.includes('--audio-format')
    ? flagValue(argv, '--audio-format')
    : flagValue(argv, '--merge-output-format').split('/')[0]
  const filepath = join(dir, flagValue(argv, '-o').replace('%(ext)s', format ?? ''))
  await writeFile(filepath, '')
  await writeFile(`${filepath}.part`, '')

  const lines = [
    'progress|512|2048|NA',
    'progress|1024|NA|4096.5',
    'progress|2048|NA|NA',
    `result|${JSON.stringify({ title: 'Never | Gonna', filepath })}`,
  ]
  for (const line of lines) options?.onLine?.(line)
  return `${lines.join('\n')}\n`
}

async function commandFor(request: Partial<ProcessVideoRequest>): Promise<string[]> {
  let command: string[] = []
  await processVideo(
    { videoId, outputDir, ...request },
    {
      runner: (argv, options) => {
        command = argv
        return fakeYtDlp(argv, options)
      },
    }
  )
  return command
}

describe('processVideo', () => {
  it('leaves only finished files in the output directory, one per request', async () => {
    const audio = await processVideo({ videoId, outputDir }, { runner: fakeYtDlp })
    await processVideo({ videoId, outputDir, format: 'mp4' }, { runner: fakeYtDlp })
    await processVideo({ videoId, outputDir, startTimeSec: 10 }, { runner: fakeYtDlp })
    await processVideo({ videoId, outputDir, endTimeSec: 10 }, { runner: fakeYtDlp })

    expect(audio).toEqual({
      kind: 'audio',
      format: 'opus',
      path: join(outputDir, `${videoId}.opus`),
      title: 'Never | Gonna',
    })
    expect(new Set(await readdir(outputDir))).toEqual(
      new Set([
        `${videoId}.opus`,
        `${videoId}.mp4`,
        `${videoId}_10-end.opus`,
        `${videoId}_0-10.opus`,
      ])
    )
  })

  it('reports download progress, with an estimate or no total when yt-dlp has none', async () => {
    const seen: DownloadProgress[] = []

    await processVideo(
      { videoId, outputDir },
      { runner: fakeYtDlp, onProgress: (progress) => seen.push(progress) }
    )

    expect(seen).toEqual([
      { receivedBytes: 512, totalBytes: 2048 },
      { receivedBytes: 1024, totalBytes: 4096.5 },
      { receivedBytes: 2048, totalBytes: null },
    ])
  })

  it.each([
    ['opus', 'ba[acodec=opus]/ba'],
    ['m4a', 'ba[ext=m4a]/ba'],
    ['mp3', 'ba'],
    ['mp4', 'bv*+ba/b'],
    ['webm', 'bv*[ext=webm]+ba[ext=webm]/b[ext=webm]/bv*+ba/b'],
  ] as const)('selects streams that already fit %s', async (format, selector) => {
    expect(flagValue(await commandFor({ format }), '-f')).toBe(selector)
  })

  it('applies the quality and the size cap to the selection', async () => {
    const capped = await commandFor({ format: 'mp4', videoSize: 'medium' })
    const worst = await commandFor({ format: 'mkv', quality: 'worst' })

    expect(flagValue(capped, '-f')).toBe('bv*[filesize<=50M]+ba/b[filesize<=50M]')
    expect(flagValue(worst, '-f')).toBe('wv*+wa/w')
  })

  it.each([
    [{ startTimeSec: 10, endTimeSec: 20 }, '*10-20'],
    [{ endTimeSec: 30 }, '*-30'],
    [{ startTimeSec: 30 }, '*30-inf'],
  ])('trims %o', async (range, section) => {
    expect(flagValue(await commandFor(range), '--download-sections')).toBe(section)
  })

  it.each([
    ['This video is unavailable', 'NOT_FOUND'],
    ['Private video. Sign in if you have access', 'NOT_FOUND'],
    ['HTTP Error 403: Forbidden', 'PROCESS_EXEC_ERROR'],
  ])('reports "%s" as %s and removes the partial download', async (message, code) => {
    const runner: CommandRunner = async (argv, options) => {
      await fakeYtDlp(argv, options)
      throw new YtUtilsError('PROCESS_EXEC_ERROR', message)
    }

    await expect(processVideo({ videoId, outputDir }, { runner })).rejects.toMatchObject({ code })
    expect(await readdir(outputDir)).toEqual([])
  })

  it('rejects when yt-dlp reports no file', async () => {
    await expect(
      processVideo({ videoId, outputDir }, { runner: async () => '' })
    ).rejects.toMatchObject({ code: 'PARSING_ERROR' })
  })

  it('names the file after the requested format', async () => {
    const { path } = await processVideo(
      { videoId, outputDir, format: 'webm' },
      { runner: fakeYtDlp }
    )

    expect(extname(path)).toBe('.webm')
  })
})
