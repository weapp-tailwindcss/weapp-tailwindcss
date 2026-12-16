import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import v8 from 'node:v8'
import { performance, PerformanceObserver } from 'node:perf_hooks'

const entry = process.argv[1]
if (entry && path.basename(entry) === 'weapp-vite.js' && process.env.PR1387_MEMORY_DIRECTORY) {
  const directory = process.env.PR1387_MEMORY_DIRECTORY
  fs.mkdirSync(directory, { recursive: true })
  const fd = fs.openSync(path.join(directory, `memory-${process.pid}.ndjson`), 'wx')
  let records = 0
  let bytes = 0
  let closed = false
  const write = (event) => {
    if (closed) return
    const record = JSON.stringify({ epochMs: Date.now(), monotonicMs: performance.now(), memory: process.memoryUsage(), ...event }) + '\n'
    records++
    bytes += Buffer.byteLength(record)
    if (records > 4096 || bytes > 2 * 1024 * 1024) throw new Error('被动内存诊断超过完整记录上限')
    fs.writeSync(fd, record)
  }
  write({ type: 'start', pid: process.pid, ppid: process.ppid, argv: process.argv, cwd: process.cwd(), execPath: process.execPath, node: process.version, arch: process.arch, platform: process.platform, flags: process.execArgv, nodeOptions: process.env.NODE_OPTIONS, naturalGcOnly: true })
  for (const [name, stream] of [['stdout', process.stdout], ['stderr', process.stderr]]) {
    const original = stream.write
    stream.write = function (chunk, ...args) {
      write({ type: 'output', stream: name, text: String(chunk) })
      return Reflect.apply(original, this, [chunk, ...args])
    }
  }
  const observer = new PerformanceObserver(list => {
    write({ type: 'gc', events: list.getEntries().map(e => ({ start: e.startTime, duration: e.duration, ...e.detail })), heap: v8.getHeapStatistics() })
  })
  observer.observe({ entryTypes: ['gc'] })
  const timer = setInterval(() => write({ type: 'sample', heap: v8.getHeapStatistics() }), 250)
  timer.unref()
  process.once('exit', code => {
    write({ type: 'exit', code, records, bytes })
    closed = true
    clearInterval(timer)
    observer.disconnect()
    fs.closeSync(fd)
  })
}
