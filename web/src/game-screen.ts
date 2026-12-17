// Pantalla nativa con alternativa de pestaña completa si el navegador no la concede.
export function gameScreen(
  w: HTMLElement,
  stage: HTMLElement,
  onMode: (wide: boolean) => void,
  activate: () => void,
) {
  let disposed = false
  const events = new AbortController(),
    signal = events.signal
  const isWide = () => stage.classList.contains('game-wide')
  function mode(on: boolean) {
    stage.classList.toggle('game-wide', on)
    w.classList.toggle('game-immersive', on)
    onMode(on)
  }
  async function fullScreen() {
    if (disposed || isWide()) return
    mode(true)
    if (document.fullscreenEnabled && stage.requestFullscreen) {
      try {
        await stage.requestFullscreen({ navigationUI: 'hide' })
      } catch {
        /* Se conserva la vista de pestaña. */
      }
    }
    if (!disposed && isWide()) stage.querySelector('iframe')?.focus({ preventScroll: true })
  }
  function normal() {
    mode(false)
    if (document.fullscreenElement === stage) void document.exitFullscreen().catch(() => {})
  }
  const toggle = () => {
    if (isWide()) normal()
    else void fullScreen()
  }
  document.addEventListener(
    'fullscreenchange',
    () => {
      if (document.fullscreenElement === stage) mode(true)
      else if (!document.fullscreenElement && isWide()) mode(false)
    },
    { signal },
  )
  const observer = new MutationObserver(() => {
    if (!w.classList.contains('active') && isWide()) normal()
  })
  observer.observe(w, { attributes: true, attributeFilter: ['class'] })
  window.addEventListener(
    'blur',
    () => {
      if (
        !disposed &&
        document.activeElement instanceof HTMLIFrameElement &&
        stage.contains(document.activeElement)
      )
        activate()
    },
    { signal },
  )
  return {
    isWide,
    fullScreen,
    toggle,
    normal,
    dispose() {
      disposed = true
      events.abort()
      observer.disconnect()
      if (isWide()) normal()
    },
  }
}

export function remoteGame(title: string, href: string) {
  const player = document.createElement('iframe')
  player.title = title
  player.setAttribute(
    'sandbox',
    'allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-popups',
  )
  player.referrerPolicy = 'strict-origin-when-cross-origin'
  player.allow = 'autoplay; fullscreen; gamepad'
  player.allowFullscreen = true
  player.src = href
  return player
}
