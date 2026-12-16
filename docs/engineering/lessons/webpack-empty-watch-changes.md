---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/pull/1386
baseline: f6b90224565086f29e08d098952977bb1ce28de8
regressions:
  - packages/weapp-tailwindcss/test/bundlers/webpack.v5.unit.test.ts
verification:
  - claim: 没有监听变更清单时，Webpack 产物阶段按空依赖变更通过严格类型检查，并完成可选钩子默认路径
    kind: unit
    status: passed
    sha: 5ccd57b769e2ca0f312915928bbe7b05478459c5
    environment: Linux x64，Node v22.24.0；命令在随后提交为该 SHA 的工作区上执行
    command: CI=1 pnpm typecheck && CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/bundlers/webpack.v5.unit.test.ts -t "optional hook defaults" --update=none
---

# Webpack 缺少监听变更清单时的类型检查

## 症状

`pnpm typecheck` 在 `packages/weapp-tailwindcss` 失败：`v5-assets.ts` 把 `Set<string> | undefined` 传给 `createCompilationDependencyChanges`，而该函数要求 `Iterable<string>`。

## 根因与纠正

产物阶段在没有 `getCompilationChangeRecord` 时，用 `getWatchChangedFiles` 的结果构造依赖变更。监听函数缺失或返回 `undefined` 时，变量保持 `undefined`。运行时 `new Set(undefined)` 会得到空集合，所以已有“省略可选钩子”用例仍能通过；严格类型检查不能接受这个参数。

同一构建器在监听收集处已经使用 `collectWatchChangedFiles() ?? []`。产物阶段改为 `watchChangedFiles ?? []`，缺少清单时记录空依赖变更，不扩大编译函数的参数类型。

## 验证

修复前 `pnpm typecheck` 报 TS2345。修复后同一命令退出 0。`optional hook defaults` 用例在修复前后都通过，确认空清单路径仍会调用 `onStart` 和 `onEnd`。

## 适用边界

这只覆盖 Webpack v5 产物钩子在没有变更记录时的类型与空变更回退。未执行微信 IDE、HBuilderX、Android、iOS、Harmony 或完整全端流程。

## 规则评估

不新增规则。空变更回退已有同类调用，类型检查入口已经覆盖这次偏离。
