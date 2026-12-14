---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/pull/1385
baseline: 5d87be945f78dea02e14d6128c162e852b930866
regressions:
  - scripts/ci/demo-matrix/mpx-static-config.test.mjs
  - scripts/ci/demo-matrix/mpx-webpack-compat.test.mjs
  - packages/weapp-tailwindcss/test/js/babel-unchanged.test.ts
  - packages/weapp-tailwindcss/test/shared/mpx.test.ts
  - e2e/apps-generator-mode-compare.test.ts
  - e2e/lynx-decoder-rebuild.test.ts
  - e2e/tailwind-inventory-registry-web.test.ts
---

# 升级后检查插件实例和跨机器基线

## 症状

[PR Gate](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/49278390357) 中 Mpx 的插件识别失败，Chromium 和 Firefox 的能力清单拒绝了新浏览器版本。官网构建也出现 docs context 缺失。重新生成 uni-app Web 基线时发现依赖样式标记包含本机目录和 pnpm 的 peer 哈希。

## 根因与纠正

- Webpack 的压缩插件在不同消费者下解析到 sharp 0.35.5 和 0.35.6。相同版本的 Mpx 插件因此有不同的模块实例。根项目显式声明 sharp 0.35.6 后，核心包、两个 demo 和 starter 解析到同一个 Webpack 与 Mpx 实例，原有实例判断保持不变。
- 官网直接使用的 PostCSS 8.5.35 与 Docusaurus 传递链的 8.5.33 分离了上下文。只将官网的 catalog 对齐到 8.5.33。
- 快照对依赖路径只保留最后一个 node_modules 后面的包名与包内路径，保留首尾标记和 CSS 内容。原始产物不做改写。
- Playwright 1.66 的 Linux Chromium 160.0.8195.19 和 Firefox 162.0 分别有 4 和 11 项仅版本断言失败。逐项复核生成、CSSOM、几何与负例结果后更新版本，保留旧版拒绝用例。
- tar 8 已变更归档遍历入口，改用 listSync 和 onEntry，在解压前检查原始头、扩展字段和解析后路径。

## 验证

冻结安装通过。执行 `pnpm --filter @weapp-tailwindcss/website build` 通过两种语言的构建。Mpx 定向测试 23 项通过，Lynx 与浏览器清单定向测试合计 83 项通过。快照标记测试覆盖 Windows 盘符、POSIX 根路径、相对路径与嵌套依赖。详见[升级审计](../dependency-upgrade-20261214.md)。

## Mpx 冷构建复测

[第二轮基准](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/49294587162/job/151674548606) 的插件中位数从 669 ms 增至 874 ms，三次 JS 阶段分别从 263、262、256 ms 变为 398、463、450 ms。单独回退 Mpx 运行时、Webpack 或 Oxc 的本地对照均未消除该阶段开销，因此保留升级版本。上述计时包含异步等待，无法据此归因于某一依赖。

生产路径解析后会为没有可改写字面量的脚本分配整棵树的 NodePath。复用 Babel AST，按同一候选分词、Unicode 解码和类名集合判断是否可能产生改写，无法排除时仍走完整路径。未更改生产解析器、性能门槛或类名集合。回归覆盖大输入、重复类名、模板、转义、eval、图和自定义选项。

Node 24.22.3 下在 Mpx demo 目录设置 WEAPP_TW_HMR_TIMING=1 和 NODE_ENV=production，分别在优化前后执行三次独立冷启动的 `node node_modules/@mpxjs/mpx-cli-service/bin/mpx-cli-service.js build`，无进程内预热。JS 产物合计 359392 字节，已有文件内容一致。插件计时 389、403、397 ms 降至 322、319、324 ms，JS 任务中位数 153 ms 降至 84 ms。JS、Webpack 和 Mpx 定向测试 662 项通过。设置 E2E_PROJECT_FILTER 匹配 mpx-tailwindcss-v4 后执行 `pnpm e2e:apps-generator:u`，基线无差异，`CI=1 pnpm e2e:apps-generator --update=none` 复验 12 项通过。远端 HMR 和内存门禁以新提交的基准为准。

## Mpx 开发态模块复用

[第一次运行](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/49314582202/job/151746893025) 和[同提交复测](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/49314582202/job/151768972684) 都在反向确认后报告 HMR RSS 超标。复测峰值 1945 → 2064 MiB，反向为 1699 → 1855 MiB。单独回退 PostCSS、Webpack 或 Mpx 版本的本地对照没有稳定降低两组峰值与稳态内存，保留升级版本。

Mpx demo 曾为避免文件系统快照故障关闭所有缓存。开发时同一个编译器无法复用未变化的模块。现在只在非生产模式启用 Webpack 内存缓存，maxGenerations 设为 1。Mpx 的开发模式包含 none。生产态仍禁用缓存，不使用持久化目录。

macOS arm64、Node 22.23.4 下，用 run-matrix.mjs 对 demo-mpx-tailwindcss-v4__mp-weixin 独立采集两轮，每轮一次构建和三次真实 watch 更新，间隔 30 ms，未主动触发 GC。开发态修改前峰值 1931、1954 MiB，稳态 1702、1717 MiB。修改后峰值 1143、1143 MiB，稳态 1086、1084 MiB。该结果只说明 demo 配置调整后的整体收益。

Node 24 下分别对 wx、ali、swan、tt、dd 执行 `pnpm e2e:demo:matrix mpx-tailwindcss-v4:<目标> --update` 并去掉更新参数复验，五个目标的替换、新增、恢复均通过，静态产物无差异。Mpx Webpack 契约 7 项通过。

## Windows 文件身份验证

[Windows Node 24 任务](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/49328002948/job/151789049852) 中，EPERM 复制回退后两个文件的 inode 都被报告为 10696049116393628，超过 JavaScript 安全整数范围。已安装补丁用 BigInt 比较文件身份，但测试仍用 Number。真实文件测试统一读取 BigInt 设备号、inode 和纳秒时间，继续验证独立副本、原子替换、硬链接与模拟的大整数碰撞。

## 适用边界

结论限于本轮锁与上述消费端。新版本需核对实际解析路径及构建结果。浏览器能力分类未调整，本地测试不替代托管环境的浏览器和原生设备验收。

## 规则评估

现有依赖升级、静态基线与路径回归规则已覆盖本例。排查插件身份问题时应从消费者解析结果回溯完整 peer 链，包括间接的可选 peer。
