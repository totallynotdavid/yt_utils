import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { defaultVideoProcessorConfig } from '../src/domain/config'
import type { CommandRunner } from '../src/infra/command'
import { processVideo } from '../src'

const videoId = 'dQw4w9WgXcQ'
let outputDir: string

beforeEach(async () => {
  outputDir = join(await mkdtemp(join(tmpdir(), 'process-video-')), 'media')
})

afterEach(async () => {
  await rm(join(outputDir, '..'), { recursive: true, force: true })
})

/** Writes a file where yt-dlp was told to, and a leftover next to it. */
function fakeYtDlp(format: string): CommandRunner {
  return {
    async run(argv) {
      const dir = argv[argv.indexOf('-P') + 1] ?? ''
      const path = join(dir, `${videoId}.${format}`)
      await writeFile(path, format)
      await writeFile(join(dir, `${videoId}.part`), '')
      return { stdout: `${path}\n`, stderr: '' }
    },
  }
}

describe('processVideo', () => {
  it('leaves only finished files in the output directory, one per format', async () => {
    const config = defaultVideoProcessorConfig

    const audio = await processVideo({ videoId, outputDir }, config, fakeYtDlp('opus'))
    await processVideo({ videoId, format: 'mp4', outputDir }, config, fakeYtDlp('mp4'))

    expect(audio).toEqual({
      kind: 'audio',
      format: 'opus',
      path: join(outputDir, `${videoId}.opus`),
    })
    const files = await readdir(outputDir)
    expect(new Set(files)).toEqual(new Set([`${videoId}.mp4`, `${videoId}.opus`]))
  })

  it('removes the partial download when yt-dlp fails', async () => {
    const runner: CommandRunner = { run: () => Promise.reject(new Error('interrupted')) }

    await expect(
      processVideo({ videoId, outputDir }, defaultVideoProcessorConfig, runner)
    ).rejects.toThrow('interrupted')
    expect(await readdir(outputDir)).toEqual([])
  })
})
