# @weapp-tailwindcss/cli

## 5.9.1

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.9.1

## 5.9.0

### Minor Changes

- CLI 新增 rpx 和 vw 单位输出能力，支持命令行参数与 `weapp-tailwindcss.config.*` 配置文件。默认行为继续输出 rem，CLI 参数优先于配置文件。

### Patch Changes

- Updated dependencies:
  - tailwindcss-config@3.0.0
  - weapp-tailwindcss@5.9.0

## 5.8.3

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.8.3

## 5.8.2

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.8.2

## 5.8.1

### Patch Changes

- 将原生 JavaScript AST 解析器升级到 Oxc 0.161.0，并迁移对象字面量属性节点访问逻辑，保持 class context 判定与 JavaScript 回退行为一致。

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.10
  - weapp-tailwindcss@5.8.1

## 5.8.0

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.8.0

## 5.7.8

### Patch Changes

- 将原生解析器升级到 Oxc 0.160.0，并同步 N-API 依赖至 `napi` 3.16.3、`napi-derive` 3.7.2 和 `napi-build` 2.7.0。原生构建最低 Rust 版本提升至 1.98。

- Updated dependencies:
  - weapp-tailwindcss@5.7.8

## 5.7.7

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.7.7

## 5.7.6

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.9
  - weapp-tailwindcss@5.7.6

## 5.7.5

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.7.5

## 5.7.4

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.7.4

## 5.7.3

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.7.3

## 5.7.2

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.8
  - weapp-tailwindcss@5.7.2

## 5.7.1

### Patch Changes

- 修复公开包 ESM/CJS 条件声明、可调用 CommonJS 类型与发布消费依赖，保留样式入口和原有子路径兼容。

- Updated dependencies:
  - @weapp-tailwindcss/logger@2.0.5
  - weapp-tailwindcss@5.7.1

## 5.7.0

### Patch Changes

- 升级依赖并完成配套迁移。

  - `@weapp-tailwindcss/cn` 升级至 `cn@0.5.2`，最低 Node.js 版本调整为 22.12.0。
  - `@weapp-tailwindcss/variants` 与 UI 消费链迁移至 `tailwind-variants@4.0.1`；空聚合统一返回空字符串，保留 `twMergeConfig` 并支持函数形式的 `twMerge`，同步公开类型和回归。
  - Tailwind CSS 4 生成链升级至 4.3.4，保留 v3 兼容样例和独立平台转换边界。
  - PostCSS 更新颜色解析和 preset-env；将 `autoprefixer: false` 的最小声明补丁迁移至 11.6.2。
  - CLI、init 和主包同步 semver、local-pkg、OXC parser/walker 配套类型；Lynx、React Native、reset、injector、theme-transition 和 wetw 更新对应依赖解析。
  - Vitest、coverage 与 UI 统一至 5.1.0；Taro 保留其配置要求的 ESLint 8.57.1。
  - weapp-vite 7.8.0 对齐 devframe/agentic 1.3.0，迁移发行包行为契约；Nuxt 的 Nitro 路径补丁迁移至 2.13.6。

- 更新主包与 PostCSS Rust 内核的 Node-API 配套依赖：`napi` 由 `3.14.0` 升至 `3.15.0`，`napi-derive` 由 `3.6.10` 升至 `3.6.13`，继续使用精确版本并提交两份 Cargo.lock。

  两个内核随相同八个平台包交付，主包、CLI 和平台包按现有固定版本组共同发布，避免只发布上层 PostCSS 包而继续消费旧二进制。原生二进制仍由同一提交的发布矩阵构建，保留 JavaScript 回退和现有 Node-API 级别。

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.7
  - weapp-tailwindcss@5.7.0

## 5.6.3

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.6
  - weapp-tailwindcss@5.6.3

## 5.6.2

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.6.2

## 5.6.1

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.6.1

## 5.6.0

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.5
  - weapp-tailwindcss@5.6.0

## 5.5.12

### Patch Changes

- 将发布包的仓库与问题反馈地址更新为 weapp-tailwindcss 组织下的主仓库，使 npm 包元数据与迁移后的 OIDC 发布来源一致。保留现有包名、导出接口、npm 所有权和文档域名。

- 修复原生 watch 连续更新与停止清理，排除外置 source map 的重建反馈，并在写入前阻止输入、CSS 与 map 路径冲突。Refs #1262、#1263、#1264。

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.4
  - @weapp-tailwindcss/logger@2.0.4
  - weapp-tailwindcss@5.5.12

## 5.5.11

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.3
  - weapp-tailwindcss@5.5.11

## 5.5.10

### Patch Changes

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.2
  - weapp-tailwindcss@5.5.10

## 5.5.9

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.9

## 5.5.8

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.8

## 5.5.7

### Patch Changes

- 迁入仅支持 Tailwind CSS 4 的 @weapp-tailwindcss/engine，保留候选提取、扫描和生成会话能力，替换主包、PostCSS 与 CLI 的旧 engine 依赖，并明确生成与平台兼容转换的边界。

- 统一来源扫描基础设施与共享语义契约，修复 Windows glob、qxml、绝对来源排除及配置更新缓存；拆分 PostCSS 子路径和核心扫描职责，解除值依赖循环与核心对构建器的反向引用，CLI 与 PostCSS 复用生成会话扫描并释放资源。

  进一步将通用生成编排与候选状态迁入核心，兼容扫描入口统一使用 AST 来源描述与显式扫描策略。Webpack、Rspack、Gulp 共用真实生成与增量扫描契约，修复 Gulp 禁用自动扫描后的候选泄漏、watch 候选失效，以及 Webpack/Rspack 新增来源文件未触发 CSS 重建的问题。

  生成引擎按内容指纹复用本地配置及插件模块，避免重复遍历和执行未变更依赖；配置或间接依赖更新及显式会话失效仍触发刷新。配置加载器保留 Jiti 转换缓存，每次读取前清理配置的本地模块依赖图，兼顾间接依赖更新正确性与 CommonJS 原生加载性能。

  生成模块缓存的异步上下文在最后一个并发调用结束后停用，避免后续构建继续承担异步跟踪开销；成功与异常路径均释放，并保留并发生成之间的上下文隔离。

  Webpack/Rspack 的来源监听根据 glob 静态前缀注册目录，避免配置基准目录导致整棵项目树进入递归快照；尚未创建的目录登记为缺失依赖，保留新增来源触发生成的行为。

  候选报告采用有限并发读取，避免串行文件等待与构建任务相互阻塞；结果顺序、候选位置及单文件失败报告保持稳定。CSS 来源缓存的配置元数据检查与同步 CSS 读取在同一轮完成，配置修改、删除及重建仍会刷新来源。

  候选删除时仅重建累积输出的编译器，复用同一生成会话的 design system，减少 HMR 重复解析主题和插件的内存分配；源码、配置或依赖失效仍同时刷新编译器与 design system。

- Updated dependencies:
  - @weapp-tailwindcss/engine@0.1.1
  - weapp-tailwindcss@5.5.7

## 5.5.6

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.6

## 5.5.5

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.5

## 5.5.4

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.4

## 5.5.3

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.3

## 5.5.2

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.2

## 5.5.1

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.1

## 5.5.0

### Minor Changes

- 改善开发体验：新增固定 Generic Web target 的 `weapp-tailwindcss/vite/web` 入口，修正 `doctor` 对官方 Tailwind 生成器和 CSS 入口的诊断，并将初始化器默认切换为 Tailwind CSS 4 CSS-first 流程；旧版初始化配置改为通过 `mode: 'legacy'` 显式启用。

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.5.0

## 5.4.2

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.4.2

## 5.4.1

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.4.1

## 5.4.0

### Patch Changes

- 将公开 npm 包的主页和相关文档入口迁移到新的 `https://tw.weapp.dev` 域名，并补齐缺失的包主页元数据。

- Updated dependencies:
  - @weapp-tailwindcss/logger@2.0.3
  - weapp-tailwindcss@5.4.0

## 5.3.6

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.3.6

## 5.3.5

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.3.5

## 5.3.4

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.3.4

## 5.3.3

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.3.3

## 5.3.2

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.3.2

## 5.3.1

### Patch Changes

- Updated dependencies:
  - weapp-tailwindcss@5.3.1

## 5.3.0

### Minor Changes

- ✨ **新增独立的 `@weapp-tailwindcss/cli` 包：默认提供与 Tailwind CSS CLI 对齐的 Web 构建、监听、优化、source map 与 `canonicalize` 能力，并支持通过 `--target weapp` 显式生成小程序兼容 CSS。CLI 命令不再由 `weapp-tailwindcss` 核心包发布。** [#1076](https://github.com/sonofmagic/weapp-tailwindcss/pull/1076) by @sonofmagic
  - 该包此前已经存在 `3.x` 和 `4.0.0-alpha.x` 的旧版原生小程序 Gulp CLI。本次使用 `5.x` 版本线发布新的 Tailwind CSS CLI 兼容实现，避免覆盖旧版本语义或让 npm `latest` 回退到 `0.x`。

### Patch Changes

- 🐛 **统一更新各发布包的 npm 描述与中英文 README，明确 `weapp-tailwindcss` 面向 Web、小程序、React Native、Lynx 与跨端框架的全端 Tailwind CSS 定位。公开包现在默认展示英文 README，并提供统一命名的简体中文入口，同时保留各子包的具体职责边界。** [#1079](https://github.com/sonofmagic/weapp-tailwindcss/pull/1079) by @sonofmagic
- 📦 **Dependencies** [`c2ba271`](https://github.com/sonofmagic/weapp-tailwindcss/commit/c2ba271ac62ba851c23549a8de1038a71bb868d6)
  → `@weapp-tailwindcss/logger@2.0.2`, `weapp-tailwindcss@5.3.0`
