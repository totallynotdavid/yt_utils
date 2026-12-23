# @ytutils/video-chunker

`@ytutils/video-chunker` downloads a YouTube video and splits it into
fixed-length chunks without re-encoding. It is the library workflow used by the
[CLI](../../../apps/video-chunker-cli/readme.md).

## Use from the workspace

Use `@ytutils/video-chunker` from a sibling workspace package. Declare the
dependency as `"@ytutils/video-chunker": "workspace:*"`, then from the
repository root install dependencies and build before running the importing
package. The package exports point at `dist`, so the build is required:

```sh
bun run setup
bun run build
```

Requires `ffprobe` on your `PATH`, and what
[`@ytutils/video-processor`](../video-processor/readme.md#use-from-the-workspace)
requires.

## Smallest example

<!-- prettier-ignore -->
```ts
import { run } from '@ytutils/video-chunker'

const url = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
const result = await run(
  { url, chunkSeconds: 3600, outDir: './output' },
  { onProgress: (e) => e.type === 'chunk' && console.log(e.chunk.index) }
)
console.log(result.chunks.length)
```

`run()` validates the request and checks that `ffmpeg` and `ffprobe` exist
before it downloads anything. `url` accepts a YouTube video URL or a video ID.

The download goes to a temporary directory inside `outDir`, which is removed
when `run()` returns, fails, or is aborted through `signal`. With `keepSource`
the download stays in `outDir` as `<videoId>.mp4`.

## The event stream

`run()` reports through one `onProgress` callback:

| event            | carries                                       |
| ---------------- | --------------------------------------------- |
| `stage:start`    | `stage` (`fetch` / `probe` / `split`)         |
| `fetch:progress` | `percent`, `receivedBytes`, `totalBytes`      |
| `probed`         | `source: Source`                              |
| `split:progress` | `percent`, `processedSeconds`, `totalSeconds` |
| `chunk`          | `chunk: Chunk`, once it has been measured     |
| `stage:done`     | `stage`                                       |

`fetch:progress` restarts between the video stream and the audio stream.
`percent` is 0 while the total is unknown.

## Composing your own workflow

`run()` combines three operations. Call them directly for a different order or a
step in between:

<!-- prettier-ignore -->
```ts
import { probe, splitVideo } from '@ytutils/video-chunker'
import { processVideo } from '@ytutils/video-processor'

const { path } = await processVideo({
  videoId: 'dQw4w9WgXcQ',
  format: 'mp4',
  outputDir: './work',
})
const { durationSeconds } = await probe(path)
const chunks = await splitVideo(path, { outDir: './work', chunkSeconds: 3600 })
```

`splitVideo` reports `{ processedSeconds }` through `onProgress` and each chunk
through `onChunk`. Its `outDir` must exist.

## Chunks

Streams are copied, so each cut waits for the first keyframe after its target
time. A chunk's length is close to `chunkSeconds`, not equal to it.

The result lists only the files this run wrote. Chunks that an earlier run left
in `outDir` are not in it, and those with the same name are replaced.

Durations are seconds and sizes are bytes. The types are in
[`types.ts`](./src/types.ts) and [`events.ts`](./src/events.ts).

## Errors

Errors are `YtUtilsError` from `@ytutils/core` with a `code`:

| code                 | when                                                |
| -------------------- | --------------------------------------------------- |
| `INVALID_INPUT`      | bad `url`, `chunkSeconds`, or `outDir`              |
| `NOT_FOUND`          | the video is unavailable or private                 |
| `DEPENDENCY_MISSING` | `yt-dlp`, `ffmpeg`, or `ffprobe` is not on `PATH`   |
| `PROCESS_EXEC_ERROR` | one of those programs exited non-zero               |
| `PARSING_ERROR`      | no output file from yt-dlp or duration from ffprobe |

An aborted run rejects with the signal's reason instead.

## Links

- [Architecture](../../../docs/architecture.md)
- [Documentation index](../../../docs/readme.md)
- [Source](./src/index.ts)
