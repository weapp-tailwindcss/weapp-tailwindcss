import { expect, test } from '@playwright/test'
import { navigateWebsite } from './helpers/navigation'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'https://tw.weapp.dev/'

for (const locale of ['en', 'zh-cn']) {
  const route = locale === 'en' ? '/docs/ai/ai-coding-deployment-guide' : '/zh-cn/docs/ai/ai-coding-deployment-guide'

  test(`AI coding deployment flowchart renders all eight nodes in ${locale}`, async ({ page }) => {
    await navigateWebsite(page, new URL(route, baseURL).href)
    const diagram = page.locator('.docusaurus-mermaid-container')
    await expect(diagram).toHaveCount(1)
    await expect(diagram.locator('svg[viewBox]')).toBeVisible()
    await expect(diagram.locator('g.node')).toHaveCount(8)
  })
}

test('Mermaid sizes and centers an asynchronously inserted SVG before its first painted frame', async ({ page }) => {
  await page.addInitScript(() => {
    const original = window.setInterval.bind(window)
    window.setInterval = ((callback: TimerHandler, timeout?: number, ...args: unknown[]) =>
      original(callback, timeout === 80 ? 5000 : timeout, ...args)) as typeof window.setInterval
    const observer = new MutationObserver(() => {
      const svg = document.querySelector<SVGSVGElement>('.docusaurus-mermaid-container svg[viewBox]')
      if (!svg) {
        return
      }
      observer.disconnect()
      requestAnimationFrame(() => {
        const content = svg.parentElement?.parentElement
        const viewport = content?.parentElement
        if (!content || !viewport) {
          return
        }
        const expected = document.createElement('div').style
        expected.width = `${svg.viewBox.baseVal.width}px`
        expected.height = `${svg.viewBox.baseVal.height}px`
        document.documentElement.dataset.mermaidFirstFrame = JSON.stringify({
          width: content.style.width,
          height: content.style.height,
          expectedWidth: expected.width,
          expectedHeight: expected.height,
          offsetY: new DOMMatrix(content.style.transform).m42,
          expectedY: Math.max(0, (viewport.getBoundingClientRect().height - content.getBoundingClientRect().height) / 2),
        })
      })
    })
    observer.observe(document, { childList: true, subtree: true })
  })
  await navigateWebsite(page, new URL('/docs/tailwindcss/ai-friendly-and-demos', baseURL).href)
  await expect(page.locator('html')).toHaveAttribute('data-mermaid-first-frame')
  const sample = JSON.parse(await page.locator('html').getAttribute('data-mermaid-first-frame') ?? '{}')
  expect(sample.width).toBe(sample.expectedWidth)
  expect(sample.height).toBe(sample.expectedHeight)
  expect(sample.offsetY).toBeCloseTo(sample.expectedY, 2)
})
