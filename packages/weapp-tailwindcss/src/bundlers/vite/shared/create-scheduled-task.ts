export function createScheduledTask<T>(run: () => Promise<T>) {
  let scheduledTask: Promise<T> | undefined
  return () => {
    if (scheduledTask) {
      return scheduledTask
    }
    let resolveTask!: (value: T | PromiseLike<T>) => void
    let rejectTask!: (error: unknown) => void
    const currentTask = new Promise<T>((resolve, reject) => {
      resolveTask = resolve
      rejectTask = reject
    })
    scheduledTask = currentTask
    queueMicrotask(() => {
      void run().then((value) => {
        if (scheduledTask === currentTask) {
          scheduledTask = undefined
        }
        resolveTask(value)
      }, (error: unknown) => {
        if (scheduledTask === currentTask) {
          scheduledTask = undefined
        }
        rejectTask(error)
      })
    })
    return currentTask
  }
}
