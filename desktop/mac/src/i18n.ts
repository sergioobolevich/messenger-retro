/**
 * Modern Times MSN — interfaz bilingüe, sin dependencias ni servicios externos.
 * es = texto de referencia; en = traducción. Nunca se traduce el contenido del chat.
 * Las cadenas dinámicas no contempladas se conservan en su idioma original.
 */
export type UiLocale = 'es' | 'en'
export const LANGUAGE_STORAGE_KEY = 'msn-retro-v1:uiLanguage'
export const supportedUiLocales: readonly UiLocale[] = ['es', 'en']

export const uiEn: Record<string, string> = {
  // Windows XP / escritorio
  'Inicio':'Start', 'Todos los programas':'All Programs', 'Programas':'Programs',
  'Accesorios':'Accessories', 'Juegos':'Games', 'Juegos en Internet':'Internet Games',
  'Mi PC':'My Computer', 'Mis documentos':'My Documents', 'Documentos recientes':'Recent Documents',
  'Mis imágenes':'My Pictures', 'Mi música':'My Music', 'Panel de control':'Control Panel',
  'Impresoras y faxes':'Printers and Faxes', 'Ayuda y soporte técnico':'Help and Support',
  'Buscar':'Search', 'Buscar…':'Search…', 'Ejecutar...':'Run…', 'Ejecutar…':'Run…',
  'Conectar a':'Connect To', 'Conexión a Internet':'Internet Connection',
  'Correo electrónico':'E-mail', 'Bloc de notas':'Notepad', 'Explorador de Windows':'Windows Explorer',
  'Cerrar sesión':'Log Off', 'Apagar equipo':'Turn Off Computer', 'Encender equipo':'Turn On Computer',
  'Apagar':'Turn Off', 'Cancelar':'Cancel', 'Aceptar':'OK', 'Aplicar':'Apply',
  'Cerrar':'Close', 'Minimizar':'Minimize', 'Maximizar':'Maximize', 'Restaurar':'Restore',
  'Abrir':'Open', 'Propiedades':'Properties', 'Actualizar':'Refresh', 'Eliminar':'Delete',
  'Nuevo':'New', 'Carpeta':'Folder', 'Atrás':'Back', 'Adelante':'Forward', 'Arriba':'Up',
  'Escritorio':'Desktop', 'Nombre':'Name', 'Tipo':'Type', 'Tamaño':'Size', 'Fecha':'Date',
  'Opciones de carpeta':'Folder Options', 'Ver':'View', 'Vista':'View', 'Iconos':'Icons',
  'Organizar iconos':'Arrange Icons', 'Organizar iconos por':'Arrange Icons By',
  'Alinear a la cuadrícula':'Align to Grid', 'Mostrar iconos del escritorio':'Show Desktop Icons',
  'Configuración':'Settings', 'Preferencias':'Preferences', 'Información':'Information',
  'Idioma':'Language', 'Idioma de la interfaz':'Interface language',
  'Idioma del escritorio':'Desktop language', 'Español':'Spanish', 'Inglés':'English',
  'Seleccionar idioma':'Choose language', 'Cambiar idioma':'Change language',
  'Idioma de Windows XP y Messenger':'Windows XP and Messenger language',
  'Sin conexión a Internet':'Not connected to the Internet',
  'Conectado a Internet':'Connected to the Internet', 'Conectando…':'Connecting…',
  'Conectar':'Connect', 'Desconectar':'Disconnect', 'Conexión':'Connection',
  'Desconectado':'Disconnected', 'Conectado':'Connected',
  'Sin conexión':'Offline', 'Con conexión':'Online',
  'Visitante':'Guest', 'Sesión compartida':'Shared session', 'Contraseña':'Password',
  'Iniciar sesión':'Sign In', 'Iniciar sesión como':'Sign in as',
  'Para comenzar, haga clic en su nombre de usuario':'To begin, click your user name',
  'Usen la misma clave para encontrarse.':'Use the same key to find each other.',
  'Las sesiones compartidas están disponibles en la versión online de Messenger.':'Shared sessions are available in the online Messenger version.',
  'Escribí la contraseña.':'Enter the password.',
  'No se pudo iniciar la sesión compartida. Ingresá por HTTPS e intentá de nuevo.':'Could not join the shared session. Use HTTPS and try again.',
  'Después de iniciar la sesión, puede conectarse a Internet desde el menú Inicio.':'After logging on, you can connect to the Internet from the Start menu.',
  'Windows se está cerrando…':'Windows is shutting down…',
  'Ya podés cerrar la pestaña.':'You can now close this tab.',
  'Bienvenido a Windows XP':'Welcome to Windows XP', 'bienvenido':'welcome',
  'Explorar':'Explore', 'Mi escritorio':'My Desktop', 'Archivos':'Files',
  'Documento de texto':'Text Document', 'Nuevo documento':'New Document',
  'Guardar':'Save', 'Guardar como…':'Save As…', 'Guardar como...':'Save As…',
  'Seleccionar todo':'Select All', 'Cortar':'Cut', 'Copiar':'Copy', 'Pegar':'Paste',
  'Deshacer':'Undo', 'Rehacer':'Redo', 'Imprimir':'Print', 'Salir':'Exit',
  'Archivo':'File', 'Editar':'Edit', 'Herramientas':'Tools', 'Ayuda':'Help',
  'Contenido':'Contents', 'Acerca de…':'About…', 'Acerca de':'About',
  'Buscar un archivo':'Find a File', 'Buscar archivos':'Search Files',
  '(Vacío)':'(Empty)', '(Ninguno)':'(None)', 'Vacío':'Empty',
  'Opciones disponibles':'Available options', 'Enviar':'Send',
  'Volumen':'Volume', 'Silencio':'Mute', 'Silenciar':'Mute', 'Sonido':'Sound',
  'Hora':'Time', 'Fecha y hora':'Date and Time', 'Reloj':'Clock',
  // MSN Messenger, todas las ediciones
  'Contactos':'Contacts', 'Acciones':'Actions', 'Opciones':'Options', 'Opciones…':'Options…',
  'Opciones de Messenger':'Messenger Options', 'Acerca de Messenger Retro':'About Messenger Retro',
  'Acerca de Messenger Retro…':'About Messenger Retro…',
  'Cómo usar Messenger':'How to use Messenger', 'Cerrar aviso':'Dismiss alert',
  'Cambiar el color de Messenger':'Change Messenger Color',
  'Agregar un contacto':'Add a Contact', 'Agregar un contacto…':'Add a Contact…',
  'Administrar contactos':'Manage Contacts', 'Administrar contactos…':'Manage Contacts…',
  'Buscar un contacto':'Find a Contact', 'Buscar contactos':'Find Contacts',
  'Abrir conversación…':'Open Conversation…', 'Abrir conversación':'Open Conversation',
  'Enviar un mensaje':'Send a Message', 'Enviar un mensaje…':'Send a Message…',
  'Enviar un mensaje instantáneo':'Send an Instant Message',
  'Enviar un mensaje instantáneo…':'Send an Instant Message…',
  'Enviar mensaje instantáneo':'Send Instant Message',
  'Correo':'Mail', 'Bandeja de entrada':'Inbox', 'Ver mi correo':'Check My Mail',
  'Cambiar estado':'Change Status', 'Mi estado':'My Status',
  'Disponible':'Online', 'En línea':'Online', 'Ausente':'Away',
  'Ocupado':'Busy', 'Ocupados':'Busy', 'Desconectados':'Offline',
  'Invisible':'Appear Offline', 'No conectado':'Offline', 'No disponible':'Unavailable',
  'Vuelvo enseguida':'Be Right Back', 'Almorzando':'Out to Lunch',
  'Al teléfono':'On the Phone', 'Conectarse':'Sign In',
  'Desconectarse':'Sign Out', 'Estado':'Status',
  'Favoritos':'Favorites', 'Favoritos (2)':'Favorites (2)',
  'En línea (2)':'Online (2)', 'Contactos sin conexión':'Offline Contacts',
  'Mostrar desconectados':'Show Offline Contacts',
  'Organizar por grupos':'Sort by Groups', 'Organizar por estado':'Sort by Status',
  'Grupos':'Groups', 'Grupo':'Group', 'Crear grupo':'Create Group',
  'Organizar contactos':'Sort Contacts', 'Cambiar la organización de los contactos':'Sort Contacts',
  'Mensaje personal':'Personal Message', 'Escribí un mensaje personal':'Type a personal message',
  'Mi perfil…':'My Profile…', 'Mi perfil':'My Profile', 'Editar perfil':'Edit Profile',
  'Cambiar imagen…':'Change Picture…',
  'Cambiar imagen para mostrar':'Change Display Picture',
  'Cambiar imagen para mostrar…':'Change Display Picture…',
  'Imágenes para mostrar':'Display Pictures',
  'Probar sonidos':'Test Sounds', 'Probar sonidos…':'Test Sounds…',
  'Sonidos':'Sounds', 'Sonidos de Messenger':'Messenger Sounds',
  'Silenciar sonidos':'Mute Sounds', 'Activar sonidos':'Enable Sounds',
  'Mensaje recibido':'Message Received', 'Contacto conectado':'Contact Online',
  'Reproducir sonidos':'Play Sounds', 'Mostrar avisos de contactos':'Show Contact Alerts',
  'Sonidos y avisos':'Sounds and Alerts',
  'Mostrar el texto del mensaje en los avisos':'Show Message Text in Alerts',
  'Resaltar en negrita los contactos sin leer':'Bold Contacts with Unread Messages',
  'Sacudir la ventana al recibir zumbidos':'Shake Window When Nudged',
  'Apariencia':'Appearance', 'Versión de Messenger':'Messenger Version',
  'Vista previa':'Preview', 'Agrupar conversaciones en pestañas':'Group Conversations in Tabs',
  'Mensajes':'Messages', 'Demo local':'Local Demo', 'Contactos de prueba':'Demo Contacts',
  'Respuestas automáticas de los contactos':'Automatic Responses from Demo Contacts',
  'Guardar texto de prueba en este equipo':'Save Demo Text on This Computer',
  'El historial de prueba se descarta al salir.':'Demo history is discarded on exit.',
  'Guiños':'Winks', 'Mis guiños…':'My Winks…', 'Guiños predeterminados':'Default Winks',
  'Emoticonos':'Emoticons', 'Mis emoticonos…':'My Emoticons…',
  'Insertar emoticono…':'Insert Emoticon…', 'Insertar emoticono':'Insert Emoticon',
  'Fondos':'Backgrounds', 'Mis fondos…':'My Backgrounds…',
  'Crear fondos…':'Create Backgrounds…', 'Elegir un fondo…':'Choose a Background…',
  'Reproducir automáticamente los guiños que reciba':'Automatically Play Received Winks',
  'Siempre verás los que envíes. Podés volver a reproducirlos desde el historial de la conversación.':'Winks you send are always played. You can replay them from the conversation history.',
  'Enviar un guiño…':'Send a Wink…', 'Enviar un zumbido':'Send a Nudge',
  'Zumbido':'Nudge', 'Zumbidos':'Nudges', 'Galería de guiños…':'Wink Gallery…',
  'Hacer un dibujo':'Draw a Picture', 'Dibujo':'Drawing',
  'Enviar un archivo…':'Send a File…', 'Enviar archivos':'Send Files',
  'Enviar foto':'Send Photo', 'Compartir':'Share',
  'Invitar':'Invite', 'Invitar a un contacto…':'Invite a Contact…',
  'Invitar a la conversación':'Invite to Conversation',
  'Invitar amigos a la sesión…':'Invite Friends to This Session…',
  'Invitar amigos a la sesión':'Invite Friends to This Session',
  'Ver participantes':'View Participants', 'Participantes':'Participants',
  'Para:':'To:', 'Historial':'History', 'Borrar historial…':'Clear History…',
  'Guardar conversación…':'Save Conversation…',
  'Buscar en la conversación…':'Find in Conversation…',
  'Archivos de esta sesión…':'Files from This Session…',
  'Abrir en ventana independiente':'Open in Separate Window',
  'Cambiar la fuente…':'Change Font…', 'Fuente':'Font', 'Color':'Color',
  'Negrita':'Bold', 'Cursiva':'Italic', 'Subrayado':'Underline',
  'Actividades':'Activities',
  'Mostrar marco y barra de menús':'Show Frame and Menu Bar',
  'Ocultar marco y barra de menús':'Hide Frame and Menu Bar',
  'Ocultar imágenes':'Hide Pictures', 'Ver contacto':'View Contact',
  'Cambiar color':'Change Color', 'Bloquear o desbloquear':'Block or Unblock',
  'Bloquear':'Block', 'Desbloquear':'Unblock',
  'Eliminar contacto…':'Delete Contact…', 'Tarjeta del contacto…':'Contact Card…',
  'Editar nombre y grupo…':'Edit Name and Group…',
  'Agregar a favoritos':'Add to Favorites', 'Quitar de favoritos':'Remove from Favorites',
  'Verificar cifrado…':'Verify Encryption…',
  'Iniciar videollamada…':'Start Video Call…',
  'Iniciar una videollamada':'Start a Video Call',
  'Mi cámara':'My Webcam', 'Configuración de cámara web…':'Webcam Settings…',
  'Configuración de audio y vídeo…':'Audio and Video Setup…',
  'Clips de voz':'Voice Clips', 'Voz':'Voice', 'Vídeo':'Video', 'Cámara':'Camera',
  'Enviar al soltar F2 en chats individuales':'Send on Releasing F2 in One-to-One Chats',
  'Solo durante esta sesión. Esc cancela. La conexión directa puede revelar tu IP.':'Only for this session. Esc cancels. A direct connection may reveal your IP.',
  'Ver historial de alertas…':'View Alert History…',
  'Editar configuración de MSN Direct…':'Edit MSN Direct Settings…',
  'Información de facturación…':'Billing Information…',
  'Siempre visible':'Always on Top',
  'Simular mensaje recibido':'Simulate Received Message',
  'Simular zumbido recibido':'Simulate Received Nudge',
  'Simular conexión de un contacto':'Simulate Contact Signing In',
  'Nueva conversación':'New Conversation', 'Conversación':'Conversation',
  'Usados recientemente':'Recently Used', 'No hay mensajes':'No Messages',
  'Escribí un mensaje':'Type a message', 'Escribe un mensaje':'Type a message',
  'Escribe un mensaje aquí':'Type a message here',
  'Enviar mensaje':'Send Message', 'Enviar dibujo':'Send Drawing',
  'Probar sin conexión':'Try Offline', 'Con mi celular':'With My Phone',
  'Conectarme como':'Sign In As', 'Cambiar número':'Change Number',
  'Celular con código de país':'Phone Number with Country Code',
  'Código del SMS':'SMS Code', 'Apodo en Messenger':'Messenger Nickname',
  'Dirección de correo electrónico':'E-mail Address',
  'Contraseña de Visitante':'Guest Password',
  'Cambiar de sesión':'Switch Session',
  'Reproducir':'Play', 'Pausar':'Pause', 'Continuar':'Resume',
  'Reiniciar':'Restart', 'Pantalla completa':'Full Screen',
  'Mostrar novedades':'Show Updates', 'Ver novedades':'View Updates',
  'Novedades':'Updates', 'Cambiar a vista compacta':'Switch to Compact View',
  'Compacta':'Compact', 'Perfil':'Profile', 'Vista compacta':'Compact View',
  'Ajustes':'Settings', 'Idioma de Messenger':'Messenger Language',
  'Elegí el idioma de la interfaz':'Choose the Interface Language',
  'El idioma no cambia el teclado ni traduce los mensajes.':'This setting does not change the keyboard or translate chat messages.',
  'La preferencia se guarda en este dispositivo.':'Your preference is saved on this device.',
  'Idioma de la aplicación':'App Language',
  'Leer mensajes pendientes':'Read Pending Messages', 'Abrir Messenger':'Open Messenger',
  'Salir de Messenger Retro':'Quit Messenger Retro',
  'Ocultar Messenger Retro':'Hide Messenger Retro', 'Ventana':'Window', 'Cerrar ventana':'Close Window',
  'Sin sesión':'Signed Out', 'conversación':'conversation', 'conversaciones':'conversations',
  'sin leer':'unread', 'Seleccionar':'Select', 'Continuar como visitante':'Continue as Guest',
  'Tipo de sesión':'Session Type', 'Contraseña o enlace de invitación':'Password or Invitation Link',
  'Solo verás a quienes usen esta clave.':'Only people using this key will appear.',
  'Tu apodo será visible para los demás visitantes.':'Other visitors will be able to see your nickname.',
  'Modo local · Contactos de prueba':'Offline Mode · Demo Contacts',
  '¿Querés cerrar sesión? Se perderán los mensajes y archivos que no hayas guardado.':'Sign out? Unsaved messages and files will be lost.',
  // Juegos clásicos
  'Principiante':'Beginner',
  'Cómo jugar':'How to Play',
  'Acerca de Buscaminas':'About Minesweeper',
  'Acerca de Solitario':'About Solitaire',
  'Minas restantes':'Mines Remaining',
  'Tiempo transcurrido':'Elapsed Time',
  'Tablero de Buscaminas':'Minesweeper Board',
  'Banderas (táctil)':'Flags (Touch)',
  'Listo':'Ready',
  'Fin de la partida':'Game Over',
  'Dorso':'Card Back',
  'Azul':'Blue',
  'Bordó':'Burgundy',
  'Violeta':'Purple',
  'Partida en pausa':'Game Paused',
  'Mazo vacío':'Empty Stock',
  'Descarte vacío':'Empty Waste',
  'Robá del mazo':'Draw from Stock',
  'Reciclá el descarte':'Recycle Waste',
  'Sin jugadas. Probá deshacer.':'No moves left. Try Undo.',
  'Solo admite un rey':'Only a King Can Go Here',
  'Elegí una carta visible':'Choose a Face-Up Card',
  'Todavía no va a la base':'That Card Cannot Go to the Foundation Yet',
  'Pausa':'Pause',
  'Pausa / continuar':'Pause / Resume',
  'Controles':'Controls',
  'Controles clásicos':'Classic Controls',
  'Menú de Pinball':'Pinball Menu',
  'Mejor tiempo':'Best Time',
  'Edición':'Edit',
  'Formato':'Format',
  'Buscar siguiente':'Find Next',
  'Reemplazar…':'Replace…',
  'Ir a…':'Go To…',
  'Ajuste de línea':'Word Wrap',
  'Hora y fecha':'Time/Date',
  'Barra de estado':'Status Bar',
  'Ver la ayuda':'View Help',
  'Acerca del Bloc de notas':'About Notepad',
  'Texto del Bloc de notas':'Notepad Text',
  'Normal':'Regular',
  'Negrita cursiva':'Bold Italic',
  'Selección libre':'Free-Form Select',
  'Selección':'Select',
  'Borrador':'Eraser',
  'Relleno con color':'Fill with Color',
  'Seleccionar color':'Pick Color',
  'Lupa':'Magnifier',
  'Lápiz':'Pencil',
  'Pincel':'Brush',
  'Aerógrafo':'Airbrush',
  'Línea':'Line',
  'Curva':'Curve',
  'Rectángulo':'Rectangle',
  'Polígono':'Polygon',
  'Elipse':'Ellipse',
  'Rectángulo redondeado':'Rounded Rectangle',
  'Cuadro de herramientas':'Toolbox',
  'Paleta':'Palette',
  'Descubrí las casillas libres. Los números indican minas adyacentes. Clic derecho: bandera, interrogación y casilla vacía. Clic en un número abierto: despejar las casillas vecinas si las banderas coinciden. En pantalla táctil: mantené pulsada una casilla o usá Banderas.':'Reveal empty squares. Numbers indicate adjacent mines. Right-click to cycle flags, question marks and clear. Click an opened number to uncover adjacent squares when flags match. On touchscreens, press and hold a square or use Flags.',
  'Completá las cuatro bases de arriba, del as al rey y por palo.':'Build the four foundations from Ace to King, by suit.',
  'En las siete columnas, armá escaleras descendentes alternando rojo y negro. Solo un rey puede ocupar una columna vacía.':'Build descending sequences in the seven columns, alternating red and black. Only a King can fill an empty column.',
  'Arrastrá las cartas o tocá una y después su destino. Un doble clic la envía a su base si corresponde.':'Drag cards or tap one then its destination. Double-click to send a card to its foundation when possible.',
  'Tocá el mazo para robar. Cuando se vacíe, tocá la flecha para reciclar el descarte.':'Tap the stock to draw. When it is empty, tap the arrow to recycle the waste.',
  'Menú':'Menu',
  'Mensaje':'Message',
  'Fila':'Row',
  'columna':'column',
  'bandera':'flag',
  'interrogación':'question mark',
  'cubierta':'covered',
  'alrededor':'adjacent',
  'Buscaminas':'Minesweeper', 'Solitario':'Solitaire', 'Pinball':'Pinball',
  'Pinball · Órbita 2000':'Pinball · Orbit 2000',
  'Fácil':'Beginner', 'Intermedio':'Intermediate', 'Experto':'Expert',
  'Personalizado…':'Custom…', 'Personalizado':'Custom',
  'Mejores tiempos…':'Best Times…', 'Mejores tiempos':'Best Times',
  'Nueva partida':'New Game', 'Partida nueva':'New Game',
  'Marcar':'Mark', 'Marcas':'Marks', 'Marcas (?)':'Marks (?)',
  'Casillas':'Squares', 'Minas':'Mines', 'Tiempo':'Time', 'Puntaje':'Score',
  'Puntuación':'Score', 'Puntos':'Points', 'Vidas':'Lives',
  'Lanzar bola':'Launch Ball', 'Lanzar':'Launch',
  'Juego':'Game', 'Opciones de juego':'Game Options',
  'Repartir':'Deal', 'Sacar carta':'Draw Card', 'Cartas':'Cards',
  'Mazo':'Stock', 'Baraja':'Deck', 'Reverso':'Card Back',
  'Repartir de una carta':'Draw One', 'Repartir de tres cartas':'Draw Three',
  'Estadísticas':'Statistics', 'Ganaste':'You Win',
  '¡Ganaste!':'You Win!', 'Perdiste':'You Lose',
  '¡Perdiste!':'You Lose!', 'Fin del juego':'Game Over',
  'Aceptar y seguir':'OK and Continue',
  // Dispositivos, red y administración
  'Red':'Network', 'Configuración de red':'Network Settings',
  'Marcar teléfono':'Dial', 'Módem':'Modem', 'Banda ancha':'Broadband',
  'Volver':'Back', 'Siguiente':'Next', 'Finalizar':'Finish',
  'Correo nuevo':'New Mail', 'Enviar a':'Send To',
  'Cambiar escena':'Change Scene',
  'Elegí la escena que van a ver tus contactos en Windows Live Messenger.':'Choose the scene your contacts will see in Windows Live Messenger.',
  'Escuchando':'Listening To', 'Mostrar lo que estoy escuchando':'Show What I’m Listening To',
  'Ninguna':'None', 'Sí':'Yes', 'No':'No',
  // Additional English UI, historical edition descriptions and contextual help.
  'Tu sesión compartida de Messenger':'Your Shared Messenger Session',
  'Invitá a tus amigos. Quien tenga el enlace podrá entrar directamente a esta sesión, sin escribir la contraseña.':'Invite your friends. Anyone with this link can join your session without entering a password.',
  'Al abrir este enlace entrarán directamente a tu sesión compartida de Windows XP. Cualquiera que lo reciba puede entrar. Compartilo solo con personas de confianza.':'Opening this link joins your shared Windows XP session. Anyone with the link can enter. Only share it with people you trust.',
  'Compartir fondo':'Share Background',
  'Se enviará una invitación. Cada persona puede aceptar o rechazar el fondo.':'An invitation will be sent. Each person can accept or decline the background.',
  'Al compartir tu imagen se usará una conexión directa que puede revelar tu IP.':'Sharing your picture uses a direct connection that may reveal your IP address.',
  'Fondos de conversación':'Conversation Backgrounds',
  'Las imágenes que agregues se borran al cerrar sesión.':'Images you add are deleted when you sign out.',
  'Se enviará la imagen a quienes la acepten. La conexión directa puede revelar tu IP.':'The image will be sent to people who accept it. A direct connection may reveal your IP address.',
  'Iniciando sesión...':'Signing in...',
  'Para conversar en grupo, entrá con otras personas a la misma sesión de XP y abrí un chat con una de ellas.':'To start a group conversation, join the same XP session as other people and open a chat with one of them.',
  'No hay más personas disponibles en tu sesión. Cuando se conecte alguien más, podrás invitarlo desde aquí.':'No other people are available in your session. When someone joins, you can invite them from here.',
  'Seleccioná las personas que querés invitar a esta conversación.':'Select the people you want to invite to this conversation.',
  'Para llamar necesitás otro usuario conectado a la misma sesión. Los contactos de prueba no atienden llamadas.':'To make a call, another user must be connected to the same session. Demo contacts cannot answer calls.',
  'Todavía no hay otros participantes en esta conversación.':'There are no other participants in this conversation yet.',
  'El contacto salió de Windows XP.':'The contact has left Windows XP.',
  'El contacto salió de Messenger.':'The contact has left Messenger.',
  'El contacto está sin conexión. El mensaje quedará en el historial local.':'The contact is offline. Your message will remain in the local conversation history.',
  'Tu turno. Jugás con X.':'Your turn. You are X.',
  '¿Desea cerrar la sesión de Visitante?':'Do you want to log off Guest?',
  'Se cerrarán todas las ventanas. Guardá tus archivos antes de continuar.':'All windows will close. Save your files before continuing.',
  'Cerrar sesión de Windows':'Log Off Windows',
  'Al compartir, el título reemplaza tu mensaje personal. Puede incluir nombres de archivos de tu PC.':'When sharing, the title replaces your personal message. It may include names of files on your computer.',
  'Todavía no hay alertas en esta sesión.':'There are no alerts in this session yet.',
  'MSN Direct era un servicio de Microsoft de la época. Ya no existe y no se conecta a ningún servidor en este emulador.':'MSN Direct was a Microsoft service of that era. It no longer exists and this emulator does not contact its servers.',
  'Permití cámara y micrófono desde el navegador cuando iniciás una llamada. Usá los controles de la conversación para comprobar el audio y la imagen. Los dispositivos se liberan al terminar.':'Allow browser access to the camera and microphone when starting a call. Use the conversation controls to test audio and video. Devices are released when the call ends.',
  'La cámara se configura desde los permisos del navegador y los controles de videollamada. No se inicia automáticamente.':'Camera settings use browser permissions and video-call controls. The camera never starts automatically.',
  'Elegí un evento para escuchar el sonido.':'Choose an event to preview its sound.',
  'El código cambia al volver a entrar a XP. El apodo por sí solo no confirma la identidad.':'The code changes whenever you re-enter XP. A nickname alone does not verify identity.',
  'Elegí una imagen JPG, PNG o WebP, o un audio MP3, WAV, Ogg, WebM o M4A de hasta 2 minutos. Máximo 8 MB por archivo.':'Choose a JPG, PNG, or WebP image, or MP3, WAV, Ogg, WebM, or M4A audio up to 2 minutes. Maximum 8 MB per file.',
  'El archivo se vuelve a codificar en tu navegador. Cada destinatario debe aceptar la conexión directa, que puede revelar tu IP. El archivo se pierde al cerrar sesión.':'The file is re-encoded in your browser. Each recipient must accept a direct connection, which may reveal your IP address. Files are lost when you sign out.',
  'Con un contacto de prueba solo verás una vista previa local.':'With a demo contact you will only see a local preview.',
  'No tenés mensajes nuevos.':'You have no new messages.',
  'El correo está simulado en esta versión.':'Mail is simulated in this version.',
  'Microsoft, Windows, Windows XP, MSN y Windows Live son marcas de Microsoft Corporation. Proyecto independiente, sin afiliación con Microsoft. El arte y los sonidos de Windows XP y MSN pertenecen a Microsoft; los demás recursos, a sus autores (ver CREDITS.md).':'Microsoft, Windows, Windows XP, MSN and Windows Live are trademarks of Microsoft Corporation. Independent project, not affiliated with Microsoft. Windows XP and MSN artwork and sounds belong to Microsoft; other assets belong to their respective authors (see CREDITS.md).',
  'Hecho por Sergio Obolevich':'Made by Sergio Obolevich',
  'Abre un sitio externo en otra pestaña.':'Opens an external website in another tab.',
  'El enlace es de otra sesión. Al cambiar se cerrará este escritorio y perderás los adjuntos sin guardar.':'This link belongs to a different session. Switching closes this desktop and you will lose unsaved attachments.',
  'Los enlaces abren otra pestaña con su propio sonido.':'Links open a separate tab with its own audio.',
  'Doble clic para conversar. Mensajes en texto simple y estados de presencia.':'Double-click to chat. Plain-text messages and presence states.',
  'Elegí fuente, color y estilo para los mensajes. Doble clic para conversar.':'Choose message font, color, and style. Double-click to chat.',
  'Voz y envío de archivos. Escribí :) y vas a ver el emoticono al enviar.':'Voice and file transfers. Type :) to see an emoticon when you send.',
  'Grupos de contactos, selector de emoticonos y aviso de escritura.':'Contact groups, emoticon picker, and typing notifications.',
  'El mensajero integrado en XP, con conversaciones de vídeo y voz.':'The messenger built into XP, with video and voice conversations.',
  'Contactos y tareas en dos paneles. Cámara web desde la conversación.':'Contacts and tasks in two panels. Webcam from the conversation window.',
  'Imágenes para mostrar, fondos y acceso a juegos desde Iniciar sitio.':'Display pictures, backgrounds, and access to games from Launch Site.',
  'Elegí el estado antes de entrar. Mensaje personal, zumbidos, guiños y dibujos.':'Choose your status before signing in. Personal messages, nudges, winks, and drawings.',
  'Mantené F2 para grabar hasta 15 segundos. Fondos dinámicos y clips de voz.':'Hold F2 to record up to 15 seconds. Dynamic backgrounds and voice clips.',
  'Personalizá el color de Messenger y filtrá los contactos mientras escribís.':'Customize Messenger colors and filter contacts as you type.',
  'Emoticonos y guiños recientes. Cerrá sesión desde el menú de estado.':'Recently used emoticons and winks. Sign out from the status menu.',
  'Estilo de Windows Vista y un nuevo emoticono de conejo.':'Windows Vista style and a new rabbit emoticon.',
  'Escenas, favoritos, cuatro estados y tamaño de contactos personalizable.':'Scenes, Favorites, four presence states, and adjustable contact sizes.',
  'Pestañas y vistas compacta o ampliada. Se retiró la escritura a mano.':'Tabbed conversations and compact or expanded layouts. Handwriting was removed.',
  'Conserva las pestañas y las novedades de 2011. Elegí entre vista ampliada y compacta.':'Keeps tabs and the 2011 features. Choose expanded or compact view.',
  'Elegí Archivo → Cerrar sesión para ver el inicio.':'Choose File → Sign Out to return to the sign-in screen.',
  'Tu apodo es visible en esta sesión':'Your nickname is visible in this session',
  'Visitante · Modo local':'Guest · Local Mode',
  'No hay contactos para mostrar.':'No contacts to display.',
  'No hay contactos conectados.':'No contacts online.',
  'Sin resultados.':'No results.',
  'Un contacto':'A Contact',
  'Contactos conectados':'Online Contacts',
  'Mostrar todos los contactos':'Show All Contacts',
  'Todos los contactos':'All Contacts',
  'Otros contactos':'Other Contacts',
  'Ordenar por nombre':'Sort by Name',
  'Ordenar por grupos':'Sort by Groups',
  'Ordenar por estado':'Sort by Status',
  'Lista de contactos':'Contact List',
  'Solicitando código…':'Requesting Code…',
  'Ingresá el número completo con + y el código de país.':'Enter your full phone number, including + and country code.',
  'No se pudo iniciar la sesión. Intentá de nuevo.':'Could not sign in. Please try again.',
  'Conversaciones abiertas':'Open Conversations',
  'FIN DE PARTIDA':'GAME OVER',
  'BOLA PERDIDA':'BALL LOST',
  'SOLTÁ PARA LANZAR':'RELEASE TO LAUNCH',
  'MANTENÉ ESPACIO':'HOLD SPACE',
  '¡IMPACTO!':'HIT!',
  'PAUSA':'PAUSED',
  'Tocá Pausa o pulsá P para seguir':'Tap Pause or press P to resume',
  'Preparando la próxima bola…':'Preparing the next ball…',
  'Tocá el tablero o pulsá espacio':'Tap the table or press Space',
  'L A N Z A M I E N T O':'L A U N C H',
  'ÓRBITA':'ORBIT',
  'ÓRBITA  2000':'ORBIT  2000',
  'Activá los 3 objetivos':'Hit all 3 targets',
  'OBJETIVO':'MISSION',
  'Órbita 2000. Flechas para mover las paletas y espacio para lanzar.':'Orbit 2000. Use the arrow keys for flippers and Space to launch.',
  'Mantené espacio y soltá para lanzar.':'Hold Space and release to launch.',
  'También funcionan ← → y los controles táctiles.':'The arrow keys and touch controls work too.',
  'Golpeá los 3 objetivos violetas para subir de rango.':'Hit all 3 purple targets to advance in rank.',
  'Encendé las estrellas para duplicar puntos.':'Light the stars to double points.',
  'Sacudir mesa a la izquierda (X)':'Nudge table left (X)',
  'Sacudir mesa a la derecha (.)':'Nudge table right (.)',
  'Z / · Paletas':'Z / · Flippers',
  'X · Golpe':'X · Nudge',
  'Golpe · .':'Nudge · .',
  'Acerca de Órbita 2000':'About Orbit 2000',
  'Mejores puntuaciones':'High Scores',
  'Escribí la contraseña o pegá el enlace de invitación.':'Enter the password or paste an invitation link.',
  'El enlace no es válido. Pegá la invitación completa de Messenger Retro.':'Invalid link. Paste the complete Messenger Retro invitation.',
  'La contraseña admite hasta 256 caracteres.':'The password can contain up to 256 characters.',
  'La sesión compartida requiere una conexión segura.':'A shared session requires a secure connection.',
  'Clip de voz. Mantené pulsado para grabar.':'Voice clip. Press and hold to record.',
  'Mensaje sin leer':'Unread message',
  'Bloqueaste a este contacto.':'You blocked this contact.',
  'Cifrado de extremo a extremo.':'End-to-end encryption.',
  'Cada participante recibe una copia cifrada para su sesión.':'Each participant receives an encrypted copy for their session.',
  'Verificar cifrado':'Verify encryption',
  'Nunca reveles tus contraseñas o números de tarjetas de crédito en una conversación de mensajes instantáneos.':'Never reveal your passwords or credit card numbers in an instant message conversation.',
  'Alto':'Height',
  'Ancho':'Width',
  'Restablecer récords':'Reset High Scores',
  'Nuevo juego':'New Game',
  'Sin récord':'No Record',
  'Reverso de cartas':'Card Back',
  'Robar una carta':'Draw One',
  'Robar tres cartas':'Draw Three',
  'Campo personalizado':'Custom Minefield',
  'Dejá al menos nueve casillas libres y respetá los límites del tablero.':'Leave at least nine cells free and observe the board limits.',
  'Buscaminas para XP':'Minesweeper for XP',
  'Pista':'Hint',
  'Tablero de Solitario':'Solitaire board',
  'Reiniciar reparto':'Restart deal',
  'Pausar la partida':'Pause the game',
  'Ver una pista (H)':'Show a hint (H)',
  'Deshacer (Ctrl+Z)':'Undo (Ctrl+Z)',
  'Cómo jugar  F1':'How to play  F1',
  'Otra partida':'New game',
  'Ver mesa':'View table',
  'Recreación de las reglas y la interfaz clásica de Windows XP. Dibujos y sonidos creados para Modern Times MSN.':'Recreation of the rules and classic Windows XP interface. Artwork and sounds created for Modern Times MSN.',
  'Destapá todas las casillas sin minas. Marcá las minas con el botón derecho o manteniendo pulsado. El botón central reinicia la partida. F2 también reinicia.':'Uncover all safe cells. Right-click or press and hold to flag mines. The face button restarts the game, as does F2.',
  'Clic izquierdo para descubrir; clic derecho para marcar. Las marcas de interrogación se pueden desactivar desde Juego.':'Left-click to uncover; right-click to mark. Question marks can be disabled from Game.',
  'Tu navegador no permite pantalla completa en esta ventana.':'Your browser does not allow fullscreen in this window.',
  'Mesa original inspirada en los juegos de pinball incluidos con Windows XP. No contiene gráficos ni sonidos de 3D Pinball: Space Cadet.':'An original table inspired by Windows XP pinball games. It contains no artwork or sounds from 3D Pinball: Space Cadet.',
}

/** Browser/OS language, with an explicit preference taking precedence. */
export function detectUiLocale(languages: readonly string[] = []): UiLocale {
  for (const value of languages) {
    const lang = String(value || '').trim().toLowerCase().replaceAll('_', '-')
    if (lang === 'es' || lang.startsWith('es-')) return 'es'
    if (lang === 'en' || lang.startsWith('en-')) return 'en'
  }
  return 'en'
}
function validLocale(value: unknown): value is UiLocale { return value === 'es' || value === 'en' }
export function getInitialUiLocale(storage: { getItem(key:string):string|null } | null,
    languages: readonly string[] = [], query = ''): UiLocale {
  const requested = new URLSearchParams(query).get('lang')
  if (validLocale(requested)) return requested
  try {
    const preferred = JSON.parse(storage?.getItem(LANGUAGE_STORAGE_KEY) || 'null')
    if (validLocale(preferred)) return preferred
  } catch { /* Storage can be disabled */ }
  return detectUiLocale(languages)
}
const browserLanguages = typeof navigator !== 'undefined' ?
  [...(navigator.languages || []), navigator.language].filter(Boolean) : []
function browserStorage() {
  try { return typeof localStorage === 'undefined' ? null : localStorage }
  catch { return null } // Files/embedded browsing or privacy settings can deny storage access.
}
let currentUiLocale: UiLocale = getInitialUiLocale(
  browserStorage(),
  browserLanguages,
  typeof location === 'undefined' ? '' : location.search,
)
export const getUiLocale = (): UiLocale => currentUiLocale
export function uiText(source: string, locale: UiLocale = currentUiLocale): string {
  if (locale === 'es') return source
  if(source.startsWith('✓  '))return '✓  '+uiText(source.slice(3),locale)
  const direct = Object.hasOwn(uiEn, source) ? uiEn[source] : undefined
  if (direct) return direct
  // Dynamic labels: do not touch names, message bodies or user text.
  const mineCell=/^Fila (\d+), columna (\d+), (bandera|interrogación|cubierta|\d+ alrededor)$/.exec(source)
  if(mineCell){const state=mineCell[3];return 'Row '+mineCell[1]+', column '+mineCell[2]+', '+(state==='bandera'?'flagged':state==='interrogación'?'question mark':state==='cubierta'?'covered':state.replace(' alrededor',' adjacent mines'))}
  const solScore=/^Puntos (\d+)$/.exec(source);if(solScore)return 'Score '+solScore[1]
  const solTime=/^Tiempo (\d+:\d{2})$/.exec(source);if(solTime)return 'Time '+solTime[1]
  const solStockLabel=/^Mazo (\d+) · (de a una|de a tres)$/.exec(source);if(solStockLabel)return 'Stock '+solStockLabel[1]+' · '+(solStockLabel[2]==='de a una'?'draw one':'draw three')
  const countMatch = /^(Favoritos|En línea|Ausentes|Desconectados|Ocupados|Sin conexión|Participantes) \((\d+(?:\/\d+)?)\)$/.exec(source)
  if (countMatch) return (uiEn[countMatch[1]] || countMatch[1]) + ' (' + countMatch[2] + ')'
  const bestTime = /^Mejor tiempo: (\d+) s$/.exec(source)
  if (bestTime) return 'Best time: ' + bestTime[1] + ' s'
  const mineVictory = /^¡Ganaste! (\d+) s$/.exec(source)
  if (mineVictory) return 'You win! ' + mineVictory[1] + ' s'
  const mission = /^Objetivos: (\d+)\/3$/.exec(source)
  if (mission) return 'Targets: '+mission[1]+'/3'
  const rank = /^Rango: (.+)$/.exec(source)
  if (rank) return 'Rank: '+(Object.hasOwn(uiEn,rank[1])?uiEn[rank[1]]:rank[1])
  const card = /^([A2-9JQK]|10) de (picas|corazones|tréboles|diamantes)$/.exec(source)
  if (card) return card[1]+' of '+({picas:'spades',corazones:'hearts',tréboles:'clubs',diamantes:'diamonds'} as Record<string,string>)[card[2]]
  const withStatus = source.replace(/\((Disponible|Ausente|Ocupado|Invisible|Desconectado)\)$/,
    (_all,status:string) => '(' + (uiEn[status] || status) + ')')
  if (withStatus !== source) return withStatus
  const match = /^(.*?)((?:\s*[-–·]\s*)Conversación)$/.exec(source)
  if (match) return match[1] + match[2].replace('Conversación', 'Conversation')
  return source
}

// Exact-match translations prevent modifying user-authored messages.
type LocalizedValue = { es:string, en:string }
const textSources = new WeakMap<Text,LocalizedValue>()
const attrSources = new WeakMap<Element,Map<string,LocalizedValue>>()
const mnemonicSources = new WeakMap<Element,LocalizedValue>()
const attrs = ['title','aria-label','placeholder','alt'] as const
const noTranslate = 'script,style,code,pre,textarea,[contenteditable],.message-body,.msg-text,.rich-text,.personal,.friend em,.start-user strong,.nick b,.news-person b,.live-preview section b,.sign-email,.user-content,[data-i18n-ignore],.room-person span,.msn-tab[data-i18n-ignore],.phone-name'
// Opt in only system-generated UI within a conversation. User messages always stay literal.
function blockedTranslation(element: Element) {
  if (element.closest(noTranslate)) return true
  const log=element.closest('.log')
  const ui=element.closest('[data-i18n-ui]')
  return !!log && !(ui && log.contains(ui))
}
const translationObservers = new Map<Document,MutationObserver>()

function localizeText(node: Text) {
  const parent = node.parentElement
  if (!parent || blockedTranslation(parent)) return
  const raw = node.nodeValue || ''
  const old = textSources.get(node)
  const prefix = raw.match(/^\s*/)?.[0] || ''
  const suffix = raw.match(/\s*$/)?.[0] || ''
  const stripped = raw.trim()
  const spanish = old && (stripped === old.en || stripped === old.es) ? old.es : stripped
  if (!spanish) return
  // Windows XP uses “Log Off”; Messenger used “Sign Out”.
  const messengerSignOut = spanish === 'Cerrar sesión' && !!parent.closest('[data-act="logout"],[data-msn-command="logout"]')
  const english = messengerSignOut ? 'Sign Out' : uiText(spanish,'en')
  if (english === spanish) return
  textSources.set(node,{es:spanish,en:english})
  const target = currentUiLocale === 'en' ? english : spanish
  const result = prefix + target + suffix
  if (raw !== result) node.nodeValue = result
}
function localizeMnemonic(button:Element) {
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
function localizeAttrs(element: Element) {
  if (blockedTranslation(element)) return
  localizeMnemonic(element)
  let saved = attrSources.get(element)
  for (const attr of attrs) {
    const raw = element.getAttribute(attr)
    if (!raw) continue
    const old = saved?.get(attr)
    const spanish = old && (raw === old.es || raw === old.en) ? old.es : raw
    const english = uiText(spanish,'en')
    if (spanish === english) continue
    if (!saved) { saved = new Map(); attrSources.set(element,saved) }
    saved.set(attr,{es:spanish,en:english})
    const desired = currentUiLocale === 'en' ? english : spanish
    if (raw !== desired) element.setAttribute(attr,desired)
  }
}
export function applyUiLanguage(root: ParentNode = document) {
  if ('querySelectorAll' in root) {
    if (root instanceof Element) localizeAttrs(root)
    const ownerDocument = root instanceof Document ? root : (root as Node).ownerDocument || document
    const walker = ownerDocument.createTreeWalker(root as Node,NodeFilter.SHOW_TEXT)
    let next:Node|null
    while ((next=walker.nextNode())) localizeText(next as Text)
    const elements = root.querySelectorAll('*')
    for (const el of elements) localizeAttrs(el)
  }
}
function updateDocumentLanguage(doc:Document) {
  doc.documentElement.lang=currentUiLocale==='es'?'es-AR':'en'
  doc.documentElement.dataset.uiLanguage=currentUiLocale
  if(doc.body)applyUiLanguage(doc.body)
}
export function setUiLocale(locale: UiLocale, persist = true) {
  if (!validLocale(locale)) return
  currentUiLocale=locale
  for (const doc of translationObservers.keys()) updateDocumentLanguage(doc)
  if (typeof document !== 'undefined' && !translationObservers.has(document)) updateDocumentLanguage(document)
  if (persist) {
    try { localStorage.setItem(LANGUAGE_STORAGE_KEY,JSON.stringify(locale)) } catch { /* Continue in memory */ }
  }
  if (typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('msn-ui-language',{detail:locale}))
}
export function installUiLanguage(doc:Document = document) {
  if (typeof document === 'undefined') return
  updateDocumentLanguage(doc)
  if (translationObservers.has(doc)) return
  // Translate only affected nodes, not the entire desktop on every timer tick.
  const observer=new MutationObserver(records => {
    const roots=new Set<Element>(), texts=new Set<Text>(), attributes=new Set<Element>()
    for(const mutation of records){
      if(mutation.type==='characterData'){
        const node=mutation.target as Text
        texts.add(node)
        const mnemonic=node.parentElement?.closest('button')
        if(mnemonic?.firstElementChild?.tagName==='U')roots.add(mnemonic)
      }else if(mutation.type==='attributes')attributes.add(mutation.target as Element)
      else{
        const target=mutation.target
        if(target.nodeType===1 && (target as Element).tagName==='BUTTON') roots.add(target as Element)
        for(const node of mutation.addedNodes){
          if(node.nodeType===1)roots.add(node as Element)
          else if(node.nodeType===3)texts.add(node as Text)
        }
      }
    }
    for(const root of roots){
      if(!root.isConnected)continue
      let covered=false
      for(let parent=root.parentElement;parent;parent=parent.parentElement){
        if(roots.has(parent)){covered=true;break}
      }
      if(!covered)applyUiLanguage(root)
    }
    for(const node of texts)if(node.isConnected)localizeText(node)
    for(const element of attributes)if(element.isConnected)localizeAttrs(element)
  })
  observer.observe(doc.documentElement,{
    subtree:true,childList:true,characterData:true,
    attributes:true,attributeFilter:[...attrs],
  })
  translationObservers.set(doc,observer)
  if (doc !== document) return
  window.addEventListener('storage',event => {
    if (event.key !== LANGUAGE_STORAGE_KEY) return
    try {
      const locale=JSON.parse(event.newValue || 'null')
      if (validLocale(locale) && locale !== currentUiLocale) setUiLocale(locale,false)
    } catch { /* ignore */ }
  })
}
