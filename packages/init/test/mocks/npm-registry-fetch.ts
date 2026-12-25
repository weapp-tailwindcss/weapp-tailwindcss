const versions: Record<string, string[]> = {
  tailwindcss: ['4.2.4'],
  'weapp-tailwindcss': ['5.4.2'],
}

export async function json(packagePath: string) {
  const packageName = packagePath.replace(/^\//u, '')
  const packageVersions = versions[packageName] ?? []
  return {
    'dist-tags': {
      latest: packageVersions.at(-1),
    },
    versions: Object.fromEntries(packageVersions.map(version => [version, {}])),
  }
}
