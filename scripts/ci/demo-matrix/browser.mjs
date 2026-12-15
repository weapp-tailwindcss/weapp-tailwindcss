import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium } from 'playwright'
import { closeBrowserInspection, createBrowserStartup, launchBrowserPage, within } from './browser-startup.mjs'
import { coverage, isWeb } from './catalog.mjs'
import { assertRenderedColors } from './color-contract.mjs'
import { inspectStyles } from './output.mjs'
import { probeClasses } from './probe.mjs'
import { until } from './process.mjs'

export async function openBrowser(url, session, artifactDir, { vueHydration = false, startupTimeout = 180_000 } = {}) {
  const startup = createBrowserStartup(startupTimeout, session)
  const { browser, page } = await launchBrowserPage(chromium, startup)
  const events = []
  const pendingModules = new Set()
  const pendingRequests = new Set()
  const origin = new URL(url).origin
  let documentResponse
  let transportReady = false
  let documentVersion = 0
  let transientModuleFailure
  let startupReloads = 0
  let lastInspection
  const assertUpdateIdle = async () => {
    const status = await page.evaluate(() => globalThis.__WEAPP_TW_MATRIX_HMR_STATUS__?.())
    assert.ok(status === undefined || status === 'idle', `Development update is still applying: ${status}`)
    assert.equal(pendingModules.size, 0, 'Local update modules are still loading')
  }
  page.on('response', (response) => {
    const request = response.request()
    // hash/history 路由仍使用原文档和连接，只有新主文档响应重置状态。
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      documentResponse = response
    }
    if (request.isNavigationRequest() && request.frame() === page.mainFrame() && response.status() >= 200 && response.status() < 300) {
      documentVersion++
      pendingModules.clear()
      transportReady = false
      transientModuleFailure = undefined
    }
  })
  page.on('request', (request) => {
    pendingRequests.add(request)
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) {
      documentResponse = undefined
    }
    if (new URL(request.url()).origin === origin && ['script', 'stylesheet'].includes(request.resourceType())) {
      pendingModules.add(request)
    }
  })
  page.on('requestfinished', (request) => {
    pendingModules.delete(request)
    pendingRequests.delete(request)
  })
  page.on('requestfailed', (request) => {
    pendingRequests.delete(request)
    if (pendingModules.has(request) && /ERR_NO_BUFFER_SPACE|ERR_EMPTY_RESPONSE/.test(request.failure()?.errorText ?? '')) {
      transientModuleFailure = `${request.url()}: ${request.failure()?.errorText}`
    }
    pendingModules.delete(request)
  })
  page.on('websocket', (socket) => {
    const socketDocumentVersion = documentVersion
    socket.on('framereceived', ({ payload }) => {
      if (socketDocumentVersion !== documentVersion) {
        return
      }
      try {
        const message = JSON.parse(String(payload))
        if (['connected', 'ok', 'still-ok', 'warnings'].includes(message.type)) {
          transportReady = true
        }
      }
      catch { /* 应用自己的 WebSocket 消息不参与构建工具握手。 */ }
    })
  })
  page.on('pageerror', error => events.push(error.stack))
  page.on('requestfailed', request => events.push(`${request.url()}: ${request.failure()?.errorText}`))
  page.on('console', (message) => {
    events.push(`${message.type()}: ${message.text()}`)
  })
  try {
    await startup.run('document reachability', timeout => until(async () => {
      const response = await fetch(url, { signal: AbortSignal.timeout(Math.min(5000, startup.remaining())) })
      await response.arrayBuffer()
      assert.ok(response.ok, url)
    }, startup.session, timeout))
    await startup.run('navigation', timeout => until(async () => {
      // 已收到成功主文档后只等待当前页面，开发重载不能触发第二次主动导航。
      if (documentVersion > 0) {
        return
      }
      let response
      try {
        response = await page.goto(url, { waitUntil: 'commit', timeout: Math.min(15_000, startup.remaining()) })
      }
      catch (error) {
        if (documentVersion > 0) {
          return
        }
        throw error
      }
      // 开发重载可能中断首次 goto；随后同一 hash 导航没有新的 HTTP 响应。
      const targetDocument = new URL(url)
      targetDocument.hash = ''
      const currentDocument = response === null && page.url() === url && documentResponse?.url() === targetDocument.href
        ? documentResponse
        : response
      assert.ok(currentDocument?.ok(), url)
    }, startup.session, timeout))
    await startup.run('page and update transport', timeout => until(async () => {
      if (transientModuleFailure) {
        assert.equal(startupReloads, 0, `Module transport failed again after startup recovery: ${transientModuleFailure}`)
        events.push(`startup-reload: ${transientModuleFailure}`)
        startupReloads++
        await page.reload({ waitUntil: 'commit', timeout: Math.min(15_000, startup.remaining()) })
      }
      const version = documentVersion
      startup.mark('probe element')
      await page.locator('#tw-matrix-height').waitFor({ timeout: Math.min(5000, startup.remaining()) })
      // requestfinished 只证明响应已下载，async 脚本可能尚未执行；load 不等待后台 fetch。
      startup.mark('document load')
      await page.waitForLoadState('load', { timeout: Math.min(5000, startup.remaining()) })
      if (vueHydration) {
        // SSR 探针可能先于客户端页面模块出现，保存源码前须确认所属组件已经挂载。
        startup.mark('Vue hydration')
        const mounted = await page.locator('#tw-matrix-height').evaluate((element) => {
          // Vue 3.4 的生产构建不会向探针元素暴露私有组件指针，根容器仍会登记已挂载的应用实例。
          return element.__vueParentComponent?.isMounted === true
            || document.querySelector('#app')?.__vue_app__ !== undefined
        })
        assert.ok(mounted, 'SSR probe component has not completed Vue hydration')
      }
      startup.mark('update idle')
      await assertUpdateIdle()
      // 最后一次异步检查也可能跨越导航，返回前同步复核当前文档和连接。
      assert.equal(documentVersion, version, 'Document changed while waiting for local scripts')
      assert.equal(pendingModules.size, 0, `Local modules still loading: ${[...pendingModules].map(request => request.url()).join(', ')}`)
      assert.ok(documentResponse?.ok(), 'Current document navigation is not complete')
      startup.mark('update transport')
      assert.ok(transportReady, 'Development update transport is not ready')
    }, startup.session, timeout))
    return {
      events,
      async waitForUpdateIdle() { await until(assertUpdateIdle, session) },
      async inspect(item, round) {
        const result = await page.evaluate(async ({ expected, round, renderedColors }) => {
          const styles = []
          const styleSources = []
          const deadline = Date.now() + 5000
          const signal = AbortSignal.timeout(5000)
          for (const sheet of document.styleSheets) {
            // 明确外源的第三方样式不承载本地探针；本地采集错误必须传播。
            if (sheet.href && new URL(sheet.href).origin !== location.origin) {
              continue
            }
            let css
            if (sheet.ownerNode?.nodeName === 'STYLE') {
              css = sheet.ownerNode.textContent
            }
            else if (sheet.href) {
              // Vite 的同一 URL 可返回 JS proxy；显式协商 CSS 并保留原始语法证据。
              const response = await fetch(sheet.href, { headers: { Accept: 'text/css' }, signal })
              const type = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase()
              if (!response.ok || type !== 'text/css') {
                throw new Error(`Stylesheet ${sheet.href}: HTTP ${response.status}, Content-Type ${type ?? 'missing'}`)
              }
              css = await response.text()
            }
            else {
              css = [...sheet.cssRules].map(rule => rule.cssText).join('\n')
            }
            signal.throwIfAborted()
            if (Date.now() >= deadline) {
              throw new Error('Stylesheet collection exceeded 5000ms')
            }
            styles.push(css)
            styleSources.push(sheet.href ?? sheet.ownerNode?.nodeName ?? 'CSSOM')
          }
          const computed = {}
          for (const [key, className] of Object.entries(expected)) {
            const element = document.getElementById(`tw-matrix-${key}`)
            if (!element || element.getAttribute('data-tw-matrix') !== round || !element.textContent.includes(`tw-matrix-${round}-${key}`)) {
              throw new Error(`Stale or missing probe ${key} / ${round}`)
            }
            const css = getComputedStyle(element)
            computed[key] = { className: element.className, expected: className, height: css.height, width: css.width, marginTop: css.marginTop, display: css.display, color: css.color, backgroundColor: css.backgroundColor }
          }
          if (round === 'restore' && document.getElementById('tw-matrix-added')) {
            throw new Error('Deleted probe remains rendered')
          }
          const colors = {}
          if (renderedColors) {
            const canvas = document.createElement('canvas')
            canvas.width = canvas.height = 1
            const context = canvas.getContext('2d')
            if (!context) {
              throw new Error('Color evidence requires a 2D canvas')
            }
            const sample = (value) => {
              context.clearRect(0, 0, 1, 1)
              context.fillStyle = value
              context.fillRect(0, 0, 1, 1)
              return [...context.getImageData(0, 0, 1, 1).data]
            }
            for (const [key, reference] of Object.entries(renderedColors)) {
              const value = computed[key]?.[reference.property]
              if (!value || !CSS.supports('color', value) || !CSS.supports('color', reference.value)) {
                throw new Error(`Missing or invalid rendered color: ${key}`)
              }
              // 两者经过同一像素管线，保留精确比较而不引入透明像素量化误判。
              colors[key] = { actual: sample(value), expected: sample(reference.value), reference: reference.value }
            }
          }
          return { styles, styleSources, computed, colors, rootFontSize: Number.parseFloat(getComputedStyle(document.documentElement).fontSize) }
        }, { expected: probeClasses(item, round), round, renderedColors: item.renderedColors })
        lastInspection = { round, ...result }
        assertRenderedColors(item, result.colors, round)
        const consumed = Object.fromEntries(Object.values(result.computed).map(actual => [actual.expected, actual.className.split(/\s+/)]))
        const output = inspectStyles(result.styles, item, round, consumed)
        if (coverage(item) === 'authored-styles') {
          assert.equal(result.computed.display.display, 'flex')
          assert.equal(result.computed.color.color, 'rgb(18, 52, 86)')
          if (isWeb(item)) {
            const multiple = round === 'replace' || round === 'add' ? 12 : 8
            assert.ok(Math.abs(Number.parseFloat(result.computed.height.height) - multiple * result.rootFontSize) < 0.1)
          }
        }
        else if (isWeb(item)) {
          const heights = ['height', 'medium', 'large'].map(key => Number.parseFloat(result.computed[key].height))
          assert.ok(heights.every(value => value > 0))
          const multiple = round === 'replace' || round === 'add' ? 12 : 8
          assert.ok(Math.abs(heights[0] / multiple - heights[1] / 20) < 0.1, `${item.id}: ${round} rendered heights ${heights}`)
          assert.ok(Math.abs(heights[1] / 20 - heights[2] / 50) < 0.1)
          assert.equal(result.computed.display.display, 'flex')
          const unit = item.family === 'taro' ? result.rootFontSize : 1
          const small = item.family === 'taro' ? 4 : 64
          const large = item.family === 'taro' ? 25 : 400
          assert.ok(Math.abs(Number.parseFloat(result.computed.arbitrary.height) - small * unit) < 0.1)
          assert.ok(Math.abs(Number.parseFloat(result.computed.arbitraryLarge.height) - large * unit) < 0.1)
          if (round === 'add') {
            assert.ok(Math.abs(Number.parseFloat(result.computed.added.width) - (item.family === 'taro' ? 9 * unit : 137)) < 0.1)
          }
        }
        return { ...output, computed: result.computed, ...(item.renderedColors ? { colors: result.colors } : {}) }
      },
      async screenshot(round) { await page.screenshot({ path: path.join(artifactDir, `${round}.png`), fullPage: false }) },
      async reload() { await page.reload({ waitUntil: 'domcontentloaded' }) },
      async close() { await closeBrowserInspection(browser, artifactDir, lastInspection) },
    }
  }
  catch (error) {
    // 单测临时目录随后会被清理，关键就绪状态也必须进入 CI 错误链。
    const state = {
      startup: startup.state(),
      documentVersion,
      pageUrl: page.url(),
      documentResponse: documentResponse && { url: documentResponse.url(), status: documentResponse.status() },
      pendingModules: [...pendingModules].map(request => request.url()),
      pendingRequests: [...pendingRequests].map(request => ({ url: request.url(), type: request.resourceType() })),
      transportReady,
      transientModuleFailure,
      startupReloads,
      events,
    }
    const failure = new Error(`${error?.message ?? String(error)}\nBrowser startup state: ${JSON.stringify(state)}`, { cause: error })
    const failures = [failure]
    // 任一证据写入失败也继续采集其余证据并关闭本次浏览器。
    for (const task of [
      () => writeFile(path.join(artifactDir, 'browser-errors.json'), JSON.stringify(events, null, 2)),
      () => within(2000, async () => writeFile(path.join(artifactDir, 'browser-failure.html'), await page.content()), () => 'Browser HTML evidence exceeded 2000ms'),
      () => page.screenshot({ path: path.join(artifactDir, 'browser-failure.png'), timeout: 2000 }),
      () => within(5000, () => browser.close(), () => 'Browser startup cleanup exceeded 5000ms'),
    ]) {
      try {
        await task()
      }
      catch (error) {
        failures.push(error)
      }
    }
    if (failures.length === 1) {
      throw failure
    }
    throw new AggregateError(failures, `${failure.message}\nBrowser evidence/cleanup errors:\n${failures.slice(1).map(error => error?.stack ?? String(error)).join('\n')}`)
  }
}
