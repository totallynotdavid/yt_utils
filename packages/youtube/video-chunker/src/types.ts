/** Durations are seconds and sizes are bytes. */
export type ChunkRequest = {
  /** A video ID or a YouTube video URL. */
  url: string
  /** Length of each chunk. Must be greater than zero. */
  chunkSeconds: number
  outDir: string
  /** Path to a Netscape-format cookies file for yt-dlp. */
  cookies?: string
  /** Keep the full download in `outDir` after splitting. Default false. */
  keepSource?: boolean
}

export type MediaInfo = {
  durationSeconds: number
  sizeBytes: number
}

export type Source = MediaInfo & {
  path: string
  title: string
}

export type Chunk = MediaInfo & {
  index: number
  path: string
}

export type ChunkResult = {
  source: Source
  chunks: Chunk[]
  outDir: string
}
