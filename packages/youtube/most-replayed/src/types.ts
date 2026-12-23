import type { HttpClient } from '@ytutils/core'

export type HeatmapMarker = {
  startMillis: number
  durationMillis: number
  intensity: number
}

export type ReplaySegment = {
  position: number
  start: number
  end: number
  peak: number
  score: number
}

export type MostReplayedResult = {
  videoId: string
  durationSec: number
  segments: ReplaySegment[]
}

export type GetMostReplayedOptions = {
  parts?: number
  httpClient?: HttpClient
}
