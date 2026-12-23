import type { CommandRunner } from '@ytutils/core'

export type MediaKind = 'audio' | 'video'
export type AudioFormat = 'opus' | 'mp3' | 'm4a' | 'wav' | 'flac'
export type VideoFormat = 'mp4' | 'webm' | 'mkv'
export type OutputFormat = AudioFormat | VideoFormat
export type Quality = 'best' | 'worst'
export type VideoSize = 'small' | 'medium' | 'large'

export type ProcessVideoRequest = {
  /** A video ID or a YouTube video URL. */
  videoId: string
  startTimeSec?: number
  endTimeSec?: number
  format?: OutputFormat
  quality?: Quality
  videoSize?: VideoSize
  outputDir?: string
  /** Path to a Netscape-format cookies file. */
  cookies?: string
}

export type DownloadProgress = {
  receivedBytes: number
  totalBytes: number | null
}

export type ProcessVideoOptions = {
  signal?: AbortSignal
  /** Called for each stream in turn, so the count restarts between video and audio. */
  onProgress?: (progress: DownloadProgress) => void
  runner?: CommandRunner
}

export type OutputArtifact = {
  kind: MediaKind
  format: OutputFormat
  path: string
  title: string
}
