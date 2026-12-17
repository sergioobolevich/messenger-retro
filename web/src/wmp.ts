import { listenXpVolume } from './volume.js'
import { radioTracks } from './radio.js'

type WmpTrack = { title: string; artist: string; url: string; duration?: number }
type WmpTab = 'now' | 'library' | 'apple' | 'help'
type WmpState = 'playing' | 'paused' | 'stopped' | 'error' | 'apple'

export function mountMediaPlayer(
  pane: HTMLElement,
  file: (path: string) => string,
  onTrack: (name: string) => void,
): () => void {
  const applePath = '/es/playlist/andr%C3%A9s-calamaro-imprescindibles/pl.4a220c0141ae47569d4746d37926bc24'
  const buttons = {
    shuffle: [
      'Orden aleatorio',
      'M2 6H6Q9 6 12 12T18 18H22M19 15L22 18L19 21M2 18H6Q8 18 10 15M14 9Q16 6 18 6H22M19 3L22 6L19 9',
    ],
    repeat: ['Repetir lista', 'M4 11V9Q4 6 7 6H20L17 3M20 6L17 9M20 13V15Q20 18 17 18H4L7 21M4 18L7 15'],
    prev: ['Anterior', 'M3 4H6V20H3ZM21 4L8 12L21 20Z'],
    play: ['Reproducir', 'M6 3L21 12L6 21Z'],
    pause: ['Pausa', 'M5 4H10V20H5ZM14 4H19V20H14Z'],
    stop: ['Detener', 'M5 5H19V19H5Z'],
    next: ['Siguiente', 'M18 4H21V20H18ZM3 4L16 12L3 20Z'],
    mute: ['Silenciar', 'M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 5Q26 12 19 19'],
    sound: ['Activar sonido', 'M3 9H7L12 5V19L7 15H3ZM16 9L22 15M22 9L16 15'],
    queue: ['Mostrar u ocultar lista', 'M3 6H5M8 6H21M3 12H5M8 12H21M3 18H5M8 18H21'],
    open: ['Abrir archivos…', 'M3 19V5H9L12 8H19V11M3 19L7 11H22L18 19Z'],
  }
  type WmpButton = keyof typeof buttons
  const button = (id: WmpButton) => `<button type="button" data-do="${id}"></button>`
  const menuItems: Record<string, [string, string][]> = {
    Archivo: [
      ['open', 'Abrir archivos…'],
      ['reset', 'Restaurar lista'],
      ['close', 'Salir'],
    ],
    Ver: [
      ['now', 'Reproducción en curso'],
      ['library', 'Biblioteca multimedia'],
      ['apple', 'Andrés Calamaro'],
      ['queue', 'Lista de reproducción'],
      ['visual', 'Cambiar visualización'],
    ],
    Reproducir: [
      ['play', 'Reproducir / Pausa'],
      ['stop', 'Detener'],
      ['prev', 'Anterior'],
      ['next', 'Siguiente'],
      ['shuffle', 'Orden aleatorio'],
      ['repeat', 'Repetir lista'],
      ['mute', 'Silencio'],
    ],
    Ayuda: [['help', 'Acerca del Reproductor de Windows Media']],
  }
  pane.innerHTML = `<section class="wmp" data-tab="now" data-state="stopped" aria-label="Reproductor de Windows Media">
    <div class="wmp-menubar">
      ${Object.keys(menuItems)
        .map(
          (label) =>
            `<button data-menu="${label}" aria-expanded="false" aria-haspopup="menu">${label}</button>`,
        )
        .join('')}
      <div class="wmp-popup" hidden role="menu"></div>
    </div>
    <div class="wmp-tabs" role="tablist" aria-label="Vistas">
      <button role="tab" data-tab="now" aria-selected="true">Reproducción en curso</button>
      <button role="tab" data-tab="library" aria-selected="false">Biblioteca multimedia</button>
      <button role="tab" data-tab="apple" aria-selected="false" title="Andrés Calamaro · Imprescindibles en Apple Music">Calamaro</button>
    </div>
    <div class="wmp-body">
      <div class="wmp-stage">
        <div class="wmp-now">
          <canvas width="640" height="400" title="Cambiar visualización" data-do="visual" aria-label="Visualización de audio"></canvas>
          <div class="wmp-now-title"><strong></strong><span></span></div>
        </div>
        <div class="wmp-library" hidden>
          <header>Biblioteca multimedia</header>
          <div class="wmp-tracks"></div>
          <footer><button data-do="open">Abrir archivos…</button><button data-do="reset">Restaurar lista</button></footer>
        </div>
        <div class="wmp-apple" hidden>
          <div class="wmp-embed"></div>
          <a href="https://music.apple.com${applePath}" target="_blank" rel="noopener noreferrer">Abrir en Apple Music</a>
        </div>
        <div class="wmp-help" hidden>
          <h3>Reproductor de Windows Media</h3>
          <p>Hacé doble clic en una canción para escucharla. Arrastrá archivos de audio desde tu equipo o usá Archivo y elegí Abrir archivos.</p>
          <p>Los archivos se reproducen en tu navegador y se quitan al cerrar. Hacé clic en la visualización para alternar entre ondas y barras.</p>
          <p>La lista de Andrés Calamaro se reproduce en Apple Music y requiere internet. Los controles de abajo manejan la lista local.</p>
          <button data-do="now">Aceptar</button>
        </div>
      </div>
      <aside class="wmp-queue"><header><span>Lista de reproducción</span><button data-do="queue" aria-label="Ocultar lista">×</button></header>
        <div class="wmp-list"></div>
        <footer><button data-do="open">Agregar…</button><span></span></footer>
      </aside>
    </div>
    <div class="wmp-status"><span class="wmp-state" role="status"></span><span class="wmp-song"></span><time class="wmp-time"></time></div>
    <div class="wmp-controls">
      <input class="wmp-seek" type="range" min="0" max="1000" value="0" aria-label="Posición">
      <div class="wmp-buttons">
        ${button('shuffle')}${button('repeat')}${button('prev')}${button('play')}${button('stop')}${button('next')}${button('mute')}
        <input class="wmp-volume" type="range" min="0" max="100" value="65" aria-label="Volumen">
        ${button('queue')}${button('open')}
      </div>
    </div>
    <audio hidden preload="metadata"></audio>
    <input hidden type="file" accept="audio/*,.mp3,.ogg,.flac,.aac,.m4a,.opus,.wav" multiple>
  </section>`
  const get = <T extends HTMLElement = HTMLElement>(s: string) => pane.querySelector<T>(s)!
  const root = get('.wmp'),
    sound = get<HTMLAudioElement>('audio'),
    picker = get<HTMLInputElement>('[type=file]')
  const seek = get<HTMLInputElement>('.wmp-seek'),
    volume = get<HTMLInputElement>('.wmp-volume')
  const embed = get('.wmp-embed'),
    queue = get('.wmp-queue'),
    menu = get('.wmp-popup')
  const canvas = get<HTMLCanvasElement>('canvas'),
    ctx = canvas.getContext('2d')
  const stock: WmpTrack[] = radioTracks.map((t) => ({
    artist: t.artist,
    title: t.title,
    duration: t.duration,
    url: file('music/' + t.file),
  }))
  stock.push({ artist: 'Retro Club', title: 'Sierras al atardecer', duration:46, url: file('music/sierras.mp3') })
  const tracks = stock.slice(),
    urls = new Set<string>()
  const signalController = new AbortController()
  let index = 0,
    page: WmpTab = 'now',
    state: WmpState = 'stopped',
    repeat = false,
    shuffle = false,
    bars = false,
    disposed = false
  let audioContext: AudioContext | undefined,
    analyser: AnalyserNode | undefined,
    levelFallback: GainNode | undefined,
    animation = 0,
    generation = 0
  let trigger: HTMLElement | undefined
  const levels = new Uint8Array(128)
  const labels = {
    playing: 'Reproduciendo',
    paused: 'En pausa',
    stopped: 'Detenido',
    error: 'No se pudo reproducir',
    apple: 'Apple Music',
  }
  const names = (track: WmpTrack) => (track.artist ? track.artist + ' - ' + track.title : track.title)
  const time = (seconds = 0) =>
    Number.isFinite(seconds)
      ? Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')
      : '–:––'
  function glyph(key: WmpButton, icon = key) {
    const el = get('.wmp-buttons [data-do=' + key + ']')
    const [title, path] = buttons[icon]
    if (el.title === title) return
    el.title = title
    el.setAttribute('aria-label', title)
    el.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" ${['play', 'pause', 'prev', 'next', 'stop'].includes(icon) ? 'fill="currentColor"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"'}><path d="${path}"/></svg>`
  }
  function toggles() {
    for (const [id, value] of Object.entries({
      shuffle,
      repeat,
      mute: sound.muted,
      queue: !queue.hidden,
    })) {
      get('.wmp-buttons [data-do=' + id + ']').setAttribute('aria-pressed', String(value))
    }
    glyph('mute', sound.muted ? 'sound' : 'mute')
    volume.style.setProperty('--progress', volume.value + '%')
  }
  function clock() {
    const duration = sound.duration
    const t = Number.isFinite(sound.currentTime) ? sound.currentTime : 0
    seek.disabled = !(duration > 0 && Number.isFinite(duration)) || page === 'apple'
    seek.value = String(seek.disabled ? 0 : Math.round((t / duration) * 1000))
    seek.style.setProperty('--progress', Number(seek.value) / 10 + '%')
    get('.wmp-time').textContent = page === 'apple' ? '' : time(t)
    seek.setAttribute('aria-valuetext', time(t) + ' de ' + time(duration))
  }
  function status(next: WmpState) {
    state = next
    root.dataset.state = next
    get('.wmp-state').textContent = labels[next]
    get('.wmp-song').textContent =
      next === 'apple' ? 'Andrés Calamaro · Imprescindibles' : names(tracks[index])
    glyph('play', next === 'playing' ? 'pause' : 'play')
    clock()
    draw()
  }
  function draw() {
    cancelAnimationFrame(animation)
    if (disposed || !ctx || page !== 'now') return
    const playing = state === 'playing'
    if (!canvas.clientWidth) return
    if (playing) animation = requestAnimationFrame(draw)
    if (playing && analyser) analyser.getByteFrequencyData(levels)
    const t = playing ? sound.currentTime : 0
    const width = Math.round(Math.min(1440, Math.max(280, canvas.clientWidth * 1.6)))
    const height = Math.round(Math.min(900, Math.max(180, canvas.clientHeight * 1.6)))
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    const m = Math.min(width, height)
    const bg = ctx.createRadialGradient(width * 0.48, height * 0.45, 0, width * 0.5, height * 0.5, m * 0.7)
    bg.addColorStop(0, '#082869')
    bg.addColorStop(0.55, '#020f2d')
    bg.addColorStop(1, '#00030c')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, width, height)
    if (bars) {
      const grad = ctx.createLinearGradient(0, height * 0.79, 0, height * 0.1)
      grad.addColorStop(0, '#1048d3')
      grad.addColorStop(0.65, '#19ecff')
      grad.addColorStop(1, '#e7f7ff')
      ctx.fillStyle = grad
      const step = width / 66
      for (let i = 0; i < 64; i++) {
        const amp = playing ? levels[i] / 255 : 0.16 + 0.11 * Math.cos(i * 0.55) + 0.05 * Math.sin(i * 0.22)
        ctx.fillRect((i + 1) * step, height * 0.79, step * 0.8, -Math.max(3, amp * height * 0.68))
      }
    } else {
      ctx.globalCompositeOperation = 'lighter'
      ctx.translate(width * 0.5, height * 0.45)
      for (let ring = 0; ring < 28; ring++) {
        const r = ring / 28,
          phase = t * 0.41 + r * 2
        ctx.beginPath()
        for (let j = 0; j <= 200; j++) {
          const a = (j / 100) * Math.PI
          const amp = playing ? levels[Math.round((1 + Math.sin(a)) * 32)] / 255 : 0.18
          const radius =
            m * (0.22 + 0.07 * Math.sin(a * 3 + phase) + 0.04 * Math.cos(a * 5 - phase * 1.6) + amp * 0.09)
          ctx.lineTo(Math.cos(a + r * 0.25) * radius * 1.32, Math.sin(a + r * 0.25) * radius)
        }
        ctx.strokeStyle = `hsla(${188 + 90 * r + 30 * Math.sin(t * 0.3)},100%,56%,0.40)`
        ctx.lineWidth = Math.max(1, m / 355)
        ctx.stroke()
      }
    }
  }
  // El deslizador y el botón de silencio conservan sus valores cuando cambia XP.
  let masterLevel = 1
  function applyVolume() {
    const value = masterLevel * (Number(volume.value) / 100)
    try { sound.volume = value } catch {}
    // Algunos navegadores móviles exponen un volumen multimedia de solo lectura.
    if (levelFallback) levelFallback.gain.value = sound.volume ? Math.min(1, value / sound.volume) : 0
  }
  const releaseLevel = listenXpVolume(level => {
    masterLevel = level
    applyVolume()
  })
  function visualAudio() {
    if (!window.AudioContext) return
    try {
      if (!audioContext) {
        audioContext = new AudioContext()
        analyser = audioContext.createAnalyser()
        analyser.fftSize = 256
        const source = audioContext.createMediaElementSource(sound)
        levelFallback = audioContext.createGain()
        source.connect(levelFallback).connect(audioContext.destination)
        applyVolume()
        source.connect(analyser)
      }
      if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {})
    } catch {}
  }
  function stop() {
    generation++
    sound.pause()
    sound.currentTime = 0
    status('stopped')
    onTrack('')
  }
  function tab(next: WmpTab) {
    if (next === 'apple' && page === 'apple') return
    if (next === 'apple') stop()
    page = next
    root.dataset.tab = page
    for (const el of root.querySelectorAll<HTMLElement>('.wmp-tabs button'))
      el.setAttribute('aria-selected', String(el.dataset.tab === page))
    for (const p of ['now', 'library', 'apple', 'help']) get('.wmp-' + p).hidden = p !== page
    embed.replaceChildren()
    if (next === 'apple') {
      const frame = document.createElement('iframe')
      frame.title = 'Andrés Calamaro · Imprescindibles en Apple Music'
      frame.allow = 'autoplay; encrypted-media; fullscreen'
      frame.src = 'https://embed.music.apple.com' + applePath
      embed.append(frame)
      status('apple')
    } else if (state === 'apple') status('stopped')
    else draw()
  }
  function play() {
    if (page === 'apple' || page === 'help') tab('now')
    if (sound.error) sound.load()
    visualAudio()
    const attempt = ++generation
    void sound.play().catch(() => {
      if (!disposed && generation === attempt) status('error')
    })
  }
  function refreshRows() {
    for (const container of [get('.wmp-list'), get('.wmp-tracks')]) {
      const rows = tracks.map((track, i) => {
        const row = document.createElement('button')
        row.className = 'wmp-item'
        row.dataset.index = String(i)
        row.title = names(track)
        row.innerHTML = '<i></i><span></span><time></time>'
        row.children[0].textContent = String(i + 1)
        row.children[1].textContent = row.title
        row.children[2].textContent = track.duration ? time(track.duration) : '–:––'
        row.setAttribute('aria-current', String(index === i))
        row.onclick = (e) => {
          resetOrder()
          select(i, e.detail === 0 || state === 'playing')
        }
        row.ondblclick = play
        return row
      })
      container.replaceChildren(...rows)
    }
    get('.wmp-queue footer span').textContent = tracks.length + ' pistas'
  }
  function select(n: number, resume = false, force = false) {
    if (page === 'apple') tab('now')
    if (n !== index || force) {
      generation++
      sound.pause()
      index = n
      const track = tracks[index]
      sound.src = track.url
      get('.wmp-now-title strong').textContent = track.title
      get('.wmp-now-title span').textContent = track.artist
      for (const row of root.querySelectorAll<HTMLElement>('.wmp-item')) {
        const active = Number(row.dataset.index) === index
        row.setAttribute('aria-current', String(active))
        if (active && row.offsetWidth) row.scrollIntoView({ block: 'nearest' })
      }
      status('stopped')
      if (!resume) onTrack('')
    }
    if (resume && sound.paused) play()
  }
  const bag: number[] = [],
    history: number[] = []
  function resetOrder() {
    bag.length = history.length = 0
  }
  function step(direction: number, automatic = false) {
    const count = tracks.length
    let n = (index + direction + count) % count
    if (shuffle) {
      if (direction < 0 && history.length) {
        bag.push(index)
        n = history.pop()!
      } else {
        if (!bag.length) {
          if (automatic && history.length && !repeat) return stop()
          history.length = 0
          for (let i = 0; i < count; i++) if (i !== index) bag.push(i)
          for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1))
            ;[bag[i], bag[j]] = [bag[j], bag[i]]
          }
        }
        history.push(index)
        n = bag.pop() ?? index
      }
    } else if (automatic && n === 0 && !repeat) return stop()
    select(n, automatic || state === 'playing')
  }
  function release() {
    urls.forEach((url) => URL.revokeObjectURL(url))
    urls.clear()
  }
  function importFiles(files: FileList | null) {
    const start = tracks.length
    for (const entry of Array.from(files || [])) {
      if (
        !entry.size ||
        !(entry.type.startsWith('audio/') || /\.(mp3|wav|flac|m4a|ogg|opus|aac)$/i.test(entry.name))
      )
        continue
      const url = URL.createObjectURL(entry)
      urls.add(url)
      tracks.push({ url, title: entry.name.replace(/\.[^.]+$/, ''), artist: '' })
    }
    picker.value = ''
    if (start === tracks.length) {
      get('.wmp-state').textContent = 'Elegí un archivo de audio'
      return
    }
    resetOrder()
    refreshRows()
    select(start, true)
  }
  function perform(action: string) {
    switch (action) {
      case 'open':
        picker.click()
        break
      case 'close':
        pane.closest('.win')?.querySelector<HTMLButtonElement>('.caption [data-act=close]')?.click()
        break
      case 'reset':
        if (page === 'apple') tab('now')
        tracks.length = stock.length
        resetOrder()
        refreshRows()
        select(0, false, true)
        release()
        break
      case 'visual':
        bars = !bars
        tab('now')
        break
      case 'queue':
        queue.hidden = !queue.hidden
        root.classList.toggle('no-queue', queue.hidden)
        break
      case 'play':
        if (sound.paused) play()
        else {
          generation++
          sound.pause()
          status('paused')
        }
        break
      case 'stop':
        if (page === 'apple') tab('now')
        stop()
        break
      case 'next':
        step(1)
        break
      case 'prev':
        step(-1)
        break
      case 'repeat':
        repeat = !repeat
        break
      case 'shuffle':
        shuffle = !shuffle
        resetOrder()
        break
      case 'mute':
        sound.muted = !sound.muted
        break
      case 'now':
      case 'library':
      case 'apple':
      case 'help':
        tab(action)
        break
    }
    if (!disposed) toggles()
  }
  function hideMenu() {
    menu.hidden = true
    trigger?.setAttribute('aria-expanded', 'false')
    trigger = undefined
  }
  function popup(target: HTMLElement) {
    const current = trigger === target
    hideMenu()
    if (current) return
    trigger = target
    trigger.setAttribute('aria-expanded', 'true')
    menu.replaceChildren(
      ...menuItems[target.dataset.menu!].map(([action, label]) => {
        const item = document.createElement('button')
        item.setAttribute('role', 'menuitem')
        item.dataset.do = action
        const active: Record<string, boolean> = { shuffle, repeat, mute: sound.muted, queue: !queue.hidden }
        item.textContent = (active[action] || action === page ? '✓ ' : '') + label
        return item
      }),
    )
    menu.hidden = false
    menu.style.left = Math.max(0, Math.min(target.offsetLeft, root.clientWidth - menu.offsetWidth)) + 'px'
    menu.style.top = target.offsetTop + target.offsetHeight + 'px'
    menu.querySelector('button')?.focus()
  }
  root.onclick = (e) => {
    const target = (e.target as Element).closest<HTMLElement>('[data-do],[data-menu],button[data-tab]')
    if (target?.dataset.menu) return popup(target)
    hideMenu()
    if (target?.dataset.do) perform(target.dataset.do)
    else if (target?.dataset.tab) tab(target.dataset.tab as WmpTab)
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (trigger && !get('.wmp-menubar').contains(e.target as Node)) hideMenu()
    },
    { capture: true, signal: signalController.signal },
  )
  root.onkeydown = (e) => {
    if (e.key === 'Escape') {
      if (trigger) {
        trigger.focus()
        hideMenu()
      } else if (page !== 'now') tab('now')
    } else if (trigger && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
      const items = Array.from(menu.querySelectorAll('button'))
      const i = items.findIndex((b) => b === document.activeElement)
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus()
      e.preventDefault()
    } else if (e.ctrlKey && e.key.toLowerCase() === 'p') {
      e.preventDefault()
      perform('play')
    }
  }
  picker.onchange = () => importFiles(picker.files)
  root.ondragover = (e) => {
    e.preventDefault()
    root.classList.add('dragging')
  }
  root.ondragleave = (e) => {
    if (!root.contains(e.relatedTarget as Node | null)) root.classList.remove('dragging')
  }
  root.ondrop = (e) => {
    e.preventDefault()
    root.classList.remove('dragging')
    importFiles(e.dataTransfer?.files ?? null)
  }
  volume.oninput = () => {
    applyVolume()
    sound.muted = false
    toggles()
  }
  seek.oninput = () => {
    if (Number.isFinite(sound.duration)) sound.currentTime = (sound.duration * Number(seek.value)) / 1000
    clock()
  }
  sound.ontimeupdate = clock
  sound.onloadedmetadata = () => {
    if (!Number.isFinite(sound.duration)) return
    tracks[index].duration = Math.round(sound.duration)
    root
      .querySelectorAll('.wmp-item[aria-current=true] time')
      .forEach((t) => (t.textContent = time(tracks[index].duration)))
    clock()
  }
  sound.onplaying = () => {
    if (sound.paused || page === 'apple') return
    status('playing')
    onTrack(names(tracks[index]))
  }
  sound.onpause = () => {
    if (state === 'playing' && sound.paused && !sound.ended) status('paused')
  }
  sound.onended = () => {
    if (sound.ended && page !== 'apple') step(1, true)
  }
  sound.onerror = () => {
    if (sound.error && page !== 'apple') status('error')
  }
  const resize = new ResizeObserver(draw)
  resize.observe(canvas)
  for (const name of Object.keys(buttons) as WmpButton[])
    if (name !== 'pause' && name !== 'sound') glyph(name)
  toggles()
  refreshRows()
  select(0, false, true)
  return () => {
    disposed = true
    releaseLevel()
    generation++
    signalController.abort()
    resize.disconnect()
    cancelAnimationFrame(animation)
    sound.onloadedmetadata =
      sound.onplaying =
      sound.ontimeupdate =
      sound.onended =
      sound.onpause =
      sound.onerror =
        null
    sound.pause()
    sound.removeAttribute('src')
    sound.load()
    if (audioContext) void audioContext.close().catch(() => {})
    release()
    embed.replaceChildren()
    root.remove()
    onTrack('')
  }
}
