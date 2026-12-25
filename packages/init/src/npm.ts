import type { Options } from 'npm-registry-fetch'
import { defu } from '@weapp-tailwindcss/shared'
import semver from 'semver'

export type FetchOptions = Options
/**
 * @example 'https://registry.npmjs.org'
 * @example 'https://registry.npmmirror.com'
 */
export function fetchPackage(packageName: string, options?: FetchOptions) {
  const opts = defu<FetchOptions, Partial<FetchOptions>[]>(options, {
    // 默认使用国内镜像地址
    registry: 'https://registry.npmmirror.com',
  })
  return import('npm-registry-fetch')
    .then(({ json }) => {
      return json(`/${packageName}`, opts)
    }) as Promise<{
    'dist-tags': {
      latest: string
    }
    'versions': Record<string, unknown>
  }>
}

export async function getLatestVersion(packageName: string, options?: FetchOptions) {
  const response = await fetchPackage(packageName, options)
  return response['dist-tags'].latest
}

export async function getLatestVersionInRange(packageName: string, versionRange: string, options?: FetchOptions) {
  if (!semver.validRange(versionRange)) {
    throw new Error(`Invalid version range for ${packageName}: ${versionRange}`)
  }
  const response = await fetchPackage(packageName, options)
  const versions = Object.keys(response.versions).filter(version => semver.valid(version) && !semver.prerelease(version))
  const version = semver.maxSatisfying(versions, versionRange)
  if (!version) {
    throw new Error(`No stable version of ${packageName} satisfies ${versionRange}`)
  }
  return version
}

// v5 生成模式只需要 Tailwind CSS 与 weapp-tailwindcss，避免叠加官方生成插件。
export const defaultDevDeps = {
  'tailwindcss': '4',
  'weapp-tailwindcss': '5',
}

export async function getDevDepsVersions(options?: FetchOptions) {
  return Object.fromEntries(await Promise.all(
    Object.entries(defaultDevDeps).map(
      async (x) => {
        return [x[0], `^${await getLatestVersionInRange(...x, options)}`]
      },
    ),
  )) as typeof defaultDevDeps
}
