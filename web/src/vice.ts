import { launchers } from './links.js'
import { gameScreen, remoteGame } from './game-screen.js'

export function supportsCity(canvas: HTMLCanvasElement) {
  try {
    const gl = canvas.getContext('webgl2')
    if (!gl || gl.isContextLost()) return false
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    return true
  } catch {
    return false
  }
}

export function mountCity(w: HTMLElement, activate: () => void) {
  const pane = w.querySelector<HTMLElement>('.client')!;
  const href = launchers.gta.entries[0][2]
  pane.innerHTML = `<section class="gta-screen" aria-label="Vice City Online">
    <div class="gta-intro" hidden>
      <div class="vc-name" aria-hidden="true">Vice City<span>ONLINE</span></div>
      <nav aria-label="Vice City Online">
        <a rel="noopener noreferrer" target="_blank" data-vco="play">Iniciar partida</a>
        <button data-vco="try">Probar dentro de XP</button>
        <button data-act="close">Salir</button>
      </nav>
      <p class="vc-help"></p>
      <button class="cs-size" data-vco="size"><i aria-hidden="true"></i><span>Pantalla completa</span></button>
    </div>
    <div class="vc-remote" hidden>
      <div class="vc-display"></div>
      <header>
        <button data-vco="back">Menú</button>
        <a data-vco="external" target="_blank" rel="noopener noreferrer">Abrir en otra pestaña</a>
        <button data-vco="resize">Pantalla completa</button>
      </header>
    </div>
  </section>`
  const find = (s: string) => pane.querySelector<HTMLElement>(s)!;
  const button = (id: string) => find('[data-vco=' + id + ']')
  const stage = find('.gta-screen'),
    intro = find('.gta-intro'),
    remote = find('.vc-remote'),
    view = find('.vc-display')
  for (const a of stage.querySelectorAll('a')) a.href = href
  const viewport = gameScreen(
    w,
    stage,
    (large) => {
      find('.cs-size span').textContent = button('resize').textContent = large
        ? 'Ventana'
        : 'Pantalla completa'
    },
    activate,
  )
  function focus() {
    if (!w.classList.contains('active')) return
    if (intro.hidden) view.querySelector('iframe')?.focus({ preventScroll: true })
    else button('play').focus({ preventScroll: true })
  }
  function enter() {
    intro.hidden = true
    remote.hidden = false
    view.replaceChildren(remoteGame('Vice City Online · vco.wtf', href))
    focus()
  }
  function showIntro(unavailable = false) {
    remote.hidden = true
    view.replaceChildren()
    intro.hidden = false
    find('.vc-help').textContent = unavailable
      ? 'WebGL 2 no está disponible. Iniciar partida abre vco.wtf en otra pestaña. El juego necesita aceleración 3D.'
      : 'Iniciar partida abre vco.wtf en otra pestaña.'
    focus()
  }
  button('size').onclick = button('resize').onclick = viewport.toggle
  button('back').onclick = () => showIntro()
  button('try').onclick = enter
  stage.onkeydown = (e) => {
    if (e.key === 'Escape' && viewport.isWide()) viewport.normal()
    if (!intro.hidden && ['ArrowDown', 'ArrowUp'].includes(e.key)) {
      const list = Array.from(intro.querySelectorAll<HTMLElement>('nav > *'))
      const index = list.indexOf(document.activeElement as HTMLElement)
      if (index < 0) return
      e.preventDefault()
      list[(index + list.length + (e.key === 'ArrowDown' ? 1 : -1)) % list.length].focus()
    }
  }
  if (supportsCity(document.createElement('canvas'))) enter()
  else showIntro(true)
  return {
    focus,
    fullScreen: viewport.fullScreen,
    dispose() {
      viewport.dispose()
      view.replaceChildren()
    },
  }
}
