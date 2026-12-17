import type { WebpackCssImportRewriteRuntimeOptions } from '../../loaders/runtime-registry'

/** 同一个 compiler 的来源登记会刷新共享运行时。登记与生成互斥，同一配置下的生成可以并行。 */
export function createWebpackCssSourceCoordinator(
  register: NonNullable<WebpackCssImportRewriteRuntimeOptions['registerCssSource']>,
) {
  let registered = Promise.resolve()
  let idle = registered

  function registerCssSource(source: Parameters<typeof register>[0]) {
    const task = idle.then(() => register(source))
    // 调用方收到原始异常，后续模块仍能继续登记。
    registered = task.then(() => {}, () => {})
    idle = registered
    return task
  }

  function runCssGeneration<T>(generate: () => Promise<T>) {
    const task = registered.then(generate)
    idle = Promise.all([idle, task.then(() => {}, () => {})]).then(() => {})
    return task
  }

  return { registerCssSource, runCssGeneration }
}
