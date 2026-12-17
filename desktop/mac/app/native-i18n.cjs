'use strict'
const en=require('./ui/ui-en.json')
function translated(text,locale){
  if(locale!=='en'||typeof text!=='string')return text
  // The native application is Messenger, not the Windows XP Start menu.
  if(text==='Cerrar sesión')return 'Sign Out'
  return Object.hasOwn(en,text)?en[text]:text
}
function localizeMenu(items,locale){
  if(locale!=='en')return items
  return items.map(item=>{
    const out={...item}
    if(typeof out.label==='string')out.label=translated(out.label,locale)
    // Unread conversation submenus are user-provided nicknames, not interface labels.
    if(Array.isArray(out.submenu))out.submenu=item.label==='Leer mensajes pendientes'?out.submenu:localizeMenu(out.submenu,locale)
    return out
  })
}
module.exports={translated,localizeMenu}
