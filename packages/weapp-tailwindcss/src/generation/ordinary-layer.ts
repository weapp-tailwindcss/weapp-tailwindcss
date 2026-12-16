import { hasTailwindApplyDirective, hasTailwindRootDirectives, hasTailwindSourceDirectives } from './directives'
import { hasTailwindGeneratedCss, hasTailwindGeneratedCssMarkers } from './markers'

/**
 * 确认真实的普通 CSS 图层，由原资产处理自身样式。
 * 已生成样式先用标记排除。HMR 输入经常带 `@layer`，不能为此再解析整份产物。
 */
export function isOrdinaryCssLayerSource(source: string) {
  if (
    !/(?:^|[^\w-])@layer\b/.test(source)
    || hasTailwindGeneratedCss(source)
    || hasTailwindGeneratedCssMarkers(source)
  ) {
    return false
  }
  if (
    hasTailwindApplyDirective(source)
    || hasTailwindRootDirectives(source, { importFallback: true })
  ) {
    return false
  }
  return hasTailwindSourceDirectives(source, { importFallback: true })
    && !hasTailwindSourceDirectives(source, { ignoreLayer: true, importFallback: true })
}
