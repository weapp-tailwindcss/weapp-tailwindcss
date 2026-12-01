import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { expect, it } from 'vitest'
import { repo } from './catalog.mjs'

const projects = [
  'issue-951-taro-vite-react-tailwindcss-v4',
  'subpackage-taro-webpack-react-tailwindcss-v4',
  'taro-vite-react-tailwindcss-v4',
  'taro-vite-vue3-tailwindcss-v4',
  'taro-webpack-react-tailwindcss-v4',
  'taro-webpack-vue3-tailwindcss-v4',
]

it.each(projects)('%s resolves and awaits the project React Native CLI', async (project) => {
  const projectPackage = path.join(repo, 'demo', project, 'package.json')
  const projectRequire = createRequire(projectPackage)
  const runnerManifest = projectRequire.resolve('@tarojs/rn-runner/package.json')
  const runnerSource = await readFile(path.join(path.dirname(runnerManifest), 'dist/index.js'), 'utf8')

  expect(runnerSource).toContain('createRequire)((0, node_path_1.join)(process.cwd(), \'package.json\')).resolve(\'react-native/cli.js\')')
  expect(runnerSource).not.toContain('npxCmd')
  expect(runnerSource).toContain('child.once(\'error\', finish)')
  expect(runnerSource).toContain('child.once(\'close\'')
  expect(runnerSource).toContain('React Native bundle exited with code')
  expect(runnerSource).toContain('let finished = false')
  expect(runnerSource).toContain('onFinish(e)')
})
