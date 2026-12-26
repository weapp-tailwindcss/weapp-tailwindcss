# @weapp-tailwindcss/reset

## 1.0.0

### Major Changes

- 当前公开初始化器、Tailwind peer 依赖、运行时入口和文档统一收敛到 Tailwind CSS 4。Tailwind CSS 3 项目需要固定最后兼容的 `weapp-tailwindcss@4.12.0`。
  主包 `weapp-tailwindcss` 当前已经是 Tailwind CSS 4-only，本次只按固定版本组发布 patch，不改变主包的兼容范围。

## 0.1.7

### Patch Changes

- 修复公开包 ESM/CJS 条件声明、可调用 CommonJS 类型与发布消费依赖，保留样式入口和原有子路径兼容。

## 0.1.6

### Patch Changes

- 升级依赖并完成配套迁移。

  - `@weapp-tailwindcss/cn` 升级至 `cn@0.5.2`，最低 Node.js 版本调整为 22.12.0。
  - `@weapp-tailwindcss/variants` 与 UI 消费链迁移至 `tailwind-variants@4.0.1`；空聚合统一返回空字符串，保留 `twMergeConfig` 并支持函数形式的 `twMerge`，同步公开类型和回归。
  - Tailwind CSS 4 生成链升级至 4.3.4，保留 v3 兼容样例和独立平台转换边界。
  - PostCSS 更新颜色解析和 preset-env；将 `autoprefixer: false` 的最小声明补丁迁移至 11.6.2。
  - CLI、init 和主包同步 semver、local-pkg、OXC parser/walker 配套类型；Lynx、React Native、reset、injector、theme-transition 和 wetw 更新对应依赖解析。
  - Vitest、coverage 与 UI 统一至 5.1.0；Taro 保留其配置要求的 ESLint 8.57.1。
  - weapp-vite 7.8.0 对齐 devframe/agentic 1.3.0，迁移发行包行为契约；Nuxt 的 Nitro 路径补丁迁移至 2.13.6。

## 0.1.5

### Patch Changes

- 将发布包的仓库与问题反馈地址更新为 weapp-tailwindcss 组织下的主仓库，使 npm 包元数据与迁移后的 OIDC 发布来源一致。保留现有包名、导出接口、npm 所有权和文档域名。

## 0.1.4

### Patch Changes

- 将公开 npm 包的主页和相关文档入口迁移到新的 `https://tw.weapp.dev` 域名，并补齐缺失的包主页元数据。

## 0.1.3

### Patch Changes

- 🐛 **统一更新各发布包的 npm 描述与中英文 README，明确 `weapp-tailwindcss` 面向 Web、小程序、React Native、Lynx 与跨端框架的全端 Tailwind CSS 定位。公开包现在默认展示英文 README，并提供统一命名的简体中文入口，同时保留各子包的具体职责边界。** [#1079](https://github.com/sonofmagic/weapp-tailwindcss/pull/1079) by @sonofmagic

## 0.1.2

### Patch Changes

- 🐛 **升级核心 Babel 工具链到 Babel 8，并将 Node.js 最低版本提升到 `^22.18.0 || >=24.11.0`。相关包默认采用 ESM 语义，继续同时发布 ESM 与 CommonJS 入口；ESM 产物使用 `.js`，CommonJS 产物使用 `.cjs`，原有公开包名与子路径保持不变。同时收紧 tsdown 的依赖外置策略，避免 ESM 无条件内联可直接消费的依赖，并保证 CommonJS 不会同步加载 ESM-only 依赖。Webpack loader 与 CommonJS runtime 复用同一构建图，避免重复加载 Babel 8 等内联依赖；watch/serve 热更新复用解析缓存并采用轻量 AST 签名遍历，在完整语义约束允许时默认使用 OXC AST 快路径，并在普通 build、不支持的输入或运行时自动回退 Babel，避免冷构建同时加载双解析器。Webpack chunk 直接使用 compilation 产物图独立转译，原生 JS/WXS 才保留输出模块图关联，避免把 runtime bootstrap `require()` 误当作源码链接，降低 MPX、Taro Webpack 等链路的内存和插件处理耗时。Webpack 产物中的 harmony import 注释与 JSDoc import type 不再误触发模块图解析。** [#1004](https://github.com/sonofmagic/weapp-tailwindcss/pull/1004) by @sonofmagic

## 0.1.1

### Patch Changes

- 🐛 **升级 ESM 化依赖后，将公开包的 Node.js 安装版本约束统一到 `^20.19.0 || >=22.12.0`，避免不支持稳定 ESM/CJS 混合加载的 Node.js 版本安装使用。** [#890](https://github.com/sonofmagic/weapp-tailwindcss/pull/890) by @sonofmagic

- 🐛 **修复 reset 插件声明类型，避免发布声明依赖 Tailwind CSS 内部散列路径。** [#890](https://github.com/sonofmagic/weapp-tailwindcss/pull/890) by @sonofmagic

## 0.1.1-next.1

### Patch Changes

- 🐛 **升级 ESM 化依赖后，将公开包的 Node.js 安装版本约束统一到 `^20.19.0 || >=22.12.0`，避免不支持稳定 ESM/CJS 混合加载的 Node.js 版本安装使用。** [#879](https://github.com/sonofmagic/weapp-tailwindcss/pull/879) by @github-actions

## 0.1.1-next.0

### Patch Changes

- 🐛 **修复 reset 插件声明类型，避免发布声明依赖 Tailwind CSS 内部散列路径。** [#853](https://github.com/sonofmagic/weapp-tailwindcss/pull/853) by @github-actions

## 0.1.0

### Minor Changes

- ✨ **新增 `@weapp-tailwindcss/reset` 静态样式资源包，提供可直接导入的跨端 reset CSS。** [`9db8b06`](https://github.com/sonofmagic/weapp-tailwindcss/commit/9db8b063adc2a1a6bc8a1f2d6e1d7598dad156e8) by @sonofmagic
  - 支持 `uni-app` 与 `taro` 两套目录结构，导入路径保持一致。
  - 提供 `button-after.css`、`normalize.css`、`modern-normalize.css`、`eric-meyer.css`、`sanitize/*`、`tailwind.css`、`tailwind-compat.css`。
  - 新增独立 README、包级测试与官网文档入口，便于和 `weapp-tailwindcss/reset` 插件能力区分使用。

## 0.1.0-next.0

### Minor Changes

- ✨ **新增 `@weapp-tailwindcss/reset` 静态样式资源包，提供可直接导入的跨端 reset CSS。** [`9db8b06`](https://github.com/sonofmagic/weapp-tailwindcss/commit/9db8b063adc2a1a6bc8a1f2d6e1d7598dad156e8) by @sonofmagic
  - 支持 `uni-app` 与 `taro` 两套目录结构，导入路径保持一致。
  - 提供 `button-after.css`、`normalize.css`、`modern-normalize.css`、`eric-meyer.css`、`sanitize/*`、`tailwind.css`、`tailwind-compat.css`。
  - 新增独立 README、包级测试与官网文档入口，便于和 `weapp-tailwindcss/reset` 插件能力区分使用。
