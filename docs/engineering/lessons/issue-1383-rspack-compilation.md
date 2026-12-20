---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/issues/1383
baseline: b7226e4c8e4ba9a7ead399c91d4b81e2070dd5b5
regressions:
  - packages/weapp-tailwindcss/test/bundlers/rspack-runtime.integration.test.ts
  - packages/weapp-tailwindcss/test/bundlers/webpack.v5.unit/source-candidate-cache.test.ts
  - packages/weapp-tailwindcss/test/bundlers/webpack.loader-preparation.unit.test.ts
  - packages/weapp-tailwindcss/test/core.test.ts
---

# Rspack 构建内的重复扫描与 watch 缓存

## 症状

[前一次修复](issue-1383-runtime-scan-and-watch-cache.md)消除了单次运行时提取中的重复生成，但小程序生产构建的 loader 和 processAssets 仍分别强制提取。相同来源的 CSS loader 与产物处理也独立扫描候选。核心 API 仅在创建上下文时启用 Oxc 才能自动关闭 source map。

## 根因与纠正

- 由编译器记录 loader 是否已成功准备当前完整运行时。新编译、来源变化、失败和强制刷新不能命中旧状态。产物阶段仍校验签名。单个 CSS chunk 可能只覆盖分包，不能替代全局集合。
- 同轮按来源、内联候选、根目录和输出目录共享扫描任务，每个 loader 仍登记自己的依赖。watch 每轮重新枚举来源，只有相邻成功快照且明确收到变更集合时才跳过未变文件的内容读取。目录事件覆盖子项，删除项从候选集合撤销，等长同时间戳修改按内容处理。缺少清单或中间漏掉一轮时校验全部内容。
- 单次显式选择 Oxc 时采用对应的默认映射策略，显式请求映射时保留 Babel。Rust 仍需显式启用。JS 转义继续精确匹配已确认类名。

## 验证

基线与本次工作树均先运行 `pnpm --filter 'weapp-tailwindcss...' build`，在相同测试文件上执行以下命令。基线在每轮 processAssets 均多调用一次 extract，修复后四轮均为零。计数仅覆盖产物阶段。

```sh
pnpm --filter weapp-tailwindcss exec vitest run test/bundlers/rspack-runtime.integration.test.ts test/bundlers/webpack.v5.unit/source-candidate-cache.test.ts test/bundlers/webpack.loader-preparation.unit.test.ts test/core.test.ts --update=none
pnpm exec cross-env WEAPP_TW_RSPACK_STRESS=1 pnpm --filter weapp-tailwindcss exec vitest run test/bundlers/rspack-runtime.integration.test.ts --disableConsoleIntercept --update=none
```

macOS arm64、Node 24.22.3、Rspack 2.3.7、Tailwind CSS 4.3.5。合成工程共 674 个文件，其中 284 个 TSX，源码 2,097,112 字节，153 个 JS 产物共 2,432,221 字节，WXSS 26,683 字节。生产模式关闭压缩和构建器缓存，显式启用 Oxc。同一编译器首次构建单列，之后三次取中位数。watch 从写入单个文件到本轮回调，连续替换两次，校验新旧类名及产物哈希。

| 项目 | 基线 | 本次工作树 |
| --- | ---: | ---: |
| 首次构建 | 4169 ms | 2532 ms |
| 后续构建中位数 | 3486 ms | 1917 ms |
| watch 首次构建 | 3930 ms | 2414 ms |
| watch 两次替换 | 2415、2240 ms | 890、826 ms |
| 构建进程峰值 RSS | 919792 KiB | 927328 KiB |

七组 JS 与 WXSS 的 SHA-256 逐轮相同。RSS 包含测试进程，样本无法证明内存收益。watch 测试按转译前的源码版本识别当前构建，避免目录事件误触发验收。耗时只作同机对照，不设绝对时间门槛。

Taro 4.3.3 的 Webpack React demo 分别运行 `TARO_BUILD_STRICT=1 pnpm --filter @weapp-tailwindcss-demo/taro-webpack-react-tailwindcss-v4 build:weapp` 与 `pnpm --filter @weapp-tailwindcss-demo/taro-webpack-react-tailwindcss-v4 build:alipay`。微信用 `pnpm e2e:static:u e2e/taro-webpack-react-tailwindcss-v4.test.ts` 生成本地基线，随后用 `pnpm e2e:static e2e/taro-webpack-react-tailwindcss-v4.test.ts --update=none` 复验，10 项通过，无跟踪快照差异。支付宝核对 JS 和 ACSS 中相同的渐变转义类名。

## 当前小程序 JS chunk 默认尝试 Rust 内核

### 症状与根因

Webpack 5 / Rspack 的普通构建已经默认尝试 Oxc，但平台包虽随发布安装，完整 Rust JS 转换仍因 `WEAPP_TW_NATIVE` 默认关闭而逐 chunk 交给 Oxc。报告所强调的是小程序 Rspack 产物，不能因此改变 Vite、WXML、CSS、独立 JS / WXS 或 Core API 的原有原生策略。

### 修复

产物处理只对 chunk graph 中归属 JS chunk 且未被 WXS matcher 标记的 JS 产物设置内部 native fast-path 选项。调用者显式设为 `experimentalJsFastPath: false` 时同时关闭 Oxc 与 Rust。`WEAPP_TW_NATIVE=off` 优先关闭原生尝试，`auto` / `required` 仍按原有环境策略工作。Rust 平台包或加载不可用时沿用 Oxc / Babel，Rust 拒绝当前输入时交给 Babel。按每次调用选择加载模式，避免局部产物策略改变 WXML、CSS 或其它消费者的默认行为。

### 回归与性能观察

在 `native-mode.test.ts` 验证了未设置环境变量时的 Rust 转换、未命中精确 class set 时的原输出、显式关闭、source map 回退、缺失 binding 回退、`off` 与 `required` 优先级。Webpack 5 process-assets 回归区分 JS chunk、独立 JS 与 WXS。相关 Vitest 修改前有 11 项预期失败。

本机用真实 Rust ABI 与合成 Rspack 工程复核，环境为 macOS arm64、Node 24.22.3、Rspack 2.3.7、Tailwind CSS 4.3.5。规模为 673 个模块，其中 284 个 TSX 文件，源码 2,097,112 字节，153 个 JS chunk 共 2,432,221 字节。两次默认与两次 `WEAPP_TW_NATIVE=off` stress run 中，所有逐轮 JS 与 WXSS 哈希一致。预热后的三次构建中位数分别为 2000.7 ms 与 2001.7 ms。两次 watch run 的两次热更新合并中位数分别为 697.1 ms 与 808.7 ms。观察到此合成用例的 watch 更新约快 14%，但不据此保证不同电脑、Taro 项目或各自文件系统上的固定倍率。Rust 调用跟踪的一轮 Rspack stress 验证有 612 次 batch transform、零次 null 语义回退。

依赖的 Taro Webpack React Tailwind v4 demo 用 `TARO_BUILD_STRICT=1 pnpm --filter @weapp-tailwindcss-demo/taro-webpack-react-tailwindcss-v4 build:weapp` 与 `pnpm --filter @weapp-tailwindcss-demo/taro-webpack-react-tailwindcss-v4 build:alipay` 构建通过。随后 `pnpm e2e:static e2e/taro-webpack-react-tailwindcss-v4.test.ts --update=none` 的 10 项通过，没有更新快照。

### 未覆盖范围

没有 Windows x64、Node 26、Taro 4.4.0-beta.2 的报告者项目，也没有报告者完整的 69.2 KB CSS / 2.42 MB JS 项目，以上属于与其规模接近的独立合成复测。`pnpm --filter weapp-tailwindcss test:native` 通过真实本机 ABI 验证；额外的 `test:native:package` 因本分支工作区已有 native platform tarball 缺少打包测试要求的 `THIRD_PARTY_LICENSES.txt` 而失败。打包测试的许可文件流程与本次 JS 转换改动无关，不能据此判定为本次回归。

## 适用边界

缺少报告者的 Windows、Node 26、Taro 4.4 beta 原项目。合成 Rspack 构建和 Taro Webpack 产物分别验证，CSS 规模小于报告值。watch 仍有来源枚举、监听依赖登记和必要的运行时刷新，不承诺所有文件系统操作都只访问单文件。

## 规则评估

现有构建生命周期与精确类名匹配规则已覆盖本次边界，新增持久回归，不修改 AGENTS。
