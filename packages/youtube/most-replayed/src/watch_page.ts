import { type HttpClient, YtUtilsError } from '@ytutils/core'

export async function fetchWatchPage(videoId: string, httpClient: HttpClient): Promise<string> {
  const response = await httpClient.request({
    url: `https://www.youtube.com/watch?v=${videoId}`,
    headers: {
      'user-agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
      'accept-language': 'en-US,en;q=0.9',
    },
    timeoutMs: 30_000,
  })

  if (!response.ok) {
    throw new YtUtilsError('UPSTREAM_ERROR', `YouTube watch page failed: HTTP ${response.status}`)
  }

  return response.text
}
