import type { Props } from '@theme/Mermaid'
import useDocusaurusContext from '@docusaurus/useDocusaurusContext'
import { useCurrentSiteLocale } from '@site/src/i18n/runtime'
import OriginalMermaid from '@theme-original/Mermaid'
import clsx from 'clsx'
import { deflateRaw } from 'pako'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import styles from './styles.module.css'

const MERMAID_LIVE = 'https://mermaid.live/edit'

function bufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

async function encodeForMermaidLive(code: string) {
  if (typeof CompressionStream !== 'undefined') {
    try {
      const encoder = new TextEncoder()
      const stream = new CompressionStream('deflate')
      const writer = stream.writable.getWriter()
      await writer.write(encoder.encode(code))
      await writer.close()
      const compressed = await new Response(stream.readable).arrayBuffer()
      return `${MERMAID_LIVE}#pako:${bufferToBase64(compressed)}`
    }
    catch {
      // fall through to pako
    }
  }

  try {
    const compressed = deflateRaw(code)
    return `${MERMAID_LIVE}#pako:${bufferToBase64(compressed.buffer)}`
  }
  catch {
    return undefined
  }
}

const WHITESPACE_RE = /\s+/

function MermaidDiagram({ value, ...rest }: Props) {
  const locale = useCurrentSiteLocale()
  const { siteConfig } = useDocusaurusContext()
  const wheelZoomEnabled = Boolean((siteConfig as any)?.customFields?.mermaidWheelZoom)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const diagramRef = useRef<HTMLDivElement | null>(null)
  const [copied, setCopied] = useState(false)
  const [scale, setScale] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [isReady, setIsReady] = useState(false)
  const startRef = useRef<{ x: number, y: number, ox: number, oy: number } | null>(null)
  const readyRef = useRef(false)
  const liveHref = useRef<string>(MERMAID_LIVE)
  const markReady = useCallback(() => {
    if (!readyRef.current) {
      readyRef.current = true
      setIsReady(true)
    }
  }, [])
  const estimatedHeight = useMemo(() => {
    const lines = value.split('\n').filter(line => line.trim().length > 0).length
    const height = lines * 26 + 140
    return Math.max(260, Math.min(height, 760))
  }, [value])

  useEffect(() => {
    let cancelled = false
    encodeForMermaidLive(value).then((url) => {
      if (!cancelled && url) {
        liveHref.current = url
      }
    })
    return () => {
      cancelled = true
    }
  }, [value])

  // 图表生成很慢或渲染出错时也要移除骨架屏。
  useEffect(() => {
    const timer = window.setTimeout(markReady, 800)
    return () => window.clearTimeout(timer)
  }, [markReady, value])

  useEffect(() => {
    const content = contentRef.current
    if (!content) {
      return
    }
    content.style.transform = `translate(${offset.x}px, ${offset.y}px) scale(${scale})`
    content.style.transformOrigin = '0 0'
    content.style.transition = isPanning || !isReady ? 'opacity 160ms ease' : 'opacity 160ms ease, transform 120ms ease'
    content.style.cursor = isPanning ? 'grabbing' : 'grab'
  }, [scale, offset, isPanning, isReady])

  useEffect(() => {
    const applySize = (content: HTMLDivElement, svg: SVGSVGElement) => {
      const viewBox = svg.getAttribute('viewBox')
      if (viewBox) {
        const parts = viewBox.split(WHITESPACE_RE).map(Number)
        if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
          content.style.width = `${parts[2]}px`
          content.style.height = `${parts[3]}px`
          return true
        }
      }
      if (typeof svg.getBBox === 'function') {
        const box = svg.getBBox()
        if (box.width > 0 && box.height > 0) {
          content.style.width = `${box.width}px`
          content.style.height = `${box.height}px`
          return true
        }
      }
      return false
    }

    const content = contentRef.current
    const diagram = diagramRef.current
    if (!content || !diagram) {
      return
    }
    let centered = false
    let attachedSvg: SVGSVGElement | null = null
    let sizeObserver: ResizeObserver
    const updateLayout = () => {
      const svg = content.querySelector('svg')
      if (svg !== attachedSvg) {
        sizeObserver.disconnect()
        attachedSvg = svg
        if (svg) {
          sizeObserver.observe(svg)
        }
      }
      if (!svg || !applySize(content, svg)) {
        return
      }
      if (!centered) {
        const viewport = diagram.getBoundingClientRect()
        const contentRect = content.getBoundingClientRect()
        const nextY = Math.max(0, (viewport.height - contentRect.height) / 2)
        // SVG 插入的同一轮完成尺寸和变换，避免首帧使用轮询前的布局。
        content.style.transform = `translate(0px, ${nextY}px) scale(1)`
        setOffset({ x: 0, y: nextY })
        diagram.scrollLeft = 0
        diagram.scrollTop = Math.max(0, (contentRect.height - viewport.height) / 2)
        centered = true
      }
      markReady()
    }
    sizeObserver = new ResizeObserver(updateLayout)
    const mutationObserver = new MutationObserver(updateLayout)
    mutationObserver.observe(content, { childList: true, subtree: true, attributes: true, attributeFilter: ['viewBox'] })
    updateLayout()
    return () => {
      mutationObserver.disconnect()
      sizeObserver.disconnect()
    }
  }, [markReady])

  const handleCopy = useCallback(async () => {
    const markDone = () => {
      setCopied(true)
      setTimeout(setCopied, 1200, false)
    }
    try {
      await navigator.clipboard.writeText(value)
      markDone()
    }
    catch {
      // fallback for http/non-secure contexts
      const textarea = document.createElement('textarea')
      textarea.value = value
      textarea.style.position = 'fixed'
      textarea.style.top = '-9999px'
      textarea.style.left = '-9999px'
      document.body.appendChild(textarea)
      textarea.focus()
      textarea.select()
      try {
        document.execCommand('copy')
        markDone()
      }
      catch {
        setCopied(false)
      }
      finally {
        document.body.removeChild(textarea)
      }
    }
  }, [value])

  const handleDownload = useCallback(() => {
    const svg = containerRef.current?.querySelector('svg')
    if (!svg) {
      return
    }
    const blob = new Blob([svg.outerHTML], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'diagram.svg'
    a.click()
    URL.revokeObjectURL(url)
  }, [])

  const handleMouseDown = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (event.button !== 0) {
        return
      }
      if ((event.target as HTMLElement).closest?.(`.${styles.toolbar}`)) {
        return
      }
      setIsPanning(true)
      startRef.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y }
    },
    [offset.x, offset.y],
  )

  const handleMouseMove = useCallback((event: React.MouseEvent<HTMLDivElement>) => {
    if (!isPanning || !startRef.current) {
      return
    }
    const { x, y, ox, oy } = startRef.current
    setOffset({ x: ox + (event.clientX - x), y: oy + (event.clientY - y) })
  }, [isPanning])

  const endPan = useCallback(() => {
    setIsPanning(false)
    startRef.current = null
  }, [])

  const zoomIn = useCallback(() => setScale(v => Math.min(2.5, +(v + 0.1).toFixed(2))), [])
  const zoomOut = useCallback(() => setScale(v => Math.max(0.5, +(v - 0.1).toFixed(2))), [])
  const resetView = useCallback(() => {
    setScale(1)
    setOffset({ x: 0, y: 0 })
  }, [])

  const handleWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      if (!wheelZoomEnabled) {
        return
      }
      if (event.ctrlKey) {
        return
      }
      event.preventDefault()
      const delta = event.deltaY > 0 ? -0.1 : 0.1
      setScale((v) => {
        const next = Math.min(2.5, Math.max(0.5, +(v + delta).toFixed(2)))
        return next
      })
    },
    [wheelZoomEnabled],
  )

  const renderToolbar = useMemo(
    () => (
      <div className={styles.toolbar}>
        <div className={styles.toolGroup}>
          <button className={styles.toolButton} type="button" onClick={zoomOut} aria-label={locale === 'en' ? 'Zoom out' : '缩小'}>-</button>
          <span className={styles.scaleText}>
            {Math.round(scale * 100)}
            %
          </span>
          <button className={styles.toolButton} type="button" onClick={zoomIn} aria-label={locale === 'en' ? 'Zoom in' : '放大'}>+</button>
          <button className={styles.toolButton} type="button" onClick={resetView} aria-label={locale === 'en' ? 'Reset view' : '重置视图'}>{locale === 'en' ? 'Reset' : '重置'}</button>
        </div>
        <div className={styles.toolGroup}>
          <button className={styles.toolButton} type="button" onClick={handleCopy}>
            {copied ? (locale === 'en' ? 'Copied' : '已复制') : (locale === 'en' ? 'Copy source' : '复制源码')}
          </button>
          <button className={styles.toolButton} type="button" onClick={handleDownload}>
            {locale === 'en' ? 'Download SVG' : '下载 SVG'}
          </button>
          <a className={styles.toolButton} href={liveHref.current} target="_blank" rel="noreferrer">
            Mermaid Live
          </a>
        </div>
      </div>
    ),
    [copied, handleCopy, handleDownload, locale, resetView, scale, zoomIn, zoomOut],
  )

  return (
    <div
      className={styles.wrapper}
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={endPan}
      onMouseLeave={endPan}
      onWheel={handleWheel}
    >
      {renderToolbar}
      <div className={styles.diagram} ref={diagramRef} style={{ minHeight: estimatedHeight }}>
        {!isReady && <div className={styles.skeleton} aria-hidden />}
        <div className={clsx(styles.content, isReady && styles.contentReady)} ref={contentRef}>
          <OriginalMermaid {...rest} value={value} />
        </div>
      </div>
    </div>
  )
}

export default function MermaidWithToolbar(props: Props) {
  return <MermaidDiagram key={props.value} {...props} />
}
