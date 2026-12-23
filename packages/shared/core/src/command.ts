import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'

import { YtUtilsError } from './errors'

export type CommandOptions = {
  signal?: AbortSignal
  /** Receives each line of standard output as the command writes it. */
  onLine?: (line: string) => void
}

/** Runs a command without a shell and resolves with its standard output. */
export type CommandRunner = (argv: string[], options?: CommandOptions) => Promise<string>

const ERROR_TAIL_LENGTH = 2000

export const runCommand: CommandRunner = (argv, { signal, onLine } = {}) => {
  const [command = '', ...args] = argv

  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'], signal })
    let stdout = ''
    let stderr = ''

    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      stdout += chunk
    })
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      stderr += chunk
    })
    if (onLine) createInterface({ input: child.stdout }).on('line', onLine)

    child.on('error', (error: NodeJS.ErrnoException) => {
      // An aborted command is still running here. 'close' reports it once it has
      // stopped writing files.
      if (signal?.aborted) return
      reject(
        error.code === 'ENOENT'
          ? new YtUtilsError('DEPENDENCY_MISSING', `${command} not found on PATH`, error)
          : new YtUtilsError('PROCESS_EXEC_ERROR', `${command} could not start`, error)
      )
    })

    child.on('close', (exitCode) => {
      if (signal?.aborted) {
        reject(signal.reason)
      } else if (exitCode === 0) {
        resolve(stdout)
      } else {
        const message = `${command} exited ${exitCode}:\n${stderr.slice(-ERROR_TAIL_LENGTH)}`
        reject(new YtUtilsError('PROCESS_EXEC_ERROR', message, { exitCode, stderr }))
      }
    })
  })
}
