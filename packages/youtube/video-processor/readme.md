# @ytutils/video-processor

`@ytutils/video-processor` downloads one YouTube video, optionally trims it, and
converts it with `yt-dlp` and `ffmpeg`. It returns the absolute path of the file
it produces. Fixed-length chunking is provided by
[`@ytutils/video-chunker`](../video-chunker/readme.md).

## Use from the workspace

Use `@ytutils/video-processor` from a sibling workspace package. Declare the
dependency as `"@ytutils/video-processor": "workspace:*"`, then from the
repository root install dependencies and build before running the importing
package. The package exports point at `dist`, so the build is required:

```sh
bun run setup
bun run build
```

Requires `yt-dlp`, `ffmpeg`, and a JavaScript runtime that yt-dlp supports
(Deno, Node, Bun, or QuickJS) on your `PATH`. YouTube changes often, so keep
`yt-dlp` up to date.

## Smallest example

<!-- prettier-ignore -->
```ts
import { processVideo } from '@ytutils/video-processor'

// Trim 0-10s and convert to opus audio
const { path } = await processVideo({
  videoId: 'jNQXAC9IVRw',
  startTimeSec: 0,
  endTimeSec: 10,
  format: 'opus',
})

console.log(path) // '/abs/path/media/jNQXAC9IVRw_0-10.opus'
```

## API reference

### `processVideo(request, options?)`

`request`:

| field          | type                                               | default    | meaning                                                      |
| -------------- | -------------------------------------------------- | ---------- | ------------------------------------------------------------ |
| `videoId`      | string                                             | required   | 11-character YouTube video id, or a YouTube video URL        |
| `startTimeSec` | number                                             | from start | trim start in seconds (non-negative)                         |
| `endTimeSec`   | number                                             | to the end | trim end in seconds (must be greater than `startTimeSec`)    |
| `format`       | `opus` `mp3` `m4a` `wav` `flac` `mp4` `webm` `mkv` | `opus`     | audio formats extract audio; video formats keep video        |
| `quality`      | `'best' \| 'worst'`                                | `'best'`   | source stream quality passed to yt-dlp                       |
| `videoSize`    | `'small' \| 'medium' \| 'large'`                   | uncapped   | caps the video stream (14 / 50 / 200 MB); video formats only |
| `outputDir`    | string                                             | `'media'`  | directory for outputs, resolved against the cwd              |
| `cookies`      | string                                             | none       | path to a Netscape-format cookies file                       |

`options`:

| field        | meaning                                                                       |
| ------------ | ----------------------------------------------------------------------------- |
| `signal`     | an `AbortSignal` that stops the download and removes its files                |
| `onProgress` | receives `{ receivedBytes, totalBytes }`; `totalBytes` is `null` when unknown |
| `runner`     | a `CommandRunner` from `@ytutils/core`, for tests; defaults to `runCommand`   |

Video and audio are usually separate streams, so the progress count restarts
between them.

Returns an `OutputArtifact` (`{ kind, format, path, title }`). The file is
`<outputDir>/<videoId>.<format>`, or
`<outputDir>/<videoId>_<start>-<end>.<format>` for a trim, where an open end
reads `end`. A repeated request replaces its earlier file.

The size cap leaves out the audio stream, so the file can be larger than the
cap. A video with no stream under the cap fails with `PROCESS_EXEC_ERROR`.

## When media is re-encoded

Re-encoding is slow for long or high-resolution videos, so streams are copied
when they can be:

- `mp4` and `mkv` hold every codec YouTube serves and are never converted. An
  `mp4` can therefore contain VP9 or AV1 video, which some older players cannot
  play.
- `webm`, `opus`, and `m4a` use the streams YouTube serves in that format. They
  are converted only when a video has none.
- `mp3`, `wav`, and `flac` are always converted, because YouTube does not serve
  them.
- A trim is re-encoded so that it starts and ends at the requested times.

## Errors

Errors are `YtUtilsError` from `@ytutils/core` with a `code`:

| code                 | when                                |
| -------------------- | ----------------------------------- |
| `INVALID_INPUT`      | bad video, format, or trim range    |
| `NOT_FOUND`          | the video is unavailable or private |
| `DEPENDENCY_MISSING` | yt-dlp is not on `PATH`             |
| `PROCESS_EXEC_ERROR` | yt-dlp exited non-zero              |
| `PARSING_ERROR`      | yt-dlp reported no output file      |

## Links

- [Architecture](../../../docs/architecture.md)
- [Documentation index](../../../docs/readme.md)
- [Source](./src/index.ts)
