import { hasTailwindApplyDirective, hasTailwindRootDirectives, hasTailwindSourceDirectives } from './directives'
import { hasTailwindGeneratedCss, hasTailwindGeneratedCssMarkers } from './markers'

/**
 * 只含普通 CSS `@layer` 的样式。它不是 Tailwind 生成源，不能借共享入口再编译整仓。
 */
export function isOrdinaryCssLayerSource(source: string) {
  return /(?:^|[^\w-])@layer\b/.test(source)
    && !hasTailwindApplyDirective(source)
    && !hasTailwindRootDirectives(source, { importFallback: true })
    && !hasTailwindSourceDirectives(source, { ignoreLayer: true, importFallback: true })
    && !hasTailwindGeneratedCss(source)
    && !hasTailwindGeneratedCssMarkers(source)
}
