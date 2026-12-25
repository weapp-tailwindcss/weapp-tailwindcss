# @weapp-tailwindcss/init

> English | [简体中文](./README.zh-CN.md)

This package initializes `weapp-tailwindcss` project configuration.

This package targets Tailwind CSS 4 and `weapp-tailwindcss` 5. It updates `package.json` and creates the CSS-first `src/app.css` entry without writing `postcss.config.*`, `tailwind.config.*`, `@tailwindcss/postcss`, or `autoprefixer`.

Tailwind CSS 3 projects must pin `weapp-tailwindcss@4.12.0`, the last release that supported Tailwind CSS 3. This initializer does not generate the legacy PostCSS or Tailwind configuration workflow.

## Website

For setup guides, configuration references, and framework examples, see the [official weapp-tailwindcss documentation](https://tw.weapp.dev).

Dependency versions are selected as the highest stable versions within the requested major ranges, regardless of registry response order. If no stable version matches, initialization fails before writing project files; it does not fall back to another major version or a prerelease.
