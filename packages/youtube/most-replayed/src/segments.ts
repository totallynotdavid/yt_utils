import type { HeatmapMarker, ReplaySegment } from './types'

// Intensity runs from 0 to 1. A smaller rise is noise on the curve, not a peak.
const MIN_PROMINENCE = 0.05

// The share of a peak's prominence its segment may fall by. A quarter overlapped
// YouTube's own "Most replayed" ranges best on 17 videos.
const SEGMENT_DROP = 0.25

function lowestBeforeHigher(values: number[], from: number, step: 1 | -1): number | null {
  const peak = values[from] ?? 0
  let lowest = peak

  for (let index = from + step; index >= 0 && index < values.length; index += step) {
    const value = values[index] ?? 0
    if (value > peak) return lowest
    lowest = Math.min(lowest, value)
  }

  return null
}

/** How far the curve falls from this point before it reaches a higher one. */
function prominence(values: number[], index: number): number {
  const saddles = [
    lowestBeforeHigher(values, index, -1),
    lowestBeforeHigher(values, index, 1),
  ].filter((saddle) => saddle !== null)
  const base = saddles.length > 0 ? Math.max(...saddles) : Math.min(...values)
  return (values[index] ?? 0) - base
}

/**
 * Ranks peaks by intensity. A segment spans the markers around its peak that
 * stay within `SEGMENT_DROP` of it.
 */
export function topSegments(markers: HeatmapMarker[], parts: number): ReplaySegment[] {
  const values = markers.map((marker) => marker.intensity)
  const hottestFirst = markers
    .map((marker, index) => ({ marker, index }))
    .sort((a, b) => b.marker.intensity - a.marker.intensity)
  const taken = new Set<number>()
  const segments: ReplaySegment[] = []

  for (const { marker, index } of hottestFirst) {
    if (segments.length === parts) break
    if (taken.has(index)) continue

    const rise = prominence(values, index)
    if (rise < MIN_PROMINENCE) continue

    const floor = marker.intensity - rise * SEGMENT_DROP
    const belongs = (at: number) => (values[at] ?? -1) >= floor && !taken.has(at)
    let first = index
    let last = index
    while (belongs(first - 1)) first -= 1
    while (belongs(last + 1)) last += 1
    for (let covered = first; covered <= last; covered += 1) taken.add(covered)

    const firstMarker = markers[first] ?? marker
    const lastMarker = markers[last] ?? marker
    segments.push({
      position: segments.length + 1,
      start: firstMarker.startMillis / 1000,
      end: (lastMarker.startMillis + lastMarker.durationMillis) / 1000,
      peak: marker.startMillis / 1000,
      score: Number(marker.intensity.toFixed(4)),
    })
  }

  return segments
}
