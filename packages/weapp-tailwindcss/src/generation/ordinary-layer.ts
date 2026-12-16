import { hasTailwindApplyDirective, hasTailwindRootDirectives, hasTailwindSourceDirectives } from './directives'
import { hasTailwindGeneratedCss, hasTailwindGeneratedCssMarkers } from './markers'

/**
 * 确认真实的普通 CSS 图层，由原资产处理自身样式。
 */
export function isOrdinaryCssLayerSource(source: string) {
  return /(?:^|[^\w-])@layer\b/.test(source)
    && hasTailwindSourceDirectives(source, { importFallback: true })
    && !hasTailwindApplyDirective(source)
    && !hasTailwindRootDirectives(source, { importFallback: true })
    && !hasTailwindSourceDirectives(source, { ignoreLayer: true, importFallback: true })
    && !hasTailwindGeneratedCss(source)
    && !hasTailwindGeneratedCssMarkers(source)
}
