import { spawn } from 'node:child_process'

import { YtUtilsError } from '@ytutils/core'

export type CommandOutput = { stdout: string; stderr: string }

export interface CommandRunner {
  run(argv: string[]): Promise<CommandOutput>
}

export const spawnCommandRunner: CommandRunner = {
  run(argv: string[]): Promise<CommandOutput> {
    const [command, ...args] = argv
    if (command === undefined) {
      return Promise.reject(
        new YtUtilsError('INVALID_INPUT', 'CommandRunner.run requires a non-empty argv')
      )
    }

    return new Promise((resolve, reject) => {
      const child = spawn(command, args, { shell: false })
      let stdout = ''
      let stderr = ''

      child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
        stdout += chunk
      })

      child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
        stderr += chunk
      })

      child.on('error', (error: NodeJS.ErrnoException) => {
        reject(
          error.code === 'ENOENT'
            ? new YtUtilsError('DEPENDENCY_MISSING', `${command} not found on PATH`, error)
            : new YtUtilsError('PROCESS_EXEC_ERROR', `Command failed: ${argv.join(' ')}`, error)
        )
      })

      child.on('close', (code) => {
        if (code !== 0) {
          reject(
            new YtUtilsError('PROCESS_EXEC_ERROR', `Command failed: ${argv.join(' ')}`, {
              exitCode: code,
              stdout,
              stderr,
            })
          )
          return
        }

        resolve({ stdout, stderr })
      })
    })
  },
}
