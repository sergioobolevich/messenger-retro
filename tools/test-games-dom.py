"""Browser smoke tests for the actual game components, without live networking."""
from pathlib import Path
import os,re,shutil
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]/'web'
def js(name):
    text=(root/'public/js'/f'{name}.js').read_text()
    return re.sub(r'^import\s+\{[^}]*\}\s+from\s+[\'\"][^\'\"]+[\'\"];?', '', text,flags=re.M).replace('export ','')
with sync_playwright() as p:
    exe=os.environ.get('CHROMIUM_EXECUTABLE') or shutil.which('chromium')
    b=p.chromium.launch(**({'executable_path':exe} if exe else {}),headless=True,args=['--no-sandbox'])
    ctx=b.new_context(locale='en-US',viewport={'width':1000,'height':850})
    for module,fn,extra,css in [('mines','mountMines',[],['xp','style']),('solitario','mountSolitaire',[],['solitario']),('pinball','mountPinball',['pinball-rules'],['pinball'])]:
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.set_content('<!doctype html><html><body><div class="win active"><div id="pane" style="width:720px;height:720px;display:flex;flex-direction:column"></div></div></body></html>')
        for sheet in css:page.add_style_tag(content=(root/'public'/f'{sheet}.css').read_text())
        page.add_script_tag(content='\n'.join(js(m) for m in ['volume','table-sounds','i18n']+extra+[module])+f'\nwindow.disposeGame={fn}(document.querySelector("#pane"));installUiLanguage();')
        if module=='mines':
            assert page.locator('[data-cell]').count()==81
            page.locator('[data-min-menu=game]').click();page.locator('[data-min-level="3"]').click()
            page.locator('[name=width]').fill('10');page.locator('[name=height]').fill('12');page.locator('[name=mines]').fill('20')
            page.locator('.min-custom button[type=submit]').click()
            assert page.locator('[data-cell]').count()==120
            page.locator('[data-cell="0"]').focus();page.keyboard.press('ArrowRight');assert page.locator('[data-cell="1"]').evaluate('(el)=>el===document.activeElement')
            page.keyboard.press('f');assert page.locator('.min-count').inner_text()=='019'
            page.keyboard.press('F2');assert page.locator('.min-count').inner_text()=='020'
        elif module=='solitario':
            assert page.locator('.sol-card').count()>7,(errors,page.locator('#pane').inner_text()[:300])
            page.locator('[data-sol-act=menu]').click();page.locator('[data-sol-act=draw3]').click()
            assert page.locator('[data-sol-act=draw3]').evaluate('(el)=>el.classList.contains("sol-checked")')
            page.locator('[data-sol-act=backs]').click();page.locator('[data-sol-act=back2]').click()
            assert page.locator('[data-sol-act=back2]').evaluate('(el)=>el.classList.contains("sol-checked")')
        else:
            assert page.locator('.pb-board').count()==1
            page.locator('[data-pb-xp-menu=game]').click();page.locator('[data-pb-xp=records]').click()
            assert page.locator('.pb-xp-dialog').evaluate('(el)=>el.open')
            page.locator('[data-pb-xp=ok]').click()
            page.keyboard.press('F2');page.keyboard.press('F3')
        page.evaluate('window.disposeGame()');assert not errors,(module,errors)
        print('PASS DOM:',module);page.close()
    page=ctx.new_page();page.set_content((root/'public/project.html').read_text());page.add_script_tag(content=(root/'public/project.js').read_text());assert 'Back to' in page.locator('h1').inner_text();page.locator('#lang').click();assert 'Volvé' in page.locator('h1').inner_text();print('PASS DOM: project page ES/EN');b.close()
