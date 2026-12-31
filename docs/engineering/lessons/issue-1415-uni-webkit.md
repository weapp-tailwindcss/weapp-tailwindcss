---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/issues/1415
baseline: 13ca635ac30b9e8a49d62ef7782c8ba7fba5b026
regressions:
  - packages/postcss/test/author-webkit.test.ts
  - packages/weapp-tailwindcss/test/bundlers/framework-webkit.test.ts
  - packages/weapp-tailwindcss/test/bundlers/vite-css-transform-task.unit.test.ts
  - e2e/uni-app-vite-tailwindcss-v4.test.ts
  - e2e/apps-generator-mode-compare.test.ts
  - e2e/issue-1286-webkit-properties.test.ts
---

# uni-app 全局 @apply 规则的 WebKit 声明保留

## 症状

在独立项目安装 npm 正式包 weapp-tailwindcss 5.9.0，实际解析到 @weapp-tailwindcss/postcss 4.1.4。
使用 Node 24.22.1、pnpm 12.30.1、Vite 5.2.8、Tailwind CSS 4.3.5 和 uni-app 3.0.0-5030920261208003。
从全局脚本导入 [Issue #1415](https://github.com/weapp-tailwindcss/weapp-tailwindcss/issues/1415) 的入口 CSS，
执行 `pnpm exec uni build -p mp-weixin`。每个带 touch-action 的 button 规则都缺少手写的
-webkit-tap-highlight-color、-webkit-user-select 和 -webkit-appearance，标准属性仍在。

## 根因与纠正

在 Vite 内存构建中，空操作 PostCSS 插件也会触发框架重放。显式名单在首次编译时有五项，
后续清理却只读到文件级选项，名单为空。默认模式下，混合 @apply 的手写声明更早就被按生成内容裁剪。
在生成来源中按规则上下文、属性、值与优先级记录作者声明，按本轮配置快照传递至 graph、legacy、
框架副本合并和最终清理。只保护仍然存在且匹配的声明，保留原有顺序，兼容模式仍使用严格策略。
已编译的局部 @apply 资产使用当前生命周期保留的原始输入。未向全局名单添加任何属性。

## 验证

基于上述提交加本次改动。最初框架回归 8 项中 6 项失败，局部 apply 回归也在修改前失败。
补充空名单、条件规则、连续请求和自动前缀对照后，以下 16 个测试文件共 601 项通过。

```sh
CI=1 pnpm --filter @weapp-tailwindcss/postcss exec vitest run test/author-webkit.test.ts test/mini-program-prefixes.test.ts test/webpack-css-transforms.test.ts --update=none --coverage.enabled=false
CI=1 pnpm --filter weapp-tailwindcss exec vitest run --update=none --coverage.enabled=false test/bundlers/framework-webkit.test.ts test/bundlers/vite-css-transform-task.unit.test.ts test/bundlers/framework-css-composition.test.ts test/bundlers/framework-postcss.unit.test.ts test/bundlers/webkit-prefixes.unit.test.ts test/bundlers/framework-web-units.test.ts test/compiler/core-compiler-webkit-prefixes.test.ts test/bundlers/generator-css.unit.test.ts test/bundlers/vite-plugin.bundle.unit.test.ts test/context/compilation-profile.test.ts test/bundlers/vite-processed-css-assets.unit.test.ts test/ci/generation-ownership.test.ts test/ci/architecture-contract.test.ts
```

通过 `pnpm build:ci` 准备依赖，改动后分别执行 `pnpm --filter @weapp-tailwindcss/postcss build` 和
`pnpm --filter weapp-tailwindcss build`。独立项目将插件指向本工作树的构建入口，分别验证入口 CSS 和
单独导入的 @reference 样式。微信 graph、微信 legacy 和支付宝 graph 各验证原名单、默认、兼容加名单、
兼容无名单，合计 24 组生产构建。微信开发态另检查原配置。按规则检查透明点击高亮、两项 none、标准声明、
伪元素和工具类展开结果。兼容无名单对照删除三个前缀属性。

定向重建 uni-app-vite-tailwindcss-v4 的普通 static 和生成对照，18 与 17 个快照无受跟踪差异。
分别将命令末尾的 `-u` 改为 `--update=none` 复验，2 与 12 项通过。首次把更新参数放在文件名前时
Vitest 扩大了收集范围，已停止并核对工作树，以下命令每次只收集一个文件。

```sh
CI=1 E2E_SKIP_OPEN_AUTOMATOR=1 E2E_PROJECT_FILTER='^uni-app-vite-tailwindcss-v4$' E2E_GENERATOR_PLATFORM_FILTER='^(weapp|web|web-compact)$' pnpm exec vitest run -c e2e/vitest.e2e.config.ts --coverage.enabled=false e2e/uni-app-vite-tailwindcss-v4.test.ts -u
CI=1 E2E_SKIP_OPEN_AUTOMATOR=1 E2E_PROJECT_FILTER='^uni-app-vite-tailwindcss-v4$' E2E_GENERATOR_PLATFORM_FILTER='^(weapp|web|web-compact)$' pnpm exec vitest run -c e2e/vitest.e2e.config.ts --coverage.enabled=false e2e/apps-generator-mode-compare.test.ts -u
```

主包强制类型检查通过。PostCSS 包使用 `pnpm exec tsc -p tsconfig.build.json --noCheck false --noEmit --emitDeclarationOnly false`
仍报 16 项诊断，使用同一 TypeScript 编译器与基线源码对照，文件、位置、错误码及消息均一致。

## 性能复查

[首轮性能分片](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/52783477760/job/163378776887)
在 weapp-vite 微信项目上报告 HMR 峰值与稳态 RSS 超过 5% 门限，反向复测分别增加 6.38% 和 10.16%。
该样例没有手写 WebKit 属性。后续限定框架重放只接收必要前缀信息，普通请求不追加配置，不创建来源集合。
以独立回归验证没有名单或来源的请求不携带额外选项。首轮数据不足以证明具体分配来源，保留门禁和复测条件。

## 适用边界

本次只验证编译产物，未验证 IDE、设备点击效果或全仓多端环境。第三方插件主动删除的声明不会被补写。
仅在来源规则和声明可确认时保护前缀，无法解析的来源沿用原处理流程。

## 规则评估

现有生成来源、PostCSS 归属和静态基线规则已覆盖本次问题。保留自动化反例，不增加文件名或属性特例。

## 版本 PR #1417 的 Taro 快照复查

### 症状

合并 #1416 后，main 提交 `85b4aa47590c2fd6ec811baa40ce236ff5821e95` 的
[静态分片 3/6](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/52794777287/job/163417351267)
和[生成模式对照](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/52794777287/job/163417351715)
各有一项微信快照失败。此前只重建了 uni-app 夹具，遗漏了使用同一前缀处理逻辑的 Taro Webpack React 夹具。

### 根因与纠正

框架合并时会按选择器与完整声明匹配重复规则。保留手写 WebKit 声明后，
`.issue-1286-icon` 在产物中恢复到 `.issue-940-app-class` 和 `.issue-941-bg-image` 之前，
与 `demo/taro-webpack-react-tailwindcss-v4/src/app.css` 中三者的相对顺序一致。
两份快照只移动规则，属性、值和资源 URL 均不变。补充跨产物的顺序和唯一性断言，防止后续更新快照掩盖回退。

### 验证

在上述 main 提交用 Node 24.22.1、pnpm 12.30.1 独立安装和构建，禁写快照时复现两处失败。
另在 `13ca635ac30b9e8a49d62ef7782c8ba7fba5b026` 单独构建，新增顺序断言失败，原有两项属性断言通过。
以下仅更新 taro-webpack-react-tailwindcss-v4，随后禁写复验。

```sh
export CI=1 E2E_SKIP_OPEN_AUTOMATOR=1
export E2E_PROJECT_FILTER='^taro-webpack-react-tailwindcss-v4$' E2E_GENERATOR_PLATFORM_FILTER='^(weapp|web|web-compact)$'
pnpm exec vitest run -c e2e/vitest.e2e.config.ts --coverage.enabled=false e2e/taro-webpack-react-tailwindcss-v4.test.ts -u
pnpm exec vitest run -c e2e/vitest.e2e.config.ts --coverage.enabled=false e2e/apps-generator-mode-compare.test.ts -u
pnpm exec vitest run -c e2e/vitest.e2e.config.ts --coverage.enabled=false e2e/taro-webpack-react-tailwindcss-v4.test.ts e2e/issue-1286-webkit-properties.test.ts e2e/taro-plugin-html-style-output.test.ts --update=none
pnpm exec vitest run -c e2e/vitest.e2e.config.ts --coverage.enabled=false e2e/apps-generator-mode-compare.test.ts --update=none
pnpm --filter @weapp-tailwindcss-demo/taro-webpack-react-tailwindcss-v4 run build:alipay
E2E_ISSUE_1286_PLATFORM=alipay E2E_SKIP_BUILD=1 pnpm exec vitest run -c e2e/vitest.e2e.config.ts --coverage.enabled=false e2e/issue-1286-webkit-properties.test.ts --update=none
```

微信及存档检查 19 项、生成对照 12 项、支付宝 3 项通过。另在两次提交分别执行
`WEAPP_TW_TARO_PLUGIN_HTML_PROJECTS=taro-webpack-react-tailwindcss-v4 pnpm exec tsx scripts/taro-plugin-html-style-snapshots.ts`。
启用和禁用插件时，前后实构产物均只发生同一段规则移动。
两次实构与仓库 plugin-html 历史存档另有大面积差异，故未将存档重写混入这两项 CI 基线更新。
存档测试验证已记录的内容及摘要，不能证明现存档与重新构建逐字一致。

### 适用边界

本轮只验证目标项目的构建产物，未做设备验收。版本 PR 的完整远端结果须按重建后的提交另行确认。

### 规则评估

沿用定向更新和只读复验要求。共享 CSS 转换的影响范围应从已有同类声明夹具核对，不能只按反馈所用框架筛选。
