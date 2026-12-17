'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {states,nudge,attention,feedLayout}=require('../app/platform.cjs')
function makeWindow(){
  const events=[], bounds={x:100,y:50,width:374,height:650}
  return {events,bounds,focused:true,visible:true,destroyed:false,minimized:false,maximized:false,
    isDestroyed(){return this.destroyed},isVisible(){return this.visible},isFocused(){return this.focused},
    isMinimized(){return this.minimized},isMaximized(){return this.maximized},
    flashFrame(b){events.push(b)},getBounds(){return {...bounds}},
    setPosition(x,y){events.push([x,y]);bounds.x=x;bounds.y=y},setBounds(b){Object.assign(bounds,b)}}
}
const screen={getDisplayMatching:()=>({workArea:{x:0,y:0,width:1366,height:740}})}
test('La bandeja y la lista usan los estados de la misma generación',()=>{
  assert.equal(states(false).online,'En línea')
  assert.equal(Object.keys(states(false)).length,7)
  assert.deepEqual(Object.keys(states(true)),['online','busy','away','invisible'])
  assert.equal(states(true).invisible,'Desconectado')
})
test('La barra de tareas pide atención sin restaurar y la cancela una sola vez al volver',()=>{
  const chat=makeWindow(),other=makeWindow()
  chat.minimized=true
  const refresh=attention(t=>({chat,other})[t],true)
  refresh(['chat','other','chat','unknown'])
  refresh(['chat'])
  assert.deepEqual(chat.events,[true]);assert.deepEqual(other.events,[])
  assert.equal(chat.minimized,true)
  chat.minimized=false
  refresh([])
  refresh([])
  assert.deepEqual(chat.events,[true,false])
})
test('La vista ampliada no sale del monitor y recupera el ancho y la posición originales',()=>{
  const w=makeWindow()
  w.bounds.x=960
  const initial=w.getBounds()
  const show=feedLayout(w,screen)
  show(true);show(true)
  assert.equal(w.bounds.width,760)
  assert.ok(w.bounds.x+w.bounds.width<=1366)
  show(false)
  assert.deepEqual(w.getBounds(),initial)
})
test('El zumbido vuelve al punto inicial y respeta las ventanas minimizadas y el arrastre',async()=>{
  const w=makeWindow(),drag=makeWindow(),off=makeWindow()
  const before=w.getBounds()
  off.minimized=true
  nudge(off,screen);nudge(w,screen);nudge(drag,screen)
  drag.bounds.x+=300
  await new Promise(resolve=>setTimeout(resolve,740))
  assert.equal(w.events.length,10)
  assert.deepEqual(w.getBounds(),before)
  assert.deepEqual(drag.events,[]);assert.deepEqual(off.events,[])
})
test('El parpadeo sigue el foco real mientras el mensaje sigue pendiente y deja de observar la ventana al leer',()=>{
  const {EventEmitter}=require('node:events')
  const w=Object.assign(new EventEmitter(),makeWindow())
  const update=attention(token=>token==='win'?w:undefined,true)
  update(['win','win'])
  assert.deepEqual(w.events,[])
  // Window was focused, but the person was looking at older messages.
  w.focused=false
  w.emit('blur')
  assert.deepEqual(w.events,[true])
  update(['win'])
  w.visible=false
  w.emit('hide')
  assert.deepEqual(w.events,[true,false])
  w.visible=true
  w.emit('show')
  w.focused=true
  w.emit('focus')
  assert.deepEqual(w.events,[true,false,true,false])
  update([])
  assert.equal(w.listenerCount('blur'),0)
  w.focused=false
  w.emit('blur')
  assert.equal(w.events.length,4)
  update(['win'])
  w.destroyed=true
  w.emit('closed')
  update([])
  assert.equal(w.listenerCount('blur'),0)
  assert.deepEqual(w.events,[true,false,true,false,true])
})
