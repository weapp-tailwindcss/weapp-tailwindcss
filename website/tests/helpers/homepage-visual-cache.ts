import type { Page } from '@playwright/test'

interface HomepageVisualCacheKeys {
  githubStars: string
  npmVersion: string
}

/** 为首页截图固定徽标数据，避免依赖外部请求及其完成时序。 */
export function seedHomepageVisualCache(page: Page, keys: HomepageVisualCacheKeys) {
  return page.addInitScript(({ githubStars, npmVersion }) => {
    const expires = Date.now() + 60_000
    window.sessionStorage.setItem(githubStars, JSON.stringify({ value: 1900, expires }))
    window.sessionStorage.setItem(npmVersion, JSON.stringify({ value: { version: '5.8.0', publishedAt: null }, expires }))
  }, keys)
}
