# @ytutils/most-replayed

`@ytutils/most-replayed` returns the most replayed segments of a YouTube video.
It reads the heatmap behind the progress bar from the public watch page, over
plain HTTP and without an API key.

## Use from the workspace

Use `@ytutils/most-replayed` from a sibling workspace package. Declare the
dependency as `"@ytutils/most-replayed": "workspace:*"`, then from the
repository root install dependencies and build before running the importing
package. The package exports point at `dist`, so the build is required:

```sh
bun run setup
bun run build
```

## Smallest example

<!-- prettier-ignore -->
```ts
import { getMostReplayed } from '@ytutils/most-replayed'

const { segments } = await getMostReplayed('dQw4w9WgXcQ', { parts: 2 })
console.log(segments)
// [
//   { position: 1, start: 0, end: 2.14, peak: 0, score: 1 },
//   { position: 2, start: 40.66, end: 49.22, peak: 42.8, score: 0.2704 },
// ]
```

## API reference

### `getMostReplayed(video, options?)`

- `video` (string): an 11-character YouTube video id, or a YouTube video URL.
- `options.parts` (positive integer, default `3`): the most segments to return.
- `options.httpClient` (optional): injectable HTTP client implementing the
  `HttpClient` interface from `@ytutils/core`, for testing or proxying.

Returns a `MostReplayedResult`:

| field         | meaning                                                                         |
| ------------- | ------------------------------------------------------------------------------- |
| `videoId`     | the requested video                                                             |
| `durationSec` | seconds the heatmap covers; can exceed the video's length by about a second     |
| `segments`    | up to `parts` segments, most replayed first; empty when the heatmap has no peak |

Each segment has these fields, in seconds:

| field          | meaning                                                      |
| -------------- | ------------------------------------------------------------ |
| `position`     | rank, starting at 1                                          |
| `start`, `end` | the range around the peak                                    |
| `peak`         | start of the most replayed marker in the range               |
| `score`        | YouTube's intensity at the peak, from 0 to 1 for the hottest |

## How segments are chosen

YouTube divides a video into about 100 markers of equal length and gives each
one an intensity. A marker is therefore the finest resolution available: 2
seconds in a 3-minute video, 160 seconds in a 4-hour one.

Peaks are ranked by intensity. A segment grows from its peak over the
neighbouring markers that stay close to it, and segments never overlap. Rises
too small to be a peak are skipped, so a video can return fewer segments than
`parts`.

The start of a video often scores 1, because every viewer passes through it.

YouTube labels some ranges "Most replayed" in its player. Its selection is not
the same: it can leave out the opening, or label several ranges.

## Errors

Errors are `YtUtilsError` from `@ytutils/core` with a `code`:

| code             | when                                                        |
| ---------------- | ----------------------------------------------------------- |
| `INVALID_INPUT`  | not a video id or URL, or `parts` is not a positive integer |
| `NOT_FOUND`      | YouTube shows no heatmap: few views, or no such video       |
| `UPSTREAM_ERROR` | the watch page could not be fetched                         |
| `PARSING_ERROR`  | the watch page no longer has the shape this package expects |
| `TIMEOUT`        | the watch page took more than 30 seconds                    |

## Links

- [Architecture](../../../docs/architecture.md)
- [Documentation index](../../../docs/readme.md)
- [Source](./src/index.ts)
