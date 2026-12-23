# 2026-12-23 全仓依赖增量升级

本轮比较基线为 `0a5e19e4d1094e616426a0546b11e19cadd44e8c`。本报告接续[2026-12-14 全仓审计](dependency-upgrade-20261214.md)和[2026-12-17 增量记录](dependency-refresh-20261217.md)，不重写未变化依赖的既有保留理由。本轮逐项差异见 [inventory TSV](dependency-refresh-20261223.inventory.tsv)，记录根 workspace 与独立模板锁文件中每个变化 importer 的声明和解析版本。

## 覆盖范围

- 覆盖根项目、workspace 包、全部 demo（含 Web、issue 复现和 style-injector）、starter、e2e fixture、examples、website 与 7 个独立模板。
- 逐项清单包含 205 条直接依赖记录，覆盖 50 份 manifest；其中 133 条保留为解析版本升级，72 条标记保留，涵盖性能/兼容性约束与只调整声明范围的情况。锁文件中的 peer 上下文变化不计作独立依赖升级。
- 根锁文件和 7 个独立模板锁文件均在相应目录更新并通过 frozen install。未把 `submodules/tailwindcss-mangle` 加入 workspace、锁文件或发布流程。
- 本轮仅准备一个源码依赖升级 PR，并为 8 个公开包的生产依赖变化添加中文 change intent。不会在本轮直接创建受管版本 PR或发布 npm；合并后由仓库流程生成版本 PR，再按审批流程处理。

## 主要升级

| 范围 | 基线 | 当前 | 说明 |
| --- | --- | --- | --- |
| pnpm | 12.29.0 | 12.30.1 | 根与 7 个模板的 packageManager、锁文件同步。 |
| Babel 8 工具链 | 8.0.6–8.1.2 | 8.1.8–8.1.9 | 更新 workspace parser、traverse、types、generator 与 Babel 7 项目配套。 |
| Vite 8 | 8.4.1/8.4.2 | 8.4.5 | 更新 catalog、独立 Web demo 和依赖合同。 |
| weapp-vite / Rolldown | 7.14.0 / 1.3.4 override | 7.15.0 / 1.5.1 | 移除旧版引擎固定，按新正式依赖图对齐 framework 与 Vite。 |
| Webpack | 5.113.0 | 5.114.2 | 根、非 Mpx demo、website 和相关工具升级；Mpx 链路因 Windows Node 22/24 repeated watch 与 benchmark 触发 `QueueStoppedError`，保留 5.113.0 并移除该模板的 5.114.2 补丁登记。 |
| weapp-ide-cli | 5.4.12 | 6.4.10 | 7 个独立模板跟随根 catalog 更新，并同步根 Node engines；模板更新脚本改为读取共享 catalog。 |
| Lynx | react 0.130.0、plugin 0.22.7、rspeedy 0.19.4、tasm 0.0.56 | react 0.130.1、plugin 0.22.9、rspeedy 0.19.5、tasm 0.0.58 | 更新两份 Lynx 示例和 package adapter。TASM 0.0.58 的 WASM JS 仍遗漏 `css_diagnostics`，迁移精确版本补丁并通过非空 selector 诊断回归，同时刷新 iOS/Android 报告与双端 baseline 的版本身份。 |
| 测试与工具 | fast-check 4.11.0、ts-morph 28.0.0、Storybook 11.0.7 等 | fast-check 5.0.1、ts-morph 29.1.0、Storybook 11.1.0 等 | 同步 Babel preset/runtime、TypeScript ESLint、PostCSS selector parser、lru-cache、magic-string、tar、wrangler、浏览器工具和相关直接声明。 |

Tailwind CSS 版本在 Lynx 诊断快照所涉路径中保持不变。升级后的 TASM 实际 bundle 保留 encoder 输入里已有的 `html, :host` 字体与行高规则，因此快照中仅增加该条输出；已限定更新 `e2e/__snapshots__/lynx-diagnostics-build.test.ts.snap`，之后的无更新复验通过。

## 保留与工具链核查

- DCloud UVM 0.3.1 的 `latest --manager manual` 在 11 个有效 uni-app CLI 项目中返回当前已配套的正式通道版本。现代 CLI 项目为 `3.0.0-5030920261208003`，旧 Webpack/Vue 2 模板为 `2.0.2-5030920261208001`。HBuilderX 实际内置版本单独核对为 5.39.2026120809，Vite 与 UTS 内置工具链分别为 5.39.2026120821.0734 和 5.39.2026120821.0739。
- `e2e/issue-1241/fixture` 有意保留旧 DCloud 版本以覆盖兼容行为。UVM 将它判为 `Invalid project`，因为该目录只是测试 fixture，不是 UVM 可识别的独立 uni-app 工程；没有据此改写其历史版本。此项属于 UVM 不适用，不能记录为 UVM 通过。
- 独立模板此次随工具升级 `weapp-ide-cli` 至 6.4.10，Node engines 对齐根项目。Node 20 不在该 CLI 的支持范围，因此模板 `package.json` 现明确声明与根项目相同的 Node 范围。
- 既有 HMR 性能锁定、旧版本兼容 fixture、框架 peer 和 UVM/HBuilderX 配套保留沿用此前审计，不因通用更新命令而解除。Mpx benchmark 观察到 `postcss-selector-parser` 7.2.1 的插件耗时相对 7.1.7 基线回归 9.3%，本轮恢复原有 7.1.7 override。TASM 与 Webpack 两个临时补丁均注明精确版本和移除条件。
- Mpx 的 `webpack` 固定为 5.113.0。5.114.2 在 Windows Node 22/24 的 repeated watch 以及 benchmark 中稳定复现 `QueueStoppedError: Queue was stopped`，本地 macOS Node 24 使用 5.113.0 完成 production、initial、replace、add、restore 全流程。待上游 Mpx/webpack 修复并通过 Windows repeated watch 与 benchmark 后，再评估恢复升级。
- Taro Vite 和 Taro Webpack 的 Babel 7.29.21 工具链在本轮 PR 基准中分别出现冷构建约 +11.22% 和 +5.48% 的回归。将 `@babel/core`、React preset 和 runtime catalog 恢复到 7.29.7/7.29.10，并同步 Taro Vite 与 issue-951 的直接 Babel 声明后，以 3 次 build、5 次 HMR 复测，Taro Vite 冷构建 +1.00%、HMR P95 +2.51%，插件 build -1.14%、HMR 插件 P95 0.00%；Taro Webpack 冷构建 +2.62%、HMR P95 -0.30%，插件 build -1.05%、HMR 插件 P95 -1.63%。两套性能门禁均通过。待上游 Babel 新正式版在这两套 Taro 基准中通过门禁后，再评估恢复升级。
- CI 暴露 macOS 已退出进程组的 `EPERM` 清理竞态，原实现会把仅含僵尸成员的组误判为未回收。收尾现在只在 macOS `EPERM` 后检查目标组的进程状态，确认组为空或只含僵尸后才继续；活进程、无效快照和快照读取失败仍然失败。

## 验证

| 范围 | 结果 | 说明 |
| --- | --- | --- |
| 根与模板依赖安装 | 通过 | `pnpm install --frozen-lockfile`，7 个独立模板分别通过 frozen install。 |
| Babel 基线候选性能对照 | 通过 | Taro Vite 与 Webpack 各执行 3 次 build、5 次真实 watch HMR，运行 `benchmark/version-compare/scripts/run-matrix.mjs` 并以 `ci-report.mjs` 性能门禁复核，均 0 违规。 |
| Babel 基线候选 Taro 构建 | 通过 | `TARO_BUILD_STRICT=1 pnpm --filter @weapp-tailwindcss-demo/taro-vite-react-tailwindcss-v4 build` 与对应 `taro-webpack-react` 命令均成功。 |
| macOS 进程组清理回归 | 通过 | 本机 macOS arm64 复现仅僵尸组 `EPERM`，确认活进程/异常快照仍拒绝放行；e2e 进程树 11 项与信号 helper 14 项通过，相关脚本 ESLint 通过。 |
| 包构建 | 通过 | `pnpm build:pkgs`，36/36。 |
| demo 静态构建矩阵 | 通过 | 76 个文件，1,259 项。 |
| 模板构建 smoke | 通过 | 52 项。 |
| canonical 模板 smoke | 通过 | 4 项。 |
| Mpx lint | 通过 | 受影响 demo 的 Mpx lint 命令通过。 |
| 模板 pnpm 契约 | 通过 | `pnpm templates:check-pnpm`，7 个模板与根 packageManager、Node engine 和 weapp-ide-cli catalog 一致。 |
| Lynx WASM/构建诊断 | 通过 | `lynx-css-defaults`、`lynx-encoder-values`、`lynx-diagnostics-build` 合计 29 项，使用无更新模式复验；新增 WASM selector 诊断非空。 |
| 发布计划 | 通过 | 新增 `.changeset/tall-turtles-play.md` 覆盖 `typography`、`css-compat`、`postcss-calc`、`postcss`、`react-native`、`tailwindcss-injector`、`weapp-tailwindcss` 与 `wetw`；`pnpm change check` 和 `pnpm release status` 均通过，后者识别其直接意图及依赖/fixed 传播。未执行版本写入或发布。 |
| ReactLynx 静态兼容证据 | 通过 | `pnpm e2e:lynx:static:update` 按当前依赖构建并更新 118 个 case 的工具链身份与 catalog hash；`CI=1 pnpm --filter @weapp-tailwindcss/example-react-lynx test --update=none` 复验 23 个文件、247 项全部通过。 |
| DCloud UVM | 部分通过 | 11 个 UVM 有效工程通过，issue-1241 历史 fixture 因工程形态不受 UVM 支持而阻塞。 |
| 全端预检 | 阻塞 | 微信 IDE 服务拒绝连接且对应开发者工具正在被其他活动会话使用；Android 没有在线目标。HBuilderX、iOS、Harmony 与 Web 探针通过。没有切换、关闭或重启其他会话。 |
| `pnpm agents:check` | 通过 | 70 条规则、493 份文档、1,372 个命令条目，0 错误。 |
| `git diff --check` | 通过 | 无空白错误。 |

预检报告在本机忽略目录 `e2e/.artifacts/preflight/b716ab55-b825-4295-b94d-f7962cf32e7e/report.md`。Lynx 静态兼容证据更新和示例包回归不依赖设备，已单独完成。因微信 IDE 与其他活动会话冲突、Android 目标未就绪，未运行本地全端 E2E 或全面验收。该结果不是预检通过，也不替代 hosted PR CI。远端 CI 尚待本 PR 创建后逐个检查当前 head。

## 后续处理

本地全端验收若继续，需在当前微信开发者工具空闲且已有登录态服务可验证时，为本任务选择唯一 Android API 35 目标，重新执行全端 prepare、当前会话 computer-use 证据和 verify。静态证据更新及对应示例测试已通过。本轮使用的旧预检报告不可复用。
