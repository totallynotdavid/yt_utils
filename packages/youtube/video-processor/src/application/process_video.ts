import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'

import { defaultVideoProcessorConfig } from '../domain/config'
import { normalizeProcessVideoRequest } from '../domain/normalize'
import type { OutputArtifact, ProcessVideoRequest, VideoProcessorConfig } from '../domain/types'
import { spawnCommandRunner, type CommandRunner } from '../infra/command'
import { downloadWithYtDlp } from '../infra/ytdlp'

export async function processVideo(
  request: ProcessVideoRequest,
  config: VideoProcessorConfig = defaultVideoProcessorConfig,
  runner: CommandRunner = spawnCommandRunner
): Promise<OutputArtifact> {
  const normalized = normalizeProcessVideoRequest(request, config)
  const outputDir = resolve(normalized.outputDir)
  await mkdir(outputDir, { recursive: true })

  // yt-dlp deletes the files it converts from. In a directory of its own it cannot
  // delete an earlier result for the same video in another format.
  const workDir = await mkdtemp(join(outputDir, '.download-'))
  try {
    const downloaded = await downloadWithYtDlp({ ...normalized, outputDir: workDir }, runner)
    const path = join(outputDir, basename(downloaded))
    await rename(downloaded, path)
    return { kind: normalized.kind, format: normalized.format, path }
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
}
