---
"weapp-tailwindcss": patch
---

Webpack 与 Rspack 产物构建默认尝试 OXC JS 快路径，不适用时自动回退 Babel，并保留 `experimentalJsFastPath: false` 的显式关闭能力。
