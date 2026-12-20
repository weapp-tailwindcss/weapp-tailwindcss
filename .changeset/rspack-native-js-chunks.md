---
"weapp-tailwindcss": patch
---

Webpack 5 与 Rspack 构建小程序时，符合条件的 JS chunk 默认尝试 Rust 内核，减少 watch 更新的转换开销。缺少可选平台包时沿用 Oxc 与 Babel 兼容路径。可通过 `WEAPP_TW_NATIVE=off` 关闭原生内核。
