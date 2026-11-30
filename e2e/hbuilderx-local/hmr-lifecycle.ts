import type { ChildProcess } from 'node:child_process'
import { Buffer } from 'node:buffer'
import { StringDecoder } from 'node:string_decoder'
import { setTimeout } from 'node:timers/promises'
import { stripVTControlCharacters } from 'node:util'
import { createIosUpdateTransactions } from './ios-update-transactions'

export type AppUpdateMode = 'hmr' | 'native-reload' | 'native-rebuild'

export function classifyHmrStep(output: string) {
  const text = stripVTControlCharacters(output)
  if (text.includes('热更新失败')) {
    return 'failed'
  }
  if (/安装\s*\.hap\s*到|正在安装(?:HBuilder|uni-app x)调试基座|(?:HBuilder|uni-app x)调试基座安装成功/.test(text)) {
    return 'reinstalled'
  }
  if (text.includes('App Launch')) {
    return 'restarted'
  }
  return text.includes('热更新完成') ? 'updated' : 'pending'
}

/** 在首次运行完成后、源码写入前监听，保留本轮全部日志，避免滚动窗口丢失失败。 */
export function observeHmrStep(
  child: ChildProcess,
  platform: 'app-android' | 'app-ios' | 'app-harmony' = 'app-harmony',
  mode: AppUpdateMode = 'hmr',
) {
  const outputs = { stdout: '', stderr: '' }
  let overflow = false
  let runtimeVerified = false
  let rebuildRuntimeVerified = false
  let verifiedTransfer: string | undefined
  const iosTransactions = platform === 'app-ios' ? createIosUpdateTransactions() : undefined
  const subscribe = (name: 'stdout' | 'stderr') => {
    const decoder = new StringDecoder('utf8')
    const receive = (chunk: Buffer | string) => {
      if (overflow) {
        return
      }
      const text = typeof chunk === 'string' ? chunk : decoder.write(chunk)
      outputs[name] += text
      iosTransactions?.update(name, outputs[name])
      overflow = Buffer.byteLength(outputs.stdout) + Buffer.byteLength(outputs.stderr) > 32 * 1024 * 1024
    }
    child[name]?.on('data', receive)
    return () => child[name]?.off('data', receive)
  }
  const subscriptions = [subscribe('stdout'), subscribe('stderr')]
  const output = () => `${outputs.stdout}\n${outputs.stderr}`
  if (mode === 'native-rebuild' && platform !== 'app-harmony') {
    throw new Error('native-rebuild 仅适用于 Harmony App 用例')
  }
  const modeLabel = mode === 'native-reload' ? '原生热重载' : mode === 'native-rebuild' ? 'Harmony 原生重建' : '纯 HMR'
  const hasHarmonyRebuildInstallEvidence = () => {
    const text = stripVTControlCharacters(output())
    return /开始构建鸿蒙工程/.test(text)
      && /开始制作运行包\s*\.hap/.test(text)
      && /安装\s*\.hap\s*到鸿蒙设备/.test(text)
  }
  const readIosTransfer = () => iosTransactions?.read()
  const hasCurrentRuntimeEvidence = () => runtimeVerified && verifiedTransfer === readIosTransfer()
  const state = () => {
    const observed = classifyHmrStep(output())
    return platform === 'app-ios' && (observed === 'pending' || observed === 'updated')
      ? hasCurrentRuntimeEvidence() ? 'updated' : 'pending'
      : observed
  }
  const snapshot = () => ({
    mode,
    state: state(),
    appLaunchCount: stripVTControlCharacters(output()).match(/App Launch/g)?.length ?? 0,
    ...(platform === 'app-ios' ? { runtimeVerified: hasCurrentRuntimeEvidence() } : {}),
    ...(mode === 'native-rebuild' ? { runtimeVerified: rebuildRuntimeVerified } : {}),
  })
  const assertNoFallback = () => {
    if (overflow) {
      throw new Error(`${modeLabel} 单轮日志超过 32 MiB，不能确认运行结果`)
    }
    const state = classifyHmrStep(output())
    const nativeReload = mode === 'native-reload' && state === 'restarted'
    const nativeRebuild = mode === 'native-rebuild' && state === 'reinstalled' && hasHarmonyRebuildInstallEvidence()
    if (state !== 'pending' && state !== 'updated' && !nativeReload && !nativeRebuild) {
      const reason = mode === 'native-reload'
        ? '更新失败或重装不能计作原生热重载'
        : mode === 'native-rebuild'
          ? '缺少完整 Harmony .hap 构建与安装证据'
          : '增量重启或重装不能计作保持运行状态的更新'
      throw new Error(`${modeLabel} 验收失败：${state}；${reason}\n${output()}`)
    }
    if (platform === 'app-ios' && runtimeVerified && !hasCurrentRuntimeEvidence()) {
      throw new Error(`iOS HMR 取证完成后出现新编译或同步，旧运行时证据已失效\n${output()}`)
    }
  }
  return {
    assertNoFallback,
    snapshot,
    nativeStopReason() {
      if (platform !== 'app-harmony') {
        return undefined
      }
      if (overflow) {
        return 'Harmony 本轮更新日志超过 32 MiB，已丢失停止期间的完整证据'
      }
      if (mode === 'native-rebuild' && !rebuildRuntimeVerified) {
        return 'Harmony .hap 已重建，但尚未确认新进程和本轮运行时 marker'
      }
      const text = stripVTControlCharacters(output())
      const observed = classifyHmrStep(text)
      return observed === 'failed'
        || (observed === 'reinstalled' && mode !== 'native-rebuild')
        || (text.includes('开始构建鸿蒙工程') && mode !== 'native-rebuild')
        ? `Harmony 本轮更新已进入 ${observed} / native fallback，缺少按 session 的停止完成证明`
        : undefined
    },
    confirmNativeRebuild(evidence: { afterPid: string, markerFound: boolean, pid: string, previousPid: string }) {
      if (mode !== 'native-rebuild' || platform !== 'app-harmony') {
        throw new Error('当前用例未声明 Harmony native-rebuild')
      }
      if (classifyHmrStep(output()) !== 'reinstalled' || !hasHarmonyRebuildInstallEvidence()) {
        throw new Error(`Harmony 原生重建缺少完整构建与安装日志\n${output()}`)
      }
      if (!/^\d+$/.test(evidence.pid) || evidence.pid !== evidence.afterPid || evidence.pid === evidence.previousPid) {
        throw new Error(`Harmony 原生重建未取得变化后的稳定进程：before=${evidence.previousPid} pid=${evidence.pid} after=${evidence.afterPid}`)
      }
      if (!evidence.markerFound) {
        throw new Error('Harmony 原生重建后的设备页面缺少本轮 marker')
      }
      rebuildRuntimeVerified = true
    },
    async waitForCompletion<T>(timeoutMs: number, ensureRunning: () => void, verifyRuntime?: (remainingMs: number, transfer: string) => Promise<T>): Promise<T | undefined> {
      // Android 由调用方的运行时探针确认；iOS 必须把设备取证纳入完成契约。
      if (platform === 'app-android') {
        ensureRunning()
        assertNoFallback()
        return
      }
      if (platform === 'app-ios' && !verifyRuntime) {
        throw new Error('iOS HMR 缺少运行时验证：中间产物与同步日志不能证明设备已更新')
      }
      if (platform === 'app-ios') {
        // 每次显式等待都重新取证，旧证据不能干扰等待中的新事务检查。
        runtimeVerified = false
        verifiedTransfer = undefined
      }
      const startedAt = Date.now()
      while (Date.now() - startedAt < timeoutMs) {
        ensureRunning()
        assertNoFallback()
        if (platform === 'app-ios') {
          const transfer = readIosTransfer()
          if (transfer) {
            assertNoFallback()
            const evidence = await verifyRuntime!(Math.max(1, timeoutMs - (Date.now() - startedAt)), transfer)
            ensureRunning()
            assertNoFallback()
            if (readIosTransfer() !== transfer) {
              continue
            }
            verifiedTransfer = transfer
            runtimeVerified = true
            return evidence
          }
        }
        else if (classifyHmrStep(output()) === 'updated') {
          return
        }
        else if (mode === 'native-rebuild' && classifyHmrStep(output()) === 'reinstalled' && hasHarmonyRebuildInstallEvidence()) {
          return
        }
        await setTimeout(100)
      }
      throw new Error(`${platform === 'app-ios' ? 'iOS 产物更新后未收到当轮编译与同步完成日志' : '产物更新后未收到 HBuilderX 热更新完成日志'}\n${output()}`)
    },
    dispose() {
      subscriptions.forEach(dispose => dispose())
    },
  }
}
