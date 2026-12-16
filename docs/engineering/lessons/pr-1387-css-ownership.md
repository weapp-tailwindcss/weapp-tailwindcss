---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/pull/1387
baseline: d55be3fd13decb56146ce8d709d12030cb2f27aa
regressions:
  - packages/postcss/test/directive-source-analysis-cache.test.ts
  - packages/weapp-tailwindcss/test/bundlers/vite-sfc-style-source.unit.test.ts
  - packages/weapp-tailwindcss/test/bundlers/vite-skyline-finalize.test.ts
  - packages/weapp-tailwindcss/test/generation/ordinary-layer-generator.test.ts
  - e2e/apps-generator-mode-compare.test.ts
verification:
  - claim: 指令分析缓存重构后 PostCSS 全包 2316 项测试通过，3 项按原有条件跳过。
    kind: unit
    status: passed
    sha: f8fd316ab59b63ece287ce00bc53fcc8a1d94342
    environment: macOS arm64，Node 24.22.3，pnpm 12.29.0，已整合 main 的 b0810018f1884a41c50dc9b99e9501a9ea7b8b1c。
    command: CI=1 pnpm --filter @weapp-tailwindcss/postcss exec vitest run --update=none --coverage.enabled=false
  - claim: 普通命名 CSS 图层不再建立 Tailwind 生成所有权，Tailwind 入口和 @apply 仍被识别。
    kind: unit
    status: passed
    sha: 0b8a83a22691343cb3c9408a6389abf0a22fac13
    environment: macOS arm64，Node 24.22.3，pnpm 12.29.0。
    command: CI=1 pnpm --filter @weapp-tailwindcss/postcss exec vitest run test/directive-source-analysis-cache.test.ts test/generator-directives.test.ts --update=none --coverage.enabled=false
  - claim: 生成收尾不再因另一页面或 print 样式表移除本页级联规则。
    kind: integration
    status: passed
    sha: 0b8a83a22691343cb3c9408a6389abf0a22fac13
    environment: macOS arm64，Node 24.22.3，pnpm 12.29.0。
    command: CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/bundlers/vite-skyline-finalize.test.ts test/bundlers/vite-processed-css-assets.unit.test.ts --update=none --coverage.enabled=false
  - claim: uni-app H5 web 与 web-compact 输出基线已按新 CSS 所有权生成并在禁止更新模式复验。
    kind: integration
    status: passed
    sha: 0b8a83a22691343cb3c9408a6389abf0a22fac13
    environment: macOS arm64，Node 24.22.3，pnpm 12.29.0，DCloud 编译器 5.39，Tailwind CSS 4.3.5。
    command: CI=1 E2E_PROJECT_FILTER='^uni-app-vite-tailwindcss-v4$' E2E_GENERATOR_PLATFORM_FILTER='^(web|web-compact)$' pnpm exec vitest run -c ./e2e/vitest.e2e.config.ts e2e/apps-generator-mode-compare.test.ts --update=none --coverage.enabled=false
---

# Tailwind CSS 所有权与跨页面样式清理

## 症状

PR #1387 原先根据 HTML 文档中链接的样式表建立一份全局覆盖集合，再从其他样式表删除命中规则。这样会把不同页面的样式当成同一层级处理，也会忽略 `<link media>` 的适用范围。入口中先后声明的相同选择器可能因此丢失最后生效的声明。

## 根因与纠正

uni-app H5 框架 CSS 含有标准 CSS 命名图层，例如 `@layer uni-field-selection;`。源码分析把普通 `@layer` 当作 Tailwind 生成指令，于是框架样式被误判为生成源，随后使用项目配置的 Tailwind 入口处理。这个生成所有权错误促成了后置的跨 HTML CSS 删除逻辑。

修复在源码所有权判断中忽略普通 CSS 图层，同时继续识别 Tailwind root 指令与 `@apply`。`@layer` 内含 `@apply` 时仍进入生成。收尾阶段移除了按 HTML 链接集合删除规则的逻辑，CSS 保留在其构建资产中，由原有资产关系和浏览器级联决定应用范围。H5 基线现在显示 Tailwind 输出归属入口资产，uni-app 全局资产保留框架样式。

## 验证

- 修复前新增的命名图层回归在 `@layer uni-field-selection;` 处失败，确认普通图层曾被误判为生成源。
- PostCSS 指令分析、Vite 源归属、资产收尾和 CSS 生成测试均通过，覆盖普通图层、Tailwind 入口、`@apply`、级联顺序、print 媒体和两个 HTML 页面。
- uni-app H5 构建通过。`web` 与 `web-compact` 的 CSS 输出基线已更新并在 `--update=none` 模式复验。
- PostCSS 与 `weapp-tailwindcss` 包构建、`pnpm agents:check`、`pnpm release status` 和改动文件 ESLint 检查通过。
- PR 最新提交的 GitHub Actions 尚待验证，因此本记录保持 `partial`。合并前必须以最新 head 确认所有必需检查通过。

## 普通图层与生成回退的后续排查

`9c7f7f08cb69e9cfb1a15ff28067dea71a9e6c3b` 的正式 Benchmark 在 Taro Webpack 和 weapp-vite 的 HMR RSS 指标失败，独立反向复测仍失败。输入诊断的操作次数相同，尚不能据此解释内存差异。没有调整性能阈值，也没有把诊断工作流当作正式门禁。

后续提交 `93db34bf60958da083426f0921856fd4b82eb38d` 阻止普通图层借用共享 Tailwind 入口启动生成，并保留资产隔离。该提交的正式性能结果仍待确认。审查时发现其普通图层判断仅按文本匹配，会把注释、`content` 和自定义属性字符串中的 `@layer` 当作真实图层，进而压过显式生成决策。三个持久回归均在修复前失败。修复复用共享 PostCSS 指令分析确认真实 at-rule，正则只用于排除不含图层文本的输入。

本地在 macOS arm64、Node 24.22.3、pnpm 12.29.0 环境中，以该提交加上述修复验证生成、Webpack、Vite 归属和资产收尾，共 419 项通过。另有 Vite 插件、HMR、生成所有权和 watch 会话 268 项通过，核心包构建通过。uni-app 与 Taro Webpack Vue3 的 `web`、`web-compact` 基线按以下命令复验通过，产物无变更。

```sh
CI=1 E2E_PROJECT_FILTER='^(uni-app-vite-tailwindcss-v4|taro-webpack-vue3-tailwindcss-v4)$' E2E_GENERATOR_PLATFORM_FILTER='^(web|web-compact)$' pnpm exec vitest run -c ./e2e/vitest.e2e.config.ts e2e/apps-generator-mode-compare.test.ts --update=none --coverage.enabled=false
```

核心包完整单测在 `3e8295300f82c70cc7039886eba2e78f4c0286d4` 上通过，共 699 个测试文件、7600 项测试成功，另有 4 个文件、36 项测试按原有条件跳过。命令为 `CI=1 pnpm --filter weapp-tailwindcss exec vitest run --update=none --coverage.enabled=false`。这次验证仅覆盖核心包，不代表本地全端验收。

这些结果不代表正式性能门禁已经通过。原始日志归档在任务的 private-validation 目录。`pnpm agents:check` 通过。发布范围检查首次遇到 npm registry 的 TLS 握手中断，随后 `pnpm release status` 重试成功，未执行实际发布。

最新性能诊断显示 Taro Vite 的 HMR 插件耗时主要增加在 `tasks.css`。CSS 源码分析缓存原先将 `ignoreLayer` 与 `importFallback` 策略放入缓存键，策略切换会为同一份 CSS 建立多份缓存并重复解析 PostCSS AST。缓存现按完整源码复用策略无关的布尔事实，再按需投影最多四种策略结果。回归测试覆盖四种组合、`@import`/`@use`/`@forward`/`@reference`、`#` package import、嵌套 `@apply`、LRU 和源码字符预算。

针对 68 KB CSS、每轮七份变体和四种策略的交替顺序微基准，21 轮中位数由旧缓存键实现的 44.09 ms 降至新实现的 11.04 ms。该测试隔离源码分析缓存，不等同于真实框架 HMR 或正式性能门禁。已生成产物先根据生成标记排除图层分析的独立优化由 PR 后续提交完成。正式 Taro Vite Benchmark 与其他性能分片仍需在最终 PR head 上验证。

在 `f8fd316ab59b63ece287ce00bc53fcc8a1d94342` 上，PostCSS 全包 195 个文件、2316 项测试通过，3 项按原有条件跳过。生成和 Vite 核心回归 4 个文件、62 项测试通过，PostCSS 包构建通过。类型检查首次与构建并行运行时遇到尚未生成的 `dist` 声明，构建结束后串行重跑 `pnpm typecheck` 通过。上述结果属于定向包验证，不代表本地全端验收。

## 适用边界

本变更不按 HTML 页面间的链接关系删 CSS，也不改变 Mini Program CSS 覆盖清理策略。普通 `@layer` 不再单独触发 Tailwind 生成，显式 Tailwind 指令和已生成标记仍保留原有识别行为。

## 规则评估

不新增 AGENTS。现有构建图所有权、持久回归、CSS 级联边界和 PR 最新 head 验证要求已覆盖此类风险。
