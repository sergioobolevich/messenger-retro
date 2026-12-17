'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {EventEmitter}=require('node:events')
const {chatBounds,rosterBounds,conversations}=require('../app/conversations.cjs')
const {menus,sanitize}=require('../app/menus.cjs')

test('La lista deja lugar para el primer chat, incluso en monitores con coordenadas negativas',()=>{
  for(const width of [1024,1280,1440,1512,1728,1920,2560]){
    const area={x:-width,y:28,width,height:780}
    const roster=rosterBounds(area)
    const chat=chatBounds(roster,area,0)
    assert.ok(chat.x>=roster.x+roster.width+20)
    for(const w of [roster,chat]) {
      assert.ok(w.x>=area.x&&w.x+w.width<=area.x+width)
      assert.ok(w.y>=area.y&&w.y+w.height<=area.y+area.height)
    }
  }
})
test('Las conversaciones se ubican a la izquierda si la lista está a la derecha',()=>{
  const area={x:100,y:-900,width:1480,height:800}
  const m={x:1190,y:-900,width:365,height:585}
  const a=chatBounds(m,area,0),b=chatBounds(m,area,1)
  assert.ok(a.x+a.width<m.x&&a.x>=100)
  assert.ok(b.y>a.y)
})
test('Solo la pantalla local de conversación puede abrirse, aislada y sin privilegios de Node',()=>{
  const parent=new EventEmitter()
  let request
  parent.setWindowOpenHandler=fn=>request=fn
  const area={x:0,y:0,width:1440,height:840}
  const win={webContents:parent,getBounds:()=>rosterBounds(area)}
  let quitting=false
  conversations({win,screen:{getDisplayMatching:()=>({workArea:area})},quitting:()=>quitting})
  const good={url:'retro://client/chat.html',frameName:'mr-'+'a'.repeat(32)}
  for(const opt of [{url:'https://example.org'},{url:'retro://client/index.html'},{frameName:'main'},{postBody:{}}]){
    assert.equal(request({...good,...opt}).action,'deny')
  }
  const {action,overrideBrowserWindowOptions:o}=request(good)
  assert.equal(action,'allow')
  assert.ok(!o.parent&&!o.modal&&!o.show)
  assert.ok(o.webPreferences.contextIsolation&&o.webPreferences.sandbox&&o.webPreferences.webSecurity&&!o.webPreferences.nodeIntegration)
  quitting=true
  assert.equal(request(good).action,'deny')
})
test('Menús nativos independientes con selección asociada a la ventana que originó la orden',()=>{
  let chosen,shown
  const win={getContentSize:()=>[640,480]}
  const m=menus({Menu:{buildFromTemplate:items=>({popup:args=>{shown={args,items}}})},
    locate:t=>['main','test'].includes(t)&&win,select:(...args)=>chosen=args,rebuild:()=>{}})
  m.register('main',[['Contactos',['Agregar']]])
  m.register('test',[['Editar',['Cambiar la fuente…']],['Archivo',['Cerrar']]])
  m.focus('test')
  assert.ok(m.bar().find(item=>item.label==='Editar').submenu.some(i=>i.role==='paste'))
  assert.equal(m.popup('test','Archivo',['Guardar',null,'Cerrar'],50,605),true)
  assert.equal(shown.args.y,479)
  m.focus('main')
  shown.items.at(-1).click()
  assert.deepEqual(chosen,['test','Archivo',2,'Cerrar'])
  assert.ok(m.bar().some(item=>item.label==='Contactos'))
  assert.equal(m.popup('missing','Archivo',['Abrir'],0,0),false)
  assert.equal(m.popup('test','Otro',['Abrir'],0,0),false)
  assert.equal(m.popup('test','Archivo',['Abrir'],Infinity,0),false)
  assert.deepEqual(sanitize([null,'','\n',{},'x'.repeat(151),null,'Ok',null]),[{label:'Ok',index:6}])
})
test('Se puede elegir entre pendientes sin incluir direcciones, caracteres de control ni claves de acceso',()=>{
  const {unreadRows,unreadItem}=require('../app/menus.cjs')
  const data=[null,['a','Eva & Sol'],['b','Eva & Sol'],['b','X'],['c','\n\u202e'],['main','Principal'],[null,'X']]
  const rows=unreadRows(data,10,true)
  assert.deepEqual(rows,[{id:'a',label:'Eva && Sol'},{id:'b',label:'Eva && Sol (2)'},{id:'c',label:'Conversación'}])
  const selected=[]
  const choose=unreadItem(rows,3,id=>selected.push(id))
  choose.submenu[2].click()
  choose.submenu[1].click()
  const one=unreadItem(rows.slice(0,1),1,id=>selected.push(id))
  assert.equal(one.enabled,true)
  one.click()
  assert.deepEqual(selected,['c','b','a'])
  assert.equal(unreadItem([],0,()=>{}).enabled,false)
  assert.deepEqual(unreadRows([['x','Eva & Sol']],1,false),[{id:'x',label:'Eva & Sol'}])
})
