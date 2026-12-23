# @ytutils/video-processor

`@ytutils/video-processor` downloads one YouTube video, optionally trims it, and
converts it with `yt-dlp` and `ffmpeg`. It returns the absolute path of the file
it produces. Fixed-length chunking is provided by `@ytutils/video-chunker`.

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
(Deno, Node, Bun, or QuickJS) on your `PATH`.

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

## Features

- Trim a download with `startTimeSec` and `endTimeSec`.
- Select audio or video formats and best or worst source quality.
- Cap video download size and choose the output directory.
- Inject the command runner for tests.

## API reference

### `processVideo(request, config?, runner?)`

`request`:

| field          | type                                               | default    | meaning                                                       |
| -------------- | -------------------------------------------------- | ---------- | ------------------------------------------------------------- |
| `videoId`      | string                                             | required   | 11-character YouTube video id                                 |
| `startTimeSec` | number                                             | from start | trim start in seconds (non-negative)                          |
| `endTimeSec`   | number                                             | to the end | trim end in seconds (must be greater than `startTimeSec`)     |
| `format`       | `opus` `mp3` `m4a` `wav` `flac` `mp4` `webm` `mkv` | `opus`     | audio formats extract audio; video formats keep video         |
| `quality`      | `'best' \| 'worst'`                                | `'best'`   | source stream quality passed to yt-dlp                        |
| `videoSize`    | `'small' \| 'medium' \| 'large'`                   | uncapped   | caps the download size (14 / 50 / 200 MB); video formats only |
| `outputDir`    | string                                             | `'media'`  | directory for outputs, resolved against the cwd               |

Returns an `OutputArtifact` (`{ kind, format, path }`). The file is
`<outputDir>/<videoId>.<format>`, or
`<outputDir>/<videoId>_<start>-<end>.<format>` for a trim, where an open end
reads `end`. A repeated request replaces its earlier file.

A trim re-encodes the media so that it starts and ends at the requested times. A
video is also re-encoded when YouTube's best stream is not in the requested
format, which is slow for long or high-resolution videos.

The default `config` (audio format, qualities, output dir, size caps) can be
overridden by passing a second argument. yt-dlp, which calls ffmpeg, runs
through `runner`, an object with
`run(argv: string[]): Promise<{ stdout: string; stderr: string }>` that defaults
to spawning the command without a shell.

## Errors

Errors are `YtUtilsError` from `@ytutils/core` with a `code`:

| code                 | when                                |
| -------------------- | ----------------------------------- |
| `INVALID_INPUT`      | bad video id, format, or trim range |
| `NOT_FOUND`          | the video is unavailable or private |
| `DEPENDENCY_MISSING` | yt-dlp is not on `PATH`             |
| `PROCESS_EXEC_ERROR` | yt-dlp exited non-zero              |
| `PARSING_ERROR`      | yt-dlp reported no output file      |

## Links

- [Architecture](../../../docs/architecture.md)
- [Documentation index](../../../docs/readme.md)
- [Source](./src/index.ts)
