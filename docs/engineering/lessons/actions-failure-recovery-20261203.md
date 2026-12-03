---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/47014976897
baseline: f0edb5d01cf25e002dd3e4f3db8cc1d215ee754c
regressions:
  - e2e/issue-1241-dependencies.test.ts
  - e2e/lynx-promo.test.ts
  - e2e/demo-workflow-observer-startup.test.ts
  - e2e/demo-workflow-powershell-bootstrap.test.ts
  - e2e/wechat-service.test.ts
  - packages/weapp-tailwindcss/test/ci/release-trigger-workflow.test.ts
  - packages/weapp-tailwindcss/test/ci/pr-scope.test.ts
---

# Actions 失败恢复

## 症状

main 的 CI 在 Issue 1241 临时依赖安装阶段超过 120 秒。夜间矩阵另有 Windows Lynx 临时 fixture 找不到 `rspeedy.js`、PowerShell observer 冷启动超时和微信服务测试被前一个失败端口状态污染。合并版本 PR 的 Release 只产生 startup failure，没有进入 job。Environment、CSS Compatibility 和夜间矩阵的 macOS job 在 runner 调度拥塞时长时间排队后取消。

## 根因与纠正

Issue 1241 每个 static shard 都重复联网安装同一套历史依赖，改为 workspace fixture，根安装和缓存只准备一次，测试继续核对工具链身份和依赖版本。Lynx stage 改为直接调用已解析的 `rspeedy` bin，避免 Windows junction 下临时入口失效。PowerShell observer 在发送 ready 前初始化 JSON serializer，并扩大宿主握手预算，保留真实查询预算。微信服务测试每轮清理进程内 blocked、lease 和 queue 状态。

合并 PR 的 `pull_request_target` 调度移到独立的 `release-dispatch.yml`，发布主工作流只接受 push、schedule 和 workflow dispatch。Environment、CSS Compatibility、Coverage Nightly 和 E2E Watch 矩阵增加有界并发，避免同一 hosted runner 池被一次性耗尽。

## 验证

- `pnpm exec vitest run packages/weapp-tailwindcss/test/ci/env-workflow.test.ts packages/weapp-tailwindcss/test/ci/css-compat-workflow.test.ts packages/weapp-tailwindcss/test/ci/release-trigger-workflow.test.ts packages/weapp-tailwindcss/test/ci/release-stages-workflow.test.ts --coverage.enabled=false --update=none`：30 项通过。
- `pnpm exec vitest run -c e2e/vitest.e2e.config.ts e2e/demo-workflow-powershell-bootstrap.test.ts e2e/demo-workflow-observer-startup.test.ts e2e/wechat-service.test.ts e2e/issue-1241-dependencies.test.ts --coverage.enabled=false --update=none`：90 项通过。
- `pnpm exec vitest run -c e2e/vitest.e2e.config.ts e2e/lynx-promo.test.ts --coverage.enabled=false --update=none`：5 项通过。

## 适用边界

本地验证覆盖了确定性回归和 Lynx promo 构建。尚未获得修复提交后的 hosted runner、真实微信 IDE 或 Windows PowerShell 远端证据，因此记录保持 partial。未修改性能阈值、样式快照、公开 API 或发布 OIDC 权限。

## 规则评估

不新增 AGENTS 规则。通过 fixture、workflow contract 和定向回归落实已有的首次失败证据、pnpm 身份和矩阵并发约束。
