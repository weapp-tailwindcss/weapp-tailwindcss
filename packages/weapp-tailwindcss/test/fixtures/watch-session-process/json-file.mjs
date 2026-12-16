import { renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/** 身份文件还没出现，或正在被替换，读取方应继续等待。 */
export function isIncompleteJsonError(error) {
  return error instanceof SyntaxError || error?.code === 'ENOENT'
}

/**
 * 先写入同目录临时文件再改名。
 * 直接截断目标文件会让并发读取看到空内容，从而抛出 Unexpected end of JSON input。
 */
export function writeJsonFileSync(file, value) {
  const temporary = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${Date.now()}.tmp`)
  writeFileSync(temporary, JSON.stringify(value))
  renameSync(temporary, file)
}
