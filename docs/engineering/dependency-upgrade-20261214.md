# 2026-12-14 全仓依赖升级审计

本轮基线为 `5dc0f2638e130a3ac4e095e241979fdd05a6c0be`。报告覆盖根项目、全部 workspace、demo（含 Web、issue 复现和 style-injector）、starter、7 个独立模板、e2e fixture、示例和 Rust native。依赖清单按 [工程流程](agent-workflow.md#全面依赖升级) 生成，静态输出变化保留在对应 e2e 快照中。

## 清单范围

- 108 份 tracked npm manifest，其中 92 份包含 1995 条依赖声明，506 个包身份。完整逐项清单见 [inventory TSV](dependency-upgrade-20261214.inventory.tsv)，项目汇总见 [projects TSV](dependency-upgrade-20261214.projects.tsv)。
- 本轮结果为 643 条已升级，845 条在本轮正式配套范围内，507 条保留。保留项包含 170 条工作区链接、27 条消费端 peer 契约、39 条历史源码夹具声明，以及受框架和验证结果约束的依赖。按各自 importer 比较基线与最终锁版本，剔除 peer 哈希。保留主版本但更新补丁的项目归入保留，实际版本变化见清单末两列。没有把 alpha 或 npm latest 当作正式编译器目标。
- DCloud UVM 逐项目输出见 [uvm JSON](dependency-upgrade-20261214.uvm.json)。风险、peer 和 outdated 摘要及原始审计 SHA256 见 [risks JSON](dependency-upgrade-20261214.risks.json)。

## 主要升级

- 根工具链、catalog、workspace 和 7 个模板锁文件已刷新到本轮正式版本。Taro 4.3.1 升至 4.3.3，Mpx 2.2/2.11 系列升至 2.3.0/2.11.3，Storybook 10 升至 11，项目级 Stylelint 升至 18.2.0，Lefthook 升至 2.3.3。
- Storybook MDX 已迁移到 `@storybook/addon-docs/blocks`，并补齐 docs addon。Mpx demo 的 ESLint 9 入口已显式启用 legacy 配置，加入 `cross-env` 和 parser 定位，lint 已通过。
- Rust native 的 Cargo manifest 和 lock 已同步更新。Taro、Mpx、Nitro、Webpack 等仍需本地行为修复的上游版本保留精确 patch，patch 文件与锁中的版本一一对应。
- uni-app 现代项目按 UVM 0.3.1 的正式清单使用 `3.0.0-5030920261208003`，旧版 Webpack/Vue2 模板使用 `2.0.2-5030920261208001`。UVM 只读查询，没有改写 HBuilderX 内置工具链。

## 临时上游补丁追踪

本轮按补丁涉及的方法、错误信息和包版本查询了上游 Issue/PR，没有找到可直接关联的已合入记录；查询到的相近 Taro Harmony Issue 与本补丁不符，故不作为来源。补丁均以精确版本登记。上游正式版包含等效修复后，移除对应补丁及所有 workspace 的 patchedDependencies/锁记录，再运行该行所列回归。

| 精确补丁 | 上游来源 | 本地验证范围 | 移除条件 |
| --- | --- | --- | --- |
| `@mpxjs/vue-cli-plugin-mpx@2.3.0`、`@mpxjs/webpack-plugin@2.11.3` | [Vue CLI 插件 2.3.0](https://www.npmjs.com/package/@mpxjs/vue-cli-plugin-mpx/v/2.3.0)、[Webpack 插件 2.11.3](https://www.npmjs.com/package/@mpxjs/webpack-plugin/v/2.11.3) | Mpx demo lint/build 与独立 Mpx 模板 Weixin build 通过；最终模板 smoke 52/52 通过。 | 上游分别修复 watch 首轮就绪后的错误上报、symlink 配置解析及 Webpack 公共导出兼容后，删除对应补丁并重跑 Mpx 验收。 |
| `webpack@5.113.0` | [Webpack 5.113.0 HMR 源码](https://github.com/webpack/webpack/blob/v5.113.0/hot/only-dev-server.js) | 独立 Mpx 模板 Weixin build 与 52 项模板 smoke 通过；HMR 行为和修复边界见 [Webpack HMR 复盘](lessons/webpack-hmr-and-macos-zombie-cleanup.md)。 | 上游保留 `hot.check(options)` 等效修复并通过该复盘中的真实 watch/HMR 回归后，移除补丁。 |
| `@tarojs/plugin-framework-react@4.3.3`、`@tarojs/plugin-framework-vue3@4.3.3` | [React framework](https://github.com/NervJS/taro/tree/v4.3.3/packages/taro-framework-react)、[Vue 3 framework](https://github.com/NervJS/taro/tree/v4.3.3/packages/taro-framework-vue3) | React Taro Vite 严格构建与 Taro 模板 smoke 通过；Vue 3 framework 补丁没有单独运行目标构建。 | 两个 framework 均在对应 Vite/Harmony 入口上提供等效 API 注入修复，并通过 React、Vue 3 构建回归后，分别移除。 |
| `@tarojs/plugin-platform-harmony-hybrid@4.3.3` | [Harmony hybrid plugin](https://github.com/NervJS/taro/tree/v4.3.3/packages/taro-platform-harmony-hybrid) | 冻结安装通过；本地未执行 Harmony IDE/设备构建，运行行为待远端 CI 或具备工具链的环境验证。 | 上游按实际 compiler 选择 Vite/Webpack 配置的修复进入正式版，且 Harmony 构建回归通过后移除。 |
| `@tarojs/vite-runner@4.3.3` | [Vite runner](https://github.com/NervJS/taro/tree/v4.3.3/packages/taro-vite-runner) | Taro Vite 严格构建及模板 smoke 的 H5、Weixin 目标通过。 | 上游保留 buildAdapter 传递与 modifyViteConfig 行为，并通过 H5、Weixin 回归后移除。 |
| `@tarojs/rn-runner@4.3.3` | [React Native runner](https://github.com/NervJS/taro/tree/v4.3.3/packages/taro-rn-runner) | 冻结安装通过；本轮未启动 Taro RN runner，因此 CLI 解析与子进程路径仍待专门运行验证。 | 上游使用消费者项目解析 React Native CLI 的等效实现进入正式版，并通过 runner 启动回归后移除。 |
| `nitropack@2.14.0` | [Nitro 2.14.0](https://www.npmjs.com/package/nitropack/v/2.14.0) | 已有 `2.13.6` 补丁原样迁移到 `2.14.0`；冻结安装通过，未单独执行 Nuxt/Nitro 构建。 | Nitro 上游对 resolve 后的 module id 规范化 inline 匹配并通过 Nuxt 构建回归后移除。 |

## 保留和阻塞

- 官网保留 PostCSS 8.5.33。根项目显式声明 sharp 0.35.6 以统一 Webpack 和 Mpx 模块实例，详见[升级后检查插件实例和跨机器基线](lessons/dependency-upgrade-peer-instances.md)。
- Taro RN 的 issue-951 工程保留 Stylelint 16.10.0，规则依赖 16.11 移除的私有接口。Gulp demo 和 starter 继续精确使用 gulp-typescript 6.0.0-alpha.1，正式版 5 的路径大小写处理不满足现有管线，待正式版修复后复验。

- `lilconfig@3.1.4` 与 `postcss-selector-parser@7.1.7` 保留此前 HMR 性能回归基线。`tailwindcss@4.3.4` 保留 issue-1241 旧版兼容夹具。
- `cross-spawn@7.1.2` 保留给 Node 20 的 HBuilderX runner。Taro Webpack 继续使用 Webpack `5.91.0`，因为 Taro 4.3.3 的 webpack5 runner 和 prebundle 都是精确 peer。Taro Vite 继续使用 Vite 4、React 18 和 refresh 0.14。
- Taro lint 保留 ESLint 8、React hooks 4、Vue plugin 8。Mpx workspace demo 使用 ESLint 9 legacy 配置，独立模板保留 ESLint 8.57.1 和 stylistic 插件 3.1.0，因为契约测试要求模板隔离地解析该组合，插件 4.x 要求 ESLint 9 及以上。TypeScript 保留 6，原因是当前 TypeScript ESLint parser 的 peer 上限为 `<6.1.0`。旧版 uni-app/Webpack 模板保留 Vue 2.6.14 和 compiler 2.6.14，满足 composition-api 的 peer。
- UVM 正式配套中的 Vue 3.4.21、Vite 5.2.8 和 DCloud 编译器没有替换成 npm latest。独立模板和 fixture 的每项保留原因可在 inventory TSV 查询。
- 当前 peer 检查仍有框架传递 peer 警告，主要涉及 legacy Tailwind children、Nuxt kit、Rspack optional peer、Taro webpack-dev-server、uni-app fixture 和 Babel 7/8 混用。详见 risks JSON。
- 依赖安全审计仍报告未修复或只能随上游框架迁移解决的漏洞。根锁本轮统计为 low 21、moderate 105、high 126、critical 6。该结果已保留，未通过 override 或降低门禁掩盖。

## 验证

| 范围 | 结果 | 说明 |
| --- | --- | --- |
| Lynx 双端基线 | 已重放 | [托管双端报告](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/49299752073) 在旧基线比较处失败。iOS、Android 各 118 项结论一致，差异为 4 个工具包版本与目录哈希。使用双端原始证据执行 `pnpm e2e:lynx:update`，重放后与两份报告完全匹配，104 项证据测试和 247 项示例测试通过。 |
| Mpx 与官网 | 通过 | Mpx 单测 23 项，中英文官网构建通过 |
| tar 8 和浏览器契约 | 通过 | 4 个测试文件合计 83 项，真实浏览器与设备结果另见 PR |
| 根 `pnpm install --frozen-lockfile` | 通过 | Node 24.22.3，pnpm 12.29.0 |
| 7 个独立模板 frozen install | 通过 | 每个模板在自身目录执行 |
| Mpx demo lint | 通过 | `ESLINT_USE_FLAT_CONFIG=false pnpm --filter @weapp-tailwindcss-demo/mpx-tailwindcss-v4 lint` |
| Taro 4 个使用 Stylelint 18 的 workspace demo 与 2 个独立模板 Stylelint | 通过 | Stylelint 18.2.0，空输入允许 |
| Storybook 11 build、UI 定向测试、Rust cargo test | 通过 | 受影响闭包的定向验证已完成 |
| 模板 build smoke | 通过 | `pnpm e2e:templates`，52 项通过 |
| canonical template build smoke | 通过 | `pnpm e2e:canonical-templates`，4 项通过 |
| static 快照 | 已更新并复验 | `pnpm e2e:apps-generator`，12 项通过，uni-app Vite 输出基线随工具链变更更新。对 uni-app-vite-tailwindcss-v4 的 web 和 web-compact 单独执行 `pnpm e2e:apps-generator:u` 和 `CI=1 pnpm e2e:apps-generator --update=none`，复验通过，归一化后只改变标记路径和字节数 |
| peer 兼容性检查与依赖漏洞审计 | 非零 | 结果和 SHA256 见 risks JSON，未伪造为通过 |
| 全端预检 | 阻塞 | 本轮忽略目录 `e2e/.artifacts/preflight/7eba6e5e-6f1b-416e-bc71-befbdda797b8/report.md` 中记录微信 IDE、HBuilderX、模拟器和 computer-use 缺证 |

全端预检阻塞期间没有启动本地全仓或设备矩阵测试。普通 CI 和定向验证不受该门禁影响。

## 复查条件

下一轮应在同一 HMR 热路径复测 selector parser 和 lilconfig，补齐 Taro/uni-app 上游框架迁移后再评估 Babel 8、TypeScript 7、React 19、Vue 3 和 ESLint 10。DCloud 版本按新的 UVM 正式清单复核，HBuilderX 内置链路需要独立 IDE 证据。
