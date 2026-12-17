---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/issues/1383
baseline: f73ce7d9990a9b02534af53927b450b9e3fece28
regressions:
  - packages/weapp-tailwindcss/test/bundlers/webpack.v5.unit.test.ts
  - packages/weapp-tailwindcss/test/bundlers/rspack-runtime.integration.test.ts
  - packages/weapp-tailwindcss/test/core.test.ts
  - packages/weapp-tailwindcss/test/js/oxc-fast-path.test.ts
---

# Webpack 与 Rspack 普通构建默认尝试 Oxc

## 症状

Vite 的普通构建及开发服务、Webpack 与 Rspack 的 watch 已默认尝试 Oxc，但 Webpack 与 Rspack 普通构建仍默认使用 Babel。用户需要显式配置才能让这些构建使用已有快路径。[此前的 Rspack 性能记录](issue-1383-rspack-compilation.md)也使用了显式配置，不能证明默认入口已经启用。

## 根因与纠正

Webpack 产物处理根据 `watchMode` 决定未配置时的默认值。将该默认值统一为 `'oxc'`，继续通过空值合并保留 `false`、`true` 和 `'oxc'` 的显式选择。Rspack 复用此产物处理入口。

已有 handler 负责语义兼容检查及加载失败回退，默认值调整继续使用这些边界。JS 只转换确认类名集合中的精确命中。开启快路径后，产物预检查会跳过没有候选的源码，因此缓存及候选回归的 fixture 必须让 `extract`、`getClassSet` 与源码使用同一个候选集合。

同步源码 JSDoc、中英文配置页及中文编译器接口页。中文 API 段落通过 `pnpm docs:api` 生成结果同步，只保留受影响段落，避免无关源码链接随当前提交整体变化。

## 验证

在基线提交加本次未提交改动上执行，环境为 macOS arm64、Node 24.22.3、pnpm 12.29.0、Tailwind CSS 4.3.5。依赖和构建产物均归属独立工作树。

```sh
pnpm --filter 'weapp-tailwindcss^...' run build
CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/bundlers/webpack.v5.unit.test.ts test/bundlers/vite-js-processing.unit.test.ts test/context/handlers.test.ts test/core.test.ts test/js/oxc --update=none
pnpm --filter weapp-tailwindcss build
CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/bundlers/rspack-runtime.integration.test.ts --update=none
pnpm --filter weapp-tailwindcss exec tsc -p tsconfig.typecheck.json --pretty false
pnpm docs:api
CI=1 pnpm --filter @weapp-tailwindcss/website build
pnpm agents:check
git diff --check
pnpm release status
```

- 单测 14 个文件、457 项通过，覆盖 build/watch 默认选择、三种显式配置、Core source map 及 Oxc 兼容回退。
- 恢复旧产物处理实现后，同一回归出现两项预期失败，均为普通 build 的默认值仍是 `false`。恢复新实现后通过。
- 真实 Rspack 集成两项通过，移除了显式 Oxc 配置，覆盖 production 重复构建及同进程 watch 连续替换，并核对 JS、WXSS、新旧类名和运行时提取次数。
- 包构建及受影响产品源码 ESLint 通过。仓库默认不检查测试目录，未将被忽略的文件计为 lint 通过。
- 中英文文档构建通过，配置完整性、本地化和展示案例检查通过。首次构建缺少 Lynx 契约检查依赖，按锁文件补装后重试通过。
- 强制检查仓库默认忽略的测试文件时仍有既有 lint 错误，与基线逐项比较没有新增诊断。
- 包类型检查失败，四项错误均来自已有 style-injector 的 Vite 7/8 插件类型冲突。恢复本次三个产品源码文件至基线后复测，错误位置、类型及内容完全一致。
- 中文 patch change intent 已由 `pnpm release status` 识别，不执行版本提升或发布。

## 适用边界

本次调整 Webpack 与 Rspack 普通构建的默认策略，Vite 和 watch 已有策略不变。Core API 仍默认 Babel 并保留 source map，Gulp 保持原状。Rust N-API 仍需显式启用。Oxc 不兼容的语义或加载失败时仍回退 Babel，不能把默认尝试理解为每个输入都会使用 Oxc。

未执行全端验收，也未验证报告者的 Windows、Node 26、Taro 4.4 beta 原项目。本次没有新增性能倍率结论，不据此宣称 Issue 的全部性能问题已经解决。

## 规则评估

现有精确类名匹配、构建生命周期和分层验收规则足以覆盖本次变更，不新增 AGENTS 规则。通过持久回归约束默认值及显式关闭能力。
