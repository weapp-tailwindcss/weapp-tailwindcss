import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'pathe'
import { hasScreenshotContentChanged, parseHexColorFromClass, shouldRestoreAndroidRuntime } from './hbuilderx-local/android-runtime'
import { rewriteAppMarker } from './hbuilderx-local/app-marker'
import { uniAppXAppCases } from './hbuilderx-local/cases'
import { createIssue1325IosCase } from './hbuilderx-local/issue-1325'
import { stripAllowedLogEntries } from './hbuilderx-local/native-log'
import { appendHmrSourceMutation, createHmrOutputSnapshot, createHmrSourceRestore, haveHmrOutputsChanged } from './hbuilderx-local/source-mutations'
import { collectMiniProgramStyleFiles } from './hbuilderx-local/styles'

describe('HBuilderX local helpers', () => {
  it('waits for Android HMR screenshots to differ from the previous frame', () => {
    expect(hasScreenshotContentChanged(Uint8Array.from([1, 2, 3]))).toBe(true)
    expect(hasScreenshotContentChanged(Uint8Array.from([1, 2, 3]), Uint8Array.from([1, 2, 3]))).toBe(false)
    expect(hasScreenshotContentChanged(Uint8Array.from([1, 2, 4]), Uint8Array.from([1, 2, 3]))).toBe(true)
    expect(hasScreenshotContentChanged(Uint8Array.from([1, 2]), Uint8Array.from([1, 2, 3]))).toBe(true)
  })

  it('parses arbitrary Tailwind background colors for Android screenshot evidence', () => {
    expect(parseHexColorFromClass('flex bg-[#102938] text-white')).toEqual({
      blue: 56,
      green: 41,
      red: 16,
    })
    expect(parseHexColorFromClass('bg-red-500')).toBeUndefined()
  })

  it('only restores a live UniApp runtime hidden by the HBuilderX debug shell', () => {
    const debugShell = '<node resource-id="io.dcloud.uniappx:id/pull_msg" text="Connect to HBuilderX successfully" />'

    expect(shouldRestoreAndroidRuntime(debugShell, '1234')).toBe(true)
    expect(shouldRestoreAndroidRuntime(debugShell, '1234 5678')).toBe(true)
    expect(shouldRestoreAndroidRuntime(debugShell, '')).toBe(false)
    expect(shouldRestoreAndroidRuntime(debugShell, 'adb: process not found')).toBe(false)
    expect(shouldRestoreAndroidRuntime('<node text="issue-1021-runtime" />', '1234')).toBe(false)
  })

  it('strips only explicitly allowed native diagnostics before negative log checks', () => {
    const allowed = /Selector `\.z-paging-probe:is\(\.is-ready, \.is-loading\)` is not supported\. uvue only support classname selector/i
    const diagnostic = 'Selector `.z-paging-probe:is(.is-ready, .is-loading)` is not supported. uvue only support classname selector'
    const unexpected = 'Selector `.unknown:is(.ready, .loading)` is not supported. uvue only support classname selector'
    const source = [diagnostic, unexpected, diagnostic].join('\n')
    const filtered = stripAllowedLogEntries(source, [allowed])

    expect(filtered).toContain(unexpected)
    expect(filtered).not.toContain('z-paging-probe')
  })

  it('restores files after appending HBuilderX HMR source mutations', async () => {
    const root = await fs.mkdtemp(path.resolve(os.tmpdir(), 'hbuilderx-source-mutation-'))
    const file = path.resolve(root, 'theme.css')
    try {
      await fs.writeFile(file, '@import "tailwindcss";\n')
      const restore = await createHmrSourceRestore([file, file])

      await appendHmrSourceMutation(root, {
        append: '@theme { --color-issue-1021: #123456; }',
        file: 'theme.css',
      })

      expect(await fs.readFile(file, 'utf8')).toBe('@import "tailwindcss";\n@theme { --color-issue-1021: #123456; }\n')
      await restore()
      expect(await fs.readFile(file, 'utf8')).toBe('@import "tailwindcss";\n')

      await appendHmrSourceMutation(root, {
        file: 'theme.css',
        replace: {
          from: '@import "tailwindcss";',
          to: '@import "./main.css";',
        },
      })
      expect(await fs.readFile(file, 'utf8')).toBe('@import "./main.css";\n')

      await appendHmrSourceMutation(root, {
        file: 'theme.css',
        replace: {
          from: '@import "tailwindcss";',
          to: '@import "./main.css";',
        },
      })
      expect(await fs.readFile(file, 'utf8')).toBe('@import "./main.css";\n')
    }
    finally {
      await fs.rm(root, { force: true, recursive: true })
    }
  })

  it('detects when every HBuilderX transformed output has refreshed', async () => {
    const root = await fs.mkdtemp(path.resolve(os.tmpdir(), 'hbuilderx-output-refresh-'))
    const files = [path.resolve(root, 'app.ts'), path.resolve(root, 'page.ts')]
    try {
      await Promise.all(files.map(file => fs.writeFile(file, 'initial')))
      const snapshot = await createHmrOutputSnapshot(files)
      const refreshedTime = new Date(Date.now() + 2000)

      expect(await haveHmrOutputsChanged(snapshot)).toBe(false)
      await fs.utimes(files[0]!, refreshedTime, refreshedTime)
      expect(await haveHmrOutputsChanged(snapshot)).toBe(false)
      await fs.utimes(files[1]!, refreshedTime, refreshedTime)
      expect(await haveHmrOutputsChanged(snapshot)).toBe(true)
    }
    finally {
      await fs.rm(root, { force: true, recursive: true })
    }
  })

  it('Vapor 作者样式的连续变更与本轮 marker 在同一子组件保存中交付', async () => {
    const item = createIssue1325IosCase([])
    expect(item.updateMode).toBe('native-reload')
    expect(item.hmrSteps!.map(step => step.name)).toEqual(['add-author-style', 'replace-author-style', 'delete-author-style', 'restore-author-style'])
    expect(item.runtimeNodes).toEqual(['page', 'none', 'plain', 'scoped', 'multiple', 'native'].map(name => ({ id: `issue-1325-${name}`, width: 120, height: 32 })))
    const root = await fs.mkdtemp(path.resolve(os.tmpdir(), 'vapor-author-style-'))
    const file = path.resolve(root, item.sourceFile)
    try {
      await fs.mkdir(path.dirname(file), { recursive: true })
      await fs.writeFile(file, await fs.readFile(path.resolve(item.projectDir, item.sourceFile), 'utf8'))
      const saves: string[] = []
      for (const [index, step] of item.hmrSteps!.entries()) {
        expect(step.sourceMutation!.file).toBe(item.sourceFile)
        await appendHmrSourceMutation(root, step.sourceMutation!, async (target, source) => {
          const next = rewriteAppMarker(source, [item.markerAnchor], {
            className: step.markerClass,
            text: step.markerText,
            structureToken: `save-${index}`,
          })
          saves.push(next)
          await fs.writeFile(target, next)
        })
        const saved = await fs.readFile(file, 'utf8')
        expect(saved).toContain(`data-wt-runtime-token="save-${index}"`)
        expect(saved.match(/id="native-hmr-probe"/g)).toHaveLength(1)
        expect(saved.match(/<style>/g)?.length ?? 0).toBe(index === 2 ? 0 : 1)
      }
      expect(saves).toHaveLength(4)
      expect(saves[1]).toContain('#334155')
      expect(saves[2]).not.toContain('#334155')
      expect(saves[3]).toContain('#111827')
    }
    finally {
      await fs.rm(root, { force: true, recursive: true })
    }
  })

  it('按 HBuilderX 5.34 iOS VDOM 的原生热重载生命周期验收', () => {
    const item = uniAppXAppCases.find(item => item.name === 'uni-app-x-vdom-tailwindcss-v4 ios')
    expect(item?.updateMode).toBe('native-reload')
  })

  it('collects platform style files recursively without assuming output filenames', async () => {
    const root = await fs.mkdtemp(path.resolve(os.tmpdir(), 'hbuilderx-styles-'))
    try {
      await fs.mkdir(path.resolve(root, 'sub-normal/pages'), { recursive: true })
      await fs.mkdir(path.resolve(root, 'sub-independent/pages'), { recursive: true })
      await Promise.all([
        fs.writeFile(path.resolve(root, 'app.css'), '.app {}'),
        fs.writeFile(path.resolve(root, 'sub-normal/pages/index.css'), '.normal {}'),
        fs.writeFile(path.resolve(root, 'sub-independent/pages/index.css'), '.independent {}'),
        fs.writeFile(path.resolve(root, 'sub-normal/pages/index.js'), 'export {}'),
      ])

      const files = await collectMiniProgramStyleFiles(root, ['.css'])
      expect(files.map(file => path.relative(root, file))).toEqual([
        'app.css',
        'sub-independent/pages/index.css',
        'sub-normal/pages/index.css',
      ])
    }
    finally {
      await fs.rm(root, { force: true, recursive: true })
    }
  })
})
