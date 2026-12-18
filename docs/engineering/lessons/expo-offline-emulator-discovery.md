---
status: partial
issue: https://github.com/expo/expo/issues/27421
baseline: cd5fe1a1c4951ec8c6ad1ea221981da894791f71
regressions:
  - e2e/react-native-expo-adb.test.ts
---

# Expo Android 离线模拟器发现隔离

## 症状

Expo CLI 54.0.28 执行 Android 设备发现时，会把 `adb devices -l` 中的离线模拟器也加入后续 AVD 查询。另一台在线目标设备同时存在时，离线设备的查询失败可能让整次安装流程提前失败，导致目标设备没有机会继续执行。

## 根因与纠正

CLI 先解析设备状态，再为解析出的条目查询模拟器名称。原过滤条件只检查设备 ID，没有排除 `type === 'emulator'` 且状态为 `offline` 的条目。补丁在查询前排除该类条目，保留在线模拟器和已连接物理设备。在线目标自身的 AVD 查询错误仍向上传播，避免把真实目标故障隐藏成成功。

本地安装包实际解析为 `@expo/cli@54.0.28`，补丁文件为 `patches/@expo__cli@54.0.28.patch`，锁文件记录的补丁摘要与安装目录一致。Expo 上游当前 `main` 的 Android 发现实现已采用可用状态判断和名称查询降级，但本次没有确认包含等价修复的正式发布版本，因此保留精确版本补丁。相关上游设备枚举讨论见 [Expo issue #27421](https://github.com/expo/expo/issues/27421)。

## 验证

- `CI=1 pnpm exec vitest run -c e2e/vitest.e2e.config.ts e2e/react-native-expo-adb.test.ts --update=none`：2 项通过。
- 回归模拟 `adb devices` 同时返回离线模拟器、在线模拟器和物理设备，确认只对两个在线条目执行后续查询；在线目标查询失败仍拒绝继续。
- 扩展全仓流程已消费同一安装解析和回归文件。真实 Expo 设备阶段仍以本轮设备报告为准，单测不代替原生安装或运行时证据。

## 适用边界

补丁只覆盖 `@expo/cli@54.0.28` 的 Android 设备枚举。升级 Expo CLI 后，先确认正式版本已在实际安装包中排除离线模拟器并保留在线目标错误传播，再运行本回归和 Expo Android 安装链路。满足这些条件后删除补丁、更新锁文件并复查完整矩阵，不能仅按版本号移除。

## 规则评估

不新增 AGENTS 规则。现有第三方补丁登记、真实依赖解析、先红后绿和全端证据边界已覆盖本次修复。
