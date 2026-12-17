import { gameScreen, remoteGame } from './game-screen.js'
import { launchers } from './links.js'

// Los encabezados y textos son fragmentos locales fijos. El único destino sale del catálogo.
export function mountStrategyScreen(
  w: HTMLElement,
  activate: () => void,
  id: 'aoe' | 'redalert' | 'ut',
  p: 'aoe' | 'ra',
  provider: string,
  heading: string,
  instructions: string,
) {
  const { title, entries } = launchers[id]
  const href = entries[0][2]
  const pane = w.querySelector<HTMLElement>('.client')!;
  pane.innerHTML = `<section class="${p}-screen">
    <section class="${p}-session" hidden aria-label="${provider}">
      <header>
        <button data-${p}="menu">Menú</button>
        <span></span>
        <a data-${p}="external" target="_blank" rel="noopener noreferrer">Abrir en otra pestaña</a>
        <button data-${p}="resize">Pantalla completa</button>
      </header>
      <div class="${p}-view"></div>
      <div class="${p}-loading" role="status" hidden>Cargando ${provider}…</div>
    </section>
    <section class="${p}-intro">
      <div class="${p}-book">
        ${heading}
        <div class="${p}-list">
          <button data-${p}="resume" hidden>Volver a la partida</button>
          <a data-${p}="play" rel="noopener noreferrer" target="_blank">Jugar en otra pestaña</a>
          <button data-${p}="try">Probar dentro de XP</button>
          <button data-${p}="size">Pantalla completa</button>
          <button data-act="close">Salir</button>
        </div>
        <p class="${p}-help" role="status"></p>
        <p class="${p}-instructions">${instructions}</p>
      </div>
    </section>
  </section>`
  const part = (name: string) => pane.querySelector<HTMLElement>(`.${p}-${name}`)!;
  const button = (name: string) => pane.querySelector<HTMLElement>(`[data-${p}=${name}]`)!;
  const stage = part('screen'),
    intro = part('intro'),
    session = part('session'),
    view = part('view'),
    loading = part('loading'),
    help = part('help')
  stage.setAttribute('aria-label', title)
  intro.setAttribute('aria-label', 'Menú de ' + title)
  session.querySelector('header span')!.textContent = title
  for (const link of stage.querySelectorAll('a')) link.href = href

  let timer = 0
  let player: HTMLIFrameElement | undefined = undefined
  const viewport = gameScreen(
    w,
    stage,
    (wide) => {
      button('size').textContent = button('resize').textContent = wide ? 'Ventana' : 'Pantalla completa'
    },
    activate,
  )
  function focus() {
    if (!w.classList.contains('active')) return
    if (intro.hidden) player?.focus({ preventScroll: true })
    else button(player && !help.textContent ? 'resume' : 'play').focus({ preventScroll: true })
  }
  // El menú cubre el iframe sin desmontarlo para conservar la partida y la carga.
  function menu(message = '') {
    window.clearTimeout(timer)
    help.textContent = message
    button('resume').hidden = !player
    button('try').hidden = !!player
    intro.hidden = false
    session.inert = true
    focus()
  }
  function resume() {
    intro.hidden = true
    session.hidden = false
    session.inert = false
    focus()
  }
  function enter() {
    if (player) return resume()
    const frame = remoteGame(provider + ' · ' + title, href)
    player = frame
    loading.hidden = false
    frame.onload = () => {
      window.clearTimeout(timer)
      loading.hidden = true
      if (!intro.hidden) {
        button('resume').textContent = 'Volver a la partida'
        help.textContent = ''
      }
    }
    frame.onerror = () => {
      frame.remove()
      player = undefined
      session.hidden = true
      menu(`No se pudo cargar ${provider} dentro de XP. Probá en otra pestaña.`)
    }
    // El iframe puede emitir load aunque el proveedor impida verlo. Mantener el enlace disponible.
    timer = window.setTimeout(() => {
      button('resume').textContent = 'Seguir esperando'
      menu(`${provider} tarda en responder. Podés esperar o abrirlo en otra pestaña.`)
    }, 15000)
    view.replaceChildren(frame)
    resume()
  }
  button('size').onclick = button('resize').onclick = viewport.toggle
  button('menu').onclick = () => menu()
  button('resume').onclick = resume
  button('try').onclick = enter
  stage.onkeydown = (e) => {
    if (e.key === 'Escape' && viewport.isWide()) viewport.normal()
    if (intro.hidden || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
    const list = Array.from(part('list').querySelectorAll<HTMLElement>(':scope > :not([hidden])'))
    const index = list.indexOf(document.activeElement as HTMLElement)
    if (index < 0) return
    e.preventDefault()
    list[(index + list.length + (e.key === 'ArrowUp' ? -1 : 1)) % list.length].focus()
  }
  if (navigator.onLine === false) menu(`Necesitás acceso a internet para cargar ${provider}.`)
  else if (typeof WebAssembly === 'undefined')
    menu(`${provider} necesita un navegador compatible con WebAssembly.`)
  else enter()
  return {
    focus,
    fullScreen: viewport.fullScreen,
    dispose() {
      window.clearTimeout(timer)
      if (player) player.onload = player.onerror = null
      viewport.dispose()
      view.replaceChildren()
    },
  }
}
