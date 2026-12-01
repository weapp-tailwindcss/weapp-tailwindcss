export const NATIVE_CAPTURE_TIMEOUT = 10_000
export const NATIVE_PAIR_CAPTURE_TIMEOUT = NATIVE_CAPTURE_TIMEOUT * 2
export const NATIVE_CAPTURE_DRAIN_TIMEOUT = 5_000

/** 只抵扣已认证宿主操作的实际区间；双帧采集分别受单帧与总预算约束。 */
export function createNativeCaptureBudget(registeredCases: number, timeoutMs = NATIVE_CAPTURE_TIMEOUT) {
  let elapsed = 0
  let started: number | undefined
  let captures = 0
  let inFlight = false
  let stopped = false
  let controller: AbortController | undefined
  let completion: Promise<void> | undefined
  let cleanupDeadlineFailure: Error | undefined
  let cleanupFailure: unknown
  return {
    pending: () => inFlight,
    stop() {
      stopped = true
      controller?.abort(new Error('Native capture owner is closing'))
    },
    async drain(timeout = NATIVE_CAPTURE_DRAIN_TIMEOUT) {
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        await Promise.race([
          completion,
          new Promise<never>((_resolve, reject) => {
            timer = setTimeout(() => {
              // 迟到结束只改变在途状态，不能把已经违反的收尾期限改写为成功。
              cleanupDeadlineFailure ??= new Error(`Native capture cleanup exceeded ${timeout}ms; owned operation is still pending`)
              reject(cleanupDeadlineFailure)
            }, timeout)
          }),
        ])
        if (cleanupDeadlineFailure !== undefined) {
          if (cleanupFailure !== undefined) {
            throw new AggregateError([cleanupDeadlineFailure, cleanupFailure], 'Native capture cleanup failed after exceeding its deadline', { cause: cleanupDeadlineFailure })
          }
          throw cleanupDeadlineFailure
        }
        if (cleanupFailure !== undefined) {
          throw cleanupFailure
        }
      }
      finally { clearTimeout(timer) }
    },
    elapsed() {
      return elapsed + (started === undefined ? 0 : Math.min(timeoutMs, Math.max(0, performance.now() - started)))
    },
    async capture<T>(operation: (cancelSignal: AbortSignal) => Promise<T>): Promise<T> {
      if (inFlight) {
        throw new Error('Native host capture is already pending')
      }
      if (stopped) {
        throw new Error('Native host capture owner is closed')
      }
      if (captures >= registeredCases) {
        throw new Error('Native host exhausted its registered case budget')
      }
      captures++
      started = performance.now()
      const deadline = started + timeoutMs
      const activeController = controller = new AbortController()
      inFlight = true
      completion = undefined
      let ownedSettled = false
      let logicalFinished = false
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const owned = Promise.resolve(operation(activeController.signal))
        // 判定超时与真实操作结束分别记账；晚到失败必须由 drain 交付，不能成为未处理拒绝。
        completion = owned.then(() => {
          ownedSettled = true
          if (logicalFinished) {
            inFlight = false
          }
        }, (error) => {
          ownedSettled = true
          if (logicalFinished) {
            inFlight = false
          }
          if (activeController.signal.aborted) {
            cleanupFailure = error
          }
        })
        const result = await Promise.race([
          owned,
          new Promise<never>((_resolve, reject) => {
            const expire = () => {
              const error = new Error(`Native semantic host capture exceeded ${timeoutMs}ms`)
              activeController.abort(error)
              reject(error)
            }
            // 同步启动与诊断前奏同样占用本次预算，不能从 operation 返回后重新计时。
            const remaining = Math.max(0, deadline - performance.now())
            if (remaining === 0) {
              expire()
            }
            else {
              timer = setTimeout(expire, Math.ceil(remaining))
            }
          }),
        ])
        activeController.signal.throwIfAborted()
        if (performance.now() - started >= timeoutMs) {
          const error = new Error(`Native semantic host capture exceeded ${timeoutMs}ms`)
          activeController.abort(error)
          throw error
        }
        return result
      }
      catch (error) {
        if (!completion) {
          ownedSettled = true
        }
        throw error
      }
      finally {
        clearTimeout(timer)
        elapsed += Math.min(timeoutMs, Math.max(0, performance.now() - started))
        started = undefined
        logicalFinished = true
        if (ownedSettled) {
          inFlight = false
        }
      }
    },
  }
}
