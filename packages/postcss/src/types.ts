// 核心类型定义，描述样式处理流程所需的选项与工具类型
import type { PostCssCalcOptions } from '@weapp-tailwindcss/postcss-calc'
import type { Result as PostcssResult, Root } from 'postcss'
import type pxtrans from 'postcss-pxtrans'
import type { UserDefinedOptions as Rem2rpxOptions } from 'postcss-rem-to-responsive-pixel' with { 'resolution-mode': 'import' }
import type { GlobalUnitTransform, UserDefinedOptions as UnitConverterOptions, UnitMap } from 'postcss-rule-unit-converter' with { 'resolution-mode': 'import' }
import type { WeappAutoprefixerOptions } from './autoprefixer'
import type { PostcssAppType } from './branches'
import type { StyleProcessingPipeline } from './pipeline'
import type { IContext as PostcssContext } from './plugins/ctx'
import type { LoadedPostcssOptions } from './postcss-plugin-options'
import type { InjectPreflight } from './preflight'
import type { PresetEnvOptions } from './preset-env-options'

export type { LoadedPostcssOptions } from './postcss-plugin-options'

export interface IPropValue {
  prop: string
  value: string
}

export type Px2rpxOptions = NonNullable<Parameters<typeof pxtrans>[0]>

export type UniAppXCssTarget = 'uvue'

export type UniAppXUnsupportedMode = 'error' | 'warn' | 'silent'

export type CssPreflightOptions
  = | {
    [key: string]: string | number | boolean
  }
  | false

export type RequiredStyleHandlerOptions = {
  /**
   * @description 默认为 true，此时会对样式主文件，进行猜测
   */
  isMainChunk?: boolean | undefined
  cssPreflight?: CssPreflightOptions | undefined
  cssInjectPreflight?: InjectPreflight | undefined
  escapeMap?: Record<string, string> | undefined
} & Pick<
  UserDefinedPostcssOptions,
  | 'cssPreflightRange'
  | 'cssChildCombinatorReplaceValue'
  | 'injectAdditionalCssVarScope'
  | 'cssSelectorReplacement'
  | 'rem2rpx'
  | 'px2rpx'
  | 'unitsToPx'
  | 'unitConversion'
>

export interface InternalCssSelectorReplacerOptions {
  escapeMap?: Record<string, string> | undefined
}

interface CssCalcOptions extends PostCssCalcOptions {
  includeCustomProperties?: (string | RegExp)[]
}

export interface UnitsToPxOptions extends Pick<
  UnitConverterOptions,
  | 'disabled'
  | 'exclude'
  | 'mediaQuery'
  | 'propList'
  | 'replace'
  | 'selectorBlackList'
  | 'unitPrecision'
> {
  minValue?: number
  to?: string
  unitMap?: UnitMap
  transform?: GlobalUnitTransform | false
}

export type UnitConversionConfig = UnitConverterOptions

export type UnitConversionPlatformMap = Record<string, UnitConversionConfig | false | undefined>

export interface PlatformUnitConversionOptions {
  /**
   * 未匹配到具体平台时使用的兜底转换规则。
   */
  default?: UnitConversionConfig | false | undefined
  /**
   * 按平台名称配置转换规则，平台键会做小写归一化并兼容常见别名。
   */
  platforms: UnitConversionPlatformMap
}

export type UnitConversionOptions = UnitConversionConfig | PlatformUnitConversionOptions | false

export interface CssSelectorReplacement {
  root?: string | string[] | false | undefined
  universal?: string | string[] | false | undefined
}

export interface CssAtRules {
  property?: boolean | undefined
  // A 新增 wxss 支持 @supports 反馈详情
  // https://developers.weixin.qq.com/miniprogram/dev/devtools/uplog.html#2018.11.14
  supports?: boolean | undefined
  media?: boolean | undefined
}

/**
 * Web 兼容预设。
 *
 * `legacy-web` 面向 Web Compact 输出，兼容基线为 Chrome/91.0.4472.114 与
 * AppleWebKit/537.36。纯数字 typed division 会在输出前静态计算；动态计算仍由浏览器处理。
 * `off` 表示关闭降级，并保留 Tailwind CSS 官方 Web 输出。
 */
export type WebCssCompatPreset = 'off' | 'legacy-web'

export type CssCompatAction = 'preserve' | 'lower' | 'warn' | 'error' | 'remove'

export type WebCssCompatFeature
  = | 'theme'
    | 'layers'
    | 'property'
    | 'nesting'
    | 'selectors'
    | 'typedDivision'
    | 'calc'
    | 'variables'
    | 'units'
    | 'oklch'
    | 'colorFunctions'
    | 'supports'
    | 'atRule'

export interface WebCssCompatTargetSnapshot {
  source: 'explicit' | 'vite-css-target' | 'vite-build-target' | 'browserslist'
  targets: readonly string[]
}

/** 自定义宿主可覆盖内建浏览器支持表；单位和 at-rule 可逐项声明。 */
export type WebCssCompatCapabilities = Partial<Record<Exclude<WebCssCompatFeature, 'atRule' | 'units'>, boolean>> & {
  atRule?: boolean | undefined
  atRules?: Readonly<Record<string, boolean>> | undefined
  units?: boolean | Readonly<Record<string, boolean>> | undefined
}

export interface WebCssCompatDiagnostic {
  code: string
  severity: 'warning' | 'error'
  feature: WebCssCompatFeature
  action: CssCompatAction
  target: string
  file?: string | undefined
  line?: number | undefined
  column?: number | undefined
  message: string
  suggestion?: string | undefined
}

export class WebCssCompatError extends Error {
  readonly diagnostics: readonly WebCssCompatDiagnostic[]

  constructor(diagnostics: readonly WebCssCompatDiagnostic[]) {
    super(diagnostics.map(item => `[${item.code}] ${item.message}`).join('\n'))
    this.name = 'WebCssCompatError'
    this.diagnostics = [...diagnostics]
  }
}

export interface WebCompatPolicy {
  targets?: string | readonly string[] | Readonly<Record<string, string>> | undefined
  capabilities?: WebCssCompatCapabilities | undefined
  theme?: CssCompatAction | undefined
  layers?: {
    action?: CssCompatAction | undefined
    mode?: 'preserve' | 'ordered' | undefined
    onConflict?: 'warning' | 'error' | undefined
  } | undefined
  selectors?: {
    action?: CssCompatAction | undefined
    specificityGuard?: 'where' | 'legacy' | 'none' | undefined
  } | undefined
  values?: {
    typedDivision?: CssCompatAction | undefined
    calc?: CssCompatAction | undefined
    variables?: CssCompatAction | undefined
    units?: CssCompatAction | undefined
    oklch?: CssCompatAction | undefined
    colorFunctions?: CssCompatAction | undefined
  } | undefined
  nesting?: CssCompatAction | undefined
  property?: CssCompatAction | undefined
  atRules?: Readonly<Record<string, CssCompatAction>> | undefined
  diagnostics?: 'silent' | 'warning' | 'error' | undefined
}

/**
 * Web 兼容降级的功能开关。
 */
export interface WebCssCompatFeatures {
  /**
   * 降级 Tailwind CSS v4 `@theme` 变量规则。
   */
  theme?: boolean | undefined
  /**
   * 移除或展平 `@layer`，避免旧 WebView 对层叠层支持不足。
   */
  layer?: boolean | undefined
  /**
   * 按完整注册签名补齐 Tailwind 默认值兼容声明，前缀不作为注册来源依据。
   * 全部注册及其描述符保持原文，避免丢失语法校验、初值与继承语义；目标端仍需自行支持注册属性。
   */
  property?: boolean | undefined
  /**
   * 展开 CSS nesting 语法。
   */
  nesting?: boolean | undefined
  /**
   * 为 `oklch()` 颜色补充兼容声明。
   */
  oklch?: boolean | undefined
  /**
   * 为现代颜色函数补充兼容声明。
   */
  colorFunctions?: boolean | undefined
  /**
   * 处理 Tailwind CSS v4 生成的 `@supports` 包裹。
   */
  supports?: boolean | undefined
}

export interface WebCssCompatOptions {
  /**
   * 兼容预设。`legacy-web` 面向 Chrome 91 / AppleWebKit 537.36 WebView 基线，并静态计算纯数字 typed division；`off` 表示关闭降级。
   */
  preset?: WebCssCompatPreset | undefined
  /**
   * 按功能覆盖预设中的降级开关。
   */
  features?: WebCssCompatFeatures | undefined
  /** 按浏览器目标与 CSS 能力独立配置兼容动作。 */
  policy?: WebCompatPolicy | undefined
}

export type WebCssCompatUserOptions = boolean | WebCssCompatOptions

export interface CssOptions {
  /**
   * 作者 CSS 的兼容清理策略。默认 `preserve`，保留作者声明并继续执行平台必需转换；
   * `compat` 对作者 CSS 使用生成 CSS 的严格清理规则。
   */
  authorCssPolicy?: 'preserve' | 'compat' | undefined
  /**
   * 启用微信 Skyline 的 Tailwind CSS v4 字体变量初始化兼容，默认关闭。
   * 保留运行时变量与主题 fallback；仅用于小程序，不能与 cssRemoveProperty: false 同时启用。
   */
  skyline?: boolean | undefined
  /**
   * 小程序动态 color-mix 权重策略，默认 rgba 将不透明固定底色与完整 var() 权重
   * 转为 legacy rgba，采用 alpha 语义；strict 只降级可静态证明的百分比。
   * 仅用于小程序，不保证任意变量值与 color-mix 等价。
   */
  colorMixDynamicAlpha?: 'strict' | 'rgba' | undefined
  cssPreflight?: CssPreflightOptions | undefined
  cssPreflightRange?: 'all' | undefined
  cssChildCombinatorReplaceValue?: string | string[] | undefined
  cssPresetEnv?: PresetEnvOptions | undefined
  autoprefixer?: WeappAutoprefixerOptions | undefined
  /**
   * 增补小程序 WebKit 属性保留名单；默认已保留字体平滑、mask、line-clamp 等兼容属性。
   * 属性名按去除首尾空白后的大小写无关完整名称匹配，非法名称忽略，空数组不移除内置名单。
   * 仅控制本包属性过滤，不放行 WebKit 关键词值、transition 项或 keyframes，也不改变其他插件行为。
   */
  preserveWebkitProperties?: string[] | undefined
  atRules?: CssAtRules | undefined
  injectAdditionalCssVarScope?: boolean | undefined
  cssSelectorReplacement?: CssSelectorReplacement | undefined
  rem2rpx?: boolean | Rem2rpxOptions | undefined
  px2rpx?: boolean | Px2rpxOptions | undefined
  unitsToPx?: boolean | UnitsToPxOptions | undefined
  unitConversion?: UnitConversionOptions | undefined
  platform?: string | undefined
  cssRemoveActivePseudoClass?: boolean | undefined
  cssRemoveHoverPseudoClass?: boolean | undefined
  cssRemoveFocusPseudoClass?: boolean | undefined
  cssRemoveProperty?: boolean | undefined
  /** 微信 v4 自动模式仅计算固定 rpx；false 显式退出，其他显式形式保持原有选择语义。 */
  cssCalc?: 'auto' | boolean | CssCalcOptions | (string | RegExp)[] | undefined
  /**
   * 是否显式追加 Tailwind CSS v4 渐变字面量组合兜底。
   */
  tailwindcssV4GradientFallback?: boolean | undefined
}

export type IStyleHandlerOptions = {
  /** 内部标记样式来源，作者 CSS 不应被 WebKit 前缀清理策略删除。 */
  cssOrigin?: 'author' | 'generated' | undefined
  /** 编译诊断回调；由上层 bundler 注入，保持 PostCSS 包与 compiler 解耦。 */
  onDiagnostic?: (event: {
    phase: 'postcss'
    durationMs: number
    cache?: { hit: boolean, key?: string }
    compatibility?: WebCssCompatDiagnostic | undefined
    error?: { name?: string | undefined, message: string }
  }) => void | Promise<void>
  appType?: PostcssAppType | undefined
  ctx?: PostcssContext | undefined
  /**
   * @deprecated 请使用 `cssOptions.platform`。
   */
  platform?: string | undefined
  postcssOptions?: LoadedPostcssOptions | undefined
  cssOptions?: CssOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssRemoveProperty`。
   */
  cssRemoveProperty?: boolean | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssRemoveActivePseudoClass`。
   */
  cssRemoveActivePseudoClass?: boolean | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssRemoveHoverPseudoClass`。
   */
  cssRemoveHoverPseudoClass?: boolean | undefined
  /** @deprecated 请使用 `cssOptions.cssRemoveFocusPseudoClass`。 */
  cssRemoveFocusPseudoClass?: boolean | undefined
  /**
   * @deprecated 请使用 `cssOptions.tailwindcssV4GradientFallback`。
   */
  tailwindcssV4GradientFallback?: boolean | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssPresetEnv`。
   */
  cssPresetEnv?: PresetEnvOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.atRules`。
   */
  atRules?: CssAtRules | undefined
  /**
   * @deprecated 请使用 `cssOptions.autoprefixer`。
   */
  autoprefixer?: WeappAutoprefixerOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssCalc`。
   */
  cssCalc?: 'auto' | boolean | CssCalcOptions | (string | RegExp)[] | undefined
  uniAppX?: boolean | undefined
  /** uni-app x 的 CSS 输出目标；`uvue` 表示原生 uvue/nvue 样式链路，未设置时按 WebView CSS 处理。 */
  uniAppXCssTarget?: UniAppXCssTarget | undefined
  uniAppXUnsupported?: UniAppXUnsupportedMode | undefined
  /**
   * @internal
   */
  customPropertyValues?: ReadonlyMap<string, string> | undefined
  /**
   * 增量生成的主题值，仅供颜色降级和 UVUE 兼容转换，不作为 calc 的显式常量。
   * @internal
   */
  customPropertyCompatibilityValues?: ReadonlyMap<string, string> | undefined
  /**
   * 用于 calc 安全分析的完整 CSS 作用域，须在主题选择器改写前传入。
   * @internal
   */
  customPropertyContextCss?: string | undefined
  /**
   * 构建器已按实际消费图汇总完整 CSS 作用域，允许自动模式推导固定变量。
   * @internal
   */
  cssCalcContextComplete?: boolean | undefined
  /**
   * 已对本轮完整作用域执行安全分析的变量；仅由最终产物阶段提供，不写回生成缓存。
   * @internal
   */
  cssCalcContextValues?: ReadonlyMap<string, string> | undefined
  majorVersion?: 4 | undefined
} & RequiredStyleHandlerOptions

export interface UserDefinedPostcssOptions {
  /**
   * @deprecated 请使用 `cssOptions.cssPreflight`。
   */
  cssPreflight?: CssPreflightOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssPreflightRange`。
   */
  cssPreflightRange?: 'all' | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssChildCombinatorReplaceValue`。
   */
  cssChildCombinatorReplaceValue?: string | string[] | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssPresetEnv`。
   */
  cssPresetEnv?: PresetEnvOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.autoprefixer`。
   */
  autoprefixer?: WeappAutoprefixerOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.injectAdditionalCssVarScope`。
   */
  injectAdditionalCssVarScope?: boolean | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssSelectorReplacement`。
   */
  cssSelectorReplacement?: CssSelectorReplacement | undefined
  /**
   * @deprecated 请使用 `cssOptions.rem2rpx`。
   */
  rem2rpx?: boolean | Rem2rpxOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.px2rpx`。
   */
  px2rpx?: boolean | Px2rpxOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.unitsToPx`。
   */
  unitsToPx?: boolean | UnitsToPxOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.unitConversion`。
   */
  unitConversion?: UnitConversionOptions | undefined
  postcssOptions?: LoadedPostcssOptions | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssRemoveActivePseudoClass`。
   */
  cssRemoveActivePseudoClass?: boolean | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssRemoveHoverPseudoClass`。
   */
  cssRemoveHoverPseudoClass?: boolean | undefined
  /**
   * @deprecated 请使用 `cssOptions.cssRemoveProperty`。
   */
  cssRemoveProperty?: boolean | undefined
  /**
   * CSS 生成与兼容后处理的微调配置。
   *
   * `cssPreflight`、`cssPreflightRange`、`cssChildCombinatorReplaceValue`、`cssPresetEnv`、`autoprefixer`、
   * `atRules`、`injectAdditionalCssVarScope`、`cssSelectorReplacement`、`rem2rpx`、`px2rpx`、`unitsToPx`、
   * `unitConversion`、`platform`、`cssRemoveActivePseudoClass`、`cssRemoveHoverPseudoClass`、`cssRemoveProperty`、`cssCalc`
   * 与 `tailwindcssV4GradientFallback` 都推荐放在这里。
   */
  cssOptions?: CssOptions | undefined
  /**
   * 是否显式追加 Tailwind CSS v4 渐变字面量组合兜底。
   *
   * @deprecated 请使用 `cssOptions.tailwindcssV4GradientFallback`。
   */
  tailwindcssV4GradientFallback?: boolean | undefined
  uniAppX?: boolean | undefined
  /** uni-app x 的 CSS 输出目标；`uvue` 表示原生 uvue/nvue 样式链路，未设置时按 WebView CSS 处理。 */
  uniAppXCssTarget?: UniAppXCssTarget | undefined
  uniAppXUnsupported?: UniAppXUnsupportedMode | undefined
}

export type {
  CssCalcOptions,
  PresetEnvOptions,
  Rem2rpxOptions,
  WeappAutoprefixerOptions,
}

export interface StyleHandler {
  (rawSource: string, opt?: Partial<IStyleHandlerOptions>): Promise<PostcssResult>
  /**
   * 处理调用方持有的 CSS AST。输入 Root 不会被原地修改，返回结果也不会与内部缓存共享可变节点。
   */
  transformRoot: (root: Root, opt?: Partial<IStyleHandlerOptions>) => Promise<PostcssResult<Root>>
  // getPipeline 允许外部在不同配置下获取预组装的流水线信息
  getPipeline: (opt?: Partial<IStyleHandlerOptions>) => StyleProcessingPipeline
  /** 只解析样式目标，不构建管线；可选以兼容现有自定义 handler。 */
  getTarget?: ((opt?: Partial<IStyleHandlerOptions>) => StyleProcessingPipeline['target']) | undefined
}
