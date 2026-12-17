import {test} from 'node:test'
import assert from 'node:assert/strict'
import {
  LANGUAGE_STORAGE_KEY, supportedUiLocales, detectUiLocale,
  getInitialUiLocale, getUiLocale, setUiLocale, uiText,
} from '../public/js/i18n.js'

const store = value => ({getItem:key=>key===LANGUAGE_STORAGE_KEY?value:null})

test('El selector ES/EN reconoce idiomas del navegador y sus regiones',()=>{
  assert.deepEqual(supportedUiLocales,['es','en'])
  assert.equal(detectUiLocale(['es-AR','en-US']),'es')
  assert.equal(detectUiLocale(['en-GB','es-AR']),'en')
  assert.equal(detectUiLocale(['fr-FR','es-MX']),'es')
  assert.equal(detectUiLocale(['pt-BR']),'en')
})

test('Preferencia explícita y parámetro de URL antes que el navegador',()=>{
  assert.equal(getInitialUiLocale(store('"en"'),['es-AR']),'en')
  assert.equal(getInitialUiLocale(store('"es"'),['en-US']),'es')
  assert.equal(getInitialUiLocale(store('"es"'),['es-AR'],'?lang=en'),'en')
  assert.equal(getInitialUiLocale(store('"en"'),['en-US'],'?lang=es'),'es')
  assert.equal(getInitialUiLocale(store('{bad'),['es-ES']),'es')
  assert.equal(getInitialUiLocale(null,['es-AR']),'es')
})

test('Traducciones comunes y contenidos dinámicos de MSN',()=>{
  assert.equal(uiText('Inicio','en'),'Start')
  assert.equal(uiText('Inicio','es'),'Inicio')
  assert.equal(uiText('Todos los programas','en'),'All Programs')
  assert.equal(uiText('En línea (34)','en'),'Online (34)')
  assert.equal(uiText('Desconectados (7)','en'),'Offline (7)')
  assert.equal(uiText('Mejor tiempo: 52 s','en'),'Best time: 52 s')
  assert.equal(uiText('¡Ganaste! 12 s','en'),'You win! 12 s')
  assert.equal(uiText('Flor - Conversación','en'),'Flor - Conversation')
  assert.equal(uiText('Maru (Disponible)','en'),'Maru (Online)')
  assert.equal(uiText('Privado y redactado por el usuario','en'),'Privado y redactado por el usuario')
})

test('Cambio de idioma en memoria y validación de valores',()=>{
  const previous=getUiLocale()
  try {
    setUiLocale('en',false)
    assert.equal(getUiLocale(),'en')
    setUiLocale('fr',false)
    assert.equal(getUiLocale(),'en')
    setUiLocale('es',false)
    assert.equal(getUiLocale(),'es')
  } finally {setUiLocale(previous,false)}
})


test('El diccionario no convierte propiedades heredadas ni apodos con estados internos',()=>{
 assert.equal(uiText('constructor','en'),'constructor')
 assert.equal(uiText('Ana (Disponible) (Ocupado)','en'),'Ana (Disponible) (Busy)')
 assert.equal(uiText('✓  Siempre visible','en'),'✓  '+uiText('Siempre visible','en'))
 assert.equal(uiText('FIN DE PARTIDA','en'),'GAME OVER')
})

test('Etiquetas dinámicas de juegos traducidas sin cambiar puntuación ni coordenadas',()=>{
 assert.equal(uiText('Fila 4, columna 8, bandera','en'),'Row 4, column 8, flagged')
 assert.equal(uiText('Puntos 200','en'),'Score 200')
 assert.equal(uiText('Tiempo 1:03','en'),'Time 1:03')
 assert.equal(uiText('Mazo 24 · de a tres','en'),'Stock 24 · draw three')
})
