---
"weapp-tailwindcss": patch
---

修复 uni-app H5 将同一份 Tailwind 组件样式同时写入全局样式和入口 chunk 的问题。入口样式只保留全局样式中没有的规则，分包独有的 utility 仍留在各自的样式文件中。
