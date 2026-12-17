/**
 * Herramientas según una captura del cliente 7.5 de 2005 (manual de Hercules).
 * El contenido es la estructura histórica, no una reproducción del servicio MSN.
 * Las acciones retiradas abren información en vez de intentar conectar a Microsoft.
 */
export type ClassicMenuItem=[command:string,label:string,icon?:string,value?:string]
export const classicDivider:ClassicMenuItem=['','']
export function tools75(options:{signed:boolean,onTop:boolean}):ClassicMenuItem[]{
  const menu:ClassicMenuItem[]=[
    ['alwaysTop',(options.onTop?'✓  ':'')+'Siempre visible'],
    classicDivider,
  ]
  if(options.signed)menu.push(
    ['myEmoticons','Mis emoticonos…','happy'],
    ['wallManager','Mis fondos…','mountain'],
    ['avatar','Cambiar imagen para mostrar…','butterfly'],
    ['myWinks','Mis guiños…','wink'],
    classicDivider,
    ['alertsHistory','Ver historial de alertas…','bell'],
    ['msnDirect','Editar configuración de MSN Direct…'],
    classicDivider,
    ['audioVideoSetup','Configuración de audio y vídeo…'],
    ['webcamSettings','Configuración de cámara web…'],
    classicDivider,
    ['billingInfo','Información de facturación…'],
    classicDivider,
  )
  menu.push(['options','Opciones…'])
  return menu
}
export function developerTools(options:{signed:boolean,showPresenceDemo:boolean}):ClassicMenuItem[]{
  if(!options.signed)return []
  return [
    ['simulate','Simular mensaje recibido','2003'],
    ['buzz','Simular zumbido recibido','nudge'],
    ...(options.showPresenceDemo?[['connected','Simular conexión de un contacto','online'] as ClassicMenuItem]:[]),
  ]
}

/**
 * En MSN 7.5, un doble clic rápido sobre los botones Vídeo/Voz
 * no debía iniciar y detener dos sesiones consecutivas (arreglo de 2005).
 * La ventana y la acción se distinguen para no bloquear otro contacto.
 * No afecta menús ni atajos de teclado, sólo a los botones de la barra.
 */
export function createCallButtonGuard(windowMs=560){
  const last=new Map<string,number>()
  return {
    accept(windowId:string,action:string,now:number){
      if(action!=='camera'&&action!=='voice')return true
      if(!windowId || !Number.isFinite(now))return false
      const key=windowId+'\u0000'+action
      const previous=last.get(key)
      if(previous!==undefined&&now>=previous&&now-previous<windowMs)return false
      last.set(key,now)
      if(last.size>100){
        for(const [id,at] of last)if(now-at>windowMs||now<at)last.delete(id)
      }
      return true
    },
    forget(windowId:string){
      for(const key of last.keys())if(key.startsWith(windowId+'\u0000'))last.delete(key)
    },
    reset(){last.clear()}
  }
}
