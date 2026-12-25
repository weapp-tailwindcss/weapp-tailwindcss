<p align="center">

<a href="https://tw.weapp.dev">

<img src="./assets/logo.png" alt="weapp-tailwindcss-logo" width="128">
</a>

<br>

<h1 align="center">weapp-tailwindcss</h1>

</p>

> 简体中文(zh-cn) | [English](./README_en.md)

![star](https://badgen.net/github/stars/weapp-tailwindcss/weapp-tailwindcss)
![dm0](https://badgen.net/npm/dm/weapp-tailwindcss)
![license](https://badgen.net/npm/license/weapp-tailwindcss)
[![test](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/workflows/test.yml/badge.svg?branch=main)](https://github.com/weapp-tailwindcss/weapp-tailwindcss/actions/workflows/test.yml)
[![codecov](https://codecov.io/gh/weapp-tailwindcss/weapp-tailwindcss/branch/main/graph/badge.svg?token=zn05qXYznt)](https://codecov.io/gh/weapp-tailwindcss/weapp-tailwindcss)

> [!NOTE]
> 降低开发维护成本，提升开发效率的 `小程序` `tailwindcss` 全方面解决方案
>
> `weapp-tailwindcss@5` 现已支持 `uni-app x` 同时构建 `Web`,`小程序`,`安卓`,`IOS`,`鸿蒙`，详见 [**uni-app x 专题**](https://tw.weapp.dev/docs/uni-app-x)

\[[文档地址](https://tw.weapp.dev)\] \| \[[备用文档地址](https://ice-tw.netlify.app/)\] \| \[[加入技术交流群](https://tw.weapp.dev/docs/community/group)\]

- [特性](#特性)
- [版本对应](#版本对应)
- [安装与使用方式](#安装与使用方式)
- [生态和解决方案](#生态和解决方案)
- [常见问题](#常见问题)
- [各个框架的模板](#各个框架的模板)
- [旧版本迁移指南](#旧版本迁移指南)
- [配置项参考](#配置项参考)
- [Contribute](#contribute)
- [License](#license)
- [Star History](#star-history)
- [Related projects](#related-projects)
  - [weapp-vite](#weapp-vite)

## 特性

| 不仅仅是`webpack`                                   | 主流框架与原生开发支持                          |
| --------------------------------------------------- | ----------------------------------------------- |
| ![wepback+vite+gulp](./assets/weapp-tw-plugins.png) | ![frameworks](./assets/weapp-tw-frameworks.png) |

核心插件支持 `webpack`/`vite`/`rspack`/`rollup`/`rolldown`/`gulp` 为基底的框架类小程序开发，涵盖了市面上几乎所有的主流的开发框架。

也支持直接从各个开发者工具中，直接创建的原生小程序应用。

这些插件能够自动识别并精确处理所有 `tailwindcss` 的工具类来适配小程序环境。

## 版本对应

目前，`weapp-tailwindcss` 的 `5.x` 版本

- 只支持 Tailwind CSS v4。
- 支持 `webpack5`、`vite`、`rspack`、`rollup`、`rolldown` 和 `gulp` 这些打包工具，也支持纯 `Nodejs` API 的方式，集成到你自己的构建工具中。

> `weapp-tailwindcss@5` 面向 Tailwind CSS v4 和现代构建链路，不再内置 Webpack4、PostCSS7、Tailwind CSS v2 兼容入口。从 `weapp-tailwindcss@5.2.0` 开始，需要 Node.js `>=22.12.0`；使用 HBuilderX 时还需要 HBuilderX `>=5.11`。建议安装 Node.js LTS，详见 [nodejs/release](https://github.com/nodejs/release)。

使用 Tailwind CSS 3 的旧项目请固定最后一个支持该版本的 `weapp-tailwindcss@4.12.0`，并保留原有 PostCSS 与 Tailwind 配置。迁移步骤见 [Tailwind CSS 3 迁移指南](../../docs/migration/tailwindcss-v3-to-v4.md)。

## [安装与使用方式](https://tw.weapp.dev/docs/quick-start/install)

## [生态和解决方案](https://tw.weapp.dev/docs/community/templates)

## [常见问题](https://tw.weapp.dev/docs/issues/)

## [各个框架的模板](https://tw.weapp.dev/docs/community/templates)

## [旧版本迁移指南](https://tw.weapp.dev/docs/migrations/v2)

## [配置项参考](https://tw.weapp.dev/docs/api/interfaces/UserDefinedOptions)

## Contribute

我们邀请你来贡献和帮助改进 `weapp-tailwindcss` 💚💚💚

以下有几个方式可以参与:

- 报告错误：如果您遇到任何错误或问题，请提`issue`并提供完善的错误信息和复现方式。
- 建议：有增强 `weapp-tailwindcss` 的想法吗？请提 `issue` 来分享您的建议。
- 文档：如果您对文档有更好的见解或者更棒的修辞方式，欢迎 `pr`。
- 代码：任何人的代码都不是完美的，我们欢迎你通过 `pr` 给代码提供更好的质量与活力。

## License

[MIT](./LICENSE)

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=weapp-tailwindcss/weapp-tailwindcss&type=Date)](https://star-history.com/#weapp-tailwindcss/weapp-tailwindcss&Date)

## Related projects

### weapp-vite

[weapp-vite](https://vite.icebreaker.top/): 把现代化的开发模式带入小程序开发!
