import { xpChannel } from './xmpp.js'
import {getUiLocale,setUiLocale} from './i18n.js'
// La cuenta Visitante dura una carga de la página. Nunca se reciben credenciales de Windows.
export function welcome(
  file: (p: string) => string,
  onEnter: (name: string, channel: string) => void,
  nickname: string,
  liveEnabled: boolean,
) {
  const screen = document.createElement('section')
  screen.id = 'welcome'
  screen.setAttribute('aria-label', 'Bienvenido a Windows XP')
  document.body.classList.add('locked')
  document.body.append(screen)
  const flag = `<svg width="89" height="77" viewBox="0 0 99 84" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <defs>${[
   ['#eb4016', '#ff9057', '#de2a09'],
   ['#5eb500', '#bbef57', '#679d00'],
   ['#0382ed', '#71caff', '#0054c1'],
   ['#f79b00', '#ffeb71', '#fc9200'],
 ]
   .map(
     ([a, b, c], i) =>
       `<linearGradient id="flag${i}" x2="1" y2=".1"><stop stop-color="${a}"/><stop offset=".52" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`,
   )
   .join('')}</defs>
 <path d="M19 9Q39 0 57 10L48 43Q30 33 10 42Z" fill="url(#flag0)"/>
 <path d="M60 11Q78 21 98 11L89 44Q70 54 51 44Z" fill="url(#flag1)"/>
 <path d="M9 45Q29 36 47 46L38 79Q20 69 0 78Z" fill="url(#flag2)"/>
 <path d="M50 47Q69 57 88 47L79 80Q60 89 41 80Z" fill="url(#flag3)"/></svg>`
  const row = (id: string, icon: string, name: string) =>
    `<button data-welcome="${id}" aria-label="${name}"><img class="account-pic" alt="" src="${file(icon)}"><span>${name}</span><i aria-hidden="true">➜</i></button>`
  screen.innerHTML = `<div class="welcome-top"></div><main class="welcome-body"><div class="welcome-core">
 <div class="welcome-brand"><div class="wx-logo">${flag}<small>Microsoft<sup>®</sup></small><b>Windows</b><strong>xp</strong></div>
 <p>Para comenzar, haga clic en su nombre de usuario</p></div>
 <div class="welcome-list">
 ${row('guest', 'ie/user.png', 'Visitante')}
 ${row('login', 'ie/computer.png', 'Sesión compartida')}
 <div id="xp-shared" class="xp-channel" hidden>
   <label for="xp-pass">Contraseña</label>
   <div><input type="password" id="xp-pass" name="channel" autocomplete="off" maxlength="256" autocapitalize="off" spellcheck="false" aria-describedby="xp-pass-help xp-pass-error">
   <button type="button" data-welcome="join" title="Iniciar sesión" aria-label="Iniciar sesión">➜</button></div>
   <small id="xp-pass-help">Usen la misma clave para encontrarse.</small>
   <span class="xp-key-error" id="xp-pass-error" role="alert"></span>
 </div>
 <div class="welcome-note" hidden aria-live="polite"></div>
 </div>
 </div><div class="welcome-wait" role="status" hidden>bienvenido</div>
 <div class="xp-power-state" hidden>
   <p role="status" aria-live="polite" aria-atomic="true" tabindex="-1"></p>
 </div>
 </main>
 <footer>
   <button type="button" data-welcome="language" class="xp-welcome-language" title="Cambiar idioma" aria-label="Cambiar idioma">${getUiLocale().toUpperCase()}</button>
   <button data-welcome="off"><img src="${file('ie/shutdown.png')}" alt="">Apagar equipo</button>
   <button data-welcome="on" hidden><span class="xp-power-icon" aria-hidden="true"></span>Encender equipo</button>
   <p>Después de iniciar la sesión, puede conectarse a Internet desde el menú Inicio.</p>
 </footer>`
  const get = (q: string) => screen.querySelector<HTMLElement>(q)!
  const core = get('.welcome-core')
  const power = get('.xp-power-state')
  const message = get('.xp-power-state p')
  const logo = get('.wx-logo')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const note = get('.welcome-note')
  const channel = get('.xp-channel')
  const pass = get('#xp-pass') as HTMLInputElement
  const error = get('.xp-key-error')
  const login = get('[data-welcome=login]')
  login.setAttribute('aria-controls', channel.id)
  login.setAttribute('aria-expanded', 'false')
  const hideChannel = () => {
    pass.value = ''
    channel.hidden = true
    error.textContent = ''
    login.setAttribute('aria-expanded', 'false')
  }
  pass.oninput = () => { error.textContent = '' }
  pass.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) get('[data-welcome=join]').click()
    if (e.key === 'Escape') { hideChannel(); login.focus() }
  }
  let entering = false
  screen.onclick = async (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-welcome]')
    if (!b || entering) return
    const action = b.dataset.welcome
    if (action === 'language') {
      setUiLocale(getUiLocale()==='es'?'en':'es')
      b.textContent=getUiLocale().toUpperCase()
      return
    }
    if (action === 'login') {
      note.hidden = true
      if (!liveEnabled) {
        note.hidden = false
        note.textContent = 'Las sesiones compartidas están disponibles en la versión online de Messenger.'
        return
      }
      if (!channel.hidden) { hideChannel(); return }
      channel.hidden = false
      login.setAttribute('aria-expanded', 'true')
      pass.focus()
      return
    }
    if (action === 'guest' || action === 'join') {
      if (action === 'join' && (!liveEnabled || channel.hidden || !pass.value.trim())) {
        error.textContent = 'Escribí la contraseña.'
        pass.focus()
        return
      }
      entering = true
      let code = ''
      if (action === 'join') {
        pass.disabled = true
        try {
          code = await xpChannel(pass.value)
          if (!code) throw Error()
        } catch {
          error.textContent = 'No se pudo iniciar la sesión compartida. Ingresá por HTTPS e intentá de nuevo.'
          entering = false
          pass.disabled = false
          pass.focus()
          return
        } finally {
          pass.value = ''
        }
      }
      hideChannel()
      core.hidden = true
      get('footer').hidden = true
      get('.welcome-wait').hidden = false
      window.setTimeout(
        () => {
          screen.remove()
          document.body.classList.remove('locked')
          onEnter(nickname, code)
        },
        reducedMotion.matches ? 0 : 520,
      )
      return
    }
    if (action === 'off') {
      entering = true
      hideChannel()
      note.hidden = true
      core.hidden = true
      get('[data-welcome=off]').hidden = true
      get('footer p').hidden = true
      power.prepend(logo)
      power.hidden = false
      screen.setAttribute('aria-label', 'Apagar equipo')
      message.textContent = 'Windows se está cerrando…'
      message.focus()
      window.setTimeout(() => {
        message.textContent = 'Ya podés cerrar la pestaña.'
        get('[data-welcome=on]').hidden = false
        entering = false
      }, reducedMotion.matches ? 0 : 1400)
      return
    }
    if (action === 'on') {
      power.hidden = true
      message.textContent = ''
      get('.welcome-brand').prepend(logo)
      screen.setAttribute('aria-label', 'Bienvenido a Windows XP')
      get('[data-welcome=on]').hidden = true
      get('[data-welcome=off]').hidden = false
      get('footer p').hidden = false
      core.hidden = false
      get('[data-welcome=guest]').focus()
    }
  }
}
