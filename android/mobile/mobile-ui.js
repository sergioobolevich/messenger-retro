// En Android una sola actividad contiene la lista y las conversaciones.
// El protocolo y las operaciones de cada chat son los de la versión web.
import { xpChannel } from './xmpp.js'
import { getUiLocale, setUiLocale, uiText } from './i18n.js'

const $ = (selector, parent = document) => parent.querySelector(selector)
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)]
const channelFragment = /^#canal=([a-f0-9]{64})$/

// No abrir, ni consultar por la red, una URL pegada. La invitación ya
// contiene la clave derivada en el fragmento. Una contraseña arbitraria
// conserva espacios y mayúsculas, igual que en el escritorio web.
export async function readMobileChannel(raw, origin = location.origin) {
  const text = raw.trim()
  if (!text) throw Error('Escribí la contraseña o pegá el enlace de invitación.')
  if (/^(?:[a-z][a-z0-9+.-]*:\/\/|\/\/|#canal=)/i.test(text) || text.includes('#canal=')) {
    let url
    try { url = new URL(text) } catch {}
    const key = url && channelFragment.exec(url.hash)?.[1]
    if (!key || url.origin !== origin || url.username || url.password || url.search ||
        url.pathname !== '/' || /[\s\\]/.test(text)) {
      throw Error('El enlace no es válido. Pegá la invitación completa de Messenger Retro.')
    }
    return key
  }
  if (raw.length > 256) throw Error('La contraseña admite hasta 256 caracteres.')
  return xpChannel(raw)
}

function adaptSignIn(form, connect, enabled) {
  const nick = $('[name=nickname]', form)
  const submit = $('button[type=submit]', form)
  const email = $('[name=email]', form)
  const oldPassword = $('[name=password]', form)
  const state = $('label.as', form)
  const explanation = $('.explain', form)
  const title = $('h1', form)
  const legacySubmit = form.onsubmit

  // La cuenta invitada es fija. Su contraseña simulada no es una credencial.
  email.closest('label').remove()
  oldPassword.closest('label').remove()
  nick.enterKeyHint = 'go'
  nick.autocapitalize = 'off'
  nick.spellcheck = false
  nick.closest('label').classList.add('phone-nick')
  title.after(nick.closest('label'))
  nick.addEventListener('focus', () => nick.select(), { once: true })
  title.insertAdjacentHTML('afterend', `
    <div class="phone-access" role="radiogroup" aria-label="Tipo de sesión">
      <label><input type="radio" name="access" value="guest" checked>Visitante</label>
      <label><input type="radio" name="access" value="private">Sesión compartida</label>
    </div>`)
  title.insertAdjacentHTML('afterend', `<div class="phone-lang">
    <button type="button" class="phone-language-picker" aria-label="Cambiar idioma" title="Cambiar idioma">${getUiLocale().toUpperCase()} · ${getUiLocale()==='es'?'Español':'English'}</button></div>`)
  const languageButton = $('.phone-language-picker', form)
  languageButton.onclick = () => {
    setUiLocale(getUiLocale() === 'es' ? 'en' : 'es')
    languageButton.textContent = getUiLocale().toUpperCase() + ' · ' + (getUiLocale()==='es'?'Español':'English')
  }
  const guest = $('[value=guest]', form)
  const shared = $('[value=private]', form)
  state.insertAdjacentHTML('beforebegin', `
    <label class="phone-secret" hidden>Contraseña
      <input type="password" name="channel" autocomplete="off" autocapitalize="off"
             spellcheck="false" enterkeyhint="go" placeholder="Contraseña o enlace de invitación"
             aria-describedby="phone-pass-help phone-error" disabled>
      <small id="phone-pass-help">Usen la misma clave para encontrarse.</small>
    </label>`)
  const secret = $('.phone-secret', form)
  const pass = $('[name=channel]', form)
  submit.insertAdjacentHTML('beforebegin', '<div id="phone-error" role="alert"></div>')
  const error = $('#phone-error', form)
  let busy = false
  function switchMode() {
    secret.hidden = pass.disabled = !shared.checked
    error.textContent = pass.value = ''
    nick.enterKeyHint = shared.checked ? 'next' : 'go'
    explanation.textContent = shared.checked
      ? 'Solo verás a quienes usen esta clave.'
      : enabled ? 'Tu apodo será visible para los demás visitantes.' : 'Modo local · Contactos de prueba'
    if (shared.checked) pass.focus()
  }
  guest.onchange = shared.onchange = switchMode
  switchMode()
  pass.oninput = () => { error.textContent = '' }
  nick.onkeydown = event => {
    if (shared.checked && event.key === 'Enter' && !event.isComposing) {
      event.preventDefault()
      pass.focus()
    }
  }
  form.onsubmit = async event => {
    event.preventDefault()
    if (busy) return
    busy = true
    error.textContent = ''
    const privateMode = shared.checked
    submit.disabled = guest.disabled = shared.disabled = true
    pass.readOnly = true
    try {
      if (privateMode && !enabled) throw Error('La sesión compartida requiere una conexión segura.')
      const channel = privateMode ? await readMobileChannel(pass.value) : ''
      if (!form.isConnected || !nick.isConnected) return
      pass.value = ''
      pass.disabled = true
      document.activeElement?.blur()
      // Reutilizar el inicio original para conservar la presencia y su animación.
      // requestSubmit proporciona un evento cuyo currentTarget sigue siendo el form.
      await new Promise(resolve => setTimeout(resolve, 0))
      if (!form.isConnected || !nick.isConnected) return
      form.onsubmit = legacySubmit
      form.requestSubmit()
      connect(channel)
    } catch (problem) {
      if (!form.isConnected || !nick.isConnected) return
      busy = false
      error.textContent = problem instanceof Error && problem.name === 'Error'
        ? problem.message : 'No se pudo iniciar la sesión. Intentá de nuevo.'
      submit.disabled = guest.disabled = shared.disabled = pass.readOnly = false
      if (privateMode) { pass.disabled = false; pass.focus(); pass.select() }
    }
  }
}

// Barra de conversaciones. El foco cambia sin cerrar grupos, perder borradores
// ni marcar mensajes leídos si el usuario quedó revisando el historial.
function phoneTabs(desk, focusWin, action, taskRefresh) {
  const strip = document.createElement('footer')
  strip.id = 'phone-talks'
  strip.setAttribute('aria-label', 'Conversaciones abiertas')
  document.body.append(strip)
  let last = ''
  strip.hidden = true
  function refresh() {
    const { signed, unread = [] } = taskRefresh()
    const chats = $$('.win.chat', desk)
    const selected = $('.win.active[data-id]', desk)?.dataset.id
    const labels = chats.map(w => [w.dataset.id, w.getAttribute('aria-label')?.replace(/ - (?:Conversación|Conversation)$/, '') || 'Conversación'])
    const busy = new Set(unread)
    for (const k of unread) {
      if (!chats.some(chat => chat.dataset.id === k)) {
        const friend = $$('.friend', desk).find(el => el.dataset.val === k)
        labels.push([k, friend?.querySelector('span')?.textContent || 'Mensaje'])
      }
    }
    const next = JSON.stringify([signed, selected, labels, unread, getUiLocale()])
    if (next === last) return
    last = next
    document.body.classList.toggle('phone-signed', !!signed)
    const visible = !!signed && labels.length > 0
    strip.hidden = !visible
    document.body.classList.toggle('has-talks', visible)
    strip.replaceChildren()
    if (!visible) return
    const row = (key, label) => {
      const button = document.createElement('button')
      const icon = document.createElement('img')
      const name = document.createElement('span')
      const main = key === 'main'
      button.type = 'button'
      button.className = 'task' + (selected === key ? ' active' : '') + (busy.has(key) ? ' unread' : '')
      button.setAttribute('aria-pressed', String(selected === key))
      button.setAttribute('aria-label', (main ? uiText(label) : label) + (busy.has(key) ? ' · '+uiText('Mensaje sin leer') : ''))
      if(!main)button.setAttribute('data-i18n-ignore','')
      icon.alt = ''
      icon.src = './assets/extra/' + (main ? '2028' : '2003') + '.png'
      name.textContent = label
      if (!main) name.setAttribute('data-i18n-ignore', '')
      button.append(icon, name)
      if (busy.has(key)) {
        const notice = document.createElement('i')
        notice.className = 'phone-unread-dot'
        notice.setAttribute('aria-hidden', 'true')
        button.append(notice)
      }
      button.onclick = () => {
        if (main || chats.some(chat => chat.dataset.id === key)) focusWin(key)
        else action('open', 'main', key)
      }
      return button
    }
    const list = document.createElement('div')
    list.className = 'phone-chat-list'
    strip.append(row('main','Contactos'),list)
    for (const [key, name] of labels) list.append(row(key, name))
    const active = $('.active', list) || $('.unread', list)
    if (active) list.scrollLeft = active.offsetLeft - list.offsetLeft
  }
  document.addEventListener('msn-ui-language', refresh)
  return refresh
}

function phoneViewport(desk) {
  // Android puede redimensionar el WebView o solo la porción visible al abrir
  // el teclado. En ambos casos medimos el espacio útil sin detectar modelos.
  const viewport = window.visualViewport
  let raf = 0
  const resize = () => {
    if (raf) return
    raf = requestAnimationFrame(() => {
      raf = 0
      const height = Math.round(viewport && viewport.scale === 1 ? viewport.height : innerHeight)
      if (height < 1) return
      document.documentElement.style.setProperty('--phone-h', height + 'px')
      document.body.classList.toggle('phone-low', height < 515)
      document.body.classList.toggle('phone-tiny', height < 316)
      const control = document.activeElement
      if (control?.matches('input,textarea,select') && control.closest('form:not(.compose)')) {
        control.scrollIntoView({ block:'nearest', inline:'nearest' })
      }
    })
  }
  window.addEventListener('resize', resize, { passive:true })
  viewport?.addEventListener('resize', resize, { passive:true })
  resize()
  // Al achicarse la pantalla, seguir el final solo si ya se estaba allí.
  const follow = new WeakMap()
  const watch = new ResizeObserver(entries => {
    for (const { target: log } of entries) {
      if (!log.isConnected || !log.clientHeight) continue
      const previous = follow.get(log)
      if (previous !== false && !log.closest('[data-later=true]')) log.scrollTop = log.scrollHeight
    }
  })
  const logs = new Map()
  return () => {
    for (const [w,log] of logs) if (!w.isConnected) { watch.unobserve(log); logs.delete(w) }
    for (const chat of $$('.win.chat',desk)) {
      if (logs.has(chat)) continue
      const log = $('.log',chat)
      const area = $('textarea',chat)
      if (!log || !area) continue
      area.enterKeyHint = 'send'
      // Teclados móviles envían beforeinput en lugar de keydown al pulsar Enviar.
      // Mantener la acción original del chat (cifrado, borrador y envío) sin duplicarla.
      // El evento keydown del cliente original ya maneja teclados físicos.
      let shifted=false
      area.addEventListener('keydown', e => {shifted=e.key==='Enter' && e.shiftKey},true)
      area.addEventListener('keyup', () => {shifted=false},true)
      area.addEventListener('blur', () => {shifted=false})
      area.addEventListener('beforeinput', e => {
        if (!['insertParagraph', 'insertLineBreak'].includes(e.inputType) ||
            e.isComposing || e.defaultPrevented || area.readOnly || shifted) return
        e.preventDefault()
        if (area.value.trim()) $('.sendbox [data-act=send]', chat)?.click()
      })
      const clip = $('[data-act=clip]',chat)
      if (clip) {
        clip.title = 'Clip de voz. Mantené pulsado para grabar.'
        clip.setAttribute('aria-label', clip.title)
        clip.oncontextmenu = e => e.preventDefault()
      }
      log.addEventListener('scroll', () => {
        if (log.clientHeight) follow.set(log, log.scrollHeight-log.scrollTop-log.clientHeight <= 20)
      }, { passive:true })
      watch.observe(log)
      logs.set(chat,log)
    }
  }
}

export function installMobile({ start, disconnect, focusWin, action, hideMenu, cancel, liveEnabled, taskRefresh }) {
  const desk = $('#desk')
  document.body.classList.add('android-msn')
  desk.setAttribute('aria-label','Messenger')
  const refresh = phoneTabs(desk, focusWin, action, taskRefresh)
  const watchChats = phoneViewport(desk)
  let connected = false
  let sharedSession = false
  let invite = channelFragment.exec(location.hash)?.[1] || ''
  if (location.hash) history.replaceState(null, '', location.pathname)
  function connect(key) {
    connected = true
    if (liveEnabled) start(key)
    sharedSession = !!key
  }
  let previous
  function syncLogin() {
    const form = $('.main .login', desk)
    const close = $('.main > .caption .close',desk)
    if (close) {
      close.hidden = !!form
      close.title = 'Cerrar sesión'
      close.setAttribute('aria-label', 'Cerrar sesión')
    }
    if (form && form !== previous && $('[name=nickname]',form)) {
      if (connected) {
        connected = sharedSession = false
        $('#channel-tip')?.remove()
        disconnect()
      }
      adaptSignIn(form, connect, liveEnabled)
      previous = form
      if (invite) {
        $('[value=private]',form).checked = true
        $('[value=private]',form).dispatchEvent(new Event('change'))
        $('[name=channel]',form).value = location.origin+'/#canal='+invite
        invite = ''
        form.requestSubmit()
      }
    }
    if (!form) previous = null
    if (sharedSession && $('.main .roster',desk) && !$('.phone-invite',desk)) {
      const badge = $('.main .msn-network', desk)
      if (badge) {
        const share = document.createElement('button')
        share.type = 'button'
        share.className = 'phone-invite link'
        share.textContent = 'Invitar'
        share.setAttribute('aria-label','Invitar amigos a la sesión')
        share.onclick = () => action('share-channel','main')
        const line = document.createElement('div')
        line.className = 'phone-private'
        badge.replaceWith(line)
        line.append(badge,share)
      }
    }
  }
  const mainUpdates = new MutationObserver(syncLogin)
  const bind = () => {
    const pane = $('.main > .client', desk)
    if (pane) {
      mainUpdates.disconnect()
      mainUpdates.observe(pane, { childList:true })
      syncLogin()
    }
    watchChats()
    refresh()
  }
  new MutationObserver(bind).observe(desk, { childList:true })
  bind()
  window.msnRefresh = refresh
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-act]')
    if (!button) return
    const id = button.closest('[data-for]')?.dataset.for || button.closest('[data-id]')?.dataset.id || 'main'
    const command = button.dataset.act
    if (command === 'popout' || command === 'chrome' || (id === 'main' && ['min','max','close'].includes(command))) {
      event.preventDefault()
      event.stopImmediatePropagation()
      hideMenu()
      if (command === 'close' && $('.main .roster',desk)) {
        const d = document.createElement('dialog')
        d.className = 'win active dialog phone-logout'
        d.setAttribute('aria-label','Cerrar sesión')
        d.innerHTML = `<header class="caption"><img src="./assets/extra/2028.png" alt=""><strong>Cerrar sesión</strong><button class="close" type="button" aria-label="Cancelar"></button></header>
          <form class="client" method="dialog"><p>¿Querés cerrar sesión? Se perderán los mensajes y archivos que no hayas guardado.</p>
          <div class="actions"><button class="xp primary" value="cancel">Cancelar</button><button class="xp" value="exit">Cerrar sesión</button></div></form>`
        $('.close',d).onclick = () => d.close()
        d.onclose = () => { d.remove(); if (d.returnValue === 'exit') action('logout','main') }
        document.body.append(d)
        d.showModal()
      }
    }
  },true)
  // Volver a contactos deslizando desde el margen izquierdo del historial.
  // Se cancela si el gesto fue vertical, comenzó sobre un control o el teclado está activo.
  let edgeSwipe = null
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || e.clientX < 12 || e.clientX > 62 || !$('.win.chat.active', desk)) return
    if (e.target.closest('button,input,textarea,a,select,[contenteditable],.format,.popup,dialog')) return
    edgeSwipe = { x:e.clientX, y:e.clientY, id:e.pointerId }
  }, { passive:true })
  document.addEventListener('pointercancel', () => { edgeSwipe = null }, { passive:true })
  document.addEventListener('pointerup', e => {
    if (!edgeSwipe || e.pointerId !== edgeSwipe.id) return
    const dx = e.clientX - edgeSwipe.x
    const dy = e.clientY - edgeSwipe.y
    edgeSwipe = null
    if (dx < 95 || Math.abs(dy) > Math.max(55, dx * 0.46)) return
    document.activeElement?.blur()
    hideMenu()
    focusWin('main')
  }, { passive:true })
  window.msnBack = () => {
    if (CSS.supports('selector(:popover-open)')) {
      const palette = $('[popover]:popover-open')
      if (palette) { palette.hidePopover(); return true }
    }
    if ($('#popup')) { hideMenu(); return true }
    const wink = $('.winkFX [data-act=skip]')
    if (wink) { wink.click(); return true }
    const modal = $('dialog[open]')
    if (modal) {
      if (modal.matches('.phone-logout,.live-layout-panel')) modal.close()
      else cancel()
      return true
    }
    const signing = $('.main .login [data-act=stopLogin]')
    if (signing) { signing.click(); return true }
    if ($('.win.chat.active',desk)) {
      document.activeElement?.blur()
      focusWin('main')
      return true
    }
    return false
  }
}

