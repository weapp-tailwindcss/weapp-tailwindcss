---
status: verified
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss/commit/ca7aaba2e40efe9ca5aed1d62fc3c8fa43a8019f
baseline: ca7aaba2e40efe9ca5aed1d62fc3c8fa43a8019f
regressions:
  - website/tests/mermaid-layout.spec.ts
  - website/tests/index.spec.ts
---

# Mermaid 异步插图首帧定位

## 症状

本地扩展验收第 24 步，WebKit 桌面英文页面 `/docs/tailwindcss/ai-friendly-and-demos` 出现 6,833 个差异像素。首次失败 trace 中 SVG 已有 viewBox，父容器却没有显式宽高，纵向位移为零。正常布局下该图高 1008px，纵向位移为 4.25px。

## 根因与纠正

原组件每 80ms 查找一次 SVG，再延迟到动画帧居中。在首次查找前页面可以连续产生相同的错误布局。改由 MutationObserver 监听 SVG 插入和 viewBox 更新，在同一轮设置宽高和初始位置。ResizeObserver 跟踪当前 SVG，替换时解除旧观察，卸载时清理。图表源码变化时重建视图状态，避免旧的重置操作覆盖新图的初始位置。

## 验证

在上述基线加本轮未提交修改，执行 `pnpm --filter @weapp-tailwindcss/website build` 与 `pnpm --filter @weapp-tailwindcss/website typecheck`。通过本地 Worker 的 Playwright 配置，使用 `--grep 'Mermaid sizes|desktop.*ai-friendly-and-demos screenshot'` 验证三引擎，禁用快照更新和重试。旧实现延迟轮询后首次取样宽高缺失。修复后三个首帧回归和六个中英文桌面截图均通过。尺寸断言使用同一浏览器序列化的 CSS 长度，避免把小数位差异当成布局故障。

## 适用边界

覆盖异步挂载到首帧的尺寸和纵向定位。首帧修复验证沿用该页的桌面截图基线。后续全量采集更新了该页的中英文 Chromium 移动截图和其他图表页的基线，桌面 WebKit 首次失败用例仍对照原图，像素阈值保持不变。

## 规则评估

不新增规则。保留首帧回归和原始整页截图断言。
