from pathlib import Path
import re,collections
p=Path(__file__).resolve().parents[1]/'shared/i18n.ts'; s=p.read_text()
extras={
'Principiante':'Beginner','Nuevo':'New','Cómo jugar':'How to Play',
'Acerca de Buscaminas':'About Minesweeper', 'Acerca de Solitario':'About Solitaire',
'Minas restantes':'Mines Remaining','Tiempo transcurrido':'Elapsed Time',
'Tablero de Buscaminas':'Minesweeper Board','Banderas (táctil)':'Flags (Touch)',
'Listo':'Ready','Fin de la partida':'Game Over','Dorso':'Card Back',
'Azul':'Blue','Bordó':'Burgundy','Violeta':'Purple','Partida en pausa':'Game Paused',
'Mazo vacío':'Empty Stock','Descarte vacío':'Empty Waste','Robá del mazo':'Draw from Stock',
'Reciclá el descarte':'Recycle Waste', 'Sin jugadas. Probá deshacer.':'No moves left. Try Undo.',
'Solo admite un rey':'Only a King Can Go Here','Elegí una carta visible':'Choose a Face-Up Card',
'Todavía no va a la base':'That Card Cannot Go to the Foundation Yet',
'Pausa':'Pause','Pausa / continuar':'Pause / Resume','Controles':'Controls',
'Controles clásicos':'Classic Controls','Menú de Pinball':'Pinball Menu',
'Mejor tiempo':'Best Time','Edición':'Edit','Formato':'Format',
'Buscar siguiente':'Find Next', 'Reemplazar…':'Replace…', 'Ir a…':'Go To…',
'Ajuste de línea':'Word Wrap','Hora y fecha':'Time/Date','Barra de estado':'Status Bar',
'Ver la ayuda':'View Help', 'Acerca del Bloc de notas':'About Notepad',
'Texto del Bloc de notas':'Notepad Text','Normal':'Regular','Negrita cursiva':'Bold Italic',
'Selección libre':'Free-Form Select','Selección':'Select','Borrador':'Eraser',
'Relleno con color':'Fill with Color','Seleccionar color':'Pick Color','Lupa':'Magnifier',
'Lápiz':'Pencil','Pincel':'Brush','Aerógrafo':'Airbrush','Línea':'Line','Curva':'Curve',
'Rectángulo':'Rectangle','Polígono':'Polygon','Elipse':'Ellipse',
'Rectángulo redondeado':'Rounded Rectangle','Cuadro de herramientas':'Toolbox','Paleta':'Palette',
'Descubrí las casillas libres. Los números indican minas adyacentes. Clic derecho: bandera, interrogación y casilla vacía. Clic en un número abierto: despejar las casillas vecinas si las banderas coinciden. En pantalla táctil: mantené pulsada una casilla o usá Banderas.':
'Reveal empty squares. Numbers indicate adjacent mines. Right-click to cycle flags, question marks and clear. Click an opened number to uncover adjacent squares when flags match. On touchscreens, press and hold a square or use Flags.',
'Completá las cuatro bases de arriba, del as al rey y por palo.':'Build the four foundations from Ace to King, by suit.',
'En las siete columnas, armá escaleras descendentes alternando rojo y negro. Solo un rey puede ocupar una columna vacía.':'Build descending sequences in the seven columns, alternating red and black. Only a King can fill an empty column.',
'Arrastrá las cartas o tocá una y después su destino. Un doble clic la envía a su base si corresponde.':'Drag cards or tap one then its destination. Double-click to send a card to its foundation when possible.',
'Tocá el mazo para robar. Cuando se vacíe, tocá la flecha para reciclar el descarte.':'Tap the stock to draw. When it is empty, tap the arrow to recycle the waste.',
'Nueva partida':'New Game','Menú':'Menu', 'Mensaje':'Message',
'Fila':'Row', 'columna':'column', 'bandera':'flag', 'interrogación':'question mark',
'cubierta':'covered','alrededor':'adjacent','¡Ganaste!':'You Win!',
}
block=s.split('export const uiEn: Record<string, string> = {',1)[1].split('\n}',1)[0]
keys=set(re.findall(r"'((?:[^'\\]|\\.)*)'\s*:",block))
lines=[]
for k,v in extras.items():
 if k in keys:continue
 # JS single quote syntax, escape \\ and '
 lines.append("  %s:%s,\n"%(repr(k),repr(v)))
print('Adding',len(lines),'translation entries')
s=s.replace('  // Juegos clásicos\n','  // Juegos clásicos\n'+''.join(lines))
s=s.replace('  const withStatus = source.replace(/\\((Disponible|Ausente|Ocupado|Invisible|Desconectado)\\)/g,', '''  const countMatch = /^(Favoritos|En línea|Ausentes|Desconectados|Ocupados) \\((\\d+)\\)$/.exec(source)
  if (countMatch) return (uiEn[countMatch[1]] || countMatch[1]) + ' (' + countMatch[2] + ')'
  const bestTime = /^Mejor tiempo: (\\d+) s$/.exec(source)
  if (bestTime) return 'Best time: ' + bestTime[1] + ' s'
  const mineVictory = /^¡Ganaste! (\\d+) s$/.exec(source)
  if (mineVictory) return 'You win! ' + mineVictory[1] + ' s'
  const withStatus = source.replace(/\\((Disponible|Ausente|Ocupado|Invisible|Desconectado)\\)/g,''')
s=s.replace('const attrSources = new WeakMap<Element,Map<string,LocalizedValue>>()','const attrSources = new WeakMap<Element,Map<string,LocalizedValue>>()\nconst mnemonicSources = new WeakMap<Element,LocalizedValue>()')
s=s.replace('function localizeAttrs(element: Element) {','''function localizeMnemonic(button:Element) {
  if (button.tagName !== 'BUTTON') return
  const u = button.firstElementChild
  if (!u || u.tagName !== 'U' || button.children.length !== 1 || !u.nextSibling || u.nextSibling.nodeType !== Node.TEXT_NODE) return
  const raw = (u.textContent || '') + (u.nextSibling.nodeValue || '')
  const old = mnemonicSources.get(button)
  const spanish = old && (raw === old.es || raw === old.en) ? old.es : raw
  const english = uiText(spanish,'en')
  if (english === spanish) return
  mnemonicSources.set(button,{es:spanish,en:english})
  const target = currentUiLocale === 'en' ? english : spanish
  if (raw !== target) {
    u.textContent = target.slice(0,1)
    u.nextSibling.nodeValue = target.slice(1)
  }
}
function localizeAttrs(element: Element) {''')
s=s.replace('  if (element.closest(noTranslate)) return\n  let saved =','  if (element.closest(noTranslate)) return\n  localizeMnemonic(element)\n  let saved =')
p.write_text(s)
