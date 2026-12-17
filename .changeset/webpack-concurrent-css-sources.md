---
"weapp-tailwindcss": patch
---

修复 Webpack 和 Rspack 并发加载多个 Tailwind CSS 入口时，后续来源登记使生成中的配置失效、导致 Lynx 产物偶发残留 `@apply` 的问题。
