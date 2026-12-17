'use strict'
const {test}=require('node:test')
const assert=require('node:assert/strict')
const {translated,localizeMenu}=require('../app/native-i18n.cjs')

test('Las etiquetas de menú Electron se traducen sin alterar acciones ni atajos',()=>{
  const click=()=>{}
  const items=[{label:'Herramientas',submenu:[{label:'Opciones…',accelerator:'CmdOrCtrl+,',click},{label:'Cerrar sesión',click}]},{label:'Ventana',submenu:[{label:'Minimizar',role:'minimize'}]}]
  const english=localizeMenu(items,'en')
  assert.equal(english[0].label,'Tools')
  assert.equal(english[0].submenu[0].label,'Options…')
  assert.equal(english[0].submenu[1].label,'Sign Out')
  assert.equal(english[1].label,'Window')
  assert.equal(english[0].submenu[0].accelerator,'CmdOrCtrl+,')
  assert.equal(english[0].submenu[0].click,click)
  assert.deepEqual(items[0].submenu.map(row=>row.label),['Opciones…','Cerrar sesión'])
  assert.deepEqual(localizeMenu(items,'es'),items)
  const unread=localizeMenu([{label:'Leer mensajes pendientes',submenu:[{label:'Inicio',click}]}],'en')
  assert.equal(unread[0].submenu[0].label,'Inicio') // Un usuario se llama Inicio.
})

test('El traductor nativo no modifica texto sin equivalencia',()=>{
  assert.equal(translated('Disponible','en'),'Online')
  assert.equal(translated('Perfil de Sergio','en'),'Perfil de Sergio')
  assert.equal(translated('Herramientas','es'),'Herramientas')
})
