import type { CommonCommandOptions } from './types'
import process from 'node:process'
import { logger } from '@weapp-tailwindcss/logger'
import semver from 'semver'
import { runTailwindCli } from './build'
import { WEAPP_TW_REQUIRED_NODE_VERSION_RANGE, WEAPP_TW_VERSION } from './constants'
import { formatOutputPath } from './context'
import {
  createDoctorReport,
  formatDoctorReport,
  hasDoctorFailure,
} from './doctor'
import {
  commandAction,
  readStringArrayOption,
  readStringOption,
  resolveCliCwd,
  toBoolean,
} from './helpers'
import { generateVscodeIntellisenseEntry } from './vscode-entry'

export { defineConfig } from './build/unit-options'
export type { WeappTailwindcssCliConfig } from './build/unit-options'

type CliOptions = CommonCommandOptions & Record<string, boolean | string | string[] | undefined>

function parseLegacyArgs(argv: string[]) {
  const options: CliOptions = {}
  const positional: string[] = []
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (arg === undefined) {
      continue
    }
    if (!arg.startsWith('--')) {
      positional.push(arg)
      continue
    }

    const [rawKey, inlineValue] = arg.slice(2).split('=', 2)
    if (!rawKey) {
      continue
    }
    const key = rawKey.replace(/-([a-z])/g, (_, char: string) => char.toUpperCase())
    const next = argv[index + 1]
    let value: boolean | string = true
    if (inlineValue !== undefined) {
      value = inlineValue
    }
    else if (next !== undefined && !next.startsWith('-')) {
      index++
      value = next
    }
    const current = options[key]
    if (current === undefined) {
      options[key] = value
    }
    else if (Array.isArray(current)) {
      current.push(String(value))
    }
    else {
      options[key] = [String(current), String(value)]
    }
  }
  return { command: positional[0], options }
}

function printHelp() {
  logger.log(`weapp-tailwindcss

Usage:
  weapp-tw [--input input.css] [--output output.css] [--watch] [options...]
  weapp-tw build [--input input.css] [--output output.css] [--watch] [options...]
  weapp-tw canonicalize [classes...]

Build options:
  -i, --input <file>       Input CSS file (use - for stdin)
  -o, --output <file>      Output CSS file (defaults to stdout)
  -w, --watch[=always]     Watch for changes and rebuild
      --poll[=ms]          Use polling instead of the native watcher (default 250ms)
  -m, --minify             Optimize and minify the output
      --optimize           Optimize without minifying
      --cwd <dir>          Set the working directory
      --config <file>      Load weapp-tailwindcss.config.* from a specific file
      --map[=<file>]       Generate a source map
      --silent             Suppress non-error build output
      --target <target>    CSS target: web (default) or weapp
      --unit <unit>        Convert CSS units to rpx, vw, or none
      --root-value <n>     Root font size used by unit conversion
      --viewport-width <n> Viewport width used by unit conversion
      --viewport-height <n> Viewport height used by unit conversion
      --rpx-ratio <n>      Number of rpx in one px
      --unit-precision <n> Decimal precision for converted units
      --min-value <n>      Minimum absolute value to convert
      --unit-media-query <bool> Convert units in media queries
      --unit-replace <bool> Replace converted declarations
      --unit-transform-var-fallbacks <bool> Convert var() fallbacks

Additional commands:
  canonicalize  Canonicalize Tailwind candidate lists
  vscode-entry  Generate a VS Code helper CSS for Tailwind IntelliSense
  doctor        Check project setup for weapp-tailwindcss
`)
}

async function runVscodeEntry(options: CliOptions) {
  const resolvedCwd = resolveCliCwd(options.cwd)
  const baseDir = resolvedCwd ?? process.cwd()
  const cssEntry = readStringOption('css', options['css'])
  if (!cssEntry) {
    throw new Error('Option "--css" is required.')
  }

  const result = await generateVscodeIntellisenseEntry({
    baseDir,
    cssEntry,
    output: readStringOption('output', options['output']),
    sources: readStringArrayOption('source', options['source']),
    force: toBoolean(options['force'], false),
  })
  logger.success(`VS Code helper generated -> ${formatOutputPath(result.outputPath, resolvedCwd)}`)
}

async function runDoctor(options: CliOptions) {
  const resolvedCwd = resolveCliCwd(options.cwd)
  const report = createDoctorReport({ cwd: resolvedCwd })
  logger.log(toBoolean(options['json'], false) ? JSON.stringify(report, null, 2) : formatDoctorReport(report))
  if (hasDoctorFailure(report, toBoolean(options['strict'], false))) {
    process.exitCode = 1
  }
}

export async function runCli(argv = process.argv.slice(2)) {
  if (!semver.satisfies(process.versions.node, WEAPP_TW_REQUIRED_NODE_VERSION_RANGE)) {
    logger.warn(
      `You are using Node.js ${process.versions.node}. For @weapp-tailwindcss/cli, Node.js version ${WEAPP_TW_REQUIRED_NODE_VERSION_RANGE} is required.`,
    )
  }

  const { command, options } = parseLegacyArgs(argv)

  await commandAction(async () => {
    switch (command) {
      case 'vscode-entry':
        await runVscodeEntry(options)
        return
      case 'doctor':
        await runDoctor(options)
        return
      case 'help':
        printHelp()
        return
      case 'version':
        process.stdout.write(`${WEAPP_TW_VERSION}\n`)
        return
    }

    if ((argv.includes('--help') || argv.includes('-h')) && command === undefined) {
      printHelp()
      return
    }
    if (argv.includes('--version') || argv.includes('-v')) {
      process.stdout.write(`${WEAPP_TW_VERSION}\n`)
      return
    }
    process.exitCode = await runTailwindCli(argv)
  })()

  return process.exitCode ?? 0
}
