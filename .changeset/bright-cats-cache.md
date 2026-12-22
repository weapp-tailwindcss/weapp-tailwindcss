---
"@weapp-tailwindcss/variants": patch
---

修复 `create` 运行时重复构建 `twMergeConfig` 合并器的问题，复用同一运行时配置并隔离不同配置的合并缓存。
