import { mkdir, mkdtemp, rename, rm } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'

import { runCommand } from '@ytutils/core'

import { normalizeRequest } from './request'
import type { OutputArtifact, ProcessVideoOptions, ProcessVideoRequest } from './types'
import { downloadWithYtDlp } from './ytdlp'

export async function processVideo(
  request: ProcessVideoRequest,
  options: ProcessVideoOptions = {}
): Promise<OutputArtifact> {
  const normalized = normalizeRequest(request)
  const outputDir = resolve(normalized.outputDir)
  await mkdir(outputDir, { recursive: true })

  // yt-dlp deletes the files it converts from. In a directory of its own it cannot
  // delete an earlier result for the same video in another format.
  const workDir = await mkdtemp(join(outputDir, '.download-'))
  try {
    const { filepath, title } = await downloadWithYtDlp(normalized, workDir, {
      ...options,
      runner: options.runner ?? runCommand,
    })
    const path = join(outputDir, basename(filepath))
    await rename(filepath, path)
    return { kind: normalized.kind, format: normalized.format, path, title }
  } finally {
    await rm(workDir, { recursive: true, force: true })
  }
}
