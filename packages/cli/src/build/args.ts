import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { resolveFilePath, validateBuildPaths } from './paths'

export interface BuildArgs {
  cwd: string
  config?: string | undefined
  input?: string | undefined
  output?: string | undefined
  watch: false | true | 'always'
  watchMode: 'native' | 'poll'
  pollInterval: number
  minify: boolean
  optimize: boolean
  map: false | true | string
  silent: boolean
  target: 'web' | 'weapp'
  unit?: 'rpx' | 'vw' | 'none' | undefined
  rootValue?: number | undefined
  viewportWidth?: number | undefined
  viewportHeight?: number | undefined
  rpxRatio?: number | undefined
  unitPrecision?: number | undefined
  minValue?: number | undefined
  unitMediaQuery?: boolean | undefined
  unitReplace?: boolean | undefined
  unitTransformVarFallbacks?: boolean | undefined
}

function value(argv: string[], index: number, flag: string) {
  const item = argv[index]
  const inline = item?.startsWith(`${flag}=`) ? item.slice(flag.length + 1) : undefined
  return inline ?? argv[index + 1]
}

function requiredValue(argv: string[], index: number, flag: string) {
  const next = value(argv, index, flag)
  if (next === undefined || next.startsWith('-')) {
    throw new Error(`Option "${flag}" requires a value.`)
  }
  return next
}

function positiveNumber(value: string, flag: string) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`Option "${flag}" must be a positive number.`)
  }
  return parsed
}

function nonNegativeNumber(value: string, flag: string) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error(`Option "${flag}" must be a non-negative number.`)
  }
  return parsed
}

function nonNegativeInteger(value: string, flag: string) {
  const parsed = nonNegativeNumber(value, flag)
  if (!Number.isInteger(parsed)) {
    throw new TypeError(`Option "${flag}" must be a non-negative integer.`)
  }
  return parsed
}

function booleanValue(value: string, flag: string) {
  if (value === 'true') {
    return true
  }
  if (value === 'false') {
    return false
  }
  throw new TypeError(`Option "${flag}" must be "true" or "false".`)
}

export function parseBuildArgs(argv: string[]): BuildArgs {
  let cwd = process.cwd()
  let config: string | undefined
  let input: string | undefined
  let output: string | undefined
  let watch: BuildArgs['watch'] = false
  let watchMode: BuildArgs['watchMode'] = 'native'
  let pollInterval = 250
  let minify = false
  let optimize = false
  let map: BuildArgs['map'] = false
  let silent = false
  let target: BuildArgs['target'] = 'web'
  let unit: BuildArgs['unit']
  let rootValue: number | undefined
  let viewportWidth: number | undefined
  let viewportHeight: number | undefined
  let rpxRatio: number | undefined
  let unitPrecision: number | undefined
  let minValue: number | undefined
  let unitMediaQuery: boolean | undefined
  let unitReplace: boolean | undefined
  let unitTransformVarFallbacks: boolean | undefined
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]!
    const consumesNext = !arg.includes('=')
    if (arg === '--cwd' || arg.startsWith('--cwd=')) {
      cwd = path.resolve(value(argv, index, '--cwd')!)
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--config' || arg.startsWith('--config=')) {
      config = requiredValue(argv, index, '--config')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '-i' || arg === '--input' || arg.startsWith('--input=')) {
      input = value(argv, index, arg === '-i' ? '-i' : '--input')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '-o' || arg === '--output' || arg.startsWith('--output=')) {
      output = value(argv, index, arg === '-o' ? '-o' : '--output')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '-w' || arg === '--watch') {
      watch = true
    }
    else if (arg.startsWith('--watch=')) {
      const next = value(argv, index, '--watch')
      if (next !== 'always') {
        throw new Error('Option "--watch" only accepts "always".')
      }
      watch = 'always'
    }
    else if (arg === '--poll') {
      watchMode = 'poll'
      pollInterval = 250
    }
    else if (arg.startsWith('--poll=')) {
      watchMode = 'poll'
      pollInterval = Number(value(argv, index, '--poll'))
      if (!Number.isFinite(pollInterval) || pollInterval <= 0) {
        throw new Error('Specified polling interval must be a positive number.')
      }
    }
    else if (arg === '-m' || arg === '--minify') {
      minify = true
    }
    else if (arg === '--optimize') {
      optimize = true
    }
    else if (arg === '--silent') {
      silent = true
    }
    else if (arg === '--map') {
      const next = argv[index + 1]
      if (next && !next.startsWith('-')) {
        if (next === '-') {
          throw new Error('Use --map without a value to inline the source map.')
        }
        map = next
        index++
      }
      else {
        map = true
      }
    }
    else if (arg.startsWith('--map=')) {
      const next = value(argv, index, '--map')
      if (next === '-') {
        throw new Error('Use --map without a value to inline the source map.')
      }
      map = next!
    }
    else if (arg === '--target' || arg.startsWith('--target=')) {
      const next = value(argv, index, '--target')
      if (next !== 'web' && next !== 'weapp') {
        throw new Error('Option "--target" must be "web" or "weapp".')
      }
      target = next
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--unit' || arg.startsWith('--unit=')) {
      const next = requiredValue(argv, index, '--unit')
      if (next !== 'rpx' && next !== 'vw' && next !== 'none') {
        throw new Error('Option "--unit" must be "rpx", "vw", or "none".')
      }
      unit = next
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--root-value' || arg.startsWith('--root-value=')) {
      rootValue = positiveNumber(requiredValue(argv, index, '--root-value'), '--root-value')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--viewport-width' || arg.startsWith('--viewport-width=')) {
      viewportWidth = positiveNumber(requiredValue(argv, index, '--viewport-width'), '--viewport-width')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--viewport-height' || arg.startsWith('--viewport-height=')) {
      viewportHeight = positiveNumber(requiredValue(argv, index, '--viewport-height'), '--viewport-height')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--rpx-ratio' || arg.startsWith('--rpx-ratio=')) {
      rpxRatio = positiveNumber(requiredValue(argv, index, '--rpx-ratio'), '--rpx-ratio')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--unit-precision' || arg.startsWith('--unit-precision=')) {
      unitPrecision = nonNegativeInteger(requiredValue(argv, index, '--unit-precision'), '--unit-precision')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--min-value' || arg.startsWith('--min-value=')) {
      minValue = nonNegativeNumber(requiredValue(argv, index, '--min-value'), '--min-value')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--unit-media-query' || arg.startsWith('--unit-media-query=')) {
      unitMediaQuery = booleanValue(requiredValue(argv, index, '--unit-media-query'), '--unit-media-query')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--unit-replace' || arg.startsWith('--unit-replace=')) {
      unitReplace = booleanValue(requiredValue(argv, index, '--unit-replace'), '--unit-replace')
      if (consumesNext) {
        index++
      }
    }
    else if (arg === '--unit-transform-var-fallbacks' || arg.startsWith('--unit-transform-var-fallbacks=')) {
      unitTransformVarFallbacks = booleanValue(requiredValue(argv, index, '--unit-transform-var-fallbacks'), '--unit-transform-var-fallbacks')
      if (consumesNext) {
        index++
      }
    }
    else {
      throw new Error(`Unknown option: ${arg}`)
    }
  }
  const resolvePath = (file: string | undefined) => file && file !== '-' ? resolveFilePath(file, cwd) : file
  config = resolvePath(config)
  input = resolvePath(input)
  output = resolvePath(output)
  if (typeof map === 'string') {
    map = path.resolve(cwd, map)
  }
  if (input && input !== '-' && !fs.existsSync(input)) {
    throw new Error(`Specified input file ${input} does not exist.`)
  }
  if (input && input !== '-' && input === output) {
    throw new Error('Specified input and output files are identical.')
  }
  if (target === 'weapp' && map) {
    throw new Error('Option "--map" is only supported when "--target web" is used.')
  }
  validateBuildPaths({ input, output, map })
  return {
    cwd,
    config,
    input,
    output,
    watch,
    watchMode,
    pollInterval,
    minify,
    optimize,
    map,
    silent,
    target,
    unit,
    rootValue,
    viewportWidth,
    viewportHeight,
    rpxRatio,
    unitPrecision,
    minValue,
    unitMediaQuery,
    unitReplace,
    unitTransformVarFallbacks,
  }
}
