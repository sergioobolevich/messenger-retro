"""Prueba real del DOM de traducciones sin navegar a URLs bloqueadas por el sandbox."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
js=(root/'web/public/js/i18n.js').read_text()
js=js.replace('export ', '')+'\nwindow.msnLocale={getUiLocale,setUiLocale,installUiLanguage,uiText};\n'
html='''<!doctype html><html lang="es"><head><meta charset="utf-8"></head><body>
<button id="start">Inicio</button><div class="start-exit"><button id="xp-logout">Cerrar sesión</button></div>
<button data-act="logout" id="msn-logout">Cerrar sesión</button>
<div id="menu"><button><u>J</u>uego</button></div>
<div class="log" id="message">Inicio<span data-i18n-ui id="system">El contacto salió de Windows XP.</span><span data-i18n-ignore><span data-i18n-ui id="name">Inicio</span></span></div>
<div class="personal" id="personal">Inicio</div>
<input aria-label="Buscar un contacto" placeholder="Buscar un contacto">
<div id="status">En línea (25)</div>
</body></html>'''
with sync_playwright() as p:
  import os,shutil
  executable=os.environ.get('CHROMIUM_EXECUTABLE') or shutil.which('chromium')
  b=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox'])
  ctx=b.new_context(locale='en-US')
  page=ctx.new_page()
  errors=[]
  page.on('pageerror',lambda err:errors.append(str(err)))
  page.set_content(html)
  page.add_script_tag(content=js)
  page.evaluate('window.msnLocale.installUiLanguage()')
  assert page.locator('#start').inner_text()=='Start',page.locator('#start').inner_text()
  assert page.locator('#xp-logout').inner_text()=='Log Off'
  assert page.locator('#msn-logout').inner_text()=='Sign Out'
  assert page.locator('#status').inner_text()=='Online (25)'
  assert page.locator('#menu button').inner_text()=='Game'
  assert page.locator('[placeholder]').get_attribute('placeholder')=='Find a Contact'
  assert page.locator('#message').evaluate('(el)=>el.firstChild.nodeValue')=='Inicio', 'Mensajes privados no deben traducirse'
  assert page.locator('#system').inner_text()=='The contact has left Windows XP.'
  assert page.locator('#name').inner_text()=='Inicio'
  page.evaluate("document.querySelector('#system').insertAdjacentHTML('beforeend','<span id=dynamic>Inicio</span>')")
  page.wait_for_function("document.querySelector('#dynamic').textContent==='Start'")
  assert page.locator('#personal').inner_text()=='Inicio', 'Mensajes personales no deben traducirse'
  page.evaluate("document.querySelector('#status').textContent='En línea (32)'")
  page.wait_for_function("document.querySelector('#status').textContent==='Online (32)'")
  page.evaluate("window.msnLocale.setUiLocale('es',false)")
  page.wait_for_function("document.querySelector('#status').textContent==='En línea (32)'")
  assert page.locator('#start').inner_text()=='Inicio'
  assert page.locator('#xp-logout').inner_text()=='Cerrar sesión'
  assert page.locator('#msn-logout').inner_text()=='Cerrar sesión'
  assert page.locator('#menu button').inner_text()=='Juego'
  assert page.locator('[placeholder]').get_attribute('placeholder')=='Buscar un contacto'
  page.evaluate("window.msnLocale.setUiLocale('en',false)")
  assert page.locator('#start').inner_text()=='Start'
  assert page.locator('#xp-logout').inner_text()=='Log Off'
  assert page.locator('#msn-logout').inner_text()=='Sign Out'
  assert page.locator('#menu button').inner_text()=='Game'
  assert page.evaluate('document.documentElement.lang')=='en'
  assert not errors,errors
  print('OK: detección en-US, menú XP/MSN, HTML dinámico, atributos, reversibilidad y privacidad de mensajes')
  b.close()
