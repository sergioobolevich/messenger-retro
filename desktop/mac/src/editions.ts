// The version selects a historical UI, never a legacy or unencrypted transport.
// Capability levels correspond to UI generations, not the order in the selector.
// Minor revisions in a generation deliberately inherit its layout and commands.
const baseEditions = ([
  ['msn10','1.0',1999,'Doble clic para conversar. Mensajes en texto simple y estados de presencia.','#000080','#c0c0c0'],
  ['msn20','2.0',1999,'Elegí fuente, color y estilo para los mensajes. Doble clic para conversar.','#0a246a','#dddcd4'],
  ['msn30','3.0',2000,'Voz y envío de archivos. Escribí :) y vas a ver el emoticono al enviar.','#285990','#e8edf2'],
  ['msn46','4.6',2001,'Grupos de contactos, selector de emoticonos y aviso de escritura.','#276bd4','#e8f1ff'],
  ['win47','4.7',2002,'El mensajero integrado en XP, con conversaciones de vídeo y voz.','#3d73ab','#eeefe7'],
  ['msn50','5.0',2002,'Contactos y tareas en dos paneles. Cámara web desde la conversación.','#0b5e9e','#d8edff'],
  ['msn60','6.0',2003,'Imágenes para mostrar, fondos y acceso a juegos desde Iniciar sitio.','#3967b3','#cbddfb'],
  ['msn61','6.1',2003,'Cambiá el color de cada conversación u ocultá el marco y los menús.','#4385b9','#d1ebff'],
  ['msn62','6.2',2004,'Los emoticonos aparecen mientras escribís. Acceso a Diversión y juegos.','#386aa5','#bfd8ff'],
  ['msn70','7.0',2005,'Elegí el estado antes de entrar. Mensaje personal, zumbidos, guiños y dibujos.','#3873ba','#dfedff'],
  ['msn75','7.5',2005,'Mantené F2 para grabar hasta 15 segundos. Fondos dinámicos y clips de voz.','#235ab5','#cadaf4'],
  ['live80','8.0',2006,'Personalizá el color de Messenger y filtrá los contactos mientras escribís.','#0c86ad','#afedfa'],
  ['live81','8.1',2007,'Emoticonos y guiños recientes. Cerrá sesión desde el menú de estado.','#2889bc','#aee5fa'],
  ['live85','8.5',2007,'Estilo de Windows Vista y un nuevo emoticono de conejo.','#386e9a','#bfdef0'],
  ['live09','2009',2009,'Escenas, favoritos, cuatro estados y tamaño de contactos personalizable.','#1299ad','#c8f5f4'],
  ['live11','2011',2011,'Pestañas y vistas compacta o ampliada. Se retiró la escritura a mano.','#187bb7','#e2f4fe'],
  ['live12','2012',2012,'Conserva las pestañas y las novedades de 2011. Elegí entre vista ampliada y compacta.','#297db5','#e4f4ff']
] as const).map(([id,version,year,detail,accent,tint],index)=>{
  const brand=index<3?'MSN Messenger Service':id==='win47'?'Windows Messenger':index>=11?'Windows Live Messenger':'MSN Messenger'
  return { id,year,detail,accent,tint,index,brand,name:brand+' '+version,
    skin:id, family:index<6?'Messenger clásico':index<11?'MSN Messenger':'Windows Live Messenger',
    classic:index<6,backgrounds:index>=6,handwriting:index>=9&&index<15,dynamic:index>=10,
    formatting:index>=1,typing:index>=3,personal:index>=9,inline:index>=8,
    tintChat:index>=7&&index<=10, tintLive:index>=11&&index<=13,
    choosePresence:index>=9, moodIcon:index>=13, gestures:index>=9,
    live:index>=11,recent:index>=12,scenes:index>=14,tabbed:index>=15 }
})
type BaseEdition=typeof baseEditions[number]
type Edition=Omit<BaseEdition,'id'|'year'|'detail'|'accent'|'tint'> & {
  id:string, year:number, detail:string, accent:string, tint:string, revision?:string
}
function variant(parent:BaseEdition['id'], id:string, version:string, year:number, detail:string, revision?:string):Edition {
  const base=baseEditions.find(v=>v.id===parent)!
  return {...base,id,year,name:base.brand+' '+version,detail,revision}
}
const windowsFamily='Windows Messenger'
const additional:Edition[]=[
  variant('msn20','msn21','2.1',2000,'Chat con texto en color y avisos de conexión. Comparte la interfaz de la serie 2.x.','2.1.1047'),
  variant('msn20','msn22','2.2',2000,'Formato de texto y contactos en línea en la interfaz clásica 2.x.','2.2.1053'),
  variant('msn30','msn35','3.5',2000,'Acceso a la bandeja de Hotmail simulada, emoticonos de texto, archivos y voz.'),
  variant('msn30','msn36','3.6',2001,'Revisión de la serie 3.5 con correo simulado y llamadas de voz.'),
  variant('msn46','msn45','4.5',2001,'Organizá la lista en grupos y elegí emoticonos desde la barra del chat.'),
  variant('win47','win40','4.0',2001,'Primera generación de XP. Incluye llamadas de voz y vídeo desde el chat.'),
  variant('win47','win45','4.5',2001,'Ventana de XP con tareas, grupos, voz y vídeo.'),
  variant('win47','win46','4.6',2001,'Tareas de contacto y llamadas en la interfaz de Windows Messenger.'),
  variant('win47','win50','5.0',2003,'Rama de Windows Messenger con diseño sobrio y sin publicidad.'),
  variant('win47','win51','5.1',2004,'Revisión de Windows Messenger 5.0 con la misma disposición de contactos y llamadas.')
]
export const messengerEditions:Edition[]=[...baseEditions,...additional].map(v=>v.id.startsWith('win')?{...v,family:windowsFamily}:v)
  .sort((a,b)=>a.index-b.index||a.id.localeCompare(b.id))
export function messengerEdition(id:string){
  return messengerEditions.find(v=>v.id===id) || messengerEditions.find(v=>v.id==='msn75')!
}
// Keep every route to a command (toolbars, menus, hotkeys and context menus) in sync.
const msnIntroduced:Record<string,number>={
  font:1,file:2,files:2,voice:2,emotes:3,sort:3,camera:4,avatar:6,wall:6,wallManager:6,game:6,
  activities:6,showAv:6,hideAv:6,wallShare:6,wallReset:6,chrome:7,nudge:9,buzz:9,winks:9,
  personal:9,music:9,ink:9,clip:10,favorite:14,scene:14,news:15
}
export function messengerAction(index:number,command:string){
  if(command==='ink'&&index>=15)return false
  if(command==='tint')return index>=7&&index<=13
  return !Object.hasOwn(msnIntroduced,command)||index>=msnIntroduced[command]
}
export function msnToolbarLabel(index:number,command:string){
  switch(command){
    case 'camera':return index<6?'Vídeo':index<10?'Cámara web':'Vídeo'
    case 'voice':return index<10?'Audio':'Voz'
    case 'file':return index<6?'Archivo':index<9?'Enviar archivo':'Enviar archivos'
    case 'activities':return index<8?'Iniciar sitio':index===8?'Diversión y juegos':'Actividades'
    case 'game':return 'Juegos'
    default:return 'Invitar'
  }
}
export function msnStatusName(index:number,status:string,standard:string){
  if(index<14&&status==='online')return 'En línea'
  if(index<14&&status==='invisible')return 'Aparecer como desconectado'
  if(index>=14&&status==='invisible')return 'Desconectado'
  if(index>=14&&['brb','lunch','phone'].includes(status))return status==='phone'?'Ocupado':'Ausente'
  return standard
}
export const msnCooldown=15_000
export function msnCanBuzz(last:number|undefined,now:number){
  return last===undefined||now-last>=msnCooldown
}
export const msnColors=[
  ['Predeterminado',''],['Cielo','#9ad0fc'],['Azul','#749ddd'],['Índigo','#8591cd'],
  ['Lavanda','#b399de'],['Lila','#d5a9ea'],['Rosa','#e392bc'],['Fresa','#ef8f92'],
  ['Durazno','#f5b994'],['Naranja','#f4a25d'],['Trigo','#e8cd94'],['Limón','#e9d87d'],
  ['Manzana','#b9d975'],['Hierba','#92c88c'],['Menta','#83d1b3'],['Turquesa','#75cacc'],
  ['Acero','#91adc4'],['Piedra','#b4b5af'],['Plata','#bfc4d2'],['Grafito','#8492a1']
] as const
export const msnFonts = ['Arial','Tahoma','Verdana','Comic Sans MS','Georgia','Courier New','Times New Roman']
type FontValues={font?:string,size?:number,color?:string,bold?:boolean,italic?:boolean,underline?:boolean}
export function encodeMsnFont(f:FontValues){
  const font=Math.max(0,msnFonts.indexOf(f.font||''))
  const size=Number.isInteger(f.size)&&f.size!>=8&&f.size!<=24?f.size:10
  const color=/^#[a-f0-9]{6}$/i.test(f.color||'')?f.color!.slice(1):'000080'
  return [font,size,color,(f.bold?1:0)+(f.italic?2:0)+(f.underline?4:0)].join('-')
}
export function decodeMsnFont(code:unknown):FontValues|undefined{
  if(typeof code!=='string'||!/^([0-6])-(?:[89]|1\d|2[0-4])-[a-fA-F0-9]{6}-[0-7]$/.test(code))return
  const [face,size,color,flags]=code.split('-')
  return {font:msnFonts[Number(face)],size:Number(size),color:'#'+color,bold:!!(+flags&1),italic:!!(+flags&2),underline:!!(+flags&4)}
}

/** MSN 7.5 movió «Agregar un contacto» desde abajo de la lista hacia arriba. */
export function msnAddContactPlacement(index:number):'top'|'bottom'{
  return index>=10?'top':'bottom'
}
