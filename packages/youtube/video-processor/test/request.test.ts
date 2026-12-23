import { describe, expect, it } from 'vitest'

import { normalizeRequest } from '../src/request'

const videoId = 'dQw4w9WgXcQ'

describe('normalizeRequest', () => {
  it('fills in the defaults', () => {
    expect(normalizeRequest({ videoId, outputDir: '   ' })).toEqual({
      videoId,
      kind: 'audio',
      format: 'opus',
      quality: 'best',
      outputDir: 'media',
    })
  })

  it('accepts a video URL', () => {
    expect(normalizeRequest({ videoId: `https://youtu.be/${videoId}` }).videoId).toBe(videoId)
  })

  it('caps the size of a video but not of audio', () => {
    expect(normalizeRequest({ videoId, format: 'mp4', videoSize: 'medium' }).maxSizeMb).toBe(50)
    expect(normalizeRequest({ videoId, videoSize: 'medium' }).maxSizeMb).toBeUndefined()
  })

  it('rejects an unknown format', () => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    const format = 'xyz' as unknown as 'opus'

    expect(() => normalizeRequest({ videoId, format })).toThrow(/Unsupported format/u)
  })

  it.each([
    ['an invalid video', { videoId: 'not-a-real-id' }, /Not a YouTube video/u],
    ['a negative start', { videoId, startTimeSec: -1 }, /startTimeSec/u],
    ['a NaN start', { videoId, startTimeSec: Number.NaN }, /startTimeSec/u],
    ['a zero end', { videoId, endTimeSec: 0 }, /endTimeSec/u],
    ['an infinite end', { videoId, endTimeSec: Number.POSITIVE_INFINITY }, /endTimeSec/u],
    ['an empty range', { videoId, startTimeSec: 10, endTimeSec: 10 }, /lower than endTimeSec/u],
    ['a reversed range', { videoId, startTimeSec: 20, endTimeSec: 10 }, /lower than endTimeSec/u],
  ])('rejects %s', (_name, request, message) => {
    expect(() => normalizeRequest(request)).toThrow(message)
  })
})
