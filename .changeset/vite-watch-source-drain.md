---
"weapp-tailwindcss": patch
---

等待 Vite watch 来源变更批次完成，避免来源删除后生成的 CSS 仍包含已删除候选。
