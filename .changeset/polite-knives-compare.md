---
"weapp-tailwindcss": patch
---

修复 Webpack 和 Rspack 在产物阶段重复收集 Tailwind CSS v4 类名的问题。同轮构建共享相同来源的扫描结果，监听模式只读取新增或变更的候选文件，缺少变更清单时仍校验内容。核心 API 单次启用 Oxc 时默认关闭 source map，显式请求映射时使用 Babel。
