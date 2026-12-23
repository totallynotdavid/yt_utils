# yt_utils

`yt_utils` is a Bun and TypeScript workspace for developers building tools that
read YouTube references and metadata, find replayed segments, or download and
process video. It provides libraries and a command-line application.

## Get started

Clone the repository, install its dependencies, and print the chunker help:

```sh
mise install
bun run setup
bun run --cwd apps/video-chunker-cli start --help
```

The CLI needs `yt-dlp`, `ffmpeg`, and `ffprobe` on `PATH` when it downloads a
video. API-backed packages need a YouTube Data API key. The package manuals
describe those requirements and the smallest working calls.

After installing those media tools, run the workflow with a public video:

```sh
bun run --cwd apps/video-chunker-cli start "https://www.youtube.com/watch?v=dQw4w9WgXcQ" --chunk 1h --out ./output
```

## Use a package

The five libraries and the CLI are workspace members. A sibling workspace
package declares a dependency with a `workspace:*` range. For example:

```json
{
  "dependencies": {
    "@ytutils/core": "workspace:*"
  }
}
```

From the repository root, install dependencies and build the workspace before
running a sibling package that imports a library:

```sh
bun run setup
bun run build
```

## Packages

| Package                                                                    | Use it for                                                    |
| -------------------------------------------------------------------------- | ------------------------------------------------------------- |
| [`@ytutils/core`](./packages/shared/core/readme.md)                        | Shared errors, HTTP contracts, and YouTube reference parsing. |
| [`@ytutils/metadata`](./packages/youtube/metadata/readme.md)               | YouTube IDs, references, searches, and video details.         |
| [`@ytutils/most-replayed`](./packages/youtube/most-replayed/readme.md)     | Most-replayed segments of a video, from YouTube's heatmap.    |
| [`@ytutils/video-processor`](./packages/youtube/video-processor/readme.md) | Download, trim, and convert one video.                        |
| [`@ytutils/video-chunker`](./packages/youtube/video-chunker/readme.md)     | Download, probe, and split a video into fixed-length chunks.  |
| [`@ytutils/video-chunker-cli`](./apps/video-chunker-cli/readme.md)         | Run the chunk workflow from a terminal.                       |

## Where to go next

- [Manual](./docs/readme.md)
- [Architecture](./docs/architecture.md)
- [Contributing](./.github/contributing.md)

## License

MIT. See [`LICENSE`](./LICENSE).
