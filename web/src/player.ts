import { radioTracks, radioSkins } from './radio.js'
import { listenXpVolume } from './volume.js'

// Webamp 2.3.1 (MIT) · public/vendor/LICENSE-Webamp.txt
type BundledSong = (typeof radioTracks)[number] & { blob: Blob }
type BundledSkin = (typeof radioSkins)[number] & { blob: Blob }

// Esta función se ejecuta en un documento aislado de origen opaco. Todos los
// binarios se transfieren en un solo mensaje, sin interpolarlos en el HTML.
function bootstrapWebamp() {
  type Track = { url: string; metaData: { artist: string | null; title: string | null } }
  type Input = { defaultName: string } & ({ url: string } | { blob: Blob })
  type Player = {
    renderWhenReady(element: HTMLElement): Promise<void>
    onClose(fn: () => void): void
    onMinimize(fn: () => void): void
    onTrackDidChange(fn: (track: Track | null) => void): void
    getPlaylistTracks(): Array<{ id: number; url: string; defaultName: string | null }>
    setTracksToPlay(list: Input[]): void
    setSkinFromUrl(url: string): void
    skinIsLoaded(): Promise<void>
    store: {
      dispatch(action: { type: 'TOGGLE_WINDOW'; windowId: 'main' }): void
      subscribe(fn: () => void): () => void
    }
    getMediaStatus(): string
    media: { _gainNode: GainNode }
    setVolume(n: number): void
    stop(): void
    dispose(): void
  }
  const Webamp = (window as any).Webamp as {
    new (options: object): Player
    browserIsSupported(): boolean
  }
  const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id)! as T
  const ownSkin = el<HTMLInputElement>('own-skin')
  const files = el<HTMLInputElement>('tracks')
  const credits = el<HTMLDialogElement>('credits-modal')
  const warning = el<HTMLDialogElement>('warning')
  const note = (message: string) => {
    el('error').textContent = message
    if (!warning.open) warning.showModal()
  }
  const credit = (heading: string, ...lines: string[]) => {
    const section = document.createElement('article')
    const title = document.createElement('b')
    title.textContent = heading
    section.append(title)
    for (const text of lines) {
      if (!text) continue
      const p = document.createElement('p')
      p.textContent = text
      section.append(p)
    }
    el('sources').append(section)
  }
  // Solo skins clásicos. Comprobamos el directorio del ZIP antes de enviarlo
  // a Webamp para descartar archivos dañados o demasiado grandes.
  async function validSkin(file: File) {
    if (!/\.wsz$/i.test(file.name) || file.size < 22 || file.size > 5 * 1024 * 1024) return false
    const bytes = new Uint8Array(await file.arrayBuffer())
    const d = new DataView(bytes.buffer)
    const start = Math.max(0, file.size - 65557)
    let end = file.size - 22
    while (end >= start && d.getUint32(end, true) !== 0x06054b50) end--
    if (end < start) return false
    const count = d.getUint16(end + 10, true)
    let offset = d.getUint32(end + 16, true),
      size = 0,
      main = false
    if (count > 512 || !count) return false
    for (let i = 0; i < count; i++) {
      if (
        offset + 46 > end ||
        d.getUint32(offset, true) !== 0x02014b50 ||
        d.getUint16(offset + 8, true) & 1
      )
        return false
      size += d.getUint32(offset + 24, true)
      if (size > 24 * 1024 * 1024) return false
      const length = d.getUint16(offset + 28, true)
      const name = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + length))
      if (/(^|[\\/])main\.bmp$/i.test(name)) main = true
      offset += 46 + length + d.getUint16(offset + 30, true) + d.getUint16(offset + 32, true)
    }
    return main && offset <= end
  }

  const listen = async (event: MessageEvent) => {
    if (event.source !== window.parent || event.data?.action !== 'init' || !event.ports[0]) return
    window.removeEventListener('message', listen)
    const channel = event.ports[0]
    const send = (kind: string, name = '') => channel.postMessage({ kind, name })
    if (!Webamp?.browserIsSupported()) {
      send('error', 'Este navegador no admite Web Audio.')
      return
    }
    const urls = new Set<string>()
    let disposeAudio = () => {}
    const asUrl = (blob: Blob) => {
      const url = URL.createObjectURL(blob)
      urls.add(url)
      return url
    }
    const audioFiles = (items: FileList | null) =>
      Array.from(items || [])
        .filter(
          (f) =>
            f.size > 0 &&
            (f.type.startsWith('audio/') || /\.(mp3|wav|m4a|flac|aac|opus|ogg|oga)$/i.test(f.name)),
        )
        .map((blob) => ({ blob, defaultName: blob.name.replace(/\.[^.]+$/, '') }))
    try {
      const library = event.data.tracks as BundledSong[]
      const styles = event.data.styles as BundledSkin[]
      const demo = event.data.demo as Blob | null
      const makeTrack = (blob: Blob, artist: string, title: string, duration?: number, album?: string) => ({
        url: asUrl(blob),
        defaultName: artist + ' - ' + title,
        metaData: { artist, title, album },
        duration,
      })
      const tracks = library.map(
        ({
          blob,
          artist,
          title,
          album,
          year,
          source,
          license,
          licenseUrl,
          changes,
          duration,
          credit: author,
        }) => {
          const track = makeTrack(blob, artist, title, duration, album)
          credit(track.defaultName + ' (' + year + ')', album, author, source, license, licenseUrl, changes)
          return track
        },
      )
      const original = demo ? makeTrack(demo, 'Retro Club', 'Sierras al atardecer') : null
      if (original) {
        credit(original.defaultName, 'Tema instrumental original de Escritorio Retro.')
        tracks.push(original)
      }
      const skins = styles.map((item) => {
        credit('Skin · ' + item.name, item.author, item.source)
        return { name: item.name, url: asUrl(item.blob) }
      })
      credit('Webamp 2.3.1', 'Jordan Eldredge · Licencia MIT', 'https://github.com/captbaritone/webamp')
      const initial = styles.findIndex((item) => item.file === event.data.skin)
      let chosen = styles[initial]?.file ?? ''
      let failedSkin = false
      let customUrl = ''
      // El sandbox no permite alert(). Los avisos aparecen sólo si hay un error.
      window.alert = (message) => {
        if (/skin/i.test(String(message))) {
          failedSkin = true
          note('No se pudo abrir el skin. Probá con otro archivo WSZ.')
        } else note('Winamp no pudo completar esa acción con los archivos locales.')
      }
      const compact = innerHeight < 410
      const amp = new Webamp({
        initialTracks: tracks,
        initialSkin: skins[initial],
        availableSkins: skins,
        windowLayout: {
          main: { position: { left: 0, top: 0 } },
          equalizer: { position: { left: 0, top: 116 }, shadeMode: compact },
          playlist: {
            position: { left: 0, top: compact ? 130 : 232 },
            size: { extraWidth: 0, extraHeight: innerHeight >= 500 ? 3 : 0 },
          },
        },
        enableHotkeys: true,
        filePickers: [
          { contextMenuName: 'Argentina · 2001–2006', filePicker: async () => tracks },
          ...(original
            ? [{ contextMenuName: 'Retro Club · Demo', filePicker: async () => [original] }]
            : []),
        ],
        handleLoadListEvent: async () => tracks,
        handleAddUrlEvent: async () => {
          files.click()
          return null
        },
        handleTrackDropEvent: (e: DragEvent) => audioFiles(e.dataTransfer?.files ?? null),
      })
      // En Webamp 2.3.1 el volumen del reproductor es el último nodo antes
      // de los altavoces. Agregar un segundo control deja intactos el cursor,
      // el balance, el ecualizador y la visualización, incluso al silenciar XP.
      const playerGain = amp.media._gainNode
      const context = playerGain.context as AudioContext
      const master = context.createGain()
      let disposed = false
      disposeAudio = () => {
        if (disposed) return
        disposed = true
        master.disconnect()
        amp.stop()
        amp.dispose()
        if (context.state !== 'closed') void context.close().catch(() => {})
      }
      const level = (n: number) => Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0
      master.gain.value = level(event.data.volume)
      playerGain.disconnect(context.destination)
      playerGain.connect(master)
      master.connect(context.destination)
      amp.setVolume(65)
      let lastPlayer = -1, lastMaster = -1
      const reportVolume = () => {
        if (disposed) return
        const player = Math.round(playerGain.gain.value * 1e6) / 1e6
        const xp = Math.round(master.gain.value * 1e6) / 1e6
        if (player === lastPlayer && xp === lastMaster) return
        lastPlayer = player
        lastMaster = xp
        channel.postMessage({ kind: 'volume', player, xp })
        document.querySelector('#volume input')?.setAttribute('aria-valuetext',
          Math.round(player * 100) + ' %, salida de Windows ' + Math.round(player * xp * 100) + ' %')
      }
      // La biblioteca de Apple pertenece al escritorio. Webamp conserva su lista local.
      let usingLibrary = false
      channel.onmessage = ({ data }) => {
        if (disposed) return
        if (data?.kind === 'volume') {
          master.gain.value = level(data.volume)
          reportVolume()
        } else if (data?.kind === 'library') {
          amp.stop()
          usingLibrary = true
        } else if (data?.kind === 'local') usingLibrary = false
      }
      const unsubscribe = amp.store.subscribe(() => {
        // El middleware de Webamp termina de ajustar el nodo después del cambio de estado.
        queueMicrotask(reportVolume)
        if (usingLibrary && amp.getMediaStatus() === 'PLAYING') {
          usingLibrary = false
          send('playing')
        }
      })
      amp.onClose(() => send('close'))
      amp.onMinimize(() => send('min'))
      amp.onTrackDidChange((track) => {
        if (!track) {
          send('track')
          return
        }
        const i = tracks.findIndex((t) => t.url === track.url)
        const tags = track.metaData
        const fallback = amp.getPlaylistTracks().find((t) => t.url === track.url)?.defaultName
        const name = (
          tracks[i]?.defaultName ||
          [tags.artist, tags.title].filter(Boolean).join(' - ') ||
          fallback ||
          'Pista local'
        )
          .replace(/[\u0000-\u001f\u007f]/g, ' ')
          .trim()
          .slice(0, 160)
        send('track', name)
      })

      async function importSkin(file: File) {
        if (!(await validSkin(file).catch(() => false))) {
          note('Usá un skin clásico .wsz válido de hasta 5 MB.')
          return
        }
        const url = asUrl(file)
        failedSkin = false
        amp.setSkinFromUrl(url)
        await amp.skinIsLoaded()
        const discard = failedSkin ? url : customUrl
        if (discard) {
          URL.revokeObjectURL(discard)
          urls.delete(discard)
        }
        if (!failedSkin) {
          customUrl = url
          chosen = 'own'
        }
      }
      ownSkin.onchange = () => {
        const file = ownSkin.files?.[0]
        ownSkin.value = ''
        if (file) void importSkin(file)
      }
      files.onchange = () => {
        const list = audioFiles(files.files)
        files.value = ''
        if (list.length) amp.setTracksToPlay(list)
        else note('Elegí un archivo de audio compatible.')
      }
      document.addEventListener(
        'drop',
        (e) => {
          const items = e.dataTransfer?.files
          if (items?.length === 1 && /\.(wsz|zip)$/i.test(items[0].name)) {
            e.preventDefault()
            e.stopPropagation()
            void importSkin(items[0])
          } else if (!audioFiles(items ?? null).length) {
            e.preventDefault()
            e.stopPropagation()
            note('Arrastrá un archivo de audio o un skin WSZ.')
          }
        },
        true,
      )

      // Webamp arrastra, acopla y redimensiona sus propias ventanas. La capa
      // transparente sólo recibe clics en esas zonas, incluso si se separan.
      let dragging = false,
        last = ''
      const menuSelector = '#webamp-context-menu .context-menu'
      function sync() {
        const windows = Array.from(document.querySelectorAll('#webamp .window'))
        const boxes = windows.map((node) => {
          const { left, top, right, bottom } = node.getBoundingClientRect()
          return [left, top, right, bottom].map(Math.round)
        })
        if (!boxes.length) {
          if (el('webamp')?.childElementCount)
            amp.store.dispatch({ type: 'TOGGLE_WINDOW', windowId: 'main' })
          return
        }
        const regions = dragging || document.querySelector(menuSelector + ',dialog[open]') ? null : boxes
        const main = windows.findIndex(
          (node) => node.id === 'main-window' || node.querySelector('#main-window'),
        )
        const next = JSON.stringify([regions === null, main, boxes, innerWidth, innerHeight])
        if (next === last) return
        last = next
        channel.postMessage({ kind: 'regions', regions, boxes, main })
      }
      document.addEventListener(
        'pointerdown',
        (e) => {
          send('focus')
          if (e.button === 0 && (e.target as Element).closest('#webamp .window')) {
            dragging = true
            sync()
          }
        },
        true,
      )
      const release = () => {
        dragging = false
        sync()
      }
      window.addEventListener('pointerup', release, true)
      window.addEventListener('pointercancel', release, true)
      window.addEventListener('blur', () => {
        if (document.querySelector(menuSelector)) document.body.click()
        release()
      })
      window.addEventListener('resize', sync)

      // Los menús de Webamp 2.3 se abren hacia la derecha aun cuando quedan
      // fuera de la pantalla. Reorientamos sus cascadas al llegar al borde.
      function fit(menu: HTMLElement) {
        menu.style.transform = ''
        const parent = menu.parentElement!
        if (parent.matches('li')) {
          menu.style.left = '100%'
          menu.style.right = 'auto'
          if (
            menu.getBoundingClientRect().right > innerWidth - 3 &&
            parent.getBoundingClientRect().left > innerWidth / 2
          ) {
            menu.style.left = 'auto'
            menu.style.right = 'calc(100% - 3px)'
          }
        }
        const r = menu.getBoundingClientRect()
        const x = Math.max(1 - r.left, Math.min(0, innerWidth - r.right - 4))
        const y = Math.max(1 - r.top, Math.min(0, innerHeight - r.bottom - 4))
        menu.style.transform = 'translate(' + x + 'px,' + y + 'px)'
      }
      const skinFile = (name: string) =>
        name === '<Base Skin>' ? '' : styles.find((s) => s.name === name)?.file
      const observe = new MutationObserver((records) => {
        let changed = false
        for (const { target, type } of records) {
          if (!(target instanceof HTMLElement)) continue
          if (target === document.body || target.matches('#webamp-context-menu > div')) {
            for (const menu of document.querySelectorAll<HTMLElement>(menuSelector)) {
              menu.querySelectorAll('li:not(.parent)').forEach((item) => {
                if (skinFile(item.textContent ?? '') === chosen) item.classList.add('checked')
              })
              const about = menu.querySelector('a')
              if (about && about.textContent !== 'About Webamp...') about.textContent = 'About Webamp...'
              // Evitar filePickers aquí, ya que Webamp sustituiría la lista de reproducción.
              if (about && !menu.querySelector('[data-calamaro]')) {
                const item = document.createElement('li')
                const entry = document.createElement('button')
                entry.type = 'button'
                entry.dataset.calamaro = ''
                entry.textContent = 'Andrés Calamaro · Imprescindibles'
                entry.title = 'Escuchar en Apple Music'
                entry.onclick = (event) => {
                  event.stopPropagation()
                  document.body.click()
                  if (event.isTrusted) send('calamaro')
                }
                item.append(entry)
                about.closest('li')?.after(item)
              }
              fit(menu)
            }
            changed = true
          } else if (
            target.matches('dialog,.window') ||
            (target.style.transform.startsWith('translate(') && target.closest('#webamp')) ||
            (type === 'childList' && target.closest('#webamp') && !target.closest('.window'))
          )
            changed = true
        }
        if (changed) sync()
      })
      document.addEventListener('mouseover', (e) => {
        const item = e.target as HTMLElement
        const sub = item.matches('li.parent') && item.querySelector<HTMLElement>(':scope > ul')
        if (sub) fit(sub)
      })
      document.addEventListener(
        'click',
        (e) => {
          const target = e.target as HTMLElement
          if (target.closest('#about,#webamp-context-menu a')) {
            e.preventDefault()
            credits.showModal()
            el('sources').scrollTop = 0
            return
          }
          const item = target.closest<HTMLElement>('#webamp-context-menu li')
          if (!item) return
          if (item.matches('.parent')) {
            // La navegación táctil necesita abrir el submenú sin cerrar el padre.
            e.stopPropagation()
            for (const old of document.querySelectorAll('.parent.expanded'))
              if (!old.contains(item)) old.classList.remove('expanded')
            item.classList.add('expanded')
            fit(item.querySelector('ul')!)
            return
          }
          const name = item.textContent ?? ''
          if (name === 'Load Skin...') {
            e.stopPropagation()
            document.body.click()
            ownSkin.click()
            return
          }
          const file = skinFile(name)
          if (file !== undefined) {
            failedSkin = false
            // Dejar que la opción nativa aplique el cambio antes de persistirlo.
            window.setTimeout(async () => {
              await amp.skinIsLoaded()
              if (!failedSkin) {
                chosen = file
                send('skin', chosen)
              }
            }, 0)
          }
        },
        true,
      )
      document.addEventListener(
        'keydown',
        (e) => {
          if (e.key === 'Escape' && document.querySelector(menuSelector)) document.body.click()
        },
        true,
      )
      el('dismiss').onclick = () => credits.close()
      el('accept').onclick = () => warning.close()
      credits.onkeydown = warning.onkeydown = (e) => e.stopPropagation()
      window.addEventListener(
        'pagehide',
        () => {
          observe.disconnect()
          unsubscribe()
          disposeAudio()
          channel.close()
          urls.forEach((url) => URL.revokeObjectURL(url))
        },
        { once: true },
      )
      window.addEventListener('unhandledrejection', () =>
        note('No se pudo abrir el audio. Probá con un MP3.'),
      )
      await amp.renderWhenReady(el('anchor'))
      if (disposed) return
      lastPlayer = -1
      reportVolume()
      if (failedSkin) {
        chosen = ''
        send('skin', chosen)
      }
      const about = el('about')
      if (about) about.title = 'Acerca de Webamp · Créditos de música y skins'
      observe.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['open', 'style', 'class'],
      })
      sync()
      send('ready')
    } catch {
      disposeAudio()
      send('error', 'No se pudo iniciar Winamp en este navegador.')
    }
  }
  window.addEventListener('message', listen)
}

export function mountPlayer(
  pane: HTMLElement,
  file: (p: string) => string,
  onAction: (s: 'min' | 'close') => void,
  onTrack: (name: string) => void,
  onFocus: () => void,
): () => void {
  const controller = new AbortController()
  const channel = new MessageChannel()
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.title = 'Winamp clásico · Reproducción local'
  frame.className = 'wa-frame'
  const message = document.createElement('div')
  message.className = 'wa-loading'
  message.setAttribute('role', 'status')
  message.textContent = 'Abriendo Winamp…'
  pane.classList.add('wa-host')
  pane.replaceChildren(message)
  const feature = document.createElement('button')
  const title = 'Andrés Calamaro · Imprescindibles'
  feature.className = 'wa-music-launch'
  feature.type = 'button'
  feature.title = 'Escuchar en Apple Music'
  feature.innerHTML = '<i aria-hidden="true">♫</i><span>' + title + '</span>'
  feature.setAttribute('aria-expanded', 'false')
  feature.hidden = true
  const library = document.createElement('section')
  library.className = 'wa-library'
  library.setAttribute('role', 'dialog')
  library.setAttribute('aria-label', 'Biblioteca de Winamp')
  library.innerHTML = `<header><b>Winamp · Biblioteca</b>
    <button type="button" data-wa-close aria-label="Cerrar biblioteca" title="Cerrar">×</button></header>
    <div class="wa-service"></div>
    <footer><span>Andrés Calamaro</span><a target="_blank" rel="noopener noreferrer">Abrir en Apple Music</a></footer>`
  const applePath = '/es/playlist/andr%C3%A9s-calamaro-imprescindibles/pl.4a220c0141ae47569d4746d37926bc24'
  library.querySelector('a')!.href = 'https://music.apple.com' + applePath
  const service = library.querySelector<HTMLElement>('.wa-service')!
  const closeLibrary = library.querySelector<HTMLButtonElement>('[data-wa-close]')!
  let bounds: number[][] = []
  let main = 0
  let ready = false
  let position: { left: number; top: number } | undefined
  function placeLibrary() {
    const width = pane.clientWidth,
      height = pane.clientHeight
    if (!width || !height || !bounds.length || !ready) return
    const [left, top, right] = bounds[main] || bounds[0]
    const group = bounds.filter(([l, , r]) => l < right && r > left)
    if (!group.length) return
    const start = Math.min(...group.map((b) => b[1]))
    const end = Math.max(...group.map((b) => b[3]))
    const clamp = (n: number, limit: number) => Math.max(0, Math.min(n, limit))
    feature.hidden = false
    const w = feature.offsetWidth,
      h = feature.offsetHeight
    // Acoplada a la pila de Webamp. Si se arrastra contra el borde, probar arriba o al costado.
    let x = left,
      y = end
    if (end + h > height) {
      y = start - h
      if (y < 0) {
        x = left >= w ? left - w : right
        y = top
      }
    }
    feature.style.left = clamp(x, width - w) + 'px'
    feature.style.top = clamp(y, height - h) + 'px'
    if (!library.isConnected) return
    const panelWidth = library.offsetWidth,
      panelHeight = library.offsetHeight
    const side =
      left >= panelWidth + 4
        ? left - panelWidth - 3
        : right + panelWidth + 4 <= width
          ? right + 3
          : (width - panelWidth) / 2
    library.style.left = Math.round(clamp(position?.left ?? side, width - panelWidth)) + 'px'
    library.style.top = Math.round(clamp(position?.top ?? top, height - panelHeight)) + 'px'
  }
  function hideLibrary() {
    if (!library.isConnected) return
    service.replaceChildren()
    library.remove()
    feature.setAttribute('aria-expanded', 'false')
    channel.port1.postMessage({ kind: 'local' })
  }
  function showLibrary() {
    if (!ready || closed) return
    onFocus()
    if (!library.isConnected) {
      channel.port1.postMessage({ kind: 'library' })
      // URL fija en el documento principal. No se acepta una URL enviada por el sandbox.
      const apple = document.createElement('iframe')
      apple.title = title + ' en Apple Music'
      apple.allow = 'autoplay; encrypted-media; fullscreen'
      apple.referrerPolicy = 'strict-origin-when-cross-origin'
      apple.src = 'https://embed.music.apple.com' + applePath
      service.replaceChildren(apple)
      pane.append(library)
      feature.setAttribute('aria-expanded', 'true')
      placeLibrary()
    }
    closeLibrary.focus({ preventScroll: true })
  }
  feature.onclick = showLibrary
  closeLibrary.onclick = () => {
    hideLibrary()
    feature.focus({ preventScroll: true })
  }
  library.onkeydown = (e) => {
    if (e.key === 'Escape') closeLibrary.click()
  }
  const handle = library.querySelector('header')!
  handle.onpointerdown = (e) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return
    handle.setPointerCapture(e.pointerId)
    const dx = e.clientX - library.offsetLeft,
      dy = e.clientY - library.offsetTop
    handle.onpointermove = (ev) => {
      if (ev.pointerId !== e.pointerId) return
      position = { left: ev.clientX - dx, top: ev.clientY - dy }
      placeLibrary()
    }
    handle.onlostpointercapture = () => {
      handle.onpointermove = null
    }
  }
  window.addEventListener(
    'blur',
    () => {
      if (service.contains(document.activeElement)) onFocus()
    },
    { signal: controller.signal },
  )
  const preference = 'msn-retro-v1:winamp-skin'
  let saved = ''
  try {
    saved = localStorage.getItem(preference) || ''
  } catch {}
  let closed = false
  let initialized = false
  let volume = 0
  const unlisten = listenXpVolume((value: number) => {
    volume = value
    if (initialized && !closed) channel.port1.postMessage({ kind: 'volume', volume })
  })
  controller.signal.addEventListener('abort', unlisten, { once: true })
  const fail = (text: string) => {
    if (closed) return
    controller.abort()
    message.textContent = text
    const button = document.createElement('button')
    button.textContent = 'Cerrar'
    button.onclick = () => onAction('close')
    message.append(button)
    pane.replaceChildren(message)
  }
  const timeout = window.setTimeout(() => {
    controller.abort()
    fail('Winamp tardó demasiado en abrirse. Cerralo y volvé a intentarlo.')
  }, 30000)
  channel.port1.onmessage = ({ data }) => {
    if (closed || controller.signal.aborted) return
    if (data.kind === 'focus') onFocus()
    else if (data.kind === 'volume') {
      // Sólo publicar los niveles reales confirmados por el grafo de audio.
      const { player, xp } = data
      if (![player, xp].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) return
      const out = Math.round(player * xp * 1e6) / 1e6
      frame.dataset.xpGain = String(xp)
      frame.dataset.playerGain = String(player)
      frame.dataset.outputGain = String(out)
      frame.title = 'Winamp clásico · Reproducción local · Winamp ' + Math.round(player * 100) +
        ' % · XP ' + Math.round(xp * 100) + ' % · Salida ' + Math.round(out * 100) + ' %'
    }
    else if (data.kind === 'calamaro') showLibrary()
    else if (data.kind === 'playing') hideLibrary()
    else if (data.kind === 'regions') {
      // El trazado no nulo une los rectángulos sin bloquear el resto de XP.
      const areas = data.regions as number[][] | null
      const boxes = data.boxes as number[][]
      if (
        !Array.isArray(boxes) ||
        !boxes.length ||
        !boxes.every((box) => Array.isArray(box) && box.length === 4 && box.every(Number.isFinite))
      )
        return
      bounds = boxes
      main = Number.isInteger(data.main) ? data.main : 0
      placeLibrary()
      frame.style.zIndex = areas === null ? '3' : '1'
      if (areas === null) frame.style.clipPath = 'none'
      else {
        const path = boxes
          .map(([l, t, r, b]) => 'M' + l + ' ' + t + 'H' + r + 'V' + b + 'H' + l + 'Z')
          .join(' ')
        frame.style.clipPath = 'path("' + path + '")'
      }
    } else if (data.kind === 'ready') {
      clearTimeout(timeout)
      message.remove()
      ready = true
      pane.append(feature)
      placeLibrary()
    } else if (data.kind === 'error') {
      clearTimeout(timeout)
      fail(data.name)
    } else if (data.kind === 'skin' && (data.name === '' || radioSkins.some((s) => s.file === data.name))) {
      try {
        localStorage.setItem(preference, data.name)
      } catch {}
    } else if (data.kind === 'min' || data.kind === 'close') onAction(data.kind)
    else if (data.kind === 'track' && typeof data.name === 'string') onTrack(data.name)
  }
  async function local(url: string) {
    if (!url.startsWith('data:') && new URL(url, location.href).origin !== location.origin)
      throw Error('Recurso no local')
    const result = await fetch(url, { signal: controller.signal, redirect: 'error' })
    if (!result.ok) throw Error('Recurso no disponible')
    return result
  }
  async function loadPlayer() {
    async function bundle<T extends { file: string }>(items: T[], folder: string) {
      const assets = await Promise.all(
        items.map(async (item) => {
          try {
            const response = await local(file(folder + '/' + item.file))
            const blob = await response.blob()
            return blob.size ? [{ ...item, blob }] : []
          } catch {
            return []
          }
        }),
      )
      return assets.flat()
    }
    const [source, demo, tracks, styles] = await Promise.all([
      ((window as any).__webamp as string | undefined) ??
        local('./vendor/webamp.min.js').then((r) => r.text()),
      local(file('music/sierras.mp3'))
        .then((r) => r.blob())
        .catch(() => null),
      bundle(radioTracks, 'music'),
      bundle(radioSkins, 'skins'),
    ])
    if (closed || controller.signal.aborted) return
    const end = '</scr' + 'ipt>'
    const code = source.replace(/<\/script/gi, '<\\/script')
    frame.onload = () => {
      if (closed || controller.signal.aborted || !frame.contentWindow) return
      frame.onload = null
      frame.contentWindow.postMessage({ action: 'init', demo, tracks, styles, skin: saved, volume }, '*', [
        channel.port2,
      ])
      initialized = true
    }
    frame.srcdoc = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src blob: data:; media-src blob: data:; connect-src blob: data:; font-src data:; base-uri 'none'; form-action 'none'">
      <style>
        html,body{margin:0;height:100%;background:transparent;overflow:hidden;font:11px Tahoma,Arial,sans-serif}
        #anchor{position:absolute;top:50%;left:calc(100% - 168px)}
        @media(max-width:719px){#anchor{left:50%}}
        body #webamp-context-menu .context-menu li{font:11px Tahoma,Arial,sans-serif}
        body #webamp-context-menu button[data-calamaro]{display:block;width:calc(100% + 36px);margin:-1px -18px -3px;border:0;padding:1px 18px 3px;text-align:left;color:inherit;background:none;font:inherit}
        body #webamp-context-menu .context-menu li.parent.expanded > ul{display:block}
        body #webamp-context-menu ul:not(:has(ul)){max-height:96vh;overflow-y:auto}
        @media(pointer:coarse) and (min-height:490px){
          body #webamp-context-menu .context-menu li:not(.hr){padding-block:6px}
        }
        dialog{box-sizing:border-box;width:min(94%,405px);max-width:95%;max-height:95%;padding:0;border:2px outset #eee;background:#ece9d8;color:#111;box-shadow:3px 4px 12px #0006}
        dialog::backdrop{background:#0002}
        dialog header{font:bold 12px Tahoma,Arial,sans-serif;padding:5px 7px;color:white;background:linear-gradient(90deg,#091d74,#9abbdf)}
        dialog button{font:inherit;background:#ece9d8;margin:6px auto 9px;display:block;min-width:80px;height:24px;border:2px outset #fff}
        dialog button:active{border-style:inset}
        dialog button:focus-visible{outline:1px dotted #111;outline-offset:-4px}
        #error{padding:6px 15px}
        #sources{margin:7px;overflow:auto;max-height:calc(92vh - 78px);background:white;border:1px inset #ccc;overflow-wrap:anywhere;line-height:1.4;user-select:text}
        #sources article{padding:7px 6px;border-bottom:1px solid #d6dfed}
        #sources b{color:#0a4286}
        #sources p{margin:2px 0}
      </style></head><body>
      <div id="anchor"></div>
      <input type="file" id="tracks" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" multiple hidden>
      <input type="file" id="own-skin" accept=".wsz" hidden>
      <dialog id="credits-modal" aria-labelledby="credits-title">
        <header id="credits-title">Webamp · Créditos de música y skins</header>
        <div id="sources" tabindex="0"></div>
        <button id="dismiss" autofocus>Cerrar</button>
      </dialog>
      <dialog id="warning" aria-label="Winamp"><header>Winamp</header><p id="error"></p><button id="accept" autofocus>Aceptar</button></dialog>
      <script type="text/javascript">${code}
      ${end}<script type="text/javascript">(${bootstrapWebamp.toString()})();${end}
      </body></html>`
    pane.append(frame)
  }
  loadPlayer().catch(() => {
    clearTimeout(timeout)
    if (!controller.signal.aborted) fail('No se pudo cargar Winamp. Verificá los archivos del reproductor.')
  })
  return () => {
    closed = true
    clearTimeout(timeout)
    controller.abort()
    frame.onload = null
    hideLibrary()
    channel.port1.close()
    channel.port2.close()
    pane.replaceChildren()
    pane.classList.remove('wa-host')
  }
}
