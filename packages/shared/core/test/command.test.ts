import { describe, expect, it } from 'vitest'

import { runCommand } from '../src/index'

function runScript(script: string, ...args: string[]): string[] {
  return [process.execPath, '-e', script, ...args]
}

describe('runCommand', () => {
  it('passes shell metacharacters through as literal arguments', async () => {
    const argument = '$(touch pwned); echo `id`'

    expect(await runCommand(runScript('process.stdout.write(process.argv[1])', argument))).toBe(
      argument
    )
  })

  it('reports whole lines, including a last one without a newline', async () => {
    const lines: string[] = []
    const script = `process.stdout.write('on'); setTimeout(() => process.stdout.write('e\\ntwo'), 50)`

    await runCommand(runScript(script), { onLine: (line) => lines.push(line) })

    expect(lines).toEqual(['one', 'two'])
  })

  it('rejects with the error output when the command exits nonzero', async () => {
    const failure = runCommand(runScript(`console.error('no space left'); process.exit(3)`))

    await expect(failure).rejects.toMatchObject({ code: 'PROCESS_EXEC_ERROR' })
    await expect(failure).rejects.toThrow(/exited 3:\nno space left/u)
  })

  it('rejects with DEPENDENCY_MISSING when the command is not installed', async () => {
    await expect(runCommand(['ytutils-no-such-command'])).rejects.toMatchObject({
      code: 'DEPENDENCY_MISSING',
    })
  })

  it('stops the command when the signal aborts', async () => {
    const controller = new AbortController()
    const running = runCommand(runScript(`console.log('ready'); setInterval(() => {}, 1000)`), {
      signal: controller.signal,
      onLine: () => controller.abort(),
    })

    await expect(running).rejects.toThrow(/abort/iu)
  })
})
