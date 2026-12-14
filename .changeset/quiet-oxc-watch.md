---
weapp-tailwindcss: patch
---

修复 Tailwind CSS v4 运行时类名收集的重复源码扫描，普通 JavaScript 转换默认关闭 source map 并启用 Oxc 安全快路径，显式启用 `generateMap` 时继续返回 Babel source map。同时优化 webpack watch 源码候选缓存，仅在 webpack 明确提供变更集合时跳过已确认未变更文件的读取。
