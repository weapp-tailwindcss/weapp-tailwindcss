---
status: partial
issue: https://github.com/weapp-tailwindcss/weapp-tailwindcss
baseline: ede053ce8b1b249a61ad186ffb26fc57e9af073a
regressions:
  - website/scripts/mermaid-docs.test.ts
  - website/tests/mermaid-layout.spec.ts
---

# 英文 Mermaid 文档的节点语法回归

## 症状

本地扩展验收前 23 项通过，第 24 项网站浏览器阶段因独立工作树缺少忽略的黄金图来源而停止。原目录黄金来源的 Playwright 为 1.66.0，当前安装为 1.66.1，Chromium 和 Firefox 也已变化，不能直接沿用旧环境登记。

重新采集时审查 Chromium 的新旧差异，发现英文 AI 编程部署指南显示 Mermaid 解析错误。旧黄金图也包含错误提示，因此仅比较截图不能保证图表本身有效。本轮未完成的首份候选已停止，不安装为黄金图。

## 根因与纠正

英文流程图写成了 `F ["..."]` 与 `H [...]`，节点身份与形状标记之间多了空格。网站实际安装的 Mermaid 13.0.0 拒绝该语法。直接改正两处文档源码，保留图表含义，不在渲染器添加猜测修复或隐藏错误。

新增源码回归，遍历中英文文档中的全部 Mermaid 代码块，使用 Docusaurus Mermaid 主题实际解析到的 Mermaid。解析所需 DOM 在单个测试文件内创建和释放，不向生产依赖额外加入另一版本的解析器。

浏览器回归分别访问中英文指南，断言生成真实 SVG 且包含完整八个节点。与既有首帧布局回归一起在 Chromium、Firefox、WebKit 验证，覆盖源码解析与浏览器实际消费两层。

## 验证

- 修复前，源码回归为 20 项通过、1 项失败，明确报告第 7 行的 `F [` 和后续 `H [`。
- 修复前，Chromium 英文页面无法生成 `.docusaurus-mermaid-container`，新增浏览器回归失败，保留 trace 和错误上下文。
- 修复后，全部 20 段 Mermaid 及双语发现检查共 21 项通过。
- 网站 `typecheck`、生产 `build` 和新增测试的 ESLint 检查通过。
- 中英文八节点与既有首帧布局回归共 9 项三浏览器用例通过，禁止更新快照、零重试、后台运行，受管 Worker 和浏览器完成清理。

最小验证命令如下。

```sh
CI=1 pnpm --filter @weapp-tailwindcss/website exec vitest run scripts/mermaid-docs.test.ts --update=none
pnpm --filter @weapp-tailwindcss/website typecheck
pnpm --filter @weapp-tailwindcss/website build
```

浏览器用例通过仓库 `withLocalWorker` 启动本轮构建的独立本地服务，显式传入该服务的 `PLAYWRIGHT_BASE_URL`，执行 `tests/mermaid-layout.spec.ts` 的三个浏览器项目。未连接旧服务或生产站点。

原始日志、首次失败附件和未安装候选保存在本轮 private-validation 目录。整合后的新黄金图采集、审查安装、禁止更新验证与完整扩展验收仍需分别完成，以上定向结果不能代替它们。

## 适用边界

本次修改网站文档与测试，无公开包运行行为变化，无需发布 change intent。源码测试验证所有当前 Mermaid 代码块的语法，真实浏览器新增回归聚焦本次双语流程图，不能据此声称每张图的交互和布局均已验证。

## 规则评估

无需新增 AGENTS。现有根因复现、真实消费回归、黄金来源审查、禁止降低像素门槛和资源归属规则覆盖本次问题。
