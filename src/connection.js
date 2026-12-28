// Browsers can report a WebRTC channel as open long after a phone sleeps.
// Check only idle channels. Request a private refresh after returning to the app.
export function watchChannel(sendProbe, retry) {
  let timer,
    waiting = false
  const schedule = () => {
    clearTimeout(timer)
    if (!document.hidden) timer = setTimeout(check, 5000)
  }
  function check() {
    if (document.hidden) return
    if (waiting) return retry()
    waiting = true
    schedule()
    sendProbe(false)
  }
  function wake() {
    if (document.hidden) {
      clearTimeout(timer)
      return
    }
    waiting = true
    schedule()
    sendProbe(true)
  }
  document.addEventListener('visibilitychange', wake)
  window.addEventListener('online', wake)
  window.addEventListener('pageshow', wake)
  schedule()
  return {
    received() {
      waiting = false
      schedule()
    },
    stop() {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
      window.removeEventListener('pageshow', wake)
    },
  }
}
