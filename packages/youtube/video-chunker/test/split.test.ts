import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { runCommand } from '@ytutils/core'

import { probe, run, splitVideo, type Chunk } from '../src'

const hasMediaBinaries = ['ffmpeg', 'ffprobe'].every(
  (binary) => spawnSync(binary, ['-version'], { stdio: 'ignore' }).status === 0
)

describe.runIf(hasMediaBinaries)('video chunker media operations', () => {
  let dir: string
  let sourcePath: string
  let notMedia: string

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), 'split-'))
    sourcePath = join(dir, 'source.mp4')
    notMedia = join(dir, 'not-media.mp4')
    await writeFile(notMedia, 'this is not media')
    const testVideo = 'testsrc=duration=25:size=320x240:rate=30'
    await runCommand([
      'ffmpeg',
      '-f',
      'lavfi',
      '-i',
      testVideo,
      '-pix_fmt',
      'yuv420p',
      '-g',
      '30',
      sourcePath,
    ])
  })

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('splits a file, reports each chunk, and ignores chunks of an earlier run', async () => {
    const seen: Chunk[] = []

    const earlier = await splitVideo(sourcePath, { outDir: dir, chunkSeconds: 5 })
    const chunks = await splitVideo(sourcePath, {
      outDir: dir,
      chunkSeconds: 10,
      onChunk: (chunk) => seen.push(chunk),
    })

    expect(earlier).toHaveLength(5)
    expect(chunks).toHaveLength(3)
    expect(chunks.reduce((sum, chunk) => sum + chunk.durationSeconds, 0)).toBeCloseTo(25, 0)
    expect(chunks.every((chunk) => chunk.sizeBytes > 0)).toBe(true)
    expect(seen).toEqual(chunks)
  })

  it('measures duration and size', async () => {
    const info = await probe(sourcePath)

    expect(info.durationSeconds).toBeCloseTo(25, 0)
    expect(info.sizeBytes).toBeGreaterThan(0)
  })

  it('rejects a file that is not media', async () => {
    const failure = { code: 'PROCESS_EXEC_ERROR' }

    await expect(probe(notMedia)).rejects.toMatchObject(failure)
    await expect(splitVideo(notMedia, { outDir: dir, chunkSeconds: 5 })).rejects.toMatchObject(
      failure
    )
  })
})

describe('run', () => {
  const request = { url: 'dQw4w9WgXcQ', chunkSeconds: 60, outDir: 'output' }

  it.each([
    ['a playlist', { ...request, url: 'https://www.youtube.com/playlist?list=PLabc_123' }],
    ['no output directory', { ...request, outDir: ' ' }],
    ['a zero chunk length', { ...request, chunkSeconds: 0 }],
  ])('rejects %s before it downloads', async (_name, invalid) => {
    await expect(run(invalid)).rejects.toMatchObject({ code: 'INVALID_INPUT' })
  })
})
