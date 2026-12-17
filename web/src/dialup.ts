import { listenXpVolume } from './volume.js'
// Conexión de demostración. No utiliza un módem, una línea ni un servidor.
interface PhoneBridge {
  file: (p: string) => string
  window: () => HTMLElement
  close: () => void
  update: () => void
  disconnect: () => void
}
// Los primeros 30 segundos siguen scripts/modem.py. Tras establecer la
// portadora se silencia el altavoz y Windows autentica la sesión.
const dialDuration = 36_000
const dialStages: [number, string][] = [
  [0, 'Esperando el tono de marcado…'],
  [1800, 'Marcando 0610-555-0100…'],
  [3780, 'Esperando respuesta…'],
  [10_850, 'El equipo remoto ha respondido…'],
  [12_210, 'Negociando la conexión…'],
  [14_555, 'Comprobando la calidad de la línea…'],
  [19_005, 'Negociando la velocidad del módem…'],
  [25_200, 'Estableciendo la conexión…'],
  [30_000, 'Verificando nombre de usuario y contraseña…'],
  [33_100, 'Registrando su equipo en la red…'],
  [35_100, 'Conectado a 50,6 Kbps'],
]

export function createDialup(bridge: PhoneBridge) {
  let state: 'idle' | 'dialing' | 'online' = 'idle'
  let pending: (() => void) | undefined
  let started = 0,
    timer = 0,
    speed = false,
    audible = true
  let line: HTMLAudioElement | undefined
  let releaseLevel: (() => void) | undefined
  const time = (ms: number) =>
    [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
      .map((n) => String(n).padStart(2, '0'))
      .join(':')
  const icon = (path: string) => `<img alt="" draggable="false" src="${bridge.file(path)}">`
  const header = (name: string, small: string) =>
    `<div class="net-title">${icon('ie/connect.png')}<div><b>${name}</b><small>${small}</small></div></div>`
  function traffic(ms: number) {
    if (state !== 'online') return
    const led = document.querySelector<HTMLElement>('#tray .net-online')
    if (led && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      led.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.85)' }], {
        duration: 135,
        iterations: Math.max(1, Math.round(ms / 135)),
        direction: 'alternate',
      })
  }
  function releaseLine() {
    releaseLevel?.()
    releaseLevel = undefined
    if (line) {
      line.onerror = null
      line.pause()
      line.removeAttribute('src')
      line.load()
      line = undefined
    }
  }
  function stop() {
    clearInterval(timer)
    releaseLine()
    pending = undefined
    if (state === 'dialing') state = 'idle'
  }
  const connected = () => state === 'online'
  function show(done?: () => void) {
    if (connected() && done) {
      done()
      return
    }
    if (done) pending = done
    const pane = bridge.window().querySelector<HTMLElement>('.client')!
    if (pane.childElementCount) return
    const get = <T extends HTMLElement = HTMLElement>(selector: string) => pane.querySelector<T>(selector)!
    const ctl = (id: string) => get<HTMLButtonElement>('[data-net="' + id + '"]')
    const cancel = () => bridge.close()
    const actions = (buttons: string) =>
      `<div class="net-actions">${buttons}<button type="button" class="xp" data-net="cancel">${connected() ? 'Cerrar' : 'Cancelar'}</button></div>`
    const art = () =>
      `<div class="net-computers">${icon('ie/computer.png')}<i></i>${icon('ie/earth.png')}</div>`
    if (connected()) {
      pane.innerHTML =
        header('Conexión a Internet', 'Estado de la conexión') +
        `<div class="net-form">${art()}
     <fieldset><legend>Conexión</legend>
     <p><span>Estado</span><b>Conectado</b></p>
     <p><span>Dispositivo</span>${speed ? 'Red de área local' : 'Módem de 56 Kbps'}</p>
     <p><span>Velocidad</span>${speed ? '1,0 Mbps' : '50,6 Kbps'}</p>
     <p><span>Duración</span><output>00:00:00</output></p>
     </fieldset><div class="net-sub">La conexión y la velocidad son simuladas.</div></div>` +
        actions('<button class="xp" data-net="disconnect">Desconectar</button>')
      const update = () => (get('output').textContent = time(Date.now() - started))
      update()
      timer = window.setInterval(update, 1000)
      ctl('disconnect').onclick = () => {
        state = 'idle'
        bridge.close()
        bridge.disconnect()
        bridge.update()
      }
      ctl('cancel').onclick = cancel
      return
    }
    pane.innerHTML =
      header('Conectar a Internet', 'Seleccione una conexión de red.') +
      `<div class="net-form">
    <fieldset><legend>Conexión</legend>
    <label><input type="radio" name="access" value="dial" ${speed ? '' : 'checked'}>Acceso telefónico a redes (56 Kbps)</label>
    <label><input type="radio" name="access" value="fast" ${speed ? 'checked' : ''}>Banda ancha (conexión rápida)</label>
    </fieldset>
    <div class="net-details">
    <p><span>Nombre de usuario</span><input readonly aria-label="Usuario de Internet" value="visitante"></p>
    <p><span>Contraseña</span><input type="password" aria-label="Contraseña de Internet" disabled value="visitante"></p>
    <p><span>Marcar</span><input aria-label="Número de teléfono simulado" readonly value="0610-555-0100"></p>
    <label><input type="checkbox" name="tone" ${audible ? 'checked' : ''}>Reproducir sonidos del módem</label></div>
    <div class="net-sub">Simulación local. No se realizan llamadas ni se generan cargos.</div></div>` +
      actions('<button class="xp primary" data-net="connect">Conectar</button>')
    const modem = get<HTMLInputElement>('[name=tone]')
    const sync = () => {
      speed = get<HTMLInputElement>('input[value=fast]').checked
      get('.net-details').classList.toggle('quick-mode', speed)
      modem.disabled = speed
      modem.checked = audible && !speed
      ctl('connect').textContent = speed ? 'Conectar' : 'Marcar'
    }
    modem.onchange = () => {
      audible = modem.checked
    }
    pane.querySelectorAll<HTMLInputElement>('input[type=radio]').forEach((r) => (r.onchange = sync))
    sync()
    ctl('cancel').onclick = cancel
    ctl('connect').onclick = () => {
      if (state !== 'idle') return
      state = 'dialing'
      bridge.update()
      const total = speed ? 540 : dialDuration
      const start = performance.now()
      let drift = 0
      if (!speed && audible) {
        const audio = new Audio(bridge.file('dialup/modem.wav'))
        line = audio
        // La reproducción es también el reloj de la marcación. Silenciar XP no la interrumpe.
        releaseLevel = listenXpVolume(level => {
          try { audio.volume = 0.54 * level } catch {}
          audio.muted = level === 0
        })
        const unavailable = () => {
          if (line !== audio || !pane.isConnected) return
          releaseLine()
          get('.net-sub').textContent =
            'El navegador no pudo reproducir el sonido. La conexión continuará.'
        }
        audio.onerror = unavailable
        audio.play().catch(unavailable)
      }
      pane.innerHTML =
        header('Conectando a Internet…', speed ? 'Banda ancha' : 'Acceso telefónico a redes') +
        `<div class="net-form">${art()}<div class="net-page">
    <b role="status"></b><div class="net-bar" role="progressbar" aria-label="Progreso de la conexión"><i></i></div>
    <p>${speed ? 'Adaptador de red Ethernet' : 'Módem estándar de 56 Kbps <time aria-label="Tiempo transcurrido"></time>'}</p></div>
    <div class="net-sub">Conexión simulada</div></div>` +
        actions('')
      ctl('cancel').onclick = cancel
      const status = get('.net-page b')
      const bar = get('.net-bar')
      const fill = get('.net-bar i')
      const elapsed = pane.querySelector('time')
      let stage = 0
      const tick = () => {
        if (state !== 'dialing' || !pane.isConnected) {
          stop()
          return
        }
        const wall = performance.now() - start
        // Seguir el reloj del audio incluso en una carga en frío. Si el medio
        // se cuelga, continuar sin sonido tras 3 s de demora acumulada.
        if (line && !line.ended) {
          const lag = wall - line.currentTime * 1000
          if (lag > 3000) releaseLine()
          else drift = Math.max(drift, lag)
        }
        const t = wall - drift
        while (stage + 1 < dialStages.length && t >= dialStages[stage + 1][0]) stage++
        const label = speed ? 'Estableciendo conexión…' : dialStages[stage][1]
        if (status.textContent !== label) status.textContent = label
        if (elapsed && elapsed.textContent !== time(t)) elapsed.textContent = time(t)
        const percent = Math.min(100, (t / total) * 100)
        fill.style.width = percent + '%'
        bar.setAttribute('aria-valuenow', String(Math.floor(percent)))
        if (t < total) return
        const callback = pending
        state = 'online'
        started = Date.now()
        bridge.close()
        bridge.update()
        callback?.()
        traffic(700)
      }
      timer = window.setInterval(tick, 55)
      tick()
      ctl('cancel').focus({ preventScroll: true })
    }
    ctl('connect').focus({ preventScroll: true })
  }
  function tray() {
    const suffix = state === 'online' ? 'online' : state === 'dialing' ? 'dialing' : 'offline'
    const name =
      state === 'online'
        ? 'Estado de Internet'
        : state === 'dialing'
          ? 'Conectando a Internet'
          : 'Conectar a Internet'
    const label =
      state === 'online'
        ? speed
          ? '1 Mbps'
          : '50,6 Kbps'
        : state === 'dialing'
          ? 'Conectando…'
          : 'Sin conexión'
    return `<button class="net-tray net-${suffix}" data-act="network" title="${name} · ${label} (simulado)" aria-label="${name}"><i></i><span class="local">${label}</span></button>`
  }
  return {
    show,
    stop,
    connected,
    tray,
    traffic,
    fast: () => speed,
    inherit: (fastNetwork=false) => {
      speed=fastNetwork
      state = 'online'
      started = Date.now()
    },
  }
}
