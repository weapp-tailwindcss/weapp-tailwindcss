# @weapp-tailwindcss/variants

## 0.3.2

### Patch Changes

- 修复 `create` 运行时重复构建 `twMergeConfig` 合并器的问题，复用同一运行时配置并隔离不同配置的合并缓存。

## 0.3.1

### Patch Changes

- 刷新正式版依赖范围：UI 与 variants 使用 tailwind-variants ^4.0.2。配置加载将 lilconfig 保持在已验证的 3.1.4，并固定 v3 传递解析；Taro Vite benchmark 显示 3.1.5 对应配置路径存在 HMR 退化，待独立复测通过后再升级。CSS 选择器处理暂时将 postcss-selector-parser v7 的直接与传递解析统一固定到 7.1.7，避免未通过性能验收的 7.2.0 被兼容范围重新解析进来；旧版 Tailwind v3 兼容 fixture 继续使用 v6。保持现有导出、选择器转换与运行时封装接口。

## 0.3.0

### Minor Changes

- 升级依赖并完成配套迁移。

  - `@weapp-tailwindcss/cn` 升级至 `cn@0.5.2`，最低 Node.js 版本调整为 22.12.0。
  - `@weapp-tailwindcss/variants` 与 UI 消费链迁移至 `tailwind-variants@4.0.1`；空聚合统一返回空字符串，保留 `twMergeConfig` 并支持函数形式的 `twMerge`，同步公开类型和回归。
  - Tailwind CSS 4 生成链升级至 4.3.4，保留 v3 兼容样例和独立平台转换边界。
  - PostCSS 更新颜色解析和 preset-env；将 `autoprefixer: false` 的最小声明补丁迁移至 11.6.2。
  - CLI、init 和主包同步 semver、local-pkg、OXC parser/walker 配套类型；Lynx、React Native、reset、injector、theme-transition 和 wetw 更新对应依赖解析。
  - Vitest、coverage 与 UI 统一至 5.1.0；Taro 保留其配置要求的 ESLint 8.57.1。
  - weapp-vite 7.8.0 对齐 devframe/agentic 1.3.0，迁移发行包行为契约；Nuxt 的 Nitro 路径补丁迁移至 2.13.6。

## 0.2.10

### Patch Changes

- 将发布包的仓库与问题反馈地址更新为 weapp-tailwindcss 组织下的主仓库，使 npm 包元数据与迁移后的 OIDC 发布来源一致。保留现有包名、导出接口、npm 所有权和文档域名。

- Updated dependencies:
  - @weapp-tailwindcss/merge@2.2.7
  - @weapp-tailwindcss/runtime@0.1.11

## 0.2.9

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/merge@2.2.6
  - @weapp-tailwindcss/runtime@0.1.10

## 0.2.8

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/merge@2.2.5

## 0.2.7

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/merge@2.2.4
  - @weapp-tailwindcss/runtime@0.1.9

## 0.2.6

### Patch Changes

- 统一跨构建器编译状态与生命周期协议，新增可复用的 compiler host、事件总线和 runtime state，同时收敛 PostCSS、编译器和运行时衍生包的依赖版本 catalog，保持现有导入路径兼容。

## 0.2.5

### Patch Changes

- 将公开 npm 包的主页和相关文档入口迁移到新的 `https://tw.weapp.dev` 域名，并补齐缺失的包主页元数据。

- Updated dependencies:
  - @weapp-tailwindcss/merge@2.2.3
  - @weapp-tailwindcss/runtime@0.1.8

## 0.2.4

### Patch Changes

- 🐛 **统一更新各发布包的 npm 描述与中英文 README，明确 `weapp-tailwindcss` 面向 Web、小程序、React Native、Lynx 与跨端框架的全端 Tailwind CSS 定位。公开包现在默认展示英文 README，并提供统一命名的简体中文入口，同时保留各子包的具体职责边界。** [#1079](https://github.com/sonofmagic/weapp-tailwindcss/pull/1079) by @sonofmagic
- 📦 **Dependencies** [`c2ba271`](https://github.com/sonofmagic/weapp-tailwindcss/commit/c2ba271ac62ba851c23549a8de1038a71bb868d6)
  → `@weapp-tailwindcss/merge@2.2.2`, `@weapp-tailwindcss/runtime@0.1.7`

## 0.2.3

### Patch Changes

- 📦 **Dependencies** [`73a7794`](https://github.com/sonofmagic/weapp-tailwindcss/commit/73a7794d50916d2189f22bfaa9e9ab9402b30df7)
  → `@weapp-tailwindcss/runtime@0.1.6`, `@weapp-tailwindcss/merge@2.2.1`

## 0.2.3-next.0

### Patch Changes

- 📦 **Dependencies** [`01a0cb2`](https://github.com/sonofmagic/weapp-tailwindcss/commit/01a0cb2f40b59e7989622f22635d0df832b439a1)
  → `@weapp-tailwindcss/runtime@0.1.6-next.0`, `@weapp-tailwindcss/merge@2.2.1-next.0`

## 0.2.2

### Patch Changes

- 📦 **Dependencies** [`acc3907`](https://github.com/sonofmagic/weapp-tailwindcss/commit/acc390788e8e70cca66ce3e3c5911e0336b18fc2)
  → `@weapp-tailwindcss/merge@2.2.0`

## 0.2.2-next.0

### Patch Changes

- 📦 **Dependencies** [`acc3907`](https://github.com/sonofmagic/weapp-tailwindcss/commit/acc390788e8e70cca66ce3e3c5911e0336b18fc2)
  → `@weapp-tailwindcss/merge@2.2.0-next.0`

## 0.2.1

### Patch Changes

- 📦 **Dependencies** [`bb3ad1e`](https://github.com/sonofmagic/weapp-tailwindcss/commit/bb3ad1ea2c1794a0559580a074b0c64927ac9ea9)
  → `@weapp-tailwindcss/merge@2.1.6`

## 0.2.0

### Minor Changes

- ✨ **新增 create 默认配置入口，支持向 tailwind-merge 透传 twMergeConfig 等参数。** [`59e4131`](https://github.com/sonofmagic/weapp-tailwindcss/commit/59e4131fd7c355fc769517c8823d6b53d7457365) by @sonofmagic

## 0.1.7

### Patch Changes

- 🐛 **chore: 升级到 "@weapp-core/escape": "~7.0.0"** [`4bbda03`](https://github.com/sonofmagic/weapp-tailwindcss/commit/4bbda03bc7f924bc7ef75291d27316309c827c58) by @sonofmagic
- 📦 **Dependencies** [`4bbda03`](https://github.com/sonofmagic/weapp-tailwindcss/commit/4bbda03bc7f924bc7ef75291d27316309c827c58)
  → `@weapp-tailwindcss/runtime@0.1.5`, `@weapp-tailwindcss/merge@2.1.5`

## 0.1.6

### Patch Changes

- 🐛 **修复类型声明与 VariantProps 导出，并为相关运行时包补充 tsd 类型测试。** [`edb9d7a`](https://github.com/sonofmagic/weapp-tailwindcss/commit/edb9d7ae31d5e0ea36647e9738639a830e54679f) by @sonofmagic

## 0.1.5

### Patch Changes

- 📦 **Dependencies** [`ff1a74b`](https://github.com/sonofmagic/weapp-tailwindcss/commit/ff1a74b0e70de0ef723e1164b75af6e452f9cb02)
  → `@weapp-tailwindcss/runtime@0.1.4`, `@weapp-tailwindcss/merge@2.1.4`

## 0.1.4

### Patch Changes

- [`43f062b`](https://github.com/sonofmagic/weapp-tailwindcss/commit/43f062b3d65a2c0b4c4b127d33d3a9cbd1180e9a) Thanks [@sonofmagic](https://github.com/sonofmagic)! - 修复缓存淘汰逻辑的类型问题，减少 escape/unescape 的多余处理，带来更平滑的性能提升。

- Updated dependencies [[`3ed3aa8`](https://github.com/sonofmagic/weapp-tailwindcss/commit/3ed3aa817a68dae544baf434316399cc78c15b99), [`43f062b`](https://github.com/sonofmagic/weapp-tailwindcss/commit/43f062b3d65a2c0b4c4b127d33d3a9cbd1180e9a)]:
  - @weapp-tailwindcss/runtime@0.1.3
  - @weapp-tailwindcss/merge@2.1.3

## 0.1.3

### Patch Changes

- [`c9baaa5`](https://github.com/sonofmagic/weapp-tailwindcss/commit/c9baaa595f7f902243f4001c29a94340adb70f1a) Thanks [@sonofmagic](https://github.com/sonofmagic)! - 修复 tailwind-variants 升级后内部 chunk 入口失效的问题，改用官方导出的 tv/createTV/cx，并确保 cn/cnBase 继续执行小程序转义与合并逻辑。

## 0.1.2

### Patch Changes

- [`db0d5b9`](https://github.com/sonofmagic/weapp-tailwindcss/commit/db0d5b9ae3dc1af7cb293142b8da0cf5d6b2b657) Thanks [@sonofmagic](https://github.com/sonofmagic)! - 提取并统一 rpx 任意值的长度处理逻辑，修复 `text|border|bg|outline|ring-[…rpx]` 被当作颜色合并的问题，并补充对应的运行时与快照单测。

- Updated dependencies [[`db0d5b9`](https://github.com/sonofmagic/weapp-tailwindcss/commit/db0d5b9ae3dc1af7cb293142b8da0cf5d6b2b657)]:
  - @weapp-tailwindcss/runtime@0.1.2
  - @weapp-tailwindcss/merge@2.1.2

## 0.1.1

### Patch Changes

- [`7c7b732`](https://github.com/sonofmagic/weapp-tailwindcss/commit/7c7b732c511f47a089e73ecfd7ace091532e170f) Thanks [@sonofmagic](https://github.com/sonofmagic)! - chore: update package.json meta exports

- Updated dependencies [[`0a0c780`](https://github.com/sonofmagic/weapp-tailwindcss/commit/0a0c7803d0ec9e1c67f555d12c074a6d3f33b1ac), [`7c7b732`](https://github.com/sonofmagic/weapp-tailwindcss/commit/7c7b732c511f47a089e73ecfd7ace091532e170f), [`e6c9192`](https://github.com/sonofmagic/weapp-tailwindcss/commit/e6c9192cad6925cf4b42c029b9846d2f842351b0)]:
  - @weapp-tailwindcss/merge@2.1.1
  - @weapp-tailwindcss/runtime@0.1.1

## 0.1.0

### Minor Changes

- [`50e85e3`](https://github.com/sonofmagic/weapp-tailwindcss/commit/50e85e3b8b4f31d07d20a7d258ab9e2212c4ac31) Thanks [@sonofmagic](https://github.com/sonofmagic)! - 重构 `@weapp-tailwindcss/merge` 体系：把核心运行时代码提取到 `@weapp-tailwindcss/runtime`，并将 cva、variants、v3 runtime 拆分成独立包，同时将 `weappTwIgnore`/`clsx` 等公共能力统一由 runtime 对外导出，避免子包之间重复依赖。

### Patch Changes

- Updated dependencies [[`50e85e3`](https://github.com/sonofmagic/weapp-tailwindcss/commit/50e85e3b8b4f31d07d20a7d258ab9e2212c4ac31)]:
  - @weapp-tailwindcss/runtime@0.1.0
  - @weapp-tailwindcss/merge@2.1.0
