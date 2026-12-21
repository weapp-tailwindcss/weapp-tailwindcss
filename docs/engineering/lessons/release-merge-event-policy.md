---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/pull/1393
baseline: eca716d04626bd90fa6ee957b517758df3c82422
regressions:
  - packages/weapp-tailwindcss/test/ci/release-dispatch-cli.test.ts
  - packages/weapp-tailwindcss/test/ci/release-dispatch.test.ts
  - packages/weapp-tailwindcss/test/ci/release-trigger-workflow.test.ts
---

# 公共仓库版本合并事件被策略阻断

## 症状

版本 PR #1393 已于 2026-12-21 02:47:59 UTC 合并，准确 merge SHA 为 `7065392a614717d43ad5db9fca4c603907b6f5eb`。对应 [Release Dispatch 50716739441](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/50716739441) 为 `startup_failure`，没有创建任何 job。错误注释说明 GitHub 默认限制公共仓库的 `pull_request_target`，需要匹配的 Actions 事件策略。

同期 [Release 50716740697](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/runs/50716740697) 成功，但其事件是 main push，模式是 `prepare`。计划输出没有待版本变更，native 与正式发布 job 均跳过。该绿色结果无法证明 npm 上传完成。

排查时 #1393 的全部 15 个目标版本在公开 npm registry 均为 404。`weapp-tailwindcss` 的 latest 仍为 `5.8.1`，目标 `5.8.2` 未发布，未发现部分上传。

## 根因与纠正

失败发生在 GitHub 事件策略层，早于 runner、分类脚本和 npm 身份交换。旧代码中将 startup failure 归因于零 job 的注释缺少证据，本次予以纠正。[GitHub 官方事件安全文档](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target#default-policy-for-pull_request_target) 说明了公共仓库的默认限制。

分发改为 `pull_request` 的 `closed` 事件，同时修改 CLI 允许的事件身份。只读分类始终 checkout main，普通、未合并、fork 来源及错误分支均不进入写权限 job。写权限仅用于调度原 `release.yml@main`，不能取得 OIDC 或执行 npm 上传。

正式调度仍通过 API 复核同仓库受管版本 PR、closed、merged、merge SHA 和 main 祖先关系。子运行独立复核并固定原版本源码，保留 Node 24、provenance、OIDC、固定控制 driver 和完整六阶段。没有改动公开包 API、包版本、change intent 或受管版本分支，也没有放宽仓库事件策略。

## 验证

独立 worktree 完成 frozen install，依赖目录和命令入口均属于该 worktree。新增真实 Node 子进程测试，覆盖受管版本 PR 的成功分类、普通及非法 PR 的否决、旧事件入口的拒绝和不完整参数。

定向发布回归使用以下命令。它们只验证发布编排，不启动本地全端验收。

```sh
CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/ci/release-dispatch.test.ts test/ci/release-dispatch-cli.test.ts test/ci/release-route.test.ts test/ci/release-trigger-workflow.test.ts test/ci/release-stages-workflow.test.ts test/ci/workflows.test.ts test/ci/release-stage.test.ts test/ci/auto-prepare-plan.test.ts --update=none --coverage.enabled=false
pnpm exec eslint scripts/ci/release-dispatch.mjs
pnpm exec eslint --no-ignore packages/weapp-tailwindcss/test/ci/release-dispatch-cli.test.ts
actionlint .github/workflows/release-dispatch.yml
pnpm agents:check
git diff --check
```

修复后 8 个测试文件、243 项通过。工作流契约约束公共仓库事件入口、可信 checkout、分类权限、独立调度权限及准确 merge SHA。原有身份、receipt、OIDC 与六阶段测试继续通过。新增回归在原始工作流和脚本上复测，3 个测试文件中 9 项失败、46 项通过；恢复修复后全部通过。失败明细保留在本次验证日志中。

主工作流另有已有的 `nightly.outputs.published` 未声明问题，actionlint 对主工作流报错。它没有造成此次 stable 发布分发 startup failure，本次不更改 nightly 链路。

本文为 partial，PR 的当前 head CI、main 上真实事件启动和 #1393 的实际补发尚待执行。#1393 的历史关闭事件不能重放，因此本轮通过分类回归、普通 PR 合并后的真实事件，以及原 merge SHA 的恢复发布分别验证各段。下一次真实版本 PR 合并仍需核验自动发布正向链路。

## 适用边界

本次修改只影响合并后的发布分发入口。日常审批、受管版本 PR、独立 main workflow dispatch 和未关联版本 PR 的同提交证书要求均保留。已合并版本按 [OIDC 发布恢复手册](release-oidc-recovery.md) 使用 `version_pr=1393`，重新执行完整验证，不复制旧 receipt。任何未知 POST 结果先回读远端状态，部分发布先对账再恢复。

## 规则评估

无需新增规则。通过事件契约与真实 CLI 测试约束入口，并修正现有恢复手册中的当前触发方式。保持历史 OIDC 失败证据与当时的事件身份记录。
