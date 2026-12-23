/** The yt-dlp arguments every download from YouTube needs. */
export const YT_DLP_ARGS: readonly string[] = [
  // yt-dlp otherwise keeps a file that already has the output name, even when it
  // came from another video or time range.
  '--force-overwrites',
  // YouTube hides formats behind a JavaScript challenge. yt-dlp enables only Deno
  // by default, and uses the first enabled runtime that is installed.
  '--js-runtimes',
  'deno',
  '--js-runtimes',
  'node',
  '--js-runtimes',
  'bun',
  '--js-runtimes',
  'quickjs',
  // Fetches the challenge solver when yt-dlp does not bundle it.
  '--remote-components',
  'ejs:github',
]
