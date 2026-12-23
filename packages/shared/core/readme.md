# @ytutils/core

`@ytutils/core` provides shared errors, HTTP contracts, and YouTube reference
parsers for the other `yt_utils` packages. Metadata and media packages own API
requests and external media programs.

## Use from the workspace

Use `@ytutils/core` from a sibling workspace package. Declare the dependency as
`"@ytutils/core": "workspace:*"`, then from the repository root install
dependencies and build before running the importing package. The package exports
point at `dist`, so the build is required:

```sh
bun run setup
bun run build
```

## Smallest example

Parse a video ID without a network request:

<!-- prettier-ignore -->
```ts
import { parseVideoId } from '@ytutils/core'

parseVideoId('dQw4w9WgXcQ') // 'dQw4w9WgXcQ'
```

## Features

- `parseVideoId` validates 11-character YouTube video IDs.
- `parseQueryRef` reads a video ID or a YouTube URL and returns
  `{ kind: 'video' | 'playlist' | 'channel', id }`. It accepts `watch?v=`,
  `youtu.be/`, `shorts/`, `live/`, `embed/`, `playlist?list=`, `channel/`, and
  `@handle` URLs, with or without `https://`. A handle keeps its `@`, because it
  is not a channel ID. Any other text returns `{ kind: 'search', query }`.
- `YT_DLP_ARGS` holds the arguments every yt-dlp download from YouTube needs.
- `YtUtilsError` carries the shared error code union.
- `HttpClient`, `HttpRequest`, and `HttpResponse` define injectable HTTP
  contracts. `FetchHttpClient` uses `fetch` and a 15-second default timeout.

## Links

- [Architecture](../../../docs/architecture.md)
- [Documentation index](../../../docs/readme.md)
- [Source](./src/index.ts)
