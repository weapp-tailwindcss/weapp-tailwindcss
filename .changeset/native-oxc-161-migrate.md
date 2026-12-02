---
weapp-tailwindcss: patch
"@weapp-tailwindcss/cli": patch
"@weapp-tailwindcss/native-darwin-arm64": patch
"@weapp-tailwindcss/native-darwin-x64": patch
"@weapp-tailwindcss/native-linux-arm64-gnu": patch
"@weapp-tailwindcss/native-linux-x64-gnu": patch
"@weapp-tailwindcss/native-linux-arm64-musl": patch
"@weapp-tailwindcss/native-linux-x64-musl": patch
"@weapp-tailwindcss/native-win32-arm64-msvc": patch
"@weapp-tailwindcss/native-win32-x64-msvc": patch
---

将原生 JavaScript AST 解析器升级到 Oxc 0.161.0，并迁移对象字面量属性节点访问逻辑，保持 class context 判定与 JavaScript 回退行为一致。
