import { assertNonEmptyString, YtUtilsError } from './errors'

export type YoutubeRef =
  | { kind: 'video'; id: string }
  | { kind: 'playlist'; id: string }
  | { kind: 'channel'; id: string }

export type QueryRef = YoutubeRef | { kind: 'search'; query: string }

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/u
const YOUTUBE_URL_RE =
  /^(?:https?:\/\/)?(?:(?:www|m|music)\.)?(youtube\.com|youtube-nocookie\.com|youtu\.be)\//iu
const VIDEO_PATHS = new Set(['shorts', 'live', 'embed', 'v'])

function videoIdFromUrl(host: string, url: URL): string | undefined {
  const [first = '', second] = url.pathname.split('/').filter(Boolean)
  if (host === 'youtu.be') return first
  if (first === 'watch') return url.searchParams.get('v') ?? undefined
  return VIDEO_PATHS.has(first) ? second : undefined
}

function channelFromUrl(url: URL): string | undefined {
  const [first = '', second] = url.pathname.split('/').filter(Boolean)
  if (first.startsWith('@')) return decodeURIComponent(first)
  return first === 'channel' ? second : undefined
}

function refFromUrl(value: string): YoutubeRef | null {
  const host = YOUTUBE_URL_RE.exec(value)?.[1]?.toLowerCase()
  const address = /^https?:/iu.test(value) ? value : `https://${value}`
  if (host === undefined || !URL.canParse(address)) return null

  const url = new URL(address)
  const videoId = videoIdFromUrl(host, url)
  if (videoId !== undefined && VIDEO_ID_RE.test(videoId)) return { kind: 'video', id: videoId }

  const playlistId = url.searchParams.get('list')
  if (playlistId) return { kind: 'playlist', id: playlistId }

  const channel = channelFromUrl(url)
  return channel ? { kind: 'channel', id: channel } : null
}

/** Reads a video ID or a YouTube URL. Any other text is a search. */
export function parseQueryRef(input: string): QueryRef {
  const value = assertNonEmptyString(input, 'query')
  if (VIDEO_ID_RE.test(value)) return { kind: 'video', id: value }
  return refFromUrl(value) ?? { kind: 'search', query: value }
}

/** Reads the video ID from a video ID or a YouTube video URL. */
export function parseVideoId(input: string): string {
  const value = assertNonEmptyString(input, 'video')
  const ref = parseQueryRef(value)
  if (ref.kind !== 'video') {
    throw new YtUtilsError('INVALID_INPUT', `Not a YouTube video id or URL: ${value}`)
  }

  return ref.id
}
