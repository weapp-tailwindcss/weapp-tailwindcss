import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

// 通过样例实际依赖的 CLI 检查补丁，仅模拟 adb 进程边界。
const example = createRequire(path.resolve(import.meta.dirname, '../examples/react-native-expo/package.json'))
const expo = createRequire(example.resolve('expo/package.json'))
const cli = createRequire(expo.resolve('@expo/cli/package.json'))
const { ADBServer } = cli('./build/src/start/platforms/android/ADBServer.js')
const { getAttachedDevicesAsync } = cli('./build/src/start/platforms/android/adb.js')

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Expo Android 设备枚举', () => {
  it('不向离线模拟器查询 AVD，保留在线目标和物理设备', async () => {
    const adb = vi.spyOn(ADBServer.prototype, 'runAsync').mockImplementation(async (args: string[]) => {
      if (args[0] === 'devices') {
        return [
          'List of devices attached',
          'emulator-5554          offline transport_id:1',
          'emulator-5560          device product:example transport_id:2',
          'test-phone             device usb:1 model:Pixel transport_id:3',
        ].join(os.EOL)
      }
      if (args[1] !== 'emulator-5560') {
        throw new Error('无法连接离线模拟器')
      }
      return 'TestAVD\nOK'
    })
    expect(await getAttachedDevicesAsync()).toMatchObject([
      { pid: 'emulator-5560', name: 'TestAVD' },
      { pid: 'test-phone', name: 'Pixel' },
    ])
    expect(adb).toHaveBeenCalledTimes(2)
  })

  it('在线目标查询失败仍拒绝继续', async () => {
    vi.spyOn(ADBServer.prototype, 'runAsync')
      .mockResolvedValueOnce(['List of devices attached', 'emulator-5560  device'].join(os.EOL))
      .mockRejectedValueOnce(new Error('AVD query failed'))
    await expect(getAttachedDevicesAsync()).rejects.toThrow('AVD query failed')
  })
})
