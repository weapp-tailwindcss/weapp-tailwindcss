---
status: verified
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/pull/1389
baseline: 845e3479fb3809faee2e38fd974e9316ccc42763
regressions:
  - packages/lynx/test/diagnostic-versions.test.ts
  - e2e/lynx-diagnostics-build.test.ts
---

# Rspeedy 升级后的 Lynx 编码器版本证据

## 症状

升级 Rspeedy 后，Lynx 构建仍能生成 bundle，但诊断报告中的编码器版本变为 `unknown`，导致真实构建回归失败。

## 根因与纠正

Rspeedy 0.19.4 通过 `@lynx-js/rsbuild-plugin` 暴露实际使用的模板构建器。按 `@lynx-js/react-rsbuild-plugin` 解析会得到另一份 `@lynx-js/template-webpack-plugin`，它的类身份与宿主暴露类不同。身份校验正确拒绝了这份旁支依赖，但单一路径解析没有继续寻找实际宿主依赖。

现在优先从项目的 Rspeedy → Rsbuild 插件依赖链解析模板构建器，并在旧版布局下回退到 React Rsbuild 插件。只有解析出的 `LynxTemplatePlugin` 与宿主暴露类严格相等时，才报告该模板依赖中的 `@lynx-js/tasm` 版本；没有身份或元数据证据时继续返回 `unknown`。

## 验证

- `CI=1 pnpm exec vitest run -c e2e/vitest.e2e.config.ts e2e/lynx-diagnostics-build.test.ts --update=none` 覆盖 Rspeedy 构建、宿主模板类身份、编码器版本、bundle decoder 与业务诊断。
- `CI=1 pnpm --filter @weapp-tailwindcss/lynx test -- --coverage.enabled=false` 验证适配器诊断测试。
- `pnpm release status` 确认中文 intent 覆盖 `@weapp-tailwindcss/lynx` 与本轮依赖升级包。

## 适用边界

该版本是与已绑定模板类对应的 `@lynx-js/tasm` 包元数据，不独立证明 encode hook 或运行二进制身份，也不代表 Lynx 宿主引擎版本。设备兼容仍需相应平台验证。

## 规则评估

不新增 AGENTS。保留宿主类身份校验和缺证时的 `unknown` 语义，通过明确的构建器依赖路径兼容 Rspeedy 新旧包布局。
