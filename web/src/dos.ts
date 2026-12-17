import { launchers } from './links.js'

// El emulador se carga desde la página del proveedor, independientemente del módem simulado.
const sharewarePage = launchers.duke.entries[0][2]
export const dosPlayer = sharewarePage + '#jsdos_container_1'

export function fitDos(width: number, height: number) {
  return Math.max(0, Math.min(width / 640, height / 480))
}

export function mountDos(w: HTMLElement, activate: () => void) {
  const pane = w.querySelector<HTMLElement>('.client')!;
  const get = <T extends HTMLElement = HTMLElement>(s: string) => pane.querySelector<T>(s)!;
  pane.innerHTML = `<div class="dos-tools" role="toolbar" aria-label="Emulador de DOS">
  <div class="dos-menu">
    <button type="button" aria-expanded="false" aria-controls="dos-commands" data-dos="menu"><u>J</u>uego</button>
    <div id="dos-commands" hidden>
      <button type="button" data-dos="restart">Reiniciar juego…</button>
      <a target="_blank" rel="noopener noreferrer" data-dos="external">Abrir en otra pestaña</a>
      <hr>
      <button type="button" data-act="close">Salir</button>
    </div>
  </div>
  <button class="dos-full" type="button" data-dos="full"><span aria-hidden="true"></span>Pantalla completa</button>
 </div>
 <div class="dos-screen" aria-label="Duke Nukem 3D">
   <div class="dos-display"></div>
   <div class="dos-loading" role="status"></div>
   <div class="dos-hint" hidden>Hacé clic en el juego para usar el teclado.</div>
   <button type="button" class="dos-return" data-dos="return" aria-label="Volver a la ventana de XP">Volver a XP</button>
 </div>
 <div class="dos-bar"><span role="status"></span><small>DOS Games Archive · Shareware</small></div>
 <dialog class="dos-ask" aria-labelledby="dos-warning">
  <form method="dialog"><b>Duke Nukem 3D</b><p id="dos-warning">Se perderá la partida actual. ¿Querés reiniciar el juego?</p>
  <div><button class="xp" value="ok">Aceptar</button><button class="xp" value="cancel" autofocus>Cancelar</button></div></form>
 </dialog>`
  const control = (cmd: string) => get<HTMLButtonElement>('[data-dos="' + cmd + '"]')
  const stage = get('.dos-screen'),
    viewport = get('.dos-display'),
    loader = get('.dos-loading'),
    hint = get('.dos-hint'),
    notice = get('.dos-bar span'),
    menu = get('#dos-commands'),
    prompt = get<HTMLDialogElement>('dialog')
  get<HTMLAnchorElement>('[data-dos=external]').href = sharewarePage
  const listeners = new AbortController()
  const opts = { signal: listeners.signal }
  let live = true,
    timer = 0,
    infoTimer = 0,
    activeFrame: HTMLIFrameElement | undefined = undefined
  const resize = () => {
    const scale = fitDos(stage.clientWidth, stage.clientHeight)
    if (scale) viewport.style.transform = 'translate(-50%, -50%) scale(' + scale + ')'
  }
  const observer = new ResizeObserver(resize)
  observer.observe(stage)
  function closeMenu() {
    menu.hidden = true
    control('menu').setAttribute('aria-expanded', 'false')
  }
  function focusPlayer() {
    if (
      !live ||
      !w.classList.contains('active') ||
      prompt.open ||
      !menu.hidden ||
      document.querySelector('#popup,dialog[open]')
    )
      return
    activeFrame?.focus({ preventScroll: true })
    activeFrame?.contentWindow?.focus()
  }
  function screenMode(on: boolean) {
    stage.classList.toggle('dos-wide', on)
    w.classList.toggle('dos-immersive', on)
    resize()
  }
  const fullEvent = () => {
    if (document.fullscreenElement === stage) screenMode(true)
    else if (stage.classList.contains('dos-wide')) screenMode(false)
    if (live) focusPlayer()
  }
  async function fullScreen() {
    if (!live || document.fullscreenElement === stage || stage.classList.contains('dos-wide')) return
    closeMenu()
    try {
      if (!document.fullscreenEnabled || !stage.requestFullscreen) throw Error('windowed')
      await stage.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      // En webviews que no conceden la API, ocupar la pestaña conserva el contexto.
      if (live && w.classList.contains('active')) screenMode(true)
    }
    focusPlayer()
  }
  function leave() {
    if (document.fullscreenElement === stage) {
      void document.exitFullscreen().catch(() => screenMode(false))
    } else screenMode(false)
    focusPlayer()
  }
  function loadGame() {
    clearTimeout(timer)
    clearTimeout(infoTimer)
    loader.hidden = false
    hint.hidden = true
    loader.textContent = 'Cargando Duke Nukem 3D…'
    notice.textContent = 'Cargando el emulador…'
    const player = document.createElement('iframe')
    player.title = 'Duke Nukem 3D · DOS Games Archive'
    // El sitio centra su pantalla de 640 px con márgenes laterales.
    player.width = '740'
    player.height = '480'
    player.setAttribute('scrolling', 'no')
    player.referrerPolicy = 'no-referrer'
    player.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock')
    player.allow = 'autoplay; fullscreen; gamepad'
    player.allowFullscreen = true
    player.src = dosPlayer
    const reveal = () => {
      if (!live || activeFrame !== player || loader.hidden) return
      clearTimeout(timer)
      loader.hidden = true
      hint.hidden = false
      notice.textContent = hint.textContent
      infoTimer = window.setTimeout(() => {
        hint.hidden = true
      }, 4500)
      focusPlayer()
    }
    player.onload = reveal
    activeFrame = player
    viewport.replaceChildren(player)
    resize()
    // El recurso remoto puede esperar otros elementos aunque el juego ya sea visible.
    timer = window.setTimeout(reveal, 3800)
  }
  control('restart').onclick = () => {
    closeMenu()
    prompt.returnValue = 'cancel'
    prompt.showModal()
  }
  prompt.onclose = () => {
    if (!live) return
    if (prompt.returnValue === 'ok') loadGame()
    else focusPlayer()
  }
  control('menu').onclick = () => {
    const reveal = menu.hidden
    menu.hidden = !reveal
    control('menu').setAttribute('aria-expanded', String(reveal))
  }
  menu.addEventListener('click', closeMenu)
  control('full').onclick = fullScreen
  control('return').onclick = leave
  document.addEventListener('fullscreenchange', fullEvent, opts)
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!(e.target as HTMLElement).closest('.dos-menu')) closeMenu()
    },
    opts,
  )
  document.addEventListener(
    'keydown',
    (e) => {
      if (!w.classList.contains('active') || prompt.open) return
      if (e.key === 'Escape') {
        if (!menu.hidden) {
          closeMenu()
          control('menu').focus()
        } else if (stage.classList.contains('dos-wide')) leave()
      }
    },
    opts,
  )
  window.addEventListener(
    'blur',
    () => {
      if (document.activeElement === activeFrame && live) {
        closeMenu()
        activate()
      }
    },
    opts,
  )
  const observeState = new MutationObserver(() => {
    if (!w.classList.contains('active')) {
      closeMenu()
      if (stage.classList.contains('dos-wide')) leave()
    }
  })
  observeState.observe(w, { attributes: true, attributeFilter: ['class'] })
  loadGame()
  return {
    fullScreen,
    focusPlayer,
    dispose() {
      live = false
      listeners.abort()
      clearTimeout(timer)
      clearTimeout(infoTimer)
      observer.disconnect()
      observeState.disconnect()
      if (prompt.open) prompt.close()
      if (stage.classList.contains('dos-wide')) leave()
      if (activeFrame) activeFrame.onload = null
      viewport.replaceChildren()
      activeFrame = undefined
    },
  }
}
