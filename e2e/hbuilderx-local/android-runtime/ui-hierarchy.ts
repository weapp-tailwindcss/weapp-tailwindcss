import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { posix } from 'node:path'
import process from 'node:process'

export interface AndroidUiButtonBounds {
  left: number
  top: number
  right: number
  bottom: number
}

class AndroidUiDumpCommandError extends Error {
  constructor(
    readonly operation: string,
    readonly stderr: string,
    readonly status: number | null,
    message: string,
    cause?: unknown,
  ) {
    super(message, { cause })
    this.name = 'AndroidUiDumpCommandError'
  }
}

const uiDumpRetryDelaysMs = [100, 250, 500] as const

function isMissingUiDumpFile(error: unknown): error is AndroidUiDumpCommandError {
  return error instanceof AndroidUiDumpCommandError
    && error.operation === 'cat'
    && /No such file or directory/.test(error.stderr)
}

function isTransientUiDumpFailure(error: unknown): error is AndroidUiDumpCommandError {
  return error instanceof AndroidUiDumpCommandError
    && error.operation === 'uiautomator'
    && error.status === 137
}

function delay(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function readXmlAttribute(tag: string, name: string) {
  return tag.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? ''
}

function readNodeBounds(value: string): AndroidUiButtonBounds | undefined {
  const match = value.match(/^\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]$/)
  if (!match) {
    return undefined
  }
  const [, left, top, right, bottom] = match
  return {
    bottom: Number(bottom),
    left: Number(left),
    right: Number(right),
    top: Number(top),
  }
}

/** 只识别 HBuilder 基座明确显示的设备标识码权限弹窗，返回其允许按钮的边界。 */
export function findAndroidDeviceIdentificationPermissionButton(xml: string) {
  const tags = [...xml.matchAll(/<node\b[^>]*>/g)].map(match => match[0])
  const texts = tags.map(tag => `${readXmlAttribute(tag, 'text')} ${readXmlAttribute(tag, 'content-desc')}`).join(' ')
  const normalizedTexts = texts.replace(/\s+/g, ' ').trim()
  const hasDeviceIdentificationPrompt = /device\s+identification\s+code|设备识别码|设备标识码/i.test(texts)
    && /permission(?: , ?|, ?| )please allow|权限[^ ]{0,12}(?:允许|同意)/i.test(normalizedTexts)
  if (!hasDeviceIdentificationPrompt) {
    return undefined
  }

  for (const tag of tags) {
    const text = readXmlAttribute(tag, 'text').trim()
    const contentDescription = readXmlAttribute(tag, 'content-desc').trim()
    const resourceId = readXmlAttribute(tag, 'resource-id')
    const clickable = readXmlAttribute(tag, 'clickable') === 'true'
    const enabled = readXmlAttribute(tag, 'enabled') !== 'false'
    const isAllowButton = resourceId === 'android:id/button1'
      || /^(?:ok|allow|允许|同意|确定)$/i.test(text)
      || /^(?:ok|allow|允许|同意|确定)$/i.test(contentDescription)
    if (!clickable || !enabled || !isAllowButton) {
      continue
    }
    const bounds = readNodeBounds(readXmlAttribute(tag, 'bounds'))
    if (bounds && bounds.right > bounds.left && bounds.bottom > bounds.top) {
      return bounds
    }
  }
  return undefined
}

/** 识别 HBuilder 调试基座的 Android 系统运行时权限页，返回允许按钮边界。 */
export function findAndroidRuntimePermissionAllowButton(xml: string) {
  const tags = [...xml.matchAll(/<node\b[^>]*>/g)].map(match => match[0])
  const packageName = readXmlAttribute(tags.find(tag => readXmlAttribute(tag, 'package')) ?? '', 'package')
  const texts = tags.map(tag => `${readXmlAttribute(tag, 'text')} ${readXmlAttribute(tag, 'content-desc')}`).join(' ')
  if (packageName !== 'com.google.android.permissioncontroller' || !/\bHBuilder\b/i.test(texts)) {
    return undefined
  }
  const isRuntimePermissionPrompt = /make and manage phone calls|拨打和管理电话/i.test(texts)
  if (!isRuntimePermissionPrompt) {
    return undefined
  }
  for (const tag of tags) {
    const text = readXmlAttribute(tag, 'text').trim()
    const contentDescription = readXmlAttribute(tag, 'content-desc').trim()
    const resourceId = readXmlAttribute(tag, 'resource-id')
    const clickable = readXmlAttribute(tag, 'clickable') === 'true'
    const enabled = readXmlAttribute(tag, 'enabled') !== 'false'
    const isAllowButton = resourceId === 'com.android.permissioncontroller:id/permission_allow_button'
      || /^(?:allow|允许|同意|确定)$/i.test(text)
      || /^(?:allow|允许|同意|确定)$/i.test(contentDescription)
    if (!clickable || !enabled || !isAllowButton) {
      continue
    }
    const bounds = readNodeBounds(readXmlAttribute(tag, 'bounds'))
    if (bounds && bounds.right > bounds.left && bounds.bottom > bounds.top) {
      return bounds
    }
  }
  return undefined
}

/** 每次采集独占一个 Android 设备文件，任何取证或清理失败都不能返回证据。 */
export async function readAndroidUiDump(adb: string, deviceArgs: string[], env: Record<string, string | undefined>) {
  // 这里是 Android shell 路径，与运行测试的 Windows/macOS/Linux 文件系统无关。
  for (let attempt = 0; attempt <= uiDumpRetryDelaysMs.length; attempt++) {
    const remoteFile = posix.join('/sdcard', `weapp-tailwindcss-ui-${randomUUID()}.xml`)
    const run = (args: string[]) => {
      const result = spawnSync(adb, [...deviceArgs, 'shell', ...args, remoteFile], {
        encoding: 'utf8',
        env: { ...process.env, ...env },
        killSignal: 'SIGTERM',
        maxBuffer: 1024 * 1024,
        timeout: 30_000,
      })
      if (result.error || result.status !== 0 || result.signal) {
        const stderr = result.stderr ?? ''
        throw new AndroidUiDumpCommandError(args[0] ?? '', stderr, result.status, [
          `Android UI ${args.join(' ')} 失败：${remoteFile}`,
          `device=${deviceArgs.join(' ') || 'default'} exit=${result.status} signal=${result.signal ?? 'none'}`,
          `stdout=${result.stdout ?? ''}`,
          `stderr=${stderr}`,
          ...(result.error ? [`error=${result.error.message}`] : []),
        ].join('\n'), result.error)
      }
      return result.stdout
    }

    let capture: { value: string } | { error: unknown }
    try {
      run(['uiautomator', 'dump'])
      const xml = run(['cat'])
      if (!/^\s*(?:<\?xml[^?]*\?>\s*)?<hierarchy\b[^>]*>[\s\S]*<\/hierarchy>\s*$/.test(xml) || !/<node\b/.test(xml)) {
        throw new Error(`Android UI 层级为空或缺少完整 hierarchy/node：${remoteFile}\nstdout=${xml}`)
      }
      capture = { value: xml }
    }
    catch (error) {
      capture = { error }
    }

    try {
      run(['rm', '-f'])
    }
    catch (error) {
      if ('error' in capture) {
        throw new AggregateError([capture.error, error], `Android UI 采集与文件清理均失败：${remoteFile}`, { cause: capture.error })
      }
      throw error
    }

    if ('value' in capture) {
      return capture.value
    }
    if (
      (!isMissingUiDumpFile(capture.error) && !isTransientUiDumpFailure(capture.error))
      || attempt === uiDumpRetryDelaysMs.length
    ) {
      throw capture.error
    }
    await delay(uiDumpRetryDelaysMs[attempt]!)
  }

  throw new Error('Android UI 层级采集重试意外结束。')
}
