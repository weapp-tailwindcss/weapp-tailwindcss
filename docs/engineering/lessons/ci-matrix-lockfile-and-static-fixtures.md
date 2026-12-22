---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/50939786618
baseline: 20719fd0d9f33af4c4d103d3a99c180f2228d07b
regressions:
  - benchmark/performance/demo/test/lockfile-documents.test.mjs
  - e2e/lynx-promo.test.ts
  - e2e/watch-command-lifecycle.test.ts
verification:
  - claim: 裁剪后保留 pnpm 12 前置锁文件文档的结构回归通过
    kind: unit
    status: passed
    sha: 20719fd0d9f33af4c4d103d3a99c180f2228d07b
    environment: macOS arm64, Node 24.22.3, pnpm 12.29.0；当前工作树含本轮未提交修复
    command: CI=1 pnpm exec vitest run -c benchmark/performance/demo/vitest.config.mjs benchmark/performance/demo/test/lockfile-documents.test.mjs --update=none
  - claim: 保留 pnpm 引导文档的临时消费项目通过冻结安装
    kind: integration
    status: passed
    sha: 20719fd0d9f33af4c4d103d3a99c180f2228d07b
    environment: macOS arm64, Node 24.22.3, pnpm 12.29.0；当前工作树含本轮未提交修复
    command: node --input-type=module（临时项目执行 pnpm install --frozen-lockfile --ignore-scripts）
  - claim: watch 取消文件生命周期回归通过
    kind: integration
    status: passed
    sha: 20719fd0d9f33af4c4d103d3a99c180f2228d07b
    environment: macOS arm64, Node 24.22.3, Vitest 5.1.2；当前工作树含本轮未提交修复
    command: CI=1 pnpm exec vitest run -c ./e2e/vitest.e2e.config.ts e2e/watch-command-lifecycle.test.ts --update=none
  - claim: Lynx 宣传示例临时构建 fixture 回归通过
    kind: integration
    status: passed
    sha: 20719fd0d9f33af4c4d103d3a99c180f2228d07b
    environment: macOS arm64, Node 24.22.3, pnpm 12.29.0, Vitest 5.1.2；当前工作树含本轮未提交修复
    command: CI=1 pnpm exec vitest run -c ./e2e/vitest.e2e.config.ts e2e/lynx-promo.test.ts --update=none
  - claim: 修复后的 Windows 与 macOS hosted static matrix 尚未运行
    kind: ci
    status: pending
    sha: 20719fd0d9f33af4c4d103d3a99c180f2228d07b
    environment: GitHub Actions windows-latest 与 macos-15, Node 22
    url: https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/50939786618
    reason: 该链接记录修复前失败，修复后 CI 尚未完成验证
---

# CI 矩阵中的 pnpm 锁文件与静态 fixture

## 症状

2026-12-21 的每周 demo 接入成本工作流在大量矩阵分片中报告完整性错误。样本报告显示实际首个错误发生于临时消费项目的 `pnpm install --frozen-lockfile`，pnpm 返回 `ERR_PNPM_FROZEN_LOCKFILE_WITH_OUTDATED_LOCKFILE`，并指出冻结模式无法更新 `packageManagerDependencies`。

2026-12-22 的 E2E Coverage Nightly 在 Windows shard 报告临时 Lynx 配置找不到 `@lynx-js/react-rsbuild-plugin`，macOS shard 则在读取 `seen-cancel` 时遇到 `ENOENT`。这两项都发生在静态 fixture 生命周期中。

## 根因与纠正

包管理器新格式锁文件可由引导文档和依赖图文档组成。demo 性能准备逻辑原来只解析最后一份依赖图并将其单独序列化，裁剪时丢弃前置文档中的 `packageManagerDependencies`。每一个后续冻结安装都因此失败，分片级失败扩散成数百条缺失指标。解析与序列化现在保留所有引导文档，再只裁剪依赖图。

Lynx fixture 原来把整个 `node_modules` 目录 junction 到 Windows 临时目录。该路径会改变 pnpm 相对链接的解析位置。fixture 现为 package manifest 中的直接依赖创建指向真实包目录的链接，使临时配置从稳定的包路径解析插件。取消生命周期测试也改为等待子进程写出观察文件，再继续断言。

## 验证

排查基线和修复分支基线均为 `20719fd0d9f33af4c4d103d3a99c180f2228d07b`。本机在该基线之上验证了未提交修复。锁文件结构测试通过，使用 pnpm 12.29.0 的临时消费项目在序列化保留引导文档后执行 `pnpm install --frozen-lockfile --ignore-scripts` 成功。watch 生命周期 7 项测试通过，Lynx 宣传示例静态构建 5 项测试通过。`benchmark-performance` 全目录测试通过，44 项通过、1 项为预期失败。

Windows 与 macOS hosted static matrix 尚未执行修复后验证。E2E Watch 的近期运行包含 5 个取消 job、33 个成功 job 和 1 个跳过 job，没有失败步骤。Performance Cross Platform 运行包含 1 个取消 job、2 个成功 job。现有证据不能把这两组取消归因于本次锁文件或 fixture 缺陷，也不能写成通过。

## 适用边界

锁文件修复保留 pnpm 的前置文档，不改变包版本、依赖选择或依赖图裁剪语义。Lynx 链接策略只用于隔离的静态构建 fixture。以上本地结果不替代 Windows 和 macOS hosted matrix。

## 规则评估

不新增 AGENTS 规则。为 pnpm 多文档格式、Windows 临时依赖路径及异步 fixture 文件顺序补持久回归即可。
