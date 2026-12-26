---
title: 从 Tailwind CSS 3 迁移到 4
description: Tailwind CSS 3 项目迁移到 Tailwind CSS 4 和 weapp-tailwindcss 当前生成链路的步骤。
keywords:
  - 迁移
  - Tailwind CSS 3
  - Tailwind CSS 4
  - weapp-tailwindcss
  - CSS-first
  - init
  - 版本迁移
  - 旧版兼容
  - 构建链路
---

# 从 Tailwind CSS 3 迁移到 4

当前 `weapp-tailwindcss` 主线只支持 Tailwind CSS 4。Tailwind CSS 3 用户需要继续使用旧版生成链路，并固定下面两项版本。

```bash
pnpm add -D tailwindcss@3.4.19 weapp-tailwindcss@4.12.0
```

`@weapp-tailwindcss/init` 的当前版本只面向 Tailwind CSS 4，不会为 Tailwind CSS 3 生成旧式配置。需要保留 Tailwind CSS 3 的项目请锁定 `weapp-tailwindcss@4.12.0`，并继续维护原有的 `tailwind.config.js`、PostCSS 插件和构建器配置。

## 迁移到 Tailwind CSS 4

先移除 Tailwind CSS 3 的依赖和配置入口。

```bash
pnpm remove tailwindcss
pnpm add -D tailwindcss@4 weapp-tailwindcss@5
```

如果项目使用 `@tailwindcss/postcss` 或 `@tailwindcss/vite` 生成同一份小程序样式，也要移除对应插件。Tailwind CSS 的生成由 `weapp-tailwindcss` 构建链路接管。

## 使用 CSS-first 入口

创建 `src/app.css`，把 Tailwind CSS 入口和源码范围放进同一个文件。

```css title="src/app.css"
@import "tailwindcss";
@source "./**/*.{html,js,ts,jsx,tsx,vue,wxml,axml,ttml,mpx,uts,uvue}";
@source not "./node_modules";
@source not "./dist";
@source not "./unpackage";
```

在应用入口真实引入这个 CSS 文件。Vite 和 Webpack 配置中的 `cssEntries` 使用项目根目录解析出的绝对路径。

## 初始化器迁移示例

旧项目通常包含下面两类文件。

```js title="postcss.config.js"
module.exports = {
  plugins: {
    tailwindcss: {},
  },
}
```

```js title="tailwind.config.js"
module.exports = {
  content: ['./src/**/*.{vue,js,ts,wxml}'],
}
```

迁移后使用初始化器创建 CSS-first 入口。

```ts
import { init } from '@weapp-tailwindcss/init'

await init({ cwd: process.cwd() })
```

初始化器会更新 `package.json` 并创建 `src/app.css`。它不会写入 `postcss.config.*` 或 `tailwind.config.*`，也不会添加 Tailwind 官方生成插件。已有文件不会被覆盖，确认迁移完成后可以删除只服务于 Tailwind CSS 3 的配置。

## 注册构建插件

Vite 项目把 `WeappTailwindcss` 注册到构建配置，并让入口 CSS 进入构建图。

```ts title="vite.config.ts"
import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import { WeappTailwindcss } from 'weapp-tailwindcss/vite'

export default defineConfig({
  plugins: [
    WeappTailwindcss({
      cssEntries: [resolve(__dirname, 'src/app.css')],
    }),
  ],
})
```

Webpack 项目使用 `weapp-tailwindcss/webpack`，Taro、uni-app 和 uni-app x 项目按对应框架接入页注册插件。一次构建只保留一个 Tailwind CSS 生成入口。

## 版本关系

| 场景 | Tailwind CSS | weapp-tailwindcss | 初始化器 |
| --- | --- | --- | --- |
| 当前主线 | `^4.0.0` | `5.x` | 当前版本 |
| Tailwind CSS 3 旧项目 | `3.4.19` | `4.12.0` | 不使用当前初始化器 |

迁移后先执行一次干净构建，再新增一个任意值 class，确认小程序输出了安全选择器。H5 或 Web 目标还要确认输出保留浏览器选择器。
