import type { CreateCompilerOptions } from './compiler-options'
import type { CompilerTransformServices } from '@/compiler/transform-services'
import type { Compiler } from '@/core/compiler/types'
import type { InternalUserDefinedOptions } from '@/types'
import { createResolvedCompiler } from '@/core/compiler/compiler'
import { requireFrameworkEnvironment } from '@/framework-policies/environment-snapshot'
import { resolvePublicGenerationStyleOptions } from './generator-runtime'
import { createCompilerContext } from './index'
import { resolveStyleOptionsFromContext } from './style-options'

/** 从已独占的上下文投影核心需要的转换服务。 */
export function createCompilerTransformServices(context: InternalUserDefinedOptions): CompilerTransformServices {
  const styleOptions = resolveStyleOptionsFromContext(context)
  return {
    styleHandler: context.styleHandler,
    jsHandler: context.jsHandler,
    templateHandler: context.templateHandler,
    preserveWebkitProperties: context.cssOptions?.preserveWebkitProperties,
    skyline: styleOptions.cssOptions?.skyline,
    colorMixDynamicAlpha: context.cssOptions?.colorMixDynamicAlpha,
    authorCssPolicy: context.cssOptions?.authorCssPolicy,
    stylePlatform: styleOptions.cssOptions?.platform ?? styleOptions.platform,
  }
}

/** 公开兼容入口只负责配置解析与独立实例组装。 */
export function createCompiler(options: CreateCompilerOptions = {}): Compiler {
  const { compiler, ...userOptions } = options
  const context = createCompilerContext({ ...userOptions, __internalDeferMissingCssEntriesWarning: true } as typeof userOptions)
  const resolvedCompiler = createResolvedCompiler({ transforms: createCompilerTransformServices(context), compiler })
  const environment = requireFrameworkEnvironment(context)
  return {
    ...resolvedCompiler,
    generate(request) {
      return resolvedCompiler.generate({
        ...request,
        styleOptions: resolvePublicGenerationStyleOptions(request.styleOptions, environment),
      })
    },
  }
}
