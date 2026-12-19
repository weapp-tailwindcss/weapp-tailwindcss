const nativeHBuilderXVersionLineRE = /(?:^|\r?\n)HBuilderX? Version:[ \t]*5\.\d+(?:\.\d+)?(?:[-+][\w.-]+)?[ \t]*\r?$/m

export function hasNativeHBuilderXVersionLog(logs: string) {
  return nativeHBuilderXVersionLineRE.test(logs)
}
