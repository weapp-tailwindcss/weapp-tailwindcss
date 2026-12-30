---
"@weapp-tailwindcss/postcss": patch
weapp-tailwindcss: patch
---

修复 uni-app Vite 小程序全局样式混用 `@apply` 时手写 WebKit 声明被移除的问题，确保框架处理后的清理阶段继续使用 `cssOptions.preserveWebkitProperties`，并按默认策略保留来源明确的手写声明。Refs #1415
