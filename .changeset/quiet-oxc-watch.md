---
"@weapp-tailwindcss/engine": patch
weapp-tailwindcss: patch
---

Tailwind CSS v4 运行时在一次扫描中收集有效类名和监听依赖，保留普通工具类和内联来源，并修复 `source(none)` 在没有文件来源时意外扫描整个项目的问题。webpack watch 收到明确变更集合时跳过未变文件的读取。核心 API 显式启用 OXC 快路径时默认关闭 source map，仍可按次开启。

修复 Webpack 和 Rspack 多入口构建时，独立的普通 CSS 入口混入其他入口的 Tailwind 样式并丢失原始来源映射的问题。
