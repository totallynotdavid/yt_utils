import { FetchHttpClient, parseQueryRef, YtUtilsError } from '@ytutils/core'

import type { MetadataOptions, MetadataResult } from '../domain/types'
import { getVideoDetails, searchYoutubeMedia } from '../infra/youtube_api'

function resolveApiKey(apiKey?: string): string {
  const resolved = apiKey ?? process.env.YOUTUBE_API_KEY
  if (!resolved || resolved.trim().length === 0) {
    throw new YtUtilsError(
      'INVALID_INPUT',
      'Missing YouTube API key: pass { apiKey } or set the YOUTUBE_API_KEY environment variable (a .env file is picked up automatically under Bun)'
    )
  }

  return resolved.trim()
}

export async function getMetadata(
  input: string,
  options?: MetadataOptions
): Promise<MetadataResult> {
  const fetchType = options?.fetchType ?? 'fullData'
  const httpClient = options?.httpClient ?? new FetchHttpClient()
  const ref = parseQueryRef(input)

  const base =
    ref.kind === 'search'
      ? await searchYoutubeMedia(httpClient, resolveApiKey(options?.apiKey), ref.query)
      : { mediaId: ref.id, mediaType: ref.kind }

  if (fetchType === 'idOnly' || base.mediaType !== 'video') {
    return base
  }

  const details = await getVideoDetails(httpClient, resolveApiKey(options?.apiKey), base.mediaId)
  return { ...base, ...details }
}
