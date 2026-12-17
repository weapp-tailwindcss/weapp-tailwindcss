import type { Plugin } from 'vite'
import { weappStyleInjector } from 'weapp-style-injector/vite'
import { StyleInjector as taroStyleInjector } from 'weapp-style-injector/vite/taro'
import { StyleInjector as uniStyleInjector } from 'weapp-style-injector/vite/uni-app'

declare function expectType<T>(value: T): void

// 独立注入器的公开声明必须能直接交给主包解析的 Vite。
expectType<Plugin>(weappStyleInjector())
expectType<Plugin | Plugin[]>(taroStyleInjector())
expectType<Plugin | Plugin[] | undefined>(uniStyleInjector())
