import {readFile,writeFile} from 'node:fs/promises'
const root=new URL('../', import.meta.url)
const edit=async(name,fn)=>{
 const u=new URL(name,root)
 const old=await readFile(u,'utf8')
 const newer=fn(old)
 if(old===newer)throw Error('No change '+name)
 await writeFile(u,newer)
 console.log('Updated '+name)
}
function one(s,old,rep){
 const parts=s.split(old)
 if(parts.length!==2)throw Error('Expected one occurrence of '+JSON.stringify(old.slice(0,150))+' found '+(parts.length-1))
 return parts.join(rep)
}
await edit('desktop/mac/src/app.ts',s=>{
 s=one(s,"import {findMessages} from './find-chat.js'", "import {getUiLocale,setUiLocale,installUiLanguage} from './i18n.js'\nimport {findMessages} from './find-chat.js'")
 s=one(s,"const bar = document.querySelector<HTMLElement>('#bar')!", "const bar = document.querySelector<HTMLElement>('#bar')!\ninstallUiLanguage()")
 s=one(s,"  const apply=(f:FormData)=>{\n    const delay=Number(f.get('idleAfter'))", "  const apply=(f:FormData)=>{\n    const chosenLanguage=f.get('uiLanguage')\n    if(chosenLanguage==='es'||chosenLanguage==='en')setUiLocale(chosenLanguage)\n    const delay=Number(f.get('idleAfter'))")
 s=one(s,'    <fieldset><legend>Vista previa</legend><div class="edition-preview"></div></fieldset>',
 '    <fieldset><legend>Vista previa</legend><div class="edition-preview"></div></fieldset>\n    <fieldset class="pref-language"><legend>Idioma de la aplicación</legend><label for="msn-ui-language">Idioma</label>\n      <select name="uiLanguage" id="msn-ui-language"><option value="es" ${getUiLocale()===\'es\'?\'selected\':\'\'}>Español</option>\n      <option value="en" ${getUiLocale()===\'en\'?\'selected\':\'\'}>English</option></select>\n      <p>El idioma no cambia el teclado ni traduce los mensajes.</p></fieldset>')
 s=one(s,"  if(desktop){\n    const pending=[...unread]", "  if(desktop){\n    const pending=[...unread]") // no-op will cause no error but ok
 s=one(s,"pending:pendingWindows(showTabs()&&pending.length?[visibleChat()?.[0]||'main']:pending),wide:false,unread:pending.length,status:signed?profile.status:'offline',signed,alerts}","pending:pendingWindows(showTabs()&&pending.length?[visibleChat()?.[0]||'main']:pending),wide:false,unread:pending.length,status:signed?profile.status:'offline',signed,alerts,locale:getUiLocale()}")
 s=one(s,"  window.retro?.sync({wide,unread:unread.size,status:signed?profile.status:'offline',signed,alerts})", "  window.retro?.sync({wide,unread:unread.size,status:signed?profile.status:'offline',signed,alerts,locale:getUiLocale()})")
 s=one(s,"function attachFrame(id:string,w:HTMLElement,view:Window,focus:boolean,mini=false,max=false){\n  const doc=view.document\n", "function attachFrame(id:string,w:HTMLElement,view:Window,focus:boolean,mini=false,max=false){\n  const doc=view.document\n  installUiLanguage(doc)\n")
 return s
})
await edit('desktop/mac/src/desktop.ts',s=>one(s, "status:string,alerts:boolean,signed:boolean", "status:string,alerts:boolean,signed:boolean,locale?:'es'|'en'"))
await edit('web/src/bienvenida.ts',s=>{
 s=one(s,"import { xpChannel } from './xmpp.js'", "import { xpChannel } from './xmpp.js'\nimport {getUiLocale,setUiLocale} from './i18n.js'")
 s=one(s,'<footer>\n   <button data-welcome="off">', '<footer>\n   <button type="button" data-welcome="language" class="xp-welcome-language" title="Cambiar idioma" aria-label="Cambiar idioma">${getUiLocale().toUpperCase()}</button>\n   <button data-welcome="off">')
 s=one(s,"    const action = b.dataset.welcome\n", "    const action = b.dataset.welcome\n    if (action === 'language') {\n      setUiLocale(getUiLocale()==='es'?'en':'es')\n      b.textContent=getUiLocale().toUpperCase()\n      return\n    }\n")
 return s
})
await edit('web/public/bienvenida14.css',s=>s+`\n/* Selector de interfaz moderno, discreto en el pie original de XP. */\n#welcome footer .xp-welcome-language{min-width:34px;padding:3px 6px;border:1px solid #b7d4ec;border-radius:3px;background:#f6faff;color:#184685;font:bold 11px Tahoma,Arial,sans-serif;cursor:pointer}\n#welcome footer .xp-welcome-language:hover{background:#fff}\n`)
await edit('web/public/msn-tray.css',s=>s+`\n/* Apariencia de la antigua barra ES/EN de XP (idioma de interfaz del emulador). */\n#tray .xp-language-button{font-family:Tahoma,Arial,sans-serif;font-size:11px;font-weight:bold;min-width:28px;height:24px;padding:0 3px;margin:0 1px;color:#fff;text-shadow:0 1px #163970;background:transparent;border:1px solid transparent;cursor:pointer}\n#tray .xp-language-button:hover,#tray .xp-language-button:focus-visible{border-color:#89afe5;background:rgba(255,255,255,.15)}\n.language-popup{min-width:132px}.language-popup .language-mark{display:inline-block;width:17px;text-align:center;font-weight:bold}\n`)
await edit('desktop/mac/app/ui/messenger.css',s=>s+`\n/* La preferencia de idioma es una mejora moderna dentro de las opciones históricas. */\n.msn-options .pref-language{margin:8px 0;padding:7px 9px}.msn-options .pref-language select{display:block;width:100%;max-width:245px;margin:5px 0}.msn-options .pref-language p{font-size:11px;color:#56657b;margin:4px 0}\n`)
await edit('web/public/messenger.css',s=>s+`\n/* Idioma de la aplicación, dentro de las opciones de Messenger. */\n.msn-options .pref-language{margin:8px 0;padding:7px 9px}.msn-options .pref-language select{display:block;width:100%;max-width:245px;margin:5px 0}.msn-options .pref-language p{font-size:11px;color:#56657b;margin:4px 0}\n`)
