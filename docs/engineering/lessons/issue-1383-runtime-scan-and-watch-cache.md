---
status: verified
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/issues/1383
baseline: 5dc0f2638e130a3ac4e095e241979fdd05a6c0be
regressions:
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

强制收集流程在 `extract()` 得到非空类名集合后仍合并一次 Tailwind v4 generator 的来源扫描结果。extract 结果已经是运行时验证后的集合，因此直接使用该结果，仅为空集合或失败时保留 generator 兜底。core handler 默认关闭 source map 并启用 Oxc，保留模块图、ignore 和显式 source map 的 Babel 回退。watch 缓存先执行 stat，收到明确 changedFiles 时对 mtime 和 size 未变化的文件直接命中缓存，缺少 changedFiles 时继续读取并计算 hash 以保留正确性。

## 验证

定向 Vitest 覆盖运行时重复扫描、空集合 generator 兜底、Oxc 快路径、core source map 选项和 webpack watch 缓存。

## 适用边界

webpack 未提供 changedFiles 时不能仅依赖 mtime 和 size，因为等长修改可能保留文件时间戳。原生 Rust N-API 的显式环境开关没有改变。

## 规则评估

未新增路径、构建器依赖或输出目录写入。变更集中在运行时收集、JS handler 默认选项和 webpack 来源缓存。
