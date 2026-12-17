import { listenXpVolume } from './volume.js'
import { gameScreen, remoteGame } from './game-screen.js'
import { launchers } from './links.js'

// Coordenadas en píxeles de las dos capturas aportadas. Los botones se escalan con el fondo.
type CsSkin = '16' | '13'
type CsPanel = 'servers' | 'options' | 'change' | 'console' | 'readme' | 'manual'
type CsAction = CsPanel | 'play' | 'exit'
type CsItem = [CsAction, string, number, number] // acción, etiqueta, centro vertical, ancho
const csArtwork: Record<
  CsSkin,
  { width: number; height: number; left: number; row: number; items: CsItem[] }
> = {
  '16': {
    width: 1200,
    height: 674,
    left: 21,
    row: 26,
    items: [
      ['play', 'Nueva Partida', 470, 144],
      ['servers', 'Buscar Partidas', 497, 150],
      ['change', 'Cambiar Juego', 550, 144],
      ['options', 'Opciones', 576, 101],
      ['exit', 'Salir', 602, 73],
    ],
  },
  '13': {
    width: 640,
    height: 480,
    left: 66,
    row: 27,
    items: [
      ['console', 'Console', 196, 95],
      ['options', 'Configuration', 279, 158],
      ['play', 'Play CS', 335, 98],
      ['change', 'Mod Viewer', 363, 119],
      ['readme', 'HL Readme', 391, 113],
      ['manual', 'CS Manual', 419, 113],
      ['exit', 'Quit', 446, 74],
    ],
  },
}

// Solo se guarda el servidor elegido del catálogo, nunca una URL introducida por el usuario.
const csRooms = launchers.cs.entries
const csPrefsKey = 'xp-retro:play-cs:v1'
export function csPreferences(raw: string | null) {
  let value: { room?: unknown; embedded?: unknown; audio?: unknown; skin?: unknown } | undefined = undefined
  try {
    value = JSON.parse(raw || '{}')
  } catch {}
  const room = csRooms.findIndex((entry) => entry[2] === value?.room)
  const skin: CsSkin = value?.skin === '13' ? '13' : '16'
  return {
    skin,
    room: room < 0 ? 0 : room,
    embedded: value?.embedded === true,
    audio: value?.audio !== false,
  }
}

export function mountCsMenu(w: HTMLElement, unmuted: () => boolean, activate: () => void) {
  const pane = w.querySelector<HTMLElement>('.client')!
  let saved = null
  try {
    saved = localStorage.getItem(csPrefsKey)
  } catch {}
  const prefs = csPreferences(saved)
  const save = () => {
    try {
      localStorage.setItem(csPrefsKey, JSON.stringify({ ...prefs, room: csRooms[prefs.room][2] }))
    } catch {}
  }
  pane.innerHTML = `<section class="cs-stage" aria-label="Counter-Strike">
    <div class="cs-home">
      <div class="cs-art" role="navigation" aria-label="Menú de juego">
        <a data-cs="play" rel="noopener noreferrer" target="_blank"></a>
        <button data-cs="servers"></button>
        <button data-cs="change" title="Cambiar entre los menús 1.6 y 1.3"></button>
        <button data-cs="options"></button>
        <button data-cs="console"></button>
        <button data-cs="readme"></button>
        <button data-cs="manual"></button>
        <button data-cs="exit" data-act="close"></button>
        <button class="cs-mini" data-act="min" aria-label="Minimizar"></button>
        <button class="cs-x" data-act="close" aria-label="Cerrar Counter-Strike"></button>
      </div>
      <div class="cs-touch" aria-label="Controles táctiles" role="group"></div>
      <div class="cs-tools">
        <button data-cs="size" class="cs-size"><i aria-hidden="true"></i><span>Pantalla completa</span></button>
      </div>
    </div>
    <div class="cs-overlay" hidden>
      <section class="cs-box" role="dialog" aria-modal="true" aria-labelledby="cs-label">
        <header><b id="cs-label"></b><button data-cs="back" aria-label="Cerrar panel">×</button></header>
        <div class="cs-servers" data-panel="servers">
          <div class="cs-tab">Internet</div>
          <div class="cs-list">
            <div class="cs-columns"><span>Servidor</span><span>Región</span><span>Mapa</span></div>
          </div>
          <p>Servidores de PLAY-CS. El mapa y los lugares disponibles pueden cambiar.</p>
          <footer>
            <a data-cs="connect" target="_blank" rel="noopener noreferrer">Conectar</a>
            <button data-cs="choose">Elegir</button>
            <button data-cs="cancel">Cancelar</button>
          </footer>
        </div>
        <div class="cs-options" data-panel="options">
          <div class="cs-tab">Juego</div>
          <fieldset><legend>Abrir la partida</legend>
            <label><input type="radio" name="cs-target" value="tab"> En otra pestaña</label>
            <label><input type="radio" name="cs-target" value="inside"> Dentro de XP (experimental)</label>
            <p>PLAY-CS puede pedir una verificación. Si no avanza, usá «Abrir en otra pestaña».</p>
          </fieldset>
          <label><input type="checkbox" name="cs-audio"> Sonidos del menú</label>
          <footer><button data-cs="pickRoom">Servidores</button><button data-cs="apply">Aceptar</button><button data-cs="discard">Cancelar</button></footer>
        </div>
        <div class="cs-skins" data-panel="change">
          <div class="cs-previews">
            <button data-skin-choice="16"><i aria-hidden="true"></i>Counter-Strike 1.6</button>
            <button data-skin-choice="13"><i aria-hidden="true"></i>Counter-Strike 1.3</button>
          </div>
          <p>Elegí la apariencia del menú. En ambos casos jugás en PLAY-CS 1.6.</p>
          <footer><button data-cs="keep">Cancelar</button></footer>
        </div>
        <div class="cs-console" data-panel="console">
          <pre role="log" aria-live="polite">Counter-Strike 1.3  ·  Consola del menú
Escribí help para ver los comandos.</pre>
          <form autocomplete="off"><input type="text" maxlength="64" spellcheck="false" autocapitalize="off" aria-label="Comando"><button type="submit">Enviar</button></form>
        </div>
        <div data-panel="readme">
          <div class="cs-tab">Léeme</div>
          <fieldset><legend>Counter-Strike en el escritorio retro</legend>
            <p>Este menú usa la pantalla clásica de la versión 1.3. Las partidas se abren con el cliente 1.6 de PLAY-CS.</p>
            <p>Podés jugar sin marcar una conexión en XP. Para entrar a un servidor necesitás acceso real a internet.</p>
            <p>El navegador recuerda tu menú, el servidor elegido y las opciones de sonido y pantalla.</p>
          </fieldset>
          <footer><button data-cs="done">Cerrar</button></footer>
        </div>
        <div data-panel="manual">
          <div class="cs-tab">Guía del menú</div>
          <fieldset><legend>Primeros pasos</legend>
            <p><b>Play CS</b> abre la sala guardada. Usá <b>Configuration</b> y después <b>Servidores</b> para elegir otra.</p>
            <p><b>Mod Viewer</b> permite volver al menú de la versión 1.6. Podés cambiar de opción con las flechas y elegir con Enter.</p>
            <p><b>Esc</b> cierra el panel o sale de pantalla completa. <b>Quit</b> vuelve al escritorio.</p>
          </fieldset>
          <footer><button data-cs="browse">Buscar partidas</button><button data-cs="ok">Cerrar</button></footer>
        </div>
      </section>
    </div>
    <section class="cs-game" hidden aria-label="Partida en PLAY-CS">
      <header><button data-cs="home">Menú</button><strong></strong>
        <a data-cs="external" rel="noopener noreferrer" target="_blank">Abrir en otra pestaña</a>
        <button data-cs="resize">Pantalla completa</button>
      </header>
      <div class="cs-view"></div>
    </section>
  </section>`
  const find = <T extends HTMLElement = HTMLElement>(s: string) => pane.querySelector<T>(s)!
  const control = (name: string) => find<HTMLButtonElement>('[data-cs="' + name + '"]')
  const link = (name: string) => find<HTMLAnchorElement>('a[data-cs="' + name + '"]')
  const stage = find('.cs-stage'),
    home = find('.cs-home'),
    modal = find('.cs-overlay'),
    rooms = find('.cs-servers'),
    art = find('.cs-art'),
    touch = find('.cs-touch'),
    command = find<HTMLInputElement>('.cs-console input'),
    consoleLog = find('.cs-console pre'),
    game = find('.cs-game'),
    display = find('.cs-view'),
    inside = find<HTMLInputElement>('[value=inside]'),
    sounds = find<HTMLInputElement>('[name=cs-audio]')
  let selected = prefs.room,
    disposed = false,
    previous: HTMLElement = control('servers')
  let audio: AudioContext | undefined, output: GainNode | undefined
  let releaseLevel: (() => void) | undefined
  // Clics breves sintetizados para este menú. Se respeta el silencio de XP.
  function tick(press = false) {
    if (!prefs.audio || !unmuted() || !window.AudioContext) return
    try {
      if (!audio) {
        audio = new AudioContext()
        const master = audio.createGain()
        master.connect(audio.destination)
        output = master
        releaseLevel = listenXpVolume(level => { master.gain.value = level })
      }
      if (!output) return
      if (audio.state === 'suspended') void audio.resume().catch(() => {})
      const o = audio.createOscillator(),
        g = audio.createGain(),
        t = audio.currentTime
      o.type = 'triangle'
      o.frequency.setValueAtTime(press ? 720 : 1120, t)
      o.frequency.exponentialRampToValueAtTime(press ? 120 : 510, t + 0.044)
      g.gain.setValueAtTime(0.045, t)
      g.gain.exponentialRampToValueAtTime(0.0001, t + (press ? 0.09 : 0.038))
      o.connect(g).connect(output)
      o.start(t)
      o.stop(t + 0.1)
    } catch {}
  }
  let menu: HTMLElement[] = []
  function drawSkin() {
    const { width, height, left, row, items } = csArtwork[prefs.skin]
    home.dataset.skin = prefs.skin
    art.setAttribute('aria-label', 'Menú de Counter-Strike ' + (prefs.skin === '13' ? '1.3' : '1.6'))
    for (const node of art.querySelectorAll<HTMLElement>('[data-cs]')) node.hidden = true
    touch.replaceChildren()
    menu = items.map(([id, label, y, w]) => {
      const node = id === 'play' ? link(id) : control(id)
      node.hidden = false
      node.setAttribute('aria-label', label)
      node.style.left = (left / width) * 100 + '%'
      node.style.top = ((y - row / 2) / height) * 100 + '%'
      node.style.width = (w / width) * 100 + '%'
      node.style.height = (row / height) * 100 + '%'
      node.onpointerenter = () => tick()
      art.append(node)
      const button = document.createElement('button')
      button.textContent = label
      button.onclick = () => node.click()
      touch.append(button)
      return node
    })
    for (const choice of modal.querySelectorAll<HTMLElement>('[data-skin-choice]'))
      choice.setAttribute('aria-pressed', String(choice.dataset.skinChoice === prefs.skin))
  }
  stage.addEventListener(
    'click',
    (e) => {
      if ((e.target as HTMLElement).closest('a,button') && !touch.contains(e.target as Node)) tick(true)
    },
    true,
  )
  function sync() {
    const [name, , href] = csRooms[prefs.room]
    link('play').href = href
    link('play').title = name + (prefs.embedded ? ' · Dentro de XP' : ' · En otra pestaña')
  }
  const rows = csRooms.map(([name, region, , map], i) => {
    const row = document.createElement('button')
    row.type = 'button'
    for (const value of [name, region, map]) {
      const label = document.createElement('span')
      label.textContent = value
      row.append(label)
    }
    row.onclick = () => choose(i)
    row.ondblclick = () => link('connect').click()
    find('.cs-list').append(row)
    return row
  })
  function choose(i: number) {
    selected = i
    rows.forEach((row, j) => row.setAttribute('aria-pressed', String(j === selected)))
    link('connect').href = csRooms[i][2]
  }
  const titles = {
    servers: 'Buscar partidas',
    options: 'Opciones',
    change: 'Cambiar juego',
    console: 'Console',
    readme: 'HL Readme',
    manual: 'CS Manual',
  }
  function panelFocus() {
    const visible = find('[data-panel]:not([hidden])')
    if (visible === rooms) rows[selected].focus()
    else
      (
        visible.querySelector<HTMLElement>('input:checked, [aria-pressed=true], input[type=text]') ||
        visible.querySelector<HTMLElement>('button')
      )?.focus()
  }
  function openPanel(id: CsPanel) {
    if (modal.hidden)
      previous = home.contains(document.activeElement)
        ? (document.activeElement as HTMLElement)
        : control(id)
    find('#cs-label').textContent = titles[id]
    for (const part of modal.querySelectorAll<HTMLElement>('[data-panel]'))
      part.hidden = part.dataset.panel !== id
    modal.hidden = false
    home.inert = true
    choose(prefs.room)
    inside.checked = prefs.embedded
    find<HTMLInputElement>('[value=tab]').checked = !prefs.embedded
    sounds.checked = prefs.audio
    panelFocus()
  }
  function closePanel() {
    modal.hidden = true
    home.inert = false
    const target = previous.isConnected && previous.getClientRects().length ? previous : link('play')
    target.focus({ preventScroll: true })
  }
  for (const id of Object.keys(titles) as CsPanel[]) control(id).onclick = () => openPanel(id)
  for (const id of ['back', 'cancel', 'discard', 'keep', 'done', 'ok']) control(id).onclick = closePanel
  for (const id of ['pickRoom', 'browse']) control(id).onclick = () => openPanel('servers')
  for (const skin of ['16', '13'] as const) {
    find('[data-skin-choice="' + skin + '"]').onclick = () => {
      prefs.skin = skin
      drawSkin()
      save()
      previous = link('play')
      closePanel()
    }
  }
  find<HTMLFormElement>('.cs-console form').onsubmit = (e) => {
    e.preventDefault()
    const line = command.value.trim().toLowerCase()
    command.value = ''
    command.focus()
    if (!line) return
    if (line === 'clear') {
      consoleLog.textContent = ''
      return
    }
    if (line === 'servers' || line === 'options' || line === 'manual') return openPanel(line)
    if (line === 'menu') return closePanel()
    if (line === 'quit') return control('exit').click()
    if (line === 'play' || line === 'connect') {
      closePanel()
      return link('play').click()
    }
    const result =
      line === 'help'
        ? 'help  version  servers  play  connect  options  manual  clear  menu  quit'
        : line === 'version'
          ? 'Menú 1.3 · PLAY-CS 1.6 · ' + csRooms[prefs.room][0]
          : 'Comando desconocido. Usá help para ver la lista.'
    consoleLog.textContent = (consoleLog.textContent + '\n] ' + line + '\n' + result).slice(-4000)
    consoleLog.scrollTop = consoleLog.scrollHeight
  }
  modal.onclick = (e) => {
    if (e.target === modal) closePanel()
  }
  function commitRoom() {
    prefs.room = selected
    sync()
    save()
    closePanel()
    link('play').focus()
  }
  control('choose').onclick = commitRoom
  control('apply').onclick = () => {
    prefs.embedded = inside.checked
    prefs.audio = sounds.checked
    sync()
    save()
    closePanel()
  }

  function focus() {
    if (disposed || !w.classList.contains('active')) return
    if (!game.hidden) display.querySelector('iframe')?.focus({ preventScroll: true })
    else if (modal.hidden) link('play').focus({ preventScroll: true })
    else panelFocus()
  }
  const viewport = gameScreen(
    w,
    stage,
    (on) => {
      find('.cs-size span').textContent = control('resize').textContent = on
        ? 'Ventana'
        : 'Pantalla completa'
    },
    activate,
  )
  const { fullScreen, normal, isWide } = viewport
  control('size').onclick = control('resize').onclick = viewport.toggle
  // El proveedor se abre solo por una acción de juego. No se precargan salas.
  function start(e: MouseEvent) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    if (!modal.hidden) commitRoom()
    if (!prefs.embedded) return
    e.preventDefault()
    home.hidden = true
    game.hidden = false
    const [name, , href] = csRooms[prefs.room]
    find('.cs-game strong').textContent = name
    link('external').href = href
    display.replaceChildren(remoteGame('PLAY-CS · ' + name, href))
    focus()
  }
  link('play').onclick = link('connect').onclick = start
  control('home').onclick = () => {
    display.replaceChildren()
    game.hidden = true
    home.hidden = false
    focus()
  }
  stage.onkeydown = (e) => {
    const active = document.activeElement as HTMLElement
    if (e.key === 'Escape') {
      if (!modal.hidden) closePanel()
      else if (isWide()) normal()
      return
    }
    if (e.key === 'Tab' && (!modal.hidden || isWide())) {
      const scope = !modal.hidden ? modal : !game.hidden ? game : home
      const stops = Array.from(scope.querySelectorAll<HTMLElement>('button,a[href],input,iframe')).filter(
        (n) => n.getClientRects().length,
      )
      if ((!e.shiftKey && active === stops.at(-1)) || (e.shiftKey && active === stops[0])) {
        e.preventDefault()
        ;(e.shiftKey ? stops.at(-1) : stops[0])?.focus()
      }
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const choices = modal.hidden ? menu : rows
      const index = choices.indexOf(active as HTMLButtonElement)
      if (index < 0) return
      e.preventDefault()
      const next = (index + (e.key === 'ArrowUp' ? -1 : 1) + choices.length) % choices.length
      choices[next].focus()
      if (choices === rows) choose(next)
      tick()
    }
  }
  drawSkin()
  sync()
  return {
    fullScreen,
    focus,
    dispose() {
      disposed = true
      viewport.dispose()
      releaseLevel?.()
      display.replaceChildren()
      if (audio) void audio.close().catch(() => {})
    },
  }
}
