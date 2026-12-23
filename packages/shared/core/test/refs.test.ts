import { describe, expect, it } from 'vitest'

import { parseQueryRef, parseVideoId, YtUtilsError } from '../src/index'

const video = { kind: 'video', id: 'dQw4w9WgXcQ' }

describe('parseQueryRef', () => {
  it.each([
    'dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&list=PLabc_123',
    'youtube.com/watch?v=dQw4w9WgXcQ',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ?t=42',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ?feature=share',
    'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
  ])('reads a video from %s', (input) => {
    expect(parseQueryRef(input)).toEqual(video)
  })

  it.each([
    ['https://www.youtube.com/playlist?list=PLabc_123', { kind: 'playlist', id: 'PLabc_123' }],
    ['https://www.youtube.com/channel/UCabc123/videos', { kind: 'channel', id: 'UCabc123' }],
    ['https://www.youtube.com/@some.one/videos', { kind: 'channel', id: '@some.one' }],
  ])('reads a collection from %s', (input, expected) => {
    expect(parseQueryRef(input)).toEqual(expected)
  })

  it.each([
    'never gonna give you up',
    'https://example.com/watch?v=dQw4w9WgXcQ',
    'https://example.com/?next=https://youtu.be/dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=too-short',
  ])('searches for %s', (input) => {
    expect(parseQueryRef(input)).toEqual({ kind: 'search', query: input })
  })
})

describe('parseVideoId', () => {
  it.each(['dQw4w9WgXcQ', 'https://youtu.be/dQw4w9WgXcQ'])('reads the id from %s', (input) => {
    expect(parseVideoId(input)).toBe('dQw4w9WgXcQ')
  })

  it.each(['too-short', 'https://www.youtube.com/playlist?list=PLabc_123'])(
    'rejects %s',
    (input) => {
      expect(() => parseVideoId(input)).toThrow(YtUtilsError)
    }
  )
})
