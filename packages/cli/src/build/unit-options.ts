import type { WeappTailwindcssGeneratorOptions } from 'weapp-tailwindcss/generator'
import type { BuildArgs } from './args'
import { loadConfig } from 'tailwindcss-config'
import { unitConversionComposeRules, unitConversionPresets } from 'weapp-tailwindcss'

export type CliUnit = 'rpx' | 'vw'

export interface WeappTailwindcssCliConfig {
  unit?: CliUnit | false | undefined
  rootValue?: number | undefined
  viewportWidth?: number | undefined
  viewportHeight?: number | undefined
  rpxRatio?: number | undefined
  unitPrecision?: number | undefined
  minValue?: number | undefined
  mediaQuery?: boolean | undefined
  replace?: boolean | undefined
  transformVarFallbacks?: boolean | undefined
}

export function defineConfig<T extends WeappTailwindcssCliConfig>(config: T): T {
  return config
}

type ConfigKey = keyof WeappTailwindcssCliConfig

const configKeys: readonly ConfigKey[] = [
  'unit',
  'rootValue',
  'viewportWidth',
  'viewportHeight',
  'rpxRatio',
  'unitPrecision',
  'minValue',
  'mediaQuery',
  'replace',
  'transformVarFallbacks',
]

const configKeySet = new Set<string>(configKeys)

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function configError(filepath: string, message: string): Error {
  return new Error(`Invalid unit configuration in ${filepath}: ${message}`)
}

function validatePositiveNumber(value: unknown, key: ConfigKey, filepath: string) {
  if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)) {
    throw configError(filepath, `"${key}" must be a positive number.`)
  }
}

function validateNonNegativeNumber(value: unknown, key: ConfigKey, filepath: string) {
  if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value) || value < 0)) {
    throw configError(filepath, `"${key}" must be a non-negative number.`)
  }
}

function validateConfig(value: unknown, filepath: string): WeappTailwindcssCliConfig {
  if (!isRecord(value)) {
    throw configError(filepath, 'the default export must be an object.')
  }
  for (const key of Object.keys(value)) {
    if (!configKeySet.has(key)) {
      throw configError(filepath, `unknown option "${key}".`)
    }
  }
  if (value.unit !== undefined && value.unit !== false && value.unit !== 'rpx' && value.unit !== 'vw') {
    throw configError(filepath, '"unit" must be "rpx", "vw", or false.')
  }
  for (const key of ['rootValue', 'viewportWidth', 'viewportHeight', 'rpxRatio'] as const) {
    validatePositiveNumber(value[key], key, filepath)
  }
  validateNonNegativeNumber(value.unitPrecision, 'unitPrecision', filepath)
  if (value.unitPrecision !== undefined && !Number.isInteger(value.unitPrecision)) {
    throw configError(filepath, '"unitPrecision" must be a non-negative integer.')
  }
  validateNonNegativeNumber(value.minValue, 'minValue', filepath)
  for (const key of ['mediaQuery', 'replace', 'transformVarFallbacks'] as const) {
    if (value[key] !== undefined && typeof value[key] !== 'boolean') {
      throw configError(filepath, `"${key}" must be a boolean.`)
    }
  }
  return value as WeappTailwindcssCliConfig
}

export async function loadCliConfig(options: Pick<BuildArgs, 'cwd' | 'config'>) {
  const loaded = await loadConfig({
    cwd: options.cwd,
    config: options.config,
    moduleName: 'weapp-tailwindcss',
  })
  if (!loaded) {
    return { config: undefined, filepath: undefined }
  }
  const loadedConfig = isRecord(loaded.config) && Object.hasOwn(loaded.config, 'default')
    ? loaded.config.default
    : loaded.config
  return {
    config: validateConfig(loadedConfig, loaded.filepath),
    filepath: loaded.filepath,
  }
}

function effectiveValue<T>(cliValue: T | undefined, configValue: T | undefined, fallback: T): T {
  return cliValue ?? configValue ?? fallback
}

function hasUnitTuning(options: BuildArgs, config: WeappTailwindcssCliConfig) {
  return options.rootValue !== undefined
    || options.viewportWidth !== undefined
    || options.viewportHeight !== undefined
    || options.rpxRatio !== undefined
    || options.unitPrecision !== undefined
    || options.minValue !== undefined
    || options.unitMediaQuery !== undefined
    || options.unitReplace !== undefined
    || options.unitTransformVarFallbacks !== undefined
    || config.rootValue !== undefined
    || config.viewportWidth !== undefined
    || config.viewportHeight !== undefined
    || config.rpxRatio !== undefined
    || config.unitPrecision !== undefined
    || config.minValue !== undefined
    || config.mediaQuery !== undefined
    || config.replace !== undefined
    || config.transformVarFallbacks !== undefined
}

export function resolveUnitStyleOptions(
  options: BuildArgs,
  config: WeappTailwindcssCliConfig,
): NonNullable<WeappTailwindcssGeneratorOptions['styleOptions']> | undefined {
  const configuredUnit = config.unit ?? false
  const unit = options.unit === 'none' ? false : options.unit ?? configuredUnit
  if (!unit) {
    if (options.unit !== 'none' && hasUnitTuning(options, config)) {
      throw new Error('Unit conversion options require "--unit rpx|vw" or a unit in weapp-tailwindcss.config.*.')
    }
    return undefined
  }

  const rootValue = effectiveValue(options.rootValue, config.rootValue, 16)
  const viewportWidth = effectiveValue(options.viewportWidth, config.viewportWidth, 375)
  const viewportHeight = effectiveValue(options.viewportHeight, config.viewportHeight, 667)
  const rpxRatio = effectiveValue(options.rpxRatio, config.rpxRatio, 2)
  const unitPrecision = effectiveValue(options.unitPrecision, config.unitPrecision, 5)
  const minValue = effectiveValue(options.minValue, config.minValue, 0)
  const mediaQuery = effectiveValue(options.unitMediaQuery, config.mediaQuery, true)
  const replace = effectiveValue(options.unitReplace, config.replace, true)
  const transformVarFallbacks = effectiveValue(options.unitTransformVarFallbacks, config.transformVarFallbacks, true)
  const rules = unit === 'rpx'
    ? unitConversionPresets.rpxPresetGroup({ ratio: rpxRatio, rootValue, viewportWidth, viewportHeight, minValue })
    : unitConversionPresets.viewportPresetGroup({
        ratio: 1 / rpxRatio,
        rootValue,
        viewportWidth,
        viewportHeight,
        viewportUnit: 'vw',
        minValue,
      })

  return {
    cssOptions: {
      unitConversion: {
        rules: unitConversionComposeRules(...rules),
        unitPrecision,
        minValue,
        mediaQuery,
        replace,
        transformVarFallbacks,
      },
    },
  }
}
