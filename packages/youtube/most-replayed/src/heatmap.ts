import { YtUtilsError } from '@ytutils/core'

import type { HeatmapMarker } from './types'

const INITIAL_DATA = /var ytInitialData = (\{.*?\});<\/script>/su

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object'
}

function parseInitialData(html: string): unknown {
  const json = INITIAL_DATA.exec(html)?.[1]
  if (json === undefined) {
    throw new YtUtilsError('PARSING_ERROR', 'The YouTube watch page has no ytInitialData')
  }

  try {
    return JSON.parse(json)
  } catch (error) {
    throw new YtUtilsError('PARSING_ERROR', 'ytInitialData is not valid JSON', error)
  }
}

// A page also carries marker lists for chapters, so the type decides which list
// is the heatmap.
function findHeatmap(value: unknown): Record<string, unknown> | null {
  if (!isRecord(value)) return null
  if (value['markerType'] === 'MARKER_TYPE_HEATMAP') return value

  for (const child of Object.values(value)) {
    const found = findHeatmap(child)
    if (found) return found
  }

  return null
}

function parseMarker(value: unknown): HeatmapMarker {
  const marker = isRecord(value) ? value : {}
  const parsed = {
    startMillis: Number(marker['startMillis']),
    durationMillis: Number(marker['durationMillis']),
    intensity: Number(marker['intensityScoreNormalized']),
  }

  if (!Object.values(parsed).every(Number.isFinite)) {
    throw new YtUtilsError('PARSING_ERROR', 'A YouTube heatmap marker has an unknown shape')
  }

  return parsed
}

/** Returns the heatmap in time order, or an empty list when the video has none. */
export function parseHeatmap(html: string): HeatmapMarker[] {
  const markers = findHeatmap(parseInitialData(html))?.['markers']
  return Array.isArray(markers) ? markers.map(parseMarker) : []
}
