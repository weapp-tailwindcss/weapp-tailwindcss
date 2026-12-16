---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/blob/main/packages/weapp-tailwindcss/test/watch-hmr-style-rollback.unit.test.ts
baseline: f6b90224565086f29e08d098952977bb1ce28de8
regressions:
  - packages/weapp-tailwindcss/test/watch-hmr-style-rollback.unit.test.ts
verification:
  - claim: 改写时间戳早于写入后，稳定窗口断言不再因产物 mtime 早 1ms 而失败
    kind: unit
    status: passed
    sha: ebb8c74571c453ea13f325cc36f91e04a751b6de
    environment: Linux x64，Node v22.24.0；命令在随后提交为该 SHA 的工作区上执行
    command: CI=1 pnpm --filter weapp-tailwindcss exec vitest run test/watch-hmr-style-rollback.unit.test.ts --update=none
---

# Style 回滚稳定窗口的计时起点

## 症状

`读取与稳定判断之间的改写须经过新稳定窗口并重新读取` 在隔离运行时失败：`Date.now() - rewrittenAt` 为 599，断言要求至少 600。全分片运行时为 598。同一用例连续两次都只差 1–2ms。

## 根因与纠正

稳定窗口按产物信号时间计算，条件是 `Date.now() - latestSignalAt >= 600`。原测试先写入再取 `rewrittenAt`，文件 mtime 可以比这个时间戳早 1ms。窗口从 mtime 起算满 600ms 时，相对后取的时间戳只过去 599ms。

时间戳改到写入之前，与同文件另一条“先记录再发信号”的用例一致。600ms 门槛没有放宽。

## 验证

修正前隔离运行得到 599。修正后该文件 9 项通过。

## 适用边界

只调整这个测试的计时起点。没有改 watch 稳定窗口的实现，也没有覆盖真实 IDE 或设备上的 HMR。

## 规则评估

不新增规则。计时起点属于该回归用例的测量方式。
