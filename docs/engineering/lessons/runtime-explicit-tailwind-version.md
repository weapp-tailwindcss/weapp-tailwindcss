---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/commit/d9be474f9f6f205a78f5057421e990a5004a6474
baseline: f6b90224565086f29e08d098952977bb1ce28de8
regressions:
  - packages/weapp-tailwindcss/test/tailwindcss/v4/runtime-factory.test.ts
verification:
  - claim: 未声明 Tailwind 版本时，运行时工厂不再把祖先安装的 Tailwind CSS 4 写成显式 version
    kind: unit
    status: passed
    sha: 7a8fad08f2efd79f2b6ed1e1ac28b7094339048e
    environment: Linux x64，Node v22.24.0；命令在随后提交为该 SHA 的工作区上执行
    command: CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/tailwindcss/v4/runtime-factory.test.ts --update=none
---

# 运行时工厂误写已安装 Tailwind 版本

## 症状

`test/tailwindcss/v4/runtime-factory.test.ts` 三项失败：用户只给了空配置、CSS 入口或包名 `tailwindcss` 时，传入运行时的 `tailwindcss.version` 是 `4`，用例要求它保持未设置。

## 根因与纠正

工厂用 `readInstalledPackageMajorVersion` 从 `baseDir` 向上查找声明了 `tailwindcss` 的 `package.json`。测试里的 `/workspace/app` 不存在，查找落到仓库根，根依赖是 Tailwind CSS 4，于是把 `version: 4` 写进运行时选项。这会变成显式版本约束，而包名 `tailwindcss` 本身不能区分 3 和 4。

显式版本仍只来自用户配置，或 `tailwindcss4`、`@tailwindcss/postcss` 这类专用包名。祖先目录里安装的主版本不再写入选项。

## 验证

修复后该文件 44 项通过。修复前上述三项断言收到 `4`。

## 适用边界

只改变未声明版本时的运行时选项。用户显式传入 `version: 4` 时仍保留。未覆盖微信 IDE、HBuilderX 和原生设备。

## 规则评估

不新增规则。已有运行时工厂回归覆盖“不要推断版本”。
