# 2026-12-02 全仓依赖评估与升级报告

本轮基线为 `452c77bd95ab20c3e3d40dd4dfcef56b0c72f221`，工作分支为 `chore/dependency-upgrade-20261202`。升级范围覆盖根 workspace、全部 tracked workspace、`website`、`benchmark`、`packages/postcss-calc`、`demo` 下的 Web、issue 复现和 style-injector 项目、7 个独立模板，以及 Rust native 工具链。独立模板继续维护自己的 `pnpm-lock.yaml`，根 workspace 使用根锁文件。

本报告记录本轮实际变更和验证边界。完整的全端 demo 工作流与设备验收因本轮预检证据门禁未通过而未执行，不能以已通过的包构建或模板 smoke 代替。

## 已升级

根 `pnpm-workspace.yaml` 的正式 catalog 和根 `package.json` 的直接开发依赖已刷新，主要变化如下。

- PostCSS 运行时 catalog 经过 `8.5.34` 评估后保留在 `8.5.33`，Docusaurus peer override 同步固定为 `8.5.33`。Ubuntu Benchmark 反向复测显示 `8.5.34` 会使 weapp-vite 小程序 HMR RSS 增长约 `9–11%`，`8.5.33` 版本的门禁通过。待上游修复或独立复测满足退出条件后再升级。
- Oxc npm 包、`@oxc-project/types` 和 Rust native crate 已从 `0.160` 升至 `0.161`，Rust AST 访问逻辑已按 Oxc 0.161 的对象属性节点拆分完成迁移。
- `tailwind-merge` `3.7.1` 升至 `3.7.3`，`tailwind-variants` `4.0.2` 升至 `4.1.0`。
- ESLint `10.15` 升至 `10.16`，Vitest `5.1.1` 升至 `5.1.2`，Playwright `1.65.1` 升至 `1.65.2`。
- `repoctl` `6.6.4` 升至 `6.6.12`，Wrangler `4.168` 升至 `4.170`，`weapp-ide-cli` `6.4.6` 升至 `6.4.8`。
- weapp-vite 从 `7.10.0` 升至正式版 `7.13.0`，同步解析 `wevu@7.13.0`、`@weapp-vite/ast@7.13.0`、devframe `1.4.0` 和 `@devframes/agentic@1.4.0`，并将 Vite 8 catalog 升至 `8.4.1`、Rolldown 兼容覆盖升至 `1.3.4`。`@weapp-vite/miniprogram-automator` 已是 `1.5.8` 最新正式版。
- Oxc、PostCSS selector parser、autoprefixer、lru-cache、Rsbuild、Node 类型、Iconify、baseline-browser-mapping、undici、commitlint 与仓库维护的 ESLint/Stylelint 配置同步刷新。
- Lynx Rspeedy 范围从 `^0.19.0` 更新为 `^0.19.1`。
- `packages/postcss-calc` 的 `eslint-config-prettier` 从 `10.1.8` 升至 `10.1.9`。
- benchmark 的 `tailwind-variants` 从 `^4.0.2` 升至 `^4.1.0`，website 的同一依赖同步更新。

7 个模板均刷新独立锁文件和 workspace catalog。涉及 Babel 7 的模板将 `@babel/core`、`@babel/runtime`、`@babel/runtime-corejs3` 等依赖升至 `7.29.16`，模板消费的 `weapp-tailwindcss` 从 `5.7.7` 升至 `5.7.8`，`@weapp-tailwindcss/postcss` 的 minimum release age 排除同步到 `4.0.8`。模板范围包括以下项目。

- `mpx-tailwindcss-v4`
- `taro-vite-tailwindcss-v4`
- `taro-webpack-tailwindcss-v4`
- `uni-app-hbuilderx-tailwindcss-v4`
- `uni-app-tailwindcss-v4`
- `uni-app-webpack-tailwindcss-v4`
- `weapp-vite-tailwindcss-v4`

## 项目清单

依赖扫描包含根项目和所有 workspace manifest，以及 `demo/*` 和 `demo/web/*` 的全部 manifest。demo 范围覆盖 Gulp、Mpx、Taro Vite/Webpack、uni-app Vite/HBuilderX、uni-app x、weapp-vite、Web React/Vue/Nuxt/Rsbuild、issue 复现和三个 style-injector 项目。`starter/uni-app-vite` 作为独立模板入口单独核对。没有把目录名称当作框架判断依据，uni-app、Taro、Mpx 和 Web 目标均按依赖声明和构建脚本识别。

根 `package.json` 的 Node 约束仍为 `^22.23.4 || ^24.22.1 || >=26.12.1`，包管理器仍为 `pnpm@12.23.0`。所有根和模板锁文件均执行了冻结安装核对。

## uni-app 与 HBuilderX

11 个 npm uni-app/DCloud 项目分别运行了以下只读 UVM 查询，结果均成功返回。

```sh
pnpm dlx @dcloudio/uvm@0.3.1 latest --manager manual
```

本轮 UVM 正式配套核对结果如下。

- Vue 3/现代 uni-app 项目使用 `3.0.0-5030420261029002`。
- `templates/uni-app-webpack-tailwindcss-v4` 是专门覆盖 Vue 2/Webpack 的兼容模板，保留 `2.0.2-5030420261028001`。
- HBuilderX 内置编译器、uni-app x 原生 SDK 和运行基座属于独立工具链，未用 UVM 输出代替 IDE 版本核对。
- UVM 未覆盖的 `uni-uts-v1` 等包按项目实际声明单独保留，没有机械改为 npm `latest`。

## 已是最新、保留与阻塞

### 已是最新或已对齐

- 根 workspace、website、benchmark、`packages/postcss-calc` 和 7 个模板的依赖声明与锁文件已同步。
- Tailwind CSS `4.3.5`、Sass `1.107.1`、Storybook `10.6.8`、weapp-vite `7.13.0` 已按当前兼容矩阵核对。
- Taro、Mpx、React Native、Vite 和 uni-app 的多代工具链继续保留各自的 catalog、patch 和 fixture 边界。

### 保留

- Sass 与 `sass-embedded` 保留 `1.107.1`。更高版本的 Windows weapp-vite 分包 smoke 仍会进入 pure-JS fallback，并出现 `Dispatcher closed before compilation completed`。退出条件是上游修复并通过 Windows Node 22/24 的独立分包编译。
- Storybook 保留 `10.6.8`。weapp-vite 已从 `7.10.0` 升至正式版 `7.13.0`，并同步使用 Vite `8.4.1` 与 Rolldown `1.3.4`。
- Taro、Mpx、React Native、Vite 与历史 Tailwind 兼容 fixture 保留其精确版本和 patch。升级这些版本需要分别通过对应的 Webpack、HMR、Harmony、原生和旧版兼容回归。
- `templates/uni-app-webpack-tailwindcss-v4` 保留 UVM 推荐的 Vue 2/Webpack 正式配套，不与现代 uni-app 项目混用。

### 阻塞

- `pnpm --filter @weapp-tailwindcss/website build` 的 webpack 编译阶段成功，但 Docusaurus SSG 在 165 个路径失败，统一错误为 `useDocsPreferredVersionContext is called outside the <DocsPreferredVersionContextProvider>`。本轮没有把该依赖组合问题扩大为文档代码改动。
- demo static 基线更新入口 `pnpm e2e:update-snapshots` 受到当前 `tsx` 源码入口的 `@/compiler` 路径别名解析失败阻塞。绕过该入口调用底层采集器时，现有 Gulp/Mpx 产物出现与依赖升级无关的历史样式和图标编码差异，未将这些差异写入基线。

## 验证

### 通过

- `pnpm install --frozen-lockfile`
- `pnpm build:pkgs`，36 个构建任务成功
- website typecheck
- PostCSS 测试，195 个文件、2294 项通过、3 项跳过
- merge 测试，8 个文件、62 项通过
- 依赖更新范围回归，23 项通过
- canonical template smoke，4 项通过
- 11 个 UVM manual 清单查询
- `cargo check --manifest-path packages/weapp-tailwindcss/native/Cargo.toml`
- `pnpm templates:check-pnpm`
- `cargo check --manifest-path packages/weapp-tailwindcss/native/Cargo.toml`、`cargo test --locked`、`cargo clippy --locked --all-targets --all-features -- -D warnings`，Oxc `0.161.0`
- Oxc TypeScript 回归 151 项、weapp-vite 契约 10 项、当前 macOS arm64 native package ABI 验证、weapp-vite demo build 和 canonical template smoke 4 项

### 未通过或未执行

- website build 已通过。此前失败的根因是 Docusaurus 专用 PostCSS override 仍固定在 `8.5.32`，与本轮 catalog `8.5.34` 形成两套 plugin-content-docs peer 实例，SSG 时主题组件读取了不同的 React context。三个 Docusaurus override 已统一到 `8.5.34`，英文和中文生产构建均通过。
- `pnpm native:artifacts:verify` 读取到本机忽略目录中旧的 Oxc `0.160` 绑定 metadata，sourceDigest 与当前源码不一致。仓库规则禁止提交或手工改写本地二进制和摘要，跨平台 binding 需要 CI native 矩阵重新生成。
- 本轮扩展预检的微信 IDE、HBuilderX、iOS、Android、Harmony、Web、Rust 和 runtime 工具检查已通过，但 Chrome computer-use 证据未能按仓库格式保存。`verify` 因缺少 `computer-use.json` 失败，后续系统截图捕获到用户微信窗口，不能作为本轮证据。预检报告位于 `e2e/.artifacts/preflight/2c543403-17d6-46b6-93a1-91829b5f0ac1`。
- 由于 computer-use 预检失败，完整 demo workflow、设备阶段、全端 E2E 和完整 static 矩阵没有启动。五个代表性 `E2E_PROJECT_FILTER` static 命令曾被启动，但仓库入口仍收集完整 475 项测试并在共享 watchdog 上停留，已结束本次任务启动的进程，没有形成通过结论。
- 其余 demo 的全量 static 基线和多端验证仍未执行。此前临时采集产生的非依赖语义差异已撤销，工作树中不保留对应生成物。

### weapp-vite 7.13.0 定向复验

- npm registry 查询确认 `weapp-vite@7.13.0` 为当前 latest；workspace 和 canonical 模板冻结安装均通过。升级后的 Vite/Rolldown 解析为 `vite@8.4.1`、`rolldown@1.3.4`。
- `pnpm --filter @weapp-tailwindcss-demo/weapp-vite-tailwindcss-v4 build` 通过；输出主包 518 KB，独立分包 3.18 KB，普通分包 2.88 KB，packageA 731 B，packageB 896 B。
- weapp-vite 引擎、运行时与关闭契约测试 3 个文件、20 项通过；demo 的 `e2e/weapp-vite-tailwindcss-v4.test.ts` 5 项通过。
- canonical 模板构建 smoke 2 项通过，`starter/weapp-vite` 构建 smoke 2 项通过。
- `pnpm e2e:demo:matrix weapp-vite-tailwindcss-v4:weapp --update` 完整生产与 HMR 轮次通过，随后以禁止更新模式复验通过。静态产物与原语义基线相同，没有产生快照 diff。
- 构建时 weapp-vite 提示当前 `runner` config loader 将在 Vite 9 移除；Vite 8.4.1 构建成功，该弃用提示记录为后续升级提示。
- Playwright `1.65.2` 升级同步到 React Native、CSS compatibility 和 Website SEO 三条 workflow 的官方 `v1.65.2-noble` 镜像及 digest；CI 预装镜像合同测试 13 项通过。
- Docusaurus PostCSS peer override 修复后，`pnpm --filter @weapp-tailwindcss/website build` 的中英文生产构建均通过，`website/scripts/docusaurus-versions.test.mjs` 与 `website/scripts/check-config-docs.test.mjs` 共 5 项通过。
- repoctl `6.6.12` 将多个原生包的 version-only 说明合并为分组维护条目；同步更新 release-notes 回归断言，`packages/weapp-tailwindcss/test/ci/repoctl-release-notes.test.ts` 2 项通过。
- Benchmark 诊断记录：`weapp-vite 7.13.0` 与 `PostCSS 8.5.34` 组合在 Ubuntu 的 HMR RSS 反向确认中失败；临时回退 weapp-vite 到 `7.12.0` 仍失败，固定 PostCSS `8.5.33` 后该 shard 通过。正式分支保留 weapp-vite `7.13.0`，仅保留 PostCSS 性能 pin。

## Release 与后续

`pnpm release status` 已运行。除已有 `.changeset/warm-maps-add.md`、`.changeset/web-css-compat-policy.md` 和 `.changeset/web-official-css-parity.md` 外，本轮新增 `.changeset/native-oxc-161-migrate.md`，覆盖 Oxc native 迁移及固定发布组。根开发工具、website、benchmark、`packages/postcss-calc` 开发依赖和独立模板依赖更新不会触发 `create-weapp-vite` 联动。

weapp-vite 7.13.0 对应 demo 已完成定向 static/HMR 基线复验。其他受影响 demo 的静态基线和全端验收仍需在预检证据恢复后执行。跨平台 native binding 仍需在对应环境处理，不能由本轮已通过的包构建和模板 smoke 代替。
