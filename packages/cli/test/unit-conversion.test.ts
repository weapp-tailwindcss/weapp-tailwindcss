import { afterEach, describe, expect, test } from 'vitest'
import { createCliFixture, retryAssertion, runCli, runCliFailure, spawnCli } from './parity-harness'

const fixtures: Array<{ cleanup: () => Promise<void> }> = []

afterEach(async () => {
  await Promise.all(fixtures.splice(0).map(fixture => fixture.cleanup()))
})

async function fixture(files: Record<string, string>) {
  const result = await createCliFixture(files)
  fixtures.push(result)
  return result
}

const inputCss = '@import "tailwindcss" source(none);\n@source inline("p-4 text-base md:p-4 w-[10px] w-[10rpx]");\n'

describe('CLI unit conversion', () => {
  test('keeps rem output when no unit is selected', async () => {
    const project = await fixture({ 'input.css': inputCss })
    await runCli(project.root, ['-i', 'input.css', '-o', 'out.css', '--silent'])
    const css = await project.read('out.css')
    expect(css).toContain('--spacing: 0.25rem')
    expect(css).toContain('--text-base: 1rem')
    expect(css).toContain('width: 10px')
  })

  test('converts both web and weapp targets to the requested rpx unit', async () => {
    const project = await fixture({ 'input.css': inputCss })
    await runCli(project.root, ['-i', 'input.css', '-o', 'web.css', '--unit', 'rpx', '--silent'])
    await runCli(project.root, ['-i', 'input.css', '-o', 'weapp.css', '--unit', 'rpx', '--target', 'weapp', '--silent'])
    for (const file of ['web.css', 'weapp.css']) {
      const css = await project.read(file)
      expect(css).toContain('--spacing: 8rpx')
      expect(css).toContain('--text-base: 32rpx')
      expect(css).toContain('width: 20rpx')
      expect(css).toMatch(file === 'web.css' ? /@media \(width >= 1536rpx\)/ : /@media \(min-width: 1536rpx\)/)
      expect(css).not.toContain('--spacing: 0.25rem')
    }
  })

  test('uses the default vw ratio and allows CLI overrides', async () => {
    const project = await fixture({ 'input.css': inputCss })
    await runCli(project.root, ['-i', 'input.css', '-o', 'default.css', '--unit', 'vw', '--silent'])
    await runCli(project.root, [
      '-i',
      'input.css',
      '-o',
      'custom.css',
      '--unit',
      'vw',
      '--viewport-width',
      '320',
      '--root-value',
      '20',
      '--silent',
    ])
    expect(await project.read('default.css')).toContain('--spacing: 1.06667vw')
    expect(await project.read('custom.css')).toContain('--spacing: 1.5625vw')
    expect(await project.read('default.css')).toContain('width: 1.33333vw')
  })

  test('loads a TypeScript config and gives CLI values precedence', async () => {
    const project = await fixture({
      'input.css': inputCss,
      'weapp-tailwindcss.config.ts': 'export default { unit: "rpx", rpxRatio: 1 }\n',
    })
    await runCli(project.root, ['-i', 'input.css', '-o', 'config.css', '--silent'])
    await runCli(project.root, ['-i', 'input.css', '-o', 'override.css', '--unit', 'vw', '--viewport-width', '320', '--silent'])
    expect(await project.read('config.css')).toContain('--spacing: 4rpx')
    expect(await project.read('override.css')).toContain('--spacing: 1.25vw')
  })

  test('allows --config and --unit none to disable configured conversion', async () => {
    const project = await fixture({
      'input.css': inputCss,
      'configs/units.ts': 'export default { unit: "rpx" }\n',
    })
    await runCli(project.root, ['--cwd', project.root, '-i', 'input.css', '-o', 'out.css', '--config', 'configs/units.ts', '--unit', 'none', '--silent'])
    expect(await project.read('out.css')).toContain('--spacing: 0.25rem')
  })

  test('rebuilds after the unit config changes in watch mode', async () => {
    const project = await fixture({
      'input.css': inputCss,
      'weapp-tailwindcss.config.ts': 'export default { unit: "rpx", rpxRatio: 2 }\n',
    })
    const child = spawnCli(project.root, ['-i', 'input.css', '-o', 'out.css', '--watch', '--poll=50', '--silent'])
    try {
      await retryAssertion(async () => expect(await project.read('out.css')).toContain('--spacing: 8rpx'))
      await project.write('weapp-tailwindcss.config.ts', 'export default { unit: "rpx", rpxRatio: 1 }\n')
      await retryAssertion(async () => expect(await project.read('out.css')).toContain('--spacing: 4rpx'))
    }
    finally {
      const exited = new Promise<void>(resolve => child.once('exit', () => resolve()))
      child.kill('SIGTERM')
      await exited
    }
  })

  test.each([
    [['--unit', 'pixels'], 'must be "rpx", "vw", or "none"'],
    [['--unit', 'rpx', '--root-value', '0'], 'must be a positive number'],
    [['--unit', 'rpx', '--unit-precision', '1.5'], 'must be a non-negative integer'],
    [['--root-value', '16'], 'require "--unit rpx|vw"'],
  ] as const)('rejects invalid unit options: %j', async (args, message) => {
    const project = await fixture({ 'input.css': inputCss })
    const error = await runCliFailure(project.root, [...args, '--silent'])
    expect(error.stderr).toContain(message)
  })
})
