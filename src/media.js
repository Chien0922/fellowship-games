// Separate lanes keep a slow scene from blocking narration. Timeouts start at dispatch.
export function downloads(limit, changed) {
  const jobs = new Map()
  let running = 0, started = false
  async function run(job) {
    running++
    job.state = 'loading'
    for (let attempt = 0; attempt < 3; attempt++) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 180000)
      try {
        await job.load(controller.signal)
        job.state = 'ready'
        break
      } catch (err) {
        console.warn('Media download', job.name, err.name)
        if (attempt === 2) job.state = 'failed'
        else await new Promise(resolve => setTimeout(resolve, 1000 * (attempt + 1)))
      } finally {
        clearTimeout(timer)
      }
    }
    running--
    pump()
  }
  function pump() {
    if (!started) return
    for (const job of jobs.values()) {
      if (running >= limit) break
      if (job.state === 'queued') run(job)
    }
    changed()
  }
  return {
    add(name, load) {
      if (jobs.has(name)) return
      jobs.set(name, { name, load, state: 'queued' })
      pump()
    },
    start() { started = true; pump() },
    retry() {
      for (const job of jobs.values()) if (job.state === 'failed') job.state = 'queued'
      pump()
    },
    failed(name) {
      return name ? jobs.get(name)?.state === 'failed' : [...jobs.values()].some(j => j.state === 'failed')
    },
    pending() {
      return [...jobs.values()].filter(j => j.state !== 'ready').map(j => j.name)
    },
    complete() {
      return [...jobs.values()].every(j => j.state === 'ready')
    },
    failureCount() {
      return [...jobs.values()].filter(j => j.state === 'failed').length
    },
    progress() {
      return [...jobs.values()].filter(j => j.state === 'ready').length + '/' + jobs.size
    },
  }
}
