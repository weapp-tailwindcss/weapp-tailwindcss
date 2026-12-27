import { readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

const websiteRoot = fileURLToPath(new URL('..', import.meta.url))
const require = createRequire(import.meta.url)
const rendererRequire = createRequire(require.resolve('@docusaurus/theme-mermaid'))
const diagrams = [
  path.join(websiteRoot, 'docs'),
  path.join(websiteRoot, 'i18n', 'en', 'docusaurus-plugin-content-docs', 'current'),
].flatMap(root => readdirSync(root, { recursive: true, encoding: 'utf8' })
  .filter(file => /\.mdx?$/.test(file))
  .flatMap((file) => {
    const source = readFileSync(path.join(root, file), 'utf8')
    return [...source.matchAll(/^```mermaid[^\r\n]*\r?\n([\s\S]*?)^```/gm)]
      .map((match, index) => ({ name: `${path.relative(websiteRoot, path.join(root, file))} #${index + 1}`, source: match[1] }))
  }))

let parse: (source: string) => Promise<unknown>
let closeWindow: (() => void) | undefined

beforeAll(async () => {
  const { JSDOM } = require('jsdom')
  const { window } = new JSDOM('<!DOCTYPE html><body></body>')
  closeWindow = () => window.close()
  vi.stubGlobal('window', window)
  vi.stubGlobal('document', window.document)
  // 使用网站渲染器实际安装的 Mermaid，避免另装解析器掩盖版本兼容问题。
  const { default: mermaid } = await import(/* @vite-ignore */ pathToFileURL(rendererRequire.resolve('mermaid')).href)
  mermaid.initialize({ startOnLoad: false })
  parse = source => mermaid.parse(source)
})

afterAll(() => {
  closeWindow?.()
  vi.unstubAllGlobals()
})

it('discovers Mermaid diagrams in both documentation locales', () => {
  expect(diagrams.some(item => item.name.startsWith(`docs${path.sep}`))).toBe(true)
  expect(diagrams.some(item => item.name.startsWith(`i18n${path.sep}`))).toBe(true)
})

it.each(diagrams)('$name parses with the installed website renderer', async ({ source }) => {
  await expect(parse(source)).resolves.toBeTruthy()
})
