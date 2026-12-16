# 2026-12-17 依赖增量升级记录

本轮基线为 `845e3479fb3809faee2e38fd974e9316ccc42763`，即合入 #1385、#1387 和 #1388 后的 `main`。范围是基于该基线重新核对正式版依赖，只纳入有兼容性依据且验证通过的增量。全仓既有清单、历史 fixture 与框架配套保留项见[上一轮完整审计](dependency-upgrade-20261214.md)及其逐项 [inventory TSV](dependency-upgrade-20261214.inventory.tsv)。

## 本轮升级

| 范围 | 依赖变化 | 验证结果 |
| --- | --- | --- |
| workspace 通用依赖 | `magic-string` `^1.4.5` → `^1.5.0` | workspace 构建与核心包测试通过 |
| workspace 工具 | `tar` `^8.1.8` → `^8.1.9`，`turbo` `^2.11.14` → `^2.11.16` | 根目录 frozen install 与 workspace 构建通过 |
| 图标和样式元数据 | `@iconify-json/lucide` `^1.2.166` → `^1.2.167`，`mdn-data` `2.38.1` → `2.39.0` | CSS compat 新映射及 135 项测试通过 |
| Storybook | `@storybook/addon-a11y`、`@storybook/addon-docs`、`@storybook/react`、`@storybook/react-vite`、`storybook` `^11.0.5` → `^11.0.7` | UI 64 项测试和静态构建通过，Storybook CLI 生成的 `.storybook/storybook.lock` 已纳入 |
| 编译和网站工具 | `@swc/core` `^1.16.30` → `^1.16.31`，`wrangler` `^4.173.1` → `^4.174.0` | workspace 构建通过 |
| Lynx 工具链 | `@lynx-js/rspeedy` `0.19.3` → `0.19.4`，`@lynx-js/tasm` `0.0.53` → `0.0.56`，`@lynx-js/types` `4.4.2` → `4.5.0` | 双 demo 测试 249 项通过，静态证据 118 项重建，相关 E2E 81 项通过 |
| 独立模板 Babel | Mpx、Taro Vite 和 Taro Webpack 的 `@babel/core` `7.29.19` → `7.29.20`；Mpx 的 runtime 插件、preset 与 corejs runtime 对齐 `7.29.20`；Taro 和 uni-app Webpack 模板的 `@babel/runtime` `7.29.19` → `7.29.20` | 受影响模板构建 smoke 通过 |
| GitHub Actions | checkout `v5`/`v6` → `v7`，setup-node `v4`/`v6`/旧 v7 SHA → `v7`，download-artifact `v4`/旧 v8 SHA → `v8`，github-script `v7` → `v9`，cache `v4`/旧 v4 SHA → `v6`，Codecov `v5` → `v7`，pnpm action `v4`/旧 v6 SHA → `v6` | 工作流回归 56 项通过；CI 断言已同步到新引用，upload-artifact 保持 v7 |

`mdn-data` 生成的属性映射新增 `text-autospace-size`、`text-decoration-skip-spaces` 和 `view-transition-group`。根锁文件及五份发生变化的独立模板锁文件均通过 frozen-lockfile 检查。

## 有依据的版本保留

- `@oxc-project/types` 与 `oxc-parser` 保留 `^0.162.0`。升级到 `0.163.0` 后，Taro Vite 基准的插件 HMR 中位数相对基线增加 29.4%，P95 增加 31.6%，超过 5% 性能门禁，见 [Benchmark run 49870456391](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/49870456391)。回到 `0.162.0` 的诊断 run 中，插件 HMR 中位数相对基线下降 10.4%，性能门禁通过，见 [Benchmark run 49879080982](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/49879080982)。后续在同一基准和性能门禁通过后再评估升级。
- `@lynx-js/react-rsbuild-plugin` 保留 `0.22.7`。`0.22.8` 引入的 `template-webpack-plugin@0.16.13` 会导致 Tailwind `@reference` 静态生成回归。待上游修复后重新生成 118 个静态用例并通过 Lynx 构建回归，再评估升级。
- 五个 Taro、Mpx 和 uni-app 独立模板将 `weapp-ide-cli` 对齐到 `5.4.12`。仓库模板升级脚本明确以主版本 5 解析此工具。npm 当前 `latest` 为 `6.4.9`，其 Node 要求提高到 `^22.23.4 || ^24.22.1 || >=26.12.1`，而 `5.4.12` 支持 `^20.19.0 || >=22.12.0`。保留主版本 5 以维持模板当前 Node 工具链范围，只有模板统一提升最低 Node 版本并验证各构建后才重新评估。版本信息见 [npm 发布记录](https://www.npmjs.com/package/weapp-ide-cli?activeTab=versions) 和 [`scripts/update-template-deps.ts`](../../scripts/update-template-deps.ts)。
- 其余旧版本 fixture、框架 peer 和工具链锁定沿用上一轮审计，未静默移除或改写。

## 本地验证

| 命令 | 结果 |
| --- | --- |
| `pnpm install --frozen-lockfile` | 通过，Node `24.22.3`、pnpm `12.29.0` |
| `pnpm build:pkgs` | 36/36 通过 |
| `CI=1 pnpm --filter weapp-tailwindcss test` | 699 个测试文件通过，7,601 项通过，36 项跳过 |
| `CI=1 pnpm --filter @weapp-tailwindcss/css-compat test` | 6 个测试文件通过，135 项通过 |
| `CI=1 pnpm --filter @weapp-tailwindcss/ui test --update=none` | 7 个测试文件通过，64 项通过 |
| `CI=1 pnpm --filter @weapp-tailwindcss/ui storybook:build` | Storybook 11.0.7 构建通过，保留一条 extensionless import 与大 chunk 警告 |
| typography、tailwindcss-injector、engine 定向测试 | 分别 37、29、214 项通过 |
| 核心包 `build` 与 Webpack generator 相关三组测试 | 构建和 ESLint 通过，34 项回归通过 |
| 两个 Lynx demo 的 `test --update=none` | 23 个文件 247 项和 promo 2 项通过 |
| `pnpm e2e:lynx:static:update` 与两个静态证据回归 | 118 项重新生成，81 项通过 |
| PR head `4bfaaea` 的 Lynx 原生双端报告审查 | Android 54 项 supported、64 项 unsupported；iOS 53 项 supported、65 项 unsupported。结论与上一份报告一致，仅更新到 `rspeedy` 0.19.4、`lynxTypes` 4.5.0 的版本身份与原始证据引用，已使用 `pnpm e2e:lynx:update` 成对刷新 `e2e/lynx/reports` 与兼容基线 |
| `e2e/react-native-ios-capture-readiness.test.ts` | 改用实际的临时文件加 rename 发布认证 context，避免 CI 轮询读到半写入 JSON；相关 context/readiness 30 项定向测试通过 |
| 七个独立模板各自在目录执行 `pnpm install --frozen-lockfile` | 全部通过 |
| 按本轮受影响模板筛选的 `pnpm e2e:templates` | 50 项通过，覆盖 Mpx、Taro Vite/Webpack、uni-app 与 uni-app Webpack 构建 |
| `pnpm agents:check` 与 `git diff --check` | 通过 |

核心包首次单独测试时，发布入口契约用例因工作区尚未构建 CLI `dist` 产物而失败。执行 `pnpm build:pkgs` 后重跑，核心包全量测试通过。该首轮环境前置差异在此保留，未把失败当作产品回归。

本地没有启动全仓多端 E2E。相关设备、IDE 和计算机使用预检未在本轮执行。远端结论以 PR 当前 head 的 GitHub 检查为准。

工作流测试文件默认被 ESLint 忽略。使用 `--no-ignore` 对照基线与当前文件均报告 56 条既有诊断，规则计数和诊断内容一致，没有新增诊断。新增的核心源文件与被忽略的 release workflow 测试文件 ESLint 检查通过。
