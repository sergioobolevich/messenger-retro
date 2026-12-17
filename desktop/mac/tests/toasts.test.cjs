'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const {EventEmitter} = require('node:events')
const {readFileSync} = require('node:fs')
const {runInNewContext} = require('node:vm')
const {createToasts} = require('../app/toasts.cjs')
const {protocolHandler} = require('../app/protocol.cjs')

const PAGE = 'retro://client/notice.html'
const info = {
  id:'sol@example.test', name:'Sol', text:'acaba de iniciar sesión.', arrival:true,
  avatar:4, brand:'MSN Messenger', edition:'msn75'
}
async function flush() { await Promise.resolve() }

function setup(t) {
  t.mock.timers.enable({apis:['setTimeout']})
  const windows = [], actions = []
  const screen = new EventEmitter(), ipcMain = new EventEmitter()
  let displays = [
    {id:1,workArea:{x:0,y:25,width:1350,height:800}},
    {id:2,workArea:{x:-1920,y:-100,width:1850,height:1080}}
  ]
  let index = 0
  screen.getAllDisplays = () => displays
  screen.getCursorScreenPoint = () => ({x:index ? -300 : 800, y:130})
  screen.getDisplayNearestPoint = point => displays[Number(point.x < 0)]
  class BrowserWindow extends EventEmitter {
    constructor(options) {
      super()
      this.options = options
      this.sent = []
      this.shows = 0
      this.destroyed = false
      this.webContents = Object.assign(new EventEmitter(), {
        mainFrame:{url:PAGE},
        isDestroyed:() => this.destroyed,
        setWindowOpenHandler:callback => {this.openHandler = callback},
        send:(...args) => this.sent.push(args)
      })
      windows.push(this)
    }
    setAlwaysOnTop(value, level) { this.top = [value,level] }
    setVisibleOnAllWorkspaces() {}
    setBounds(value) { this.bounds = value }
    loadURL(url) { this.url = url; return Promise.resolve() }
    showInactive() { this.shows++ }
    isDestroyed() { return this.destroyed }
    destroy() {
      assert.equal(this.destroyed, false)
      this.destroyed = true
      this.emit('closed')
    }
    command(cmd, frame=this.webContents.mainFrame) {
      ipcMain.emit('notice:command',{sender:this.webContents,senderFrame:frame},cmd,'otro-contacto')
    }
  }
  const notices = createToasts({BrowserWindow,screen,ipcMain,onAction:(...args)=>actions.push(args)})
  t.after(() => notices.dispose())
  return {windows,actions,screen,ipcMain,displays,...notices,move:indexNew=>{index=indexNew}}
}

test('Ventana de escritorio independiente, sin foco, con datos limitados y protegida contra navegación',async t=>{
  const a = setup(t)
  a.show({...info,token:'privado',email:'sol@example.test'})
  const w = a.windows[0]
  assert.equal(w.url,PAGE)
  assert.equal(w.options.focusable,false)
  assert.equal(w.options.acceptFirstMouse,true)
  assert.equal(w.options.show,false)
  assert.equal(w.options.frame,false)
  assert.equal(w.options.parent,undefined)
  assert.equal(w.options.movable,false)
  assert.equal(w.options.webPreferences.contextIsolation,true)
  assert.equal(w.options.webPreferences.sandbox,true)
  assert.equal(w.options.webPreferences.nodeIntegration,false)
  assert.equal(w.options.webPreferences.webviewTag,false)
  assert.deepEqual(w.top,[true,'floating'])
  assert.deepEqual(w.openHandler(),{action:'deny'})
  let blocked = 0
  for(const event of ['will-navigate','will-attach-webview'])w.webContents.emit(event,{preventDefault:()=>blocked++})
  assert.equal(blocked,2)
  await flush()
  const {id,...expected} = info
  assert.deepEqual(w.sent,[['notice:data',expected]])
  assert.equal(w.shows,0)
  w.command('painted')
  w.command('painted')
  assert.equal(w.shows,1)
})

test('Usa el área libre de cada monitor y se reubica al mover el Dock o desconectar una pantalla',async t=>{
  const a=setup(t)
  a.show(info)
  a.show({...info,id:'nico'})
  a.move(1)
  a.show({...info,id:'fran'})
  const [first,second,third]=a.windows
  assert.equal(first.options.x+first.options.width,1350-6)
  assert.equal(first.options.y+first.options.height,25+800-6)
  assert.ok(second.options.y+second.options.height < first.options.y)
  assert.equal(third.options.x+third.options.width,-1920+1850-6)
  assert.equal(third.options.y+third.options.height,-100+1080-6)
  a.displays[1].workArea.height-=75
  a.screen.emit('display-metrics-changed')
  assert.equal(third.bounds.y,third.options.y-75)
  a.displays.pop()
  a.screen.emit('display-removed')
  assert.equal(third.destroyed,true)
  a.close('nico')
  assert.equal(second.destroyed,true)
  assert.equal(first.destroyed,false)
  a.close()
  assert.equal(first.destroyed,true)
})

test('El aviso mantiene el puntero, reanuda el temporizador, anima la salida y libera recursos',async t=>{
  const a=setup(t)
  a.show(info)
  await flush()
  const [w]=a.windows
  w.command('painted')
  t.mock.timers.tick(5000)
  w.command('pause')
  t.mock.timers.tick(25000)
  assert.equal(w.sent.length,1)
  assert.equal(w.destroyed,false)
  w.command('resume')
  t.mock.timers.tick(5499)
  assert.equal(w.destroyed,false)
  t.mock.timers.tick(1)
  assert.deepEqual(w.sent.at(-1),['notice:leave'])
  w.command('open')
  assert.deepEqual(a.actions,[])
  t.mock.timers.tick(250)
  assert.equal(w.destroyed,true)
  a.dispose()
  a.show(info)
  assert.equal(a.windows.length,1)
  assert.equal(a.screen.listenerCount('display-removed'),0)
  assert.equal(a.screen.listenerCount('display-metrics-changed'),0)
  assert.equal(a.ipcMain.listenerCount('notice:command'),0)
})

test('Se valida el emisor y se ignoran ID o comandos arbitrarios',async t=>{
  const a=setup(t)
  a.show(info)
  const [w]=a.windows
  w.command('open')
  await flush()
  w.command('open',{url:PAGE})
  w.webContents.mainFrame.url='retro://client/index.html'
  w.command('open')
  w.webContents.mainFrame.url=PAGE
  w.command('exec')
  assert.deepEqual(a.actions,[])
  w.command('painted')
  w.command('open')
  w.command('open')
  assert.deepEqual(a.actions,[['open',info.id]])
  a.show(info)
  await flush()
  a.windows[1].command('painted')
  a.windows[1].command('options')
  assert.deepEqual(a.actions.at(-1),['options','main'])
  a.show(info)
  await flush()
  a.windows[2].command('dismiss')
  assert.equal(a.windows[2].destroyed,true)
  assert.equal(a.actions.length,2)
})

test('Se agrupan avisos del mismo contacto, se limita la pila y no se desplaza el aviso apuntado',async t=>{
  const a=setup(t)
  a.show(info)
  a.show({...info,text:'Te escribió',arrival:false})
  a.show(info)
  await flush()
  assert.equal(a.windows.length,1)
  const [first]=a.windows
  assert.equal(first.sent.at(-1)[1].text,'Te escribió')
  first.command('painted')
  first.command('pause')
  a.show({...info,arrival:false,text:'Te envió un zumbido'})
  assert.equal(first.sent.at(-1)[1].text,'Te envió un zumbido')
  for(let i=1;i<=4;i++)a.show({...info,id:'contacto'+i})
  assert.equal(a.windows.filter(w=>!w.destroyed).length,4)
  assert.equal(first.destroyed,false)
  assert.equal(a.windows[1].destroyed,true)
  assert.equal(a.windows.at(-1).options.y,a.windows[1].options.y)
  a.close()
  await flush()
  assert.equal(a.windows.at(-1).sent.length,0)
})

test('El contenido del aviso no interpreta marcado y solo usa recursos del cliente',async()=>{
  const load=protocolHandler({handle:()=>{throw Error('No se esperaba tráfico de red')}})
  const page=await load(new Request(PAGE))
  const html=await page.text()
  assert.match(html,/Content-Security-Policy/)
  assert.match(html,/default-src 'none'/)
  await Promise.all([...html.matchAll(/(?:src|href)="\.([^"]+)"/g)].map(async ([,url])=>{
    assert.equal((await load(new Request('retro://client'+url))).status,200,url)
  }))
  const render = readFileSync(require.resolve('../app/ui/notice.js'),'utf8')
  assert.doesNotMatch(render,/innerHTML|outerHTML|insertAdjacentHTML/)
  const items=new Map()
  const node=key=>{
    if(!items.has(key))items.set(key,{
      hidden:true,querySelector:node,addEventListener(){},classList:{toggle(){},add(){}}
    })
    return items.get(key)
  }
  let handler
  runInNewContext(render,{
    document:{getElementById:node,documentElement:{dataset:{}}},
    window:{retroNotice:{receive:fn=>{handler=fn},command(){}}}
  })
  handler({...info,name:'<img onerror="x()">',text:'<script>test</script>',avatar:13})
  assert.equal(node('name').textContent,'<img onerror="x()">')
  assert.equal(node('detail').textContent,'<script>test</script>')
  assert.equal(node('img').src,'./assets/extra/avatar-mobile.png')
  handler({...info,avatar:null})
  assert.equal(node('face').hidden,true)
})

// Run this file as an Electron entry point to verify the actual protocol, preload and window.
if (process.versions.electron) {
  const {app, BrowserWindow, ipcMain, screen, protocol} = require('electron')
  const {setTimeout:wait} = require('node:timers/promises')
  protocol.registerSchemesAsPrivileged([{scheme:'retro', privileges:{secure:true, standard:true}}])
  app.whenReady().then(async()=>{
    protocol.handle('retro', protocolHandler({handle:()=>new Response('', {status:403})}))
    const front=new BrowserWindow({width:300,height:480,show:false})
    await front.loadURL('data:text/html,<title>Contactos</title>')
    front.show()
    const notices=createToasts({BrowserWindow,screen,ipcMain,onAction:()=>assert.fail('Unexpected activation')})
    const previous=BrowserWindow.getFocusedWindow()
    notices.show({...info,name:'PatioDigital348',avatar:0})
    const w=BrowserWindow.getAllWindows().find(win=>win!==front)
    for(let i=0;i<50&&!w.isVisible();i++)await wait(100)
    assert.ok(w.isVisible(),'The notice never reached its ready state')
    assert.equal(BrowserWindow.getFocusedWindow(), previous)
    assert.equal(w.webContents.getURL(), PAGE)
    assert.equal(w.getParentWindow(),null)
    await wait(500)
    const image=await w.webContents.capturePage()
    assert.ok(!image.isEmpty())
    if (process.env.RETRO_NOTICE_PREVIEW==='1')console.log('NOTICE-PNG '+image.toPNG().toString('base64'))
    console.log('Electron notice ready', w.getBounds())
    notices.dispose()
    assert.ok(w.isDestroyed())
    app.exit(0)
  }).catch(err=>{console.error(err);app.exit(1)})
}

test('Un inicio de sesión nunca desplaza una conversación pendiente aunque toda la pila esté ocupada',async t=>{
  const a=setup(t)
  for(let i=0;i<4;i++)a.show({...info,id:'mensaje'+i,text:'Mensaje',arrival:false})
  await flush()
  const [first]=a.windows
  a.show({...info,id:'presencia'})
  assert.equal(a.windows.length,4)
  assert.equal(first.destroyed,false)
  a.close('mensaje1')
  a.show({...info,id:'conectado'})
  const presence=a.windows.at(-1)
  a.show({...info,id:'mensaje nuevo',text:'Mensaje',arrival:false})
  assert.equal(presence.destroyed,true)
  assert.equal(first.destroyed,false)
  assert.equal(a.windows.filter(w=>!w.destroyed).length,4)
})
