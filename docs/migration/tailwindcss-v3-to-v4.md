# 从 Tailwind CSS 3 迁移到 Tailwind CSS 4

当前主线 `weapp-tailwindcss` 只支持 Tailwind CSS 4。Tailwind CSS 3 项目继续维护时，请固定最后兼容的 `weapp-tailwindcss@4.12.0`，并保持 Tailwind CSS 3、PostCSS 8 和 autoprefixer 的原有配置。

## 新项目

使用 CSS-first 入口，不再注册 `tailwindcss`、`@tailwindcss/postcss` 或 `@tailwindcss/vite` 作为第二套生成器。

```bash
pnpm add -D tailwindcss@^4 weapp-tailwindcss@latest
```

```css
@import "tailwindcss";
@source "./**/*.{html,js,ts,jsx,tsx,vue,wxml}";
```

让项目实际引入这个 CSS 入口，并按目标构建器注册 `weapp-tailwindcss` 插件。

## 已有 Tailwind CSS 3 项目

旧项目不能升级到当前主线后继续使用 Tailwind CSS 3。请固定兼容链路中的版本，避免范围依赖在重新安装时解析到当前主线。

```bash
pnpm add -D tailwindcss@3.4.19 weapp-tailwindcss@4.12.0 postcss@^8 autoprefixer@^10
```

当前版本的 `@weapp-tailwindcss/init` 不再生成 Tailwind CSS 3 的 legacy 配置。旧项目应保留现有 `postcss.config.*`、`tailwind.config.*` 和构建器配置，或者先在独立分支完成迁移后再升级。

## 迁移检查

- 将 `@tailwind base`、`@tailwind components` 和 `@tailwind utilities` 入口改为 `@import "tailwindcss"`。
- 将 Tailwind CSS 3 的 `content` 扫描范围迁移为 CSS 入口中的 `@source`。
- 移除官方 Tailwind PostCSS 或 Vite 生成插件，保留 `weapp-tailwindcss` 作为唯一生成链路。
- 验证基础工具类、任意值、响应式变体和目标小程序产物。
