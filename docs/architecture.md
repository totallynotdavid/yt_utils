# Architecture

The workspace separates YouTube reference parsing, API access, replay
extraction, media processing, and video chunking. Library packages expose their
public surface from `src/index.ts`. The CLI starts at `src/bin.ts`. Each package
README owns the caller-facing contract.

## Workspace map

| Path                                                                      | Responsibility                                                                                     |
| ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [`packages/shared/core`](../packages/shared/core)                         | Shared errors, HTTP contracts, YouTube reference parsing, and running external programs.           |
| [`packages/youtube/metadata`](../packages/youtube/metadata)               | Resolves direct references and search queries, then reads video details from the YouTube Data API. |
| [`packages/youtube/most-replayed`](../packages/youtube/most-replayed)     | Reads the heatmap from the watch page and ranks its peaks.                                         |
| [`packages/youtube/video-processor`](../packages/youtube/video-processor) | Downloads one video with `yt-dlp`, which also trims and converts it.                               |
| [`packages/youtube/video-chunker`](../packages/youtube/video-chunker)     | Has the processor download one video, probes it, and splits it with `ffmpeg`'s segment muxer.      |
| [`apps/video-chunker-cli`](../apps/video-chunker-cli)                     | Parses CLI arguments and formats chunk workflow progress and summaries.                            |

## Dependency direction

```text
@ytutils/core
├── @ytutils/metadata
├── @ytutils/most-replayed
└── @ytutils/video-processor
    └── @ytutils/video-chunker
        └── @ytutils/video-chunker-cli
```

Each package depends on the one above it, and every package can use core. Only
the processor knows `yt-dlp`, so a change in how YouTube downloads work is made
there once.

## Boundaries

### Core

[`refs.ts`](../packages/shared/core/src/refs.ts) reads references. Its
`parseQueryRef` turns input into a video, playlist, or channel reference, or
into a search, and `parseVideoId` accepts only a video. The metadata package
decides when a reference needs the YouTube Data API.

[`http.ts`](../packages/shared/core/src/http.ts) defines `HttpClient`,
`HttpRequest`, and `HttpResponse`. `FetchHttpClient` performs fetches with a
15-second default timeout. [`errors.ts`](../packages/shared/core/src/errors.ts)
owns `YtUtilsError` and the shared error-code union.

[`command.ts`](../packages/shared/core/src/command.ts) runs `yt-dlp`, `ffmpeg`,
and `ffprobe` for the media packages. It turns a missing program or a failed
exit into a `YtUtilsError`.

### Metadata

[`get_metadata.ts`](../packages/youtube/metadata/src/application/get_metadata.ts)
resolves a query, calls search when necessary, and fetches video details only
for videos in `fullData` mode.
[`youtube_api.ts`](../packages/youtube/metadata/src/infra/youtube_api.ts) parses
API responses and chooses thumbnails in this order: `maxres`, `standard`,
`high`, `medium`, then `default`.

[`duration.ts`](../packages/youtube/metadata/src/domain/duration.ts) parses the
ISO-8601 duration into `durationSeconds` and formats seconds as a clock string.

### Most replayed

[`get_most_replayed.ts`](../packages/youtube/most-replayed/src/get_most_replayed.ts)
validates the request and runs three steps.
[`watch_page.ts`](../packages/youtube/most-replayed/src/watch_page.ts) fetches
the HTML, [`heatmap.ts`](../packages/youtube/most-replayed/src/heatmap.ts) reads
the markers from `ytInitialData`, and
[`segments.ts`](../packages/youtube/most-replayed/src/segments.ts) ranks the
peaks. Only `heatmap.ts` knows the shape of YouTube's data.

### Video processor

[`process_video.ts`](../packages/youtube/video-processor/src/process_video.ts)
downloads into a temporary directory inside the output directory and moves the
finished file out.
[`request.ts`](../packages/youtube/video-processor/src/request.ts) validates the
request and fills in defaults.
[`ytdlp.ts`](../packages/youtube/video-processor/src/ytdlp.ts) builds the
`yt-dlp` command and reads its progress and result. It selects streams that
already fit the requested format, so that `ffmpeg` rarely has to re-encode.

### Video chunker and CLI

[`run.ts`](../packages/youtube/video-chunker/src/run.ts) validates a request,
checks for `ffmpeg` and `ffprobe`, downloads through the processor, then probes
and splits the file.
[`probe.ts`](../packages/youtube/video-chunker/src/probe.ts) reads duration and
file size. [`split.ts`](../packages/youtube/video-chunker/src/split.ts) invokes
`ffmpeg` with `-c copy`, reads its segment manifest, and probes each written
chunk.

The chunker reports typed events from
[`events.ts`](../packages/youtube/video-chunker/src/events.ts). Core values stay
in seconds and bytes. [`format.ts`](../apps/video-chunker-cli/src/format.ts)
converts them to MB and `HH:MM:SS`. The
[`reporter.ts`](../apps/video-chunker-cli/src/reporter.ts) throttles progress
output and prints the summary.

For local setup and checks, see [Contributing](../.github/contributing.md). For
caller-facing contracts, use the [manual index](./readme.md).
