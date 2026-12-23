import { FetchHttpClient, parseVideoId, YtUtilsError } from '@ytutils/core'

import { parseHeatmap } from './heatmap'
import { topSegments } from './segments'
import type { GetMostReplayedOptions, MostReplayedResult } from './types'
import { fetchWatchPage } from './watch_page'

export async function getMostReplayed(
  videoId: string,
  options: GetMostReplayedOptions = {}
): Promise<MostReplayedResult> {
  const id = parseVideoId(videoId)
  const parts = options.parts ?? 3
  if (!Number.isInteger(parts) || parts <= 0) {
    throw new YtUtilsError('INVALID_INPUT', 'parts must be a positive integer')
  }

  const html = await fetchWatchPage(id, options.httpClient ?? new FetchHttpClient())
  const markers = parseHeatmap(html)
  const last = markers.at(-1)
  if (last === undefined) {
    throw new YtUtilsError('NOT_FOUND', `YouTube shows no heatmap for ${id}`)
  }

  return {
    videoId: id,
    durationSec: (last.startMillis + last.durationMillis) / 1000,
    segments: topSegments(markers, parts),
  }
}
