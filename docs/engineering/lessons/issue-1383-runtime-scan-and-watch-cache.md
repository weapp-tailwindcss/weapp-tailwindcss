---
status: verified
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/issues/1383
baseline: 5dc0f2638e130a3ac4e095e241979fdd05a6c0be
regressions:
  - packages/engine/test/extraction.candidate-extractor.test.ts
  - packages/weapp-tailwindcss/test/bundlers/vite-runtime-refresh.integration.test.ts
  - packages/weapp-tailwindcss/test/bundlers/webpack-loader-source-candidates.test.ts
  - packages/weapp-tailwindcss/test/tailwindcss/v4/runtime-factory.integration.test.ts
  - packages/weapp-tailwindcss/test/bundlers/webpack.v5.unit/source-candidate-cache.test.ts
  - packages/weapp-tailwindcss/test/core.test.ts
verification:
  - claim: 强制运行时收集在 extract 返回非空集合时不会再次扫描 Tailwind v4 来源
    kind: integration
    status: passed
    sha: 5dc0f2638e130a3ac4e095e241979fdd05a6c0be
    environment: macOS arm64，Node 24，Vitest 5
    command: CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/tailwindcss/v4/runtime-factory.integration.test.ts --update=none
  - claim: webpack 明确提供 changedFiles 时会跳过未变文件的源码读取
    kind: unit
    status: passed
    sha: 5dc0f2638e130a3ac4e095e241979fdd05a6c0be
    environment: macOS arm64，Node 24，Vitest 5
    command: CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/bundlers/webpack.v5.unit/source-candidate-cache.test.ts --update=none
---

## 症状

Tailwind CSS v4 的 webpack 构建在运行时类名收集和 CSS 生成之间重复扫描来源文件。Oxc 快路径又被 core handler 的默认 source map 配置阻断。webpack watch 缓存即使已经收到变更文件集合，也会先读取并计算所有文件内容哈希。

## 根因与纠正

旧流程在 `extract()` 后调用生成器再次扫描项目。这次扫描补回了默认转义过滤器剔除的普通工具类，也掩盖了扫描来源为空时的语义差异。现在引擎一次收集文件、候选和来源，运行时使用同一份 CSS 的设计系统校验候选，保留用户显式过滤器。只有调用方请求位置报告时才计算行列信息。Webpack 复用本轮文件和来源登记监听依赖，按正向 glob 的静态前缀收窄目录。

没有配置来源时，Webpack loader 保留默认扫描结果。CSS 的 `source(none)` 明确关闭自动扫描，移除最后一个文件来源后仍可使用内联候选。核心 API 保留原有 Babel 和 source map 默认行为，显式启用 Oxc 时默认关闭 source map，单次转换仍可显式开启。

## 验证

定向 Vitest 覆盖重复扫描、空集合缓存、配置刷新、多入口主题、默认及显式来源、Oxc 快路径、source map 和 webpack watch 缓存。Windows 文件身份测试用 BigInt 比较 inode 和 ctimeNs，避免超出安全整数范围导致误判。

## 适用边界

webpack 提供 changedFiles 时，对未列入变更且 mtime 和 size 均未变化的文件复用缓存。缺少变更集合时仍校验内容哈希，因为等长修改可能保留文件时间戳。原生 Rust N-API 的显式环境开关没有改变。

## 规则评估

未新增路径、构建器依赖或输出目录写入。变更集中在运行时收集、JS handler 默认选项和 webpack 来源缓存。
