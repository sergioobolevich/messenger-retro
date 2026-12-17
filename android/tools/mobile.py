"""Genera exclusivamente la interfaz Android del cliente a partir del cliente de XP."""
from pathlib import Path
import sys, re, shutil, os
src=Path(sys.argv[1]).resolve()
project=Path(__file__).resolve().parents[1]
out=project/'build/assets'
if not (src/'js/app.js').is_file():raise SystemExit('Indicá la carpeta web de Escritorio Retro')
if out.exists():shutil.rmtree(out)
(out/'js').mkdir(parents=True)
for folder in ('original','extra','desktop','winks','wink-audio','ie'):
    shutil.copytree(src/'assets'/folder,out/'assets'/folder)
css='xp style find-chat messenger classic14 live14 versions wallpaper behavior composer live-layout msn-tray winks bienvenida14 roster-view sounds handwriting'.split()
html=(src/'index.html').read_text()
html=re.sub(r'    <link rel="stylesheet" href="\./([\w-]+)\.css" />\n',lambda m: m[0] if m[1] in css else '',html)
for x in css:
    sheet=src/(x+'.css')
    if sheet.is_file():shutil.copy(sheet,out)
for f in ('mobile-ui.js','bridge.js','deployment.js','android.css'):
    shutil.copy(project/'mobile'/f, (out/'js' if f.endswith('.js') else out)/f)
html=html.replace('viewport-fit=cover','viewport-fit=cover, interactive-widget=resizes-content').replace('desktop/windows.png','desktop/messenger.png').replace('Escritorio Retro • Windows XP','Messenger Retro').replace('Escritorio de Windows XP','Messenger Retro')
html=html.replace('<body>','<body class="android-msn">').replace('  </head>',"""    <link rel="stylesheet" href="./android.css">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob: data:; connect-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
    <script src="./js/deployment.js" defer></script>
    <script src="./js/bridge.js" defer></script>
  </head>""")
html=html.replace('<meta http-equiv','<meta http-equiv').replace('para usar el escritorio retro','para usar Messenger Retro')
csp=re.search(r'    <meta http-equiv=.*\n',html)[0]
html=html.replace(csp,'').replace('    <title>',csp+'    <title>')
(out/'index.html').write_text(html)
app=(src/'js/app.js').read_text()
def swap(a,b):
    global app
    assert app.count(a)==1,a
    app=app.replace(a,b)
def section(a,b,r=''):
    global app
    left=app.index(a)
    right=app.index(b,left+1)
    app=app[:left]+r+'\n'+app[right:]
app=app[:app.index('function windowsGames()')]
section('function openFlog(', "window.addEventListener('pageshow'", """
installXpVolume()
enteredXP=true
network.inherit(true)
bar.hidden=true
installMobile({
  start:key=>{
    channelSecret=key
    privateChannel=!!key
    live.setChannel(key)
    live.start(publicProfile())
  },
  disconnect:()=>{
    live.stop()
    channelSecret=''
    privateChannel=false
    live.setChannel('')
    otherUsers.clear()
    pastUsers.clear()
    blockedLive.clear()
    pendingLive.length=0
    window.msnDevice?.('clear')
  },
  action,focusWin,mainWindow,hideMenu,cancel,liveEnabled,
  taskRefresh:()=>({unread:[...unread],signed})
})
mainWindow()
""")
section("  if (act === 'start' && q('#popup.xpstart'))", "    case 'share-channel':","  hideMenu()\n  switch (act) {")
section("    case 'network':","    case 'open':")
section("  const url = new URL(location.href)",'function menubar(', "  return mainWindow()\\n}".replace('\\n','\n'))
section('      ...(!single && !otherUsers.size && !transient(id)','      sep,')
section('const apps = new Map([','const arenaWindows =', 'const apps = new Map()')
section('const baseFile =','const pic =', 'const file = localFile')
swap('const mobile = () => desk.clientWidth < 720','const mobile = () => true')
section('function taskbar() {','setInterval(() => {','''function taskbar() {
  if (!enteredXP) return
  updateMsnTabs()
  window.msnRefresh?.()
}
''')
section('      ...(flogs.some(', "      ['favorite', favorites.includes(id)")
swap("    signed = true\n    save('signed', true)","    signed = true\n    window.msnDevice?.('ready')\n    save('signed', true)")
swap("    unread.add(id)\n    flashSince", """    unread.add(id)
    if (alerts && profile.status!=='busy' && !manual && !document.hasFocus() && transient(id))
      window.msnDevice?.('incoming')
    flashSince""")
swap("if (e.persisted && enteredXP && !msnExited","if (e.persisted && signed && enteredXP && !msnExited")
swap("Messenger Retro 0.16.4","Messenger Retro para Android 0.1.4")
swap("En el sitio, XMPP conecta a los visitantes de Windows XP.","XMPP conecta esta aplicación con Messenger de XP, Mac y Windows.")
swap("  a.click()\n  setTimeout", "  window.msnSave ? window.msnSave(a) : a.click()\n  setTimeout")
app="import { installMobile } from './mobile-ui.js'\n"+app
unused="mercado bienvenida iconos contextual paint solitario pinball mines notepad links fotolog catalog inicio dos redalert age vice cs-menu wmp player".split()
for module in unused:
    app=re.sub(r"^import .* from '\./"+module+r"\.js'\n",'',app,flags=re.M)
app=app.replace("const desk =", "const launchers = Object.freeze({})\nconst desk =",1)
(out/'js'/'app.js').write_text(app)
done=set()
def resolve(f):
    if f in done:return
    done.add(f)
    path=out/'js'/f
    if not path.exists():shutil.copy(src/'js'/f,path)
    s=path.read_text()
    if f=='exchange.js':
        assert s.count('a.click()')==1
        s=s.replace('a.click()', 'window.msnSave ? window.msnSave(a) : a.click()')
        path.write_text(s)
    for name in re.findall(r"""(?:from\s*|import\s*\(\s*)['"]\./([a-z0-9-]+\.js)['"]""",s):
        assert name.split('.')[0] not in unused,name
        resolve(name)
resolve('app.js')
print('Cliente móvil listo.',len(done),'módulos.')

