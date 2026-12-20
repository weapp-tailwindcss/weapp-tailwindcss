# @weapp-tailwindcss/native-linux-arm64-musl

## 5.8.1

### Patch Changes

- 将原生 JavaScript AST 解析器升级到 Oxc 0.161.0，并迁移对象字面量属性节点访问逻辑，保持 class context 判定与 JavaScript 回退行为一致。

## 5.8.0

## 5.7.8

### Patch Changes

- 将原生解析器升级到 Oxc 0.160.0，并同步 N-API 依赖至 `napi` 3.16.3、`napi-derive` 3.7.2 和 `napi-build` 2.7.0。原生构建最低 Rust 版本提升至 1.98。

## 5.7.7

## 5.7.6

## 5.7.5

## 5.7.4

## 5.7.3

## 5.7.2

## 5.7.1

## 5.7.0

### Patch Changes

- 更新主包与 PostCSS Rust 内核的 Node-API 配套依赖：`napi` 由 `3.14.0` 升至 `3.15.0`，`napi-derive` 由 `3.6.10` 升至 `3.6.13`，继续使用精确版本并提交两份 Cargo.lock。

  两个内核随相同八个平台包交付，主包、CLI 和平台包按现有固定版本组共同发布，避免只发布上层 PostCSS 包而继续消费旧二进制。原生二进制仍由同一提交的发布矩阵构建，保留 JavaScript 回退和现有 Node-API 级别。

- 在原始选择器树上先完成平台分支裁剪，再执行原有转义、间距替换和 `:where` 展开，修复展开克隆遗留嵌套 RTL 与不支持伪类的问题。跳过已脱离当前树的后代，保留有效兄弟分支、单分支原始转义、展开顺序和 uni-app x 原有多分支拒绝资格。

  同步 Rust 选择器内核及原生平台包固定版本组，保持真实 ABI 与 JavaScript 回退路径的裁剪结果一致；不改变原生加载优先级、支持范围或声明归一规则。

## 5.6.3

## 5.6.2

## 5.6.1

## 5.6.0
