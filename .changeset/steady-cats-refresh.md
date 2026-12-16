---
"@weapp-tailwindcss/css-compat": patch
"@weapp-tailwindcss/typography": patch
tailwindcss-injector: patch
weapp-tailwindcss: patch
---

更新 CSS 属性映射与运行时构建依赖。

- CSS compat 随 `mdn-data` 2.39.0 更新映射，新增 `text-autospace-size`、`text-decoration-skip-spaces` 和 `view-transition-group`。
- typography、tailwindcss-injector 与 weapp-tailwindcss 更新 `magic-string`；weapp-tailwindcss 同步更新 Oxc parser，并修复 Webpack generator request 的声明构建。
