from pathlib import Path
import http.server,threading,os
from playwright.sync_api import sync_playwright
base=Path(__file__).resolve().parents[1]/'web/dist'
class Handler(http.server.SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(base),**kw)
 def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=(base/'index.html').as_uri()+'?view=desktop'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--allow-file-access-from-files','--disable-web-security'])
 context=browser.new_context(locale='en-US',viewport={'width':1280,'height':768})
 page=context.new_page()
 errs=[]
 page.on('pageerror',lambda err:errs.append(str(err)))
 page.goto(url,wait_until='domcontentloaded',timeout=30000)
 page.locator('[data-welcome=guest]').wait_for(timeout=12000)
 print('Initial:',page.evaluate("[document.documentElement.lang, document.querySelector('[data-welcome=guest]')?.innerText, document.querySelector('[data-welcome=language]')?.innerText]"))
 assert page.locator('[data-welcome=guest]').inner_text()=='Guest'
 assert page.locator('[data-welcome=language]').inner_text()=='EN'
 page.locator('[data-welcome=language]').click()
 assert page.locator('[data-welcome=guest]').inner_text()=='Visitante'
 assert page.locator('[data-welcome=language]').inner_text()=='ES'
 page.locator('[data-welcome=language]').click()
 assert page.locator('[data-welcome=guest]').inner_text()=='Guest'
 page.locator('[data-welcome=guest]').click()
 page.locator('#tray .xp-language-button').wait_for(timeout=20000)
 assert page.locator('#tray .xp-language-button').inner_text()=='EN'
 page.locator('#tray .xp-language-button').click()
 page.locator('#popup [data-act=languageSet][data-val=es]').click()
 assert page.locator('#tray .xp-language-button').inner_text()=='ES'
 assert page.locator('html').get_attribute('lang')=='es-AR'
 page.locator('#tray .xp-language-button').click()
 page.locator('#popup [data-act=languageSet][data-val=en]').click()
 assert page.locator('#tray .xp-language-button').inner_text()=='EN'
 page.locator('button[data-act=start]').click()
 page.locator('#popup').wait_for()
 print('Start English:',page.locator('#popup').inner_text()[:250])
 assert 'All Programs' in page.locator('#popup').inner_text()
 # Close start, open Messenger options. The data-val remains historical Spanish.
 page.keyboard.press('Escape')
 page.locator('#desk .main nav button[data-val="Herramientas"]').click()
 page.locator('#popup [data-act=options]').click()
 page.locator('select[name=uiLanguage]').wait_for()
 assert page.locator('select[name=uiLanguage]').input_value()=='en'
 assert 'Messenger Options' in page.locator('dialog').inner_text()
 page.locator('select[name=uiLanguage]').select_option('es')
 page.locator('dialog .actions [type=submit]').click()
 assert page.locator('html').get_attribute('lang')=='es-AR'
 assert not errs,errs
 print('Browser tests passed; no console JS errors. Locale persisted:',page.evaluate('localStorage.getItem("msn-retro-v1:uiLanguage")'))
 browser.close()
server.shutdown()
