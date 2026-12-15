import { afterEach, describe, expect, it } from 'vitest'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { resolveWebpackLoaderSourceCandidates } from '@/bundlers/webpack/loaders/weapp-tw-css-import-rewrite-loader'

const temporaryRoots: string[] = []

afterEach(async () => {
  await Promise.all(temporaryRoots.splice(0).map(root => fs.rm(root, { force: true, recursive: true })))
})

async function createFixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'weapp-tw-webpack-source-'))
  temporaryRoots.push(root)
  const sourceDir = path.join(root, 'src')
  const cssFile = path.join(sourceDir, 'app.css')
  await fs.mkdir(path.join(sourceDir, 'pages'), { recursive: true })
  await fs.writeFile(cssFile, '@import "tailwindcss";\n', 'utf8')
  await fs.writeFile(
    path.join(sourceDir, 'pages', 'index.tsx'),
    '<view className="flex h-8 text-slate-500">default source scan</view>',
    'utf8',
  )
  return { root, cssFile }
}

function createLoaderContext(root: string, cssFile: string) {
  return {
    _compiler: { options: { output: { path: path.join(root, 'dist') } } },
    addContextDependency() {},
    addDependency() {},
    resourcePath: cssFile,
  } as any
}

describe('webpack CSS loader source candidates', () => {
  it('uses default scanned candidates when the Tailwind CSS entry has no explicit sources', async () => {
    const { root, cssFile } = await createFixture()
    const result = await resolveWebpackLoaderSourceCandidates(
      '@import "tailwindcss";\n',
      createLoaderContext(root, cssFile),
      { tailwindcssImportRewrite: { compilerOptions: { tailwindcssBasedir: root } } } as any,
    )

    expect([...result?.candidates ?? []]).toEqual(expect.arrayContaining([
      'flex',
      'h-8',
      'text-slate-500',
    ]))
  })

  it('keeps an explicitly empty source set empty', async () => {
    const { root, cssFile } = await createFixture()
    const result = await resolveWebpackLoaderSourceCandidates(
      '@import "tailwindcss" source(none);\n',
      createLoaderContext(root, cssFile),
      { tailwindcssImportRewrite: { compilerOptions: { tailwindcssBasedir: root } } } as any,
    )

    expect(result).toBeUndefined()
  })
})
