import { describe, expect, it } from 'vitest'
import type { HttpClient } from '@ytutils/core'

import { getMostReplayed } from '../src'

const videoId = 'dQw4w9WgXcQ'

function respond(text: string, status = 200): HttpClient {
  return { request: async () => ({ status, ok: status === 200, text, json: null }) }
}

function markerEntity(markerType: string, markers: unknown[]) {
  return { payload: { macroMarkersListEntity: { markersList: { markerType, markers } } } }
}

function watchPage(...mutations: unknown[]): string {
  const data = { frameworkUpdates: { entityBatchUpdate: { mutations } } }
  return `<script nonce="x">var ytInitialData = ${JSON.stringify(data)};</script>`
}

/** Builds a page whose markers are 30 seconds wide, as in a 50-minute video. */
function heatmapPage(intensities: number[]): string {
  const markers = intensities.map((intensityScoreNormalized, index) => ({
    startMillis: String(index * 30_000),
    durationMillis: '30000',
    intensityScoreNormalized,
  }))
  return watchPage(
    markerEntity('MARKER_TYPE_CHAPTERS', [{ title: 'Intro' }]),
    markerEntity('MARKER_TYPE_HEATMAP', markers)
  )
}

describe('getMostReplayed', () => {
  it('ranks peaks by intensity and returns each one once, as whole markers', async () => {
    // The 0.9 peak rises less above its surroundings than the 0.6 peak does.
    const page = heatmapPage([0.1, 0.6, 0.1, 0.7, 0.95, 1, 0.7, 0.9, 0.7])

    const result = await getMostReplayed(videoId, { httpClient: respond(page) })

    expect(result).toEqual({
      videoId,
      durationSec: 270,
      segments: [
        { position: 1, start: 120, end: 180, peak: 150, score: 1 },
        { position: 2, start: 210, end: 240, peak: 210, score: 0.9 },
        { position: 3, start: 30, end: 60, peak: 30, score: 0.6 },
      ],
    })
  })

  it('returns fewer segments than requested when the heatmap has fewer peaks', async () => {
    const page = heatmapPage([1, 0.3, 0.31, 0.3])

    const { segments } = await getMostReplayed(videoId, { parts: 5, httpClient: respond(page) })

    expect(segments).toEqual([{ position: 1, start: 0, end: 30, peak: 0, score: 1 }])
  })

  it.each([
    ['the video has no heatmap', respond(watchPage()), 'NOT_FOUND'],
    ['the page has no initial data', respond('<html>consent</html>'), 'PARSING_ERROR'],
    [
      'the markers have an unknown shape',
      respond(watchPage(markerEntity('MARKER_TYPE_HEATMAP', [{ start: 1 }]))),
      'PARSING_ERROR',
    ],
    ['YouTube refuses the request', respond('', 429), 'UPSTREAM_ERROR'],
  ])('throws when %s', async (_name, httpClient, code) => {
    await expect(getMostReplayed(videoId, { httpClient })).rejects.toMatchObject({ code })
  })
})
