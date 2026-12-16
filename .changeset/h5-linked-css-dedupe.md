---
"weapp-tailwindcss": patch
"@weapp-tailwindcss/postcss": patch
---

修复 Tailwind 源检测将普通 CSS `@layer` 误判为生成指令的问题，避免 uni-app H5 框架样式触发项目 Tailwind 入口生成。这类样式保持原样，不再借用共享入口启动整仓编译。移除跨 HTML 页面汇总样式并删除重复规则的收尾处理，保留入口级联、媒体范围和独立页面各自的样式。
