---
title: Migrate from Tailwind CSS 3 to 4
description: Steps for moving a Tailwind CSS 3 project to Tailwind CSS 4 and the current weapp-tailwindcss generation pipeline.
keywords:
  - migration
  - Tailwind CSS 3
  - Tailwind CSS 4
  - weapp-tailwindcss
  - CSS-first
  - init
  - legacy compatibility
  - build pipeline
  - Tailwind migration
---

# Migrate from Tailwind CSS 3 to 4

The current `weapp-tailwindcss` line supports Tailwind CSS 4 only. Tailwind CSS 3 users should keep the legacy generation pipeline and pin both packages.

```bash
pnpm add -D tailwindcss@3.4.19 weapp-tailwindcss@4.12.0
```

The current `@weapp-tailwindcss/init` package targets Tailwind CSS 4 and does not generate the legacy Tailwind CSS 3 configuration. Keep `weapp-tailwindcss@4.12.0` for a Tailwind CSS 3 project and maintain its existing `tailwind.config.js`, PostCSS plugin, and bundler setup.

## Move to Tailwind CSS 4

Remove the Tailwind CSS 3 dependency and generation entry first.

```bash
pnpm remove tailwindcss
pnpm add -D tailwindcss@4 weapp-tailwindcss@5
```

Remove `@tailwindcss/postcss` or `@tailwindcss/vite` when either plugin generates the same mini-program stylesheet. Tailwind CSS generation is handled by the `weapp-tailwindcss` build pipeline.

## Use a CSS-first entry

Create `src/app.css` with the Tailwind CSS entry and source scope.

```css title="src/app.css"
@import "tailwindcss";
@source "./**/*.{html,js,ts,jsx,tsx,vue,wxml,axml,ttml,mpx,uts,uvue}";
@source not "./node_modules";
@source not "./dist";
@source not "./unpackage";
```

Import this CSS file from a real application entry. Resolve `cssEntries` to absolute paths from the project root in Vite and Webpack configuration.

## Migrate with the initializer

Legacy projects commonly contain both files below.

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

Use the initializer to create the CSS-first entry.

```ts
import { init } from '@weapp-tailwindcss/init'

await init({ cwd: process.cwd() })
```

The initializer updates `package.json` and creates `src/app.css`. It does not write `postcss.config.*` or `tailwind.config.*`, and it does not add an official Tailwind generation plugin. Existing files are preserved. Delete files that only served Tailwind CSS 3 after the migration is complete.

## Register the build plugin

Register `WeappTailwindcss` in a Vite build and make sure the CSS entry is part of the build graph.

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

Webpack projects use `weapp-tailwindcss/webpack`. Taro, uni-app, and uni-app x projects should register the plugin through their framework integration page. Keep one Tailwind CSS generation entry in each build.

## Version relationship

| Scenario                      | Tailwind CSS | weapp-tailwindcss | Initializer                        |
| ----------------------------- | ------------ | ----------------- | ---------------------------------- |
| Current line                  | `^4.0.0`     | `5.x`             | Current version                    |
| Tailwind CSS 3 legacy project | `3.4.19`     | `4.12.0`          | Do not use the current initializer |

After the migration, run a clean build and add one arbitrary value class. Confirm that the mini-program output contains a safe selector. For H5 or Web targets, confirm that the output keeps browser selectors.
