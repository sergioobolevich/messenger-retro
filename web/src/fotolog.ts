import { renderMercado, bindMercado, mercadoAddress, mercadoTitle, mercadoRoute } from './mercado.js'
import { launchers } from './links.js'
import { flogs, flKey, flArchive, flDay, flParse, flSearch } from './catalog.js'
import type { Entry } from './catalog.js'
import { credits } from './credits.js'

type DesktopBridge = {
  esc: (value: unknown) => string
  file: (path: string) => string
  title: (name: string) => void
  launch: (id: string) => void
  chat: (account: string) => void
  close: () => void
  expand: () => void
  fast: () => boolean
  traffic: (ms: number) => void
}
type Visit = { path: string; y: number; query?: string; scope?: string }

// El navegador de XP solo resuelve rutas del catálogo local.
export function mountFotolog(win: HTMLElement, bridge: DesktopBridge) {
  const { esc, file } = bridge
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => win.querySelector<T>(selector)!
  const ipic = (icon: string) => `<img draggable="false" alt="" src="${file('ie/' + icon + '.png')}">`
  const cmd = (action: string, label: string, name = '', className = '') =>
    `<button type="button" data-fl="${esc(action)}" class="${className}" ${name ? 'aria-label="' + esc(name) + '" title="' + esc(name) + '"' : ''}>${label}</button>`
  const link = (path: string, label: string, name = '', cl = '') =>
    `<a href="#fotolog/${esc(path)}" data-fl="to:${esc(path)}" class="${cl}" ${name ? 'aria-label="' + esc(name) + '" title="' + esc(name) + '"' : ''}>${label}</a>`
  const section = (s: string) => `<div class="fl-rule">${s}</div>`
  const photo = (p: Entry, cl = '') => {
    const n = p.photo
    if (typeof n === 'number')
      return `<span class="fl-photo fl-person ${n >= 9 ? 'fl-arg' : ''} ${cl}" role="img" aria-label="${esc(p.title)}" style="--px:${0.25 + (n % 3) * 49.75}%;--py:${0.25 + Math.floor((n % 9) / 3) * 49.75}%;--ratio:1.33333"></span>`
    const c = credits[(n + '.jpg') as keyof typeof credits]
    return `<span class="fl-photo ${cl}" role="img" aria-label="${esc(c.description)}" style="--src:var(--photo-${n});--ratio:${c.width / c.height}"></span>`
  }
  const tool = (id: string, p: string, label: string, show = false) =>
    cmd(id, ipic(p) + (show ? '<span>' + label + '</span>' : ''), label, 'ie-tool')
  const topMenu = ['Archivo', 'Edición', 'Ver', 'Favoritos', 'Herramientas', 'Ayuda']
  const root = get('.client')
  for (const key of Object.keys(credits))
    root.style.setProperty('--photo-' + key.replace('.jpg', ''), 'url("' + file('fotos/' + key) + '")')
  root.innerHTML = `<div class="ie-menu">${topMenu.map((s, i) => cmd('menu:' + i, s)).join('')}${ipic('windows')}</div>
 <div class="ie-tools">${tool('back', 'back', 'Atrás', true) + cmd('past', '▾', 'Páginas anteriores', 'ie-arrow') + tool('forward', 'forward', 'Adelante') + cmd('future', '▾', 'Páginas siguientes', 'ie-arrow')}
 <i></i>${tool('stop', 'stop', 'Detener') + tool('refresh', 'refresh', 'Actualizar') + tool('to:portal', 'home', 'Página de inicio')}<i></i>
 ${tool('search', 'search', 'Búsqueda', true) + tool('favorites', 'favorites', 'Favoritos', true) + tool('history', 'history', 'Historial')}<i></i>
 ${tool('share', 'mail', 'Enlace permanente') + tool('print', 'print', 'Imprimir') + tool('msn', 'msn', 'Abrir Messenger').replace(file('ie/msn.png'), file('extra/2028.png'))}</div>
 <form class="ie-location"><label for="fl-addr">Dirección</label><div>${ipic('ie-paper')}<input id="fl-addr" autocomplete="off" spellcheck="false" aria-label="Dirección" inputmode="url">${cmd('history', ipic('dropdown'), 'Ver historial')}</div>
 <button aria-label="Ir a dirección">${ipic('go')} Ir</button>${cmd('favorites', 'Vínculos ' + ipic('links'), 'Ver vínculos')}</form>
 <div class="ie-body"><aside class="ie-pane" hidden></aside><section class="fl-view" aria-label="Fotolog" tabindex="0"></section></div>
 <div class="ie-status">${ipic('ie-small')}<span role="status">Listo</span><i class="ie-meter" aria-hidden="true"></i>${ipic('earth')} Internet</div>`
  const page = get('.fl-view'),
    address = get<HTMLInputElement>('#fl-addr'),
    panel = get('.ie-pane'),
    status = get('.ie-status span'),
    meter = get('.ie-meter')
  let visits: Visit[] = [],
    at = -1,
    route = '',
    active = 0,
    pos = 0,
    panelType = '',
    timer = 0,
    doneTimer = 0,
    firstPage = true
  const profileIndex = (path: string) => flogs.findIndex((f) => f.nick === path.split('/')[0])
  const isMercado = (path:string) => path === 'ml' || path.startsWith('ml/')
  const parsePage = (value:string) => mercadoRoute(value) || flParse(value)
  function labelOf(path: string) {
    if (isMercado(path)) return mercadoTitle(path)
    const n = profileIndex(path)
    return n >= 0
      ? flogs[n].nick + (path.endsWith('/archivo') ? ' – Archivo' : '')
      : path.startsWith('buscar/')
        ? 'Búsqueda'
        : (
            {
              portal: 'Inicio',
              google: 'Google',
              inicio: 'Fotolog',
              miembros: 'Miembros',
              fotos: 'Todas las fotos',
              ayuda: 'Ayuda',
              creditos: 'Créditos',
            } as Record<string, string>
          )[path] || 'Fotolog'
  }
  function addr(path: string) {
    if (isMercado(path)) return mercadoAddress(path)
    if (path === 'portal') return 'about:home'
    if (path === 'google') return 'http://www.google.com.ar/'
    return 'http://www.fotolog.com/' + (path === 'inicio' ? '' : path + '/')
  }
  // La ruta se cambia en el acto. Solo se simula la entrega de la página y de
  // sus imágenes para que Atrás, Detener y los enlaces siempre respondan.
  function finishTransfer() {
    clearTimeout(timer)
    clearTimeout(doneTimer)
    root.removeAttribute('data-ie-transfer')
    page.removeAttribute('aria-busy')
    meter.replaceChildren()
    status.textContent = 'Listo'
  }
  function startTransfer(history: boolean) {
    const fast = bridge.fast()
    const pictures = !!page.querySelector('.fl-photo,.ml-doc img')
    // Volver por el historial simula recuperar una página en caché.
    const ms = fast ? 110 : history ? 480 : !pictures ? 970 : firstPage ? 2150 : pos >= 0 ? 1620 : 1900
    firstPage = false
    root.style.setProperty('--ie-duration', ms + 'ms')
    root.setAttribute('data-ie-transfer', fast ? 'fast' : 'normal')
    page.setAttribute('aria-busy', 'true')
    // Un elemento nuevo reinicia la barra incluso si el usuario avanza dos
    // veces antes de que el navegador pinte el siguiente cuadro.
    meter.replaceChildren(document.createElement('b'))
    status.textContent = 'Abriendo página ' + addr(route) + '…'
    if ((pictures || route === 'google') && !fast) {
      timer = window.setTimeout(
        () => {
          if (win.isConnected)
            status.textContent = pictures
              ? (isMercado(route) ? 'Descargando imágenes de www.mercadolibre.com.ar…' : 'Descargando imágenes de www.fotolog.com…')
              : 'Descargando imagen de www.google.com.ar…'
        },
        Math.round(ms * 0.2),
      )
    }
    doneTimer = window.setTimeout(finishTransfer, ms)
    bridge.traffic(ms)
  }
  function announce(s: string) {
    finishTransfer()
    status.textContent = s
    timer = window.setTimeout(() => {
      status.textContent = 'Listo'
    }, 3500)
  }
  function clean() {
    get('.ie-pop')?.remove()
  }
  function members() {
    return flogs
      .map((f, i) =>
        link(
          flKey(i),
          photo(f.entries[0]) + '<b>' + esc(f.nick) + '</b><span>' + esc(f.city) + ', Argentina</span>',
          'Ver Fotolog de ' + f.nick,
          'fl-tile',
        ),
      )
      .join('')
  }
  function head() {
    return `<header class="fl-head">
    <div class="fl-line">${link('inicio', '<span class="fl-logo"></span>', 'Fotolog · Inicio')}
    <form class="fl-form"><input type="search" name="term" maxlength="60" aria-label="Buscar en Fotolog" placeholder="Buscar" required><button type="submit">Ir</button></form>
    <div>${link('miembros', 'Miembros')} | ${link('ayuda', 'Ayuda')}<br><small>Español</small></div></div>
    <div class="fl-links"><span>${link('inicio', 'Inicio')} &nbsp; | &nbsp; ${link('fotos', 'Últimas fotos')} &nbsp; | &nbsp; ${cmd('explore', 'Da una vuelta')}</span>
    <span>${active >= 0 ? link(flArchive(active), 'Archivo') + ' &nbsp; | &nbsp; ' + cmd('friends', 'Amigos/Favoritos') + ' &nbsp; | &nbsp; ' : ''}${link('creditos', 'Créditos')}</span></div>
   </header>`
  }
  function pager() {
    const f = flogs[active]
    return `<div class="fl-pager">${pos < f.entries.length - 1 ? link(flKey(active, pos + 1), '« Anterior', 'Foto anterior') : '<span>« Anterior</span>'} &nbsp;|&nbsp; ${pos > 0 ? link(flKey(active, pos - 1), 'Siguiente »', 'Foto siguiente') : '<span>Siguiente »</span>'}</div>`
  }
  function sideFriends() {
    return `<aside class="fl-friends">${section('Amigos/Favoritos')}${flogs[active].friends
      .map((i) => {
        const f = flogs[i],
          p = f.entries[0]
        return `<div>${link(flKey(i), photo(p) + '<small>' + flDay(p.day) + '</small><strong>' + esc(f.nick) + '</strong>', 'Ir al Fotolog de ' + f.nick)}<br>${link('buscar/' + encodeURIComponent(f.city), esc(f.city))}, Argentina</div>`
      })
      .join('')}</aside>`
  }
  function leftColumn() {
    const f = flogs[active]
    return `<aside class="fl-left">${section(link(flKey(active), esc(f.nick)))}
    <div class="fl-identity">${link(flKey(active), photo(f.entries[active === 0 ? 2 : 0], 'fl-avatar'), f.nick)}
    <div>${link('buscar/' + encodeURIComponent(f.city), esc(f.city))},<br>Argentina</div></div>
    <p>${esc(f.bio)}</p><div class="fl-msn">${cmd('msn', '<img src="' + file('extra/2028.png') + '" alt=""> MSN Messenger', 'Conversar con ' + f.nick + ' en MSN Messenger')}</div>
    ${section('Fotos recientes')}<div class="fl-recent">${f.entries.map((p, i) => (i === pos ? '' : link(flKey(active, i), photo(p) + '<small>' + flDay(p.day) + '</small>', p.title + ' · ' + flDay(p.day)))).join('')}</div>
    ${link(flArchive(active), 'Ver archivo (' + f.entries.length + ')', '', 'fl-archive')}</aside>`
  }
  function guestbook(p: Entry) {
    return `<section class="fl-guest">${section('Libro de visitas (' + p.comments.length + ')')}
   ${p.comments
     .map(([n, comment], k) => {
       const f = flogs[n]
       return `<article>${link(flKey(n), photo(f.entries[0], 'fl-avatar'), f.nick)}<div><b>${link(flKey(n), esc(f.nick))}</b> <small>en ${flDay(p.day)} · ${(p.day === '2009-03-28' ? 20 : 17) + k}:${13 + 9 * k}</small><p>${esc(comment)}</p></div></article>`
     })
     .join('')}<p class="fl-readonly">Libro de visitas en modo lectura.</p></section>`
  }
  function entryView() {
    const f = flogs[active],
      p = f.entries[pos]
    const banner =
      active === 0
        ? `<div class="fl-banner"><i></i><div><span>★</span> <b>●°·. мαяυ .·°●</b> <span>★</span><small>·.♥.· &nbsp; amigas x siempre &nbsp; ·.♥.·</small></div><i></i></div>`
        : `<h1>${esc(f.title)}</h1>`
    return `<div class="fl-sheet">${banner}
    <div class="fl-columns">
     ${leftColumn()}
     <section class="fl-center">
      ${pager()}
      ${cmd('enlarge', photo(p, 'fl-big'), 'Ampliar foto', 'fl-show')}
      <div class="fl-actions">${cmd('share', 'Enlace permanente')} &nbsp; | &nbsp; ${cmd('comments', 'Libro de visitas (' + p.comments.length + ')')} &nbsp; | &nbsp; ${link(flArchive(active), 'Archivo')}</div>
      <article class="fl-copy"><h2>${esc(p.title)} <small>${flDay(p.day)}</small></h2><p>${esc(p.text)}</p></article>
      ${guestbook(p)}
     </section>
     ${sideFriends()}
    </div></div>`
  }
  function tiles(matches: ReturnType<typeof flSearch>) {
    return `<div class="fl-grid">${matches.map(({ f, i, j, post: p }) => link(flKey(i, j), photo(p) + '<strong>' + esc(p.title) + '</strong><small>' + esc(f.nick) + ' · ' + flDay(p.day) + '</small>', p.title, 'fl-tile')).join('')}</div>`
  }
  function googleHome() {
    const links = (pairs: string[][], sep = ' ') =>
      pairs.map(([label, url]) => external(url, label)).join(sep)
    const services = links([
      ['Imágenes', 'https://images.google.com/?hl=es'],
      ['Videos', 'https://www.google.com/videohp?hl=es'],
      ['Noticias', 'https://news.google.com/?hl=es-419&gl=AR&ceid=AR:es-419'],
      ['Libros', 'https://books.google.com/?hl=es'],
      ['Traductor', 'https://translate.google.com/?hl=es'],
      ['Gmail', 'https://mail.google.com/'],
    ])
    const more = links([
      ['Maps', 'https://maps.google.com/?hl=es'],
      ['YouTube', 'https://www.youtube.com/'],
      ['Calendar', 'https://calendar.google.com/'],
      ['Docs', 'https://docs.google.com/'],
      ['Grupos', 'https://groups.google.com/'],
      ['Académico', 'https://scholar.google.com/?hl=es'],
      ['Aún más »', 'https://about.google/products/'],
    ])
    const account = links(
      [
        ['iGoogle', 'https://www.google.com/ig?hl=es'],
        ['Configuración de búsqueda', 'https://www.google.com/preferences?hl=es'],
        ['Acceder', 'https://accounts.google.com/?hl=es'],
      ],
      ' | ',
    )
    const tools = links(
      [
        ['Búsqueda avanzada', 'https://www.google.com/advanced_search?hl=es'],
        ['Herramientas del idioma', 'https://translate.google.com/?hl=es'],
      ],
      '<br>',
    )
    const footer = links(
      [
        ['Programas de publicidad', 'https://ads.google.com/intl/es_ar/home/'],
        ['Soluciones Empresariales', 'https://workspace.google.com/intl/es-419/'],
        ['Todo acerca de Google', 'https://about.google/intl/es-419/'],
        ['Google.com in English', 'https://www.google.com/?hl=en'],
      ],
      ' - ',
    )
    return `<div class="g09">
      <div class="g09-bar">
        <div><b>La Web</b> ${services} <details><summary>más</summary><div>${more}</div></details></div>
        <div>${account}</div>
      </div>
      <div class="g09-logo"><img src="${file('google/logo.gif')}" width="276" height="110" alt="Google"><span>Argentina</span></div>
      <form class="g09-form" action="https://www.google.com/search" method="get" target="_blank" rel="noopener noreferrer">
        <input type="hidden" name="hl" value="es"><input type="hidden" name="gl" value="ar">
        <div class="g09-row"><input type="text" name="q" aria-label="Buscar en Google" aria-describedby="g09-note" required maxlength="2048" autocomplete="off">
          <div class="g09-tools">${tools}</div>
        </div>
        <div class="g09-actions">
          <button type="submit" class="xp" name="btnG" value="Buscar con Google">Buscar con Google</button>
          <button type="submit" class="xp" name="btnI" value="Voy a tener suerte">Voy a tener suerte</button>
        </div>
        <div class="g09-scope" role="group" aria-label="Buscar">
          Buscar:
          <label><input type="radio" name="scope" value="web" checked> la Web</label>
          <label><input type="radio" name="scope" value="es"> páginas en español</label>
          <label><input type="radio" name="scope" value="ar"> páginas de Argentina</label>
        </div>
        <span id="g09-note">Los resultados actuales de Google se abren en otra pestaña.</span>
      </form>
      <div class="g09-footer">${footer}<p>©2009 - ${external('https://policies.google.com/privacy?hl=es', 'Privacidad')}</p></div>
    </div>`
  }
  function setupGoogle(current: Visit) {
    const form = get<HTMLFormElement>('.g09-form')
    const query = get<HTMLInputElement>('.g09-form [name=q]')
    query.value = current.query || ''
    if (current.scope) (form.elements.namedItem('scope') as RadioNodeList).value = current.scope
    // Preservar el formulario al volver con Atrás, solo durante esta visita.
    query.oninput = () => {
      current.query = query.value
    }
    form.onchange = () => {
      current.scope = (form.elements.namedItem('scope') as RadioNodeList).value
    }
    form.onformdata = ({ formData }) => {
      const scope = formData.get('scope')
      formData.delete('scope')
      if (scope === 'es') formData.set('lr', 'lang_es')
      if (scope === 'ar') formData.set('cr', 'countryAR')
    }
    if (matchMedia('(pointer: fine)').matches) query.focus({ preventScroll: true })
  }
  function portal() {
    const sites = Object.entries(launchers)
      .map(([id, info]) =>
        cmd(
          'launch:' + id,
          `<img data-game-icon="${id}" src="${file('apps/' + id + '.svg')}" alt=""><b>${esc(info.title)}</b><small>${['duke', 'cs', 'gta', 'aoe', 'redalert','ut'].includes(id) ? 'Jugar' : id === 'commandos' ? 'Edición para PC' : 'Ver opciones'}</small>`,
        ),
      )
      .join('')
    return `<div class="ie-portal"><header>${ipic('ie')}<h1>Internet Explorer</h1><small>Página de inicio</small></header><div class="portal-row">${link('google', 'Google')} | ${link('ml', 'MercadoLibre Argentina')} | ${link('inicio', 'Inicio de Fotolog')} | ${link('miembros', 'Miembros')} | ${link('fotos', 'Álbum de fotos')} | ${link('ayuda', 'Ayuda')}</div>
   <h2>Fotolog · Argentina</h2><div class="fl-grid">${members()}</div>
   <h2>Juegos de PC</h2><div class="portal-sites">${sites}</div>
   <h2>Buscar en Internet</h2><form class="portal-search" action="https://www.google.com/search" method="get" target="_blank" rel="noopener noreferrer"><input autocomplete="off" name="q" required aria-label="Buscar en Internet"> <button class="xp">Buscar con Google</button></form>
   <p>Fotolog, MercadoLibre y ${link('google', 'Google Argentina')} se abren en esta ventana. Las páginas externas y los resultados de Google se abren en otra pestaña.</p></div>`
  }
  function indexView() {
    if (route === 'ayuda')
      return `<div class="fl-info"><h1>Ayuda de Fotolog</h1><h2>¿Cómo veo otras fotos?</h2><p>Elegí una miniatura de Fotos recientes o usá Anterior y Siguiente. Hacé clic en la foto central para ampliarla. También podés usar las flechas del teclado.</p><h2>¿Cómo encuentro a mis amigos?</h2><p>Entrá en ${link('miembros', 'Miembros')} o tocá una foto de Amigos/Favoritos. Cada firma del libro de visitas lleva al Fotolog de quien la escribió. Usá el buscador para encontrar un usuario, un lugar o una foto.</p><h2>¿Puedo publicar o firmar?</h2><p>Esta recreación de 2008 y 2009 se puede recorrer en modo lectura. Las personas y las publicaciones son ficticias. En MSN Messenger podés probar conversaciones simuladas.</p>${link('creditos', 'Créditos de las fotos')}</div>`
    if (route === 'creditos')
      return `<div class="fl-info"><h1>Créditos de Fotolog</h1><p>Recreación independiente. Los nombres, las historias, las firmas y las fechas de publicación son ficticios. Dieciocho escenas cotidianas se recrearon con IA para esta demo. Las fotos documentales de Argentina provienen de Wikimedia Commons y se optimizaron en JPEG. Cada una conserva su encuadre original en la vista individual.</p><p>${external('https://commons.wikimedia.org/wiki/File:Fotolog-logo.png', 'Logo de Fotolog')} · Las marcas pertenecen a sus titulares.</p><ol>${Object.values(
        credits,
      )
        .map(
          (c) =>
            `<li>${external(c.source, c.title)} · ${esc(c.author)} (${c.year}) · ${external(c.licenseUrl, c.license)}</li>`,
        )
        .join('')}</ol></div>`
    if (route === 'inicio' || route === 'miembros')
      return `<div class="fl-directory"><h1>${route === 'inicio' ? '¿Cómo ves tu mundo hoy?' : 'Miembros de Argentina'}</h1>
    <div class="fl-grid">${members()}</div>
    ${route === 'inicio' ? '<h2>Últimas fotos</h2>' + tiles(flSearch('').slice(0, 6)) + link('fotos', 'Ver todas las fotos »') : ''}</div>`
    const term = route.startsWith('buscar/') ? decodeURIComponent(route.slice(7)) : ''
    const results = flSearch(term).filter((item) => active < 0 || item.i === active)
    return `<div class="fl-directory"><h1>${active >= 0 ? 'Archivo de ' + esc(flogs[active].nick) : term ? 'Resultados para «' + esc(term) + '»' : 'Últimas fotos'}</h1>
     <p>${results.length ? results.length + ' ' + (results.length === 1 ? 'foto' : 'fotos') : 'No encontramos fotos. Probá con otro nombre o ciudad.'} &nbsp; · &nbsp; ${active >= 0 ? link(flKey(active), 'Volver al Fotolog') : link('miembros', 'Ver miembros')}</p>${tiles(results)}</div>`
  }
  function external(url: string, name: string) {
    return `<a rel="noopener noreferrer" target="_blank" href="${esc(url)}">${esc(name)}</a>`
  }
  function paint(history = false) {
    if (at < 0) return
    finishTransfer()
    clean()
    const current = visits[at]
    route = current.path
    active = profileIndex(route)
    const f = flogs[active]
    pos = f ? f.entries.findIndex((p) => p.day === route.split('/')[1]) : -1
    const article = active >= 0 && pos >= 0
    bridge.title(
      labelOf(route) +
        (isMercado(route) || ['inicio', 'portal', 'google'].includes(route) ? '' : ' - Fotolog') +
        ' - Microsoft Internet Explorer',
    )
    page.style.setProperty('--bg', f?.bg || '#fff')
    page.style.setProperty('--ink', f?.ink || '#181818')
    page.style.setProperty('--link', f?.color || '#12539b')
    page.classList.toggle('fl-light', !f || [2, 4, 5].includes(active))
    page.setAttribute(
      'aria-label',
      isMercado(route) ? 'MercadoLibre Argentina' : route === 'google' ? 'Google Argentina' : route === 'portal' ? 'Página de inicio' : 'Fotolog',
    )
    page.innerHTML = isMercado(route) ? '<div class="ml-doc">'+renderMercado(route,file)+'</div>' :
      route === 'google'
        ? googleHome()
        : route === 'portal'
          ? portal()
          : `<div class="fl-wrap">${head()}${article ? entryView() : indexView()}<footer class="fl-footer">${link('inicio', 'Fotolog')} &nbsp; | &nbsp; ${link('miembros', 'Miembros')} &nbsp; | &nbsp; ${link('creditos', 'Créditos')} &nbsp; | &nbsp; ${link('ayuda', 'Ayuda')}<br>Fotolog 2009 · Demo de solo lectura</footer></div>`
    address.value = addr(route)
    for (const key of ['past', 'back', 'future', 'forward'])
      get<HTMLButtonElement>('[data-fl="' + key + '"]').disabled = ['past', 'back'].includes(key)
        ? at <= 0
        : at >= visits.length - 1
    if (route.startsWith('buscar/'))
      get<HTMLInputElement>('.fl-form input').value = decodeURIComponent(route.slice(7))
    if (route === 'google') setupGoogle(current)
    if (isMercado(route)) bindMercado(get('.ml-doc'),route,navigate)
    page.scrollTop = current.y
    page.scrollLeft = 0
    if (panelType) showPanel(panelType)
    startTransfer(history)
  }
  function navigate(raw: string) {
    const path = parsePage(raw)
    if (!path) {
      announce('No se encontró la dirección. Probá con www.mercadolibre.com.ar, www.google.com.ar o www.fotolog.com.')
      address.focus()
      address.select()
      return
    }
    if (at >= 0) visits[at].y = page.scrollTop
    if (path !== route) {
      visits.splice(++at)
      visits.push({ path, y: 0 })
      if (visits.length > 80) {
        visits.shift()
        at--
      }
    } else visits[at].y = 0
    paint()
  }
  function goTo(n: number) {
    if (!visits[n]) return
    visits[at].y = page.scrollTop
    at = n
    paint(true)
  }

  function showPanel(key: string) {
    panelType = key
    panel.hidden = !key
    if (!key) {
      panel.innerHTML = ''
      return
    }
    panel.innerHTML =
      `<div><b>${key === 'favorites' ? 'Favoritos' : 'Historial'}</b>${cmd('hide', '×', 'Cerrar panel')}</div>` +
      (key === 'favorites'
        ? link('google', ipic('ie-paper') + 'Google Argentina') +
          link('ml', ipic('ie-paper') + 'MercadoLibre Argentina') +
          link('inicio', ipic('ie-paper') + 'Fotolog') +
          flogs.map((f, i) => link(flKey(i), ipic('ie-paper') + esc(f.nick))).join('')
        : visits
            .map((v, i) =>
              cmd(
                'visit:' + i,
                ipic('ie-paper') + esc(labelOf(v.path)),
                addr(v.path),
                at === i ? 'here' : '',
              ),
            )
            .reverse()
            .join(''))
  }
  function drop(options: string[][], anchor: HTMLElement) {
    clean()
    const box = document.createElement('div')
    box.className = 'ie-pop'
    box.innerHTML = options.map(([act, txt]) => cmd(act, esc(txt))).join('')
    root.append(box)
    const r = anchor.getBoundingClientRect(),
      bounds = root.getBoundingClientRect()
    box.style.left = Math.max(0, Math.min(r.left - bounds.left, bounds.width - box.offsetWidth)) + 'px'
    box.style.top = r.bottom - bounds.top + 'px'
  }
  function viewer() {
    finishTransfer()
    const view = document.createElement('dialog')
    view.className = 'fl-zoom'
    view.setAttribute('aria-label', 'Visor de fotos')
    root.append(view)
    const paintView = () => {
      const f = flogs[active],
        p = f.entries[pos]
      const source =
        typeof p.photo === 'number' ? null : credits[(p.photo + '.jpg') as keyof typeof credits]
      const label = source
        ? 'Foto de archivo · ' + source.year + ' · ' + source.author
        : 'Escena recreada con IA'
      view.innerHTML = `<div><b>${esc(f.nick)} · ${flDay(p.day)}</b>${cmd('unzoom', '×', 'Cerrar foto')}</div>
      ${photo(p, 'fl-expanded')}
      <small class="fl-credit">${esc(label)}</small>
      <div>${cmd('older', '« Anterior', 'Anterior en el visor')}<span>${esc(p.title)}</span>${cmd('newer', 'Siguiente »', 'Siguiente en el visor')}</div>`
      view.querySelector<HTMLButtonElement>('[data-fl=older]')!.disabled = pos === f.entries.length - 1
      view.querySelector<HTMLButtonElement>('[data-fl=newer]')!.disabled = pos === 0
    }
    const step = (move: number) => {
      if (pos >= 0 && flogs[active]?.entries[pos + move]) {
        navigate(flKey(active, pos + move))
        paintView()
      }
    }
    view.addEventListener('click', (e) => {
      e.stopPropagation()
      const target = (e.target as HTMLElement).closest<HTMLElement>('[data-fl]')?.dataset.fl
      if (target === 'older') step(1)
      else if (target === 'newer') step(-1)
      else if (target === 'unzoom' || e.target === view) view.close()
    })
    view.onkeydown = (e) => {
      e.stopPropagation()
      if (e.key === 'ArrowRight') step(-1)
      if (e.key === 'ArrowLeft') step(1)
    }
    view.onclose = () => {
      view.remove()
      get('.fl-show')?.focus({ preventScroll: true })
    }
    paintView()
    view.showModal()
  }
  function permalink() {
    const url = location.href.split('#')[0].split('?')[0] + (isMercado(route) ? '#mercadolibre/' + route.slice(3) : '#fotolog/' + route)
    const copy = document.createElement('dialog')
    copy.className = 'fl-copyurl'
    copy.innerHTML = `<b>Enlace permanente</b><p>${location.protocol === 'file:' ? 'Este enlace funciona en esta copia local.' : 'Las personas con acceso al escritorio pueden abrir este enlace.'}</p><input aria-label="Enlace" readonly value="${esc(url)}"><div>${cmd('copy', 'Copiar enlace', '', 'xp primary')} ${cmd('finish', 'Cerrar', '', 'xp')}</div>`
    root.append(copy)
    const input = copy.querySelector('input')!
    copy.onclick = async (e) => {
      e.stopPropagation()
      if ((e.target as HTMLElement).dataset.fl === 'finish') {
        copy.close()
        return
      }
      input.focus()
      input.select()
      if ((e.target as HTMLElement).dataset.fl !== 'copy') return
      const msg = copy.querySelector('p')!
      try {
        await navigator.clipboard.writeText(url)
        msg.textContent = 'Enlace copiado.'
      } catch {
        msg.textContent = 'Copiá el enlace seleccionado con Ctrl+C o ⌘C.'
      }
    }
    copy.onclose = () => copy.remove()
    copy.showModal()
    input.select()
  }
  const ieMenus = [
    [
      ['to:portal', 'Página principal'],
      ['share', 'Enlace permanente…'],
      ['print', 'Imprimir…'],
      ['close', 'Cerrar'],
    ],
    [
      ['select', 'Seleccionar todo'],
      ['search', 'Buscar en Google…'],
      ['find-photo', 'Buscar en Fotolog…'],
    ],
    [
      ['back', 'Atrás'],
      ['forward', 'Adelante'],
      ['refresh', 'Actualizar'],
      ['expand', 'Maximizar o restaurar'],
    ],
    [
      ['favorites', 'Mostrar favoritos'],
      ['to:google', 'Google Argentina'],
      ['to:ml', 'MercadoLibre Argentina'],
      ['to:inicio', 'Fotolog'],
      ...flogs.map((f, i) => ['to:' + flKey(i), f.nick]),
    ],
    [
      ['history', 'Historial'],
      ['msn', 'MSN Messenger'],
      ['to:fotos', 'Álbum de fotos'],
    ],
    [
      ['to:ayuda', 'Ayuda de Fotolog'],
      ['to:creditos', 'Créditos de las fotos'],
    ],
  ]
  function resolve(action: string, source?: HTMLElement) {
    clean()
    const target = (selector: string) => get(selector)?.scrollIntoView({ block: 'start' })
    if (action.startsWith('launch:')) {
      bridge.launch(action.slice(7))
      return
    }
    if (action.startsWith('to:')) {
      navigate(action.slice(3))
      if (win.clientWidth < 640) showPanel('')
      return
    }
    if (action.startsWith('menu:') && source) {
      drop(ieMenus[Number(action.slice(5))], source)
      return
    }
    if (action.startsWith('visit:')) {
      goTo(+action.slice(6))
      if (win.clientWidth < 640) showPanel('')
      return
    }
    switch (action) {
      case 'back':
        goTo(at - 1)
        break
      case 'forward':
        goTo(at + 1)
        break
      case 'past':
      case 'future': {
        const list = visits.map((v, i) => [
          'visit:' + i,
          labelOf(v.path) + ' · ' + v.path.split('/').at(-1),
        ])
        if (source) drop(action === 'past' ? list.slice(0, at).reverse() : list.slice(at + 1), source)
        break
      }
      case 'stop':
        finishTransfer()
        break
      case 'refresh':
        visits[at].y = page.scrollTop
        paint()
        break
      case 'search':
      case 'find-photo': {
        if (win.clientWidth < 640) showPanel('')
        if (action === 'search' && route !== 'google') navigate('google')
        if (action === 'find-photo' && !get('.fl-form')) navigate('miembros')
        page.scrollTop = 0
        const field = get<HTMLInputElement>(action === 'search' ? '.g09-form [name=q]' : '.fl-form input')
        field.focus()
        field.select()
        break
      }
      case 'select': {
        const range = document.createRange()
        range.selectNodeContents(page)
        window.getSelection()?.removeAllRanges()
        window.getSelection()?.addRange(range)
        break
      }
      case 'history':
      case 'favorites':
        showPanel(panelType === action ? '' : action)
        break
      case 'hide':
        showPanel('')
        break
      case 'friends':
        if (pos < 0 && active >= 0) navigate(flKey(active))
        target('.fl-friends')
        break
      case 'comments':
        target('.fl-guest')
        break
      case 'msn':
        bridge.chat(source?.closest('.fl-msn') ? flogs[active].owner + '@example.test' : '')
        break
      case 'close':
        bridge.close()
        break
      case 'expand':
        bridge.expand()
        break
      case 'explore':
        navigate(flKey((active + 1 + Math.floor(Math.random() * (flogs.length - 1))) % flogs.length))
        break
      case 'share':
        permalink()
        break
      case 'print':
        finishTransfer()
        document.body.classList.add('fl-print')
        try {
          window.print()
        } finally {
          document.body.classList.remove('fl-print')
        }
        break
      case 'enlarge':
        viewer()
        break
    }
  }
  root.addEventListener('submit', (e) => {
    const form = e.target as HTMLFormElement
    if (form.closest('.ml-doc')) return
    if (form.matches('.portal-search,.g09-form')) {
      const query = form.querySelector<HTMLInputElement>('[name=q]')!
      query.value = query.value.trim()
      if (!query.value) {
        e.preventDefault()
        query.focus()
        return
      }
      const match = /^(?:www\.)?mercado\s*libre(?:\.com\.ar)?(?:\s+argentina)?(?:\s+(.+)|\/?)$/i.exec(query.value)
      if (match) {
        e.preventDefault()
        visits[at].query = query.value
        navigate(match[1] ? 'ml/b/'+encodeURIComponent(match[1]) : 'ml')
        return
      }
      announce('Los resultados de Google se abren en otra pestaña.')
      bridge.traffic(bridge.fast() ? 110 : 970)
      return
    }
    e.preventDefault()
    if (form.className === 'ie-location') {
      const str = address.value.trim()
      if (parsePage(str)) {
        if (win.clientWidth < 640) showPanel('')
        navigate(str)
        return
      }
      if (
        !/^https?:\/\/(?:www\.)?fotolog\.com(\/|$)/i.test(str) &&
        /^(?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+(?:[/?#]|$)/i.test(str)
      ) {
        try {
          const dest = new URL(/^https?:/i.test(str) ? str : 'https://' + str)
          if (['https:', 'http:'].includes(dest.protocol) && !dest.username && !dest.password) {
            window.open(dest.href, '_blank', 'noopener,noreferrer')
            announce('Sitio externo solicitado en otra pestaña')
            return
          }
        } catch {}
      }
      navigate(str)
    } else if (form.className === 'fl-form') {
      const s = String(new FormData(form).get('term')).trim()
      navigate(s ? 'buscar/' + encodeURIComponent(s) : 'miembros')
    }
  })
  root.addEventListener('click', (e) => {
    const src = (e.target as HTMLElement).closest<HTMLElement>('[data-fl]')
    if (!src) {
      clean()
      return
    }
    e.preventDefault()
    resolve(src.dataset.fl!, src)
  })
  address.onfocus = () => address.select()
  address.onkeydown = (e) => {
    if (e.key === 'Escape') address.value = addr(route)
  }
  const onKey = (e: KeyboardEvent) => {
    if (
      !win.classList.contains('active') ||
      document.querySelector('dialog[open],#popup') ||
      e.defaultPrevented
    )
      return
    if (e.key === 'Escape') {
      get<HTMLDetailsElement>('.g09 details[open]')?.removeAttribute('open')
      clean()
      finishTransfer()
    }
    if (e.altKey && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      goTo(at + (e.key === 'ArrowLeft' ? -1 : 1))
      return
    }
    if ((e.target as HTMLElement).matches('input,textarea,select')) return
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (pos >= 0 && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
      e.preventDefault()
      const j = pos + (e.key === 'ArrowLeft' ? 1 : -1)
      if (flogs[active].entries[j]) navigate(flKey(active, j))
    }
  }
  const outside = (e: Event) => {
    if (!(e.target as HTMLElement).closest('.ie-pop')) clean()
    if (!(e.target as HTMLElement).closest('.g09 details'))
      get<HTMLDetailsElement>('.g09 details[open]')?.removeAttribute('open')
  }
  document.addEventListener('keydown', onKey)
  document.addEventListener('pointerdown', outside)
  return {
    navigate,
    resolve,
    dispose() {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', outside)
      finishTransfer()
    },
    current: () => route,
  }
}
