---
weapp-tailwindcss: patch
---

修复 Tailwind CSS v4 运行时类名收集的重复源码扫描，并复用扫描依赖元数据更新 webpack watch 依赖。核心 API 显式启用 OXC 快路径时关闭默认 source map，避免与快路径约束冲突；未启用时保留现有 source map 行为。同时优化 webpack watch 源码候选缓存，仅在 webpack 明确提供变更集合时跳过已确认未变更文件的读取。
