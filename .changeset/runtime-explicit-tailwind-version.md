---
"weapp-tailwindcss": patch
---

修复 Tailwind 运行时在用户未声明版本时，把祖先项目里已安装的 Tailwind CSS 4 写成显式版本约束的问题。只有用户显式指定版本，或包名本身是 Tailwind CSS 4 专用包时，才写入版本 4。
