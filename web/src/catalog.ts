// Colección de demostración. Las publicaciones se identifican por usuario y día.
export type Entry = {
  day: string
  photo: number | string
  title: string
  text: string
  comments: [number, string][]
}
export type Flog = {
  nick: string
  owner: string
  title: string
  city: string
  bio: string
  color: string
  bg: string
  ink: string
  friends: number[]
  entries: Entry[]
}
const post = (
  day: string,
  photo: number | string,
  title: string,
  text: string,
  ...comments: [number, string][]
): Entry => ({ day, photo, title, text, comments })

export const flogs: Flog[] = [
  {
    nick: 'maru_xsiempre',
    owner: 'mariana',
    title: '★  Maru  ★',
    city: 'Córdoba',
    bio: 'Maru · 21 · Cba ♥ Música, amigas y mil fotos. Si pasás, firmá que devuelvo! (L)',
    color: '#ff65bc',
    bg: '#090609',
    ink: '#fff2fa',
    friends: [1, 2, 3, 4, 5],
    entries: [
      post(
        '2009-03-28',
        9,
        'Vamoooos Argentina ♥',
        '4 a 0 y la Flor se perdió el primero por ir al kiosco jajaja.\nDespués nos fuimos al Buen Pastor con las chicas.\n\nDejen firmita q hoy devuelvooo! F/F? (L)',
        [2, 'PRIMAAAA!! encima fui a comprar para vos jajaja tkm'],
        [1, 'vamoooo la seleccion!! te conectas al msn??'],
        [3, 'pasé maruuu devolvé la firma :P'],
        [5, 'ese flequillo ♥. agregadas a f/f!'],
      ),
      post(
        '2009-03-21',
        0,
        'Con la Florr ♥',
        'La de anoche antes de salirrr! Sacamos como 40 y en una sola salimos las dos bien jajaj.\nTe adoro amiga, nunca cambies (L)\n\nPasen y dejen su firmitaaa! F/F por F/F',
        [2, 'PRIMERAAAAA!! al fin subiste estaaa jajaj te amo amiga ♥'],
        [1, 'ehh faltó la foto de todos en la plaza! mandamela x msn'],
        [3, 'pasé maruu, muy linda la pic. te agregué a f/f ;)'],
        [5, 'ame esos lentes!!! besoootes, devolvé la firma'],
      ),
      post(
        '2009-03-19',
        3,
        'Yo otra vez :P',
        'Probando la camarita nueva. Salí medio movida, pero bueee, va igual.\n¿Me corto el flequillo o lo dejo así?',
        [2, 'Ni se te ocurra cortártelo!!'],
        [4, 'Esa es la q te compraste el sábado?'],
      ),
      post(
        '2009-03-16',
        13,
        'Veintiunooo!',
        'Pido tres deseos y uno ya se me cumplió. Gracias a los que vinieron y a los que llamaron a las 12 en punto ♥',
        [2, 'feliiiz cumple maruuu! igual ya te lo dije como 20 veces'],
        [3, 'aguante la torta de tu vieja!'],
      ),
      post(
        '2009-03-09',
        4,
        'Las de siempre',
        'Tres pares, seis cordones y ninguna con ganas de volver a cursar :P',
        [1, 'me debés las mías chee'],
        [5, 'las rositas son las más lindas obvio'],
      ),
      post(
        '2009-02-22',
        7,
        'Domingo de lluvia',
        'Winamp, MSN y bajar un tema que tarda tres horas. Hoy no salgo ni loca. Zumbidos NOOOO!',
        [3, 'ya te pasé el mp3, fijate en archivos recibidos'],
        [2, 'conectateee estoy sola :('],
      ),
    ],
  },
  {
    nick: 'luquitas_sk8',
    owner: 'lucas',
    title: 'luquitas // SK8',
    city: 'Córdoba',
    bio: 'Lucas, 23. La tabla, la plaza y el equipo. Nos vemos en la pista.',
    color: '#9ad7ff',
    bg: '#081827',
    ink: '#ebf4ff',
    friends: [0, 4, 3, 2, 5],
    entries: [
      post(
        '2009-03-20',
        1,
        'Una más y nos vamos',
        'En la Plaza San Martín esperando al resto. El Diego cayó con la cámara, por fin una en la que salgo quieto jaja. Mañana a las 5 en el mismo lugar.',
        [4, 'te saqué 30 y en todas mirabas para otro lado jajaja'],
        [0, 'lindaaaa la foto luqui! te veo el sábado'],
        [3, 'guardame un lugar! yo llevo el mate'],
      ),
      post(
        '2009-03-15',
        17,
        'El domingo es de cancha',
        'Salí de casa sin voz y volví con papelitos hasta en las medias. Con el primo, como siempre. Aguante la T!',
        [4, 'y la foto de la vuelta en bondi?'],
        [3, 'esa la tengo yo jajaj'],
      ),
      post(
        '2009-03-12',
        10,
        'Una horita de cyber',
        'Le dije a mi vieja que iba a imprimir un práctico. Tres horas de Counter después me acordé del práctico :P',
        [3, 'yo te avisé q no quedaba tinta jaja'],
        [0, 'mirá esa caraaa!'],
      ),
      post(
        '2009-03-08',
        12,
        'Domingo en lo de mi tío',
        'El que se hace el asador es mi primo. Mi viejo hizo todo, él apareció para la foto y se llevó el primer choripán.',
        [3, 'che y la próxima cuándo es??'],
        [2, 'con criolla el mío!!'],
      ),
      post(
        '2009-02-25',
        'rio',
        'Nos fuimos a las sierras',
        'Qué ganas de volver a meter los pies en el río. La próxima vamos más temprano y llevamos la conservadora.',
        [0, 'y las cartas!!!'],
        [5, 'vamos otra vez antes de que haga frío'],
      ),
    ],
  },
  {
    nick: 'flor_de_lis',
    owner: 'flor',
    title: 'florencia ♥',
    city: 'Villa Carlos Paz',
    bio: '22 añitos. Me gustan el verano, las letras de canciones y los mates en el pasto.',
    color: '#9e1260',
    bg: '#ffe6f2',
    ink: '#5b193f',
    friends: [0, 1, 5, 4, 3],
    entries: [
      post(
        '2009-03-21',
        5,
        'Que no termine el verano!',
        'Llegó el otoño y yo sigo en modo vacaciones jaja. Los anteojos son prestados, no pregunten de quién :P',
        [0, 'devolvemelossss jajaja te quierooo ♥'],
        [1, 'florcita tanto tiempo! muy buena la foto'],
        [5, 'subí las de la playa!'],
      ),
      post(
        '2009-03-14',
        6,
        'La banda completa',
        'Sábado de parque, pizza fría y mate lavado. Para mí el mejor plan. Los quierooo muchísimoooo!',
        [0, 'no puedo creer que subiste esa JAJA'],
        [1, 'q buena tarde! hay que repetir'],
      ),
      post(
        '2009-03-08',
        11,
        'Mate y criollitos',
        'La primera cebada me tocó a mí. El agua estaba HELADA, nos quedamos en las piedras mirando a los que se animaban. Ese río de Icho Cruz no perdona jaja',
        [0, 'nadie llevó el azúcar!!'],
        [1, 'el mate se toma amargo florrr'],
      ),
      post(
        '2009-03-05',
        'costanera',
        'Luces del lago',
        'Terminé de laburar tarde y me volví caminando por acá. En verano la ciudad no duerme nunca.',
        [4, 'me encanta como salió el reflejo'],
      ),
      post(
        '2009-02-17',
        'playa',
        'Un día en Mardel',
        'Adivinen dónde estaba nuestra sombrilla... Una pista, tardé media hora en encontrarla después de salir del mar.',
        [0, 'llevameeee'],
        [5, 'qué lindo el mar!'],
      ),
    ],
  },
  {
    nick: 'martin_en_vivo',
    owner: 'martin',
    title: '♫ Distorsión ♫',
    city: 'Córdoba',
    bio: 'Martín. Guitarras, ensayos y fotos de recitales que siempre salen movidas.',
    color: '#ffba52',
    bg: '#100f0e',
    ink: '#f5e9cf',
    friends: [2, 0, 1, 4, 5],
    entries: [
      post(
        '2009-03-18',
        2,
        'Desde la primera fila',
        'Todavía me zumban los oídos. Tocamos cuatro temas propios y uno de los Redondos. Gracias a todos los que se llegaron!',
        [1, 'la rompieron loco, avisen la próxima fecha'],
        [2, 'suban los videos!!'],
        [0, 'paseee! hermoso el recital'],
      ),
      post(
        '2009-03-11',
        8,
        'Sala de ensayo',
        'Si el sábado llueve hacemos el ensayo en casa. Traigan cables que el mío quedó en el bar.',
        [4, 'yo tengo uno de repuesto, te lo llevo'],
      ),
      post(
        '2009-03-01',
        16,
        'Del ensayo al baile',
        'Nos hicimos los rockeros hasta las dos. Después terminamos todos bailando cuarteto en el centro de Córdoba jajaj. A ver si se encuentran en la foto!',
        [5, 'jajaj no te puedo creer'],
        [1, 'ubica esa mano de la izquierdaaa'],
      ),
      post(
        '2008-12-21',
        'sodariver',
        'Un año después',
        'Encontré una de la vuelta de Soda Stereo en River. Todo el viaje a Córdoba en el micro cantando lo mismo. Qué nocheeee!',
        [0, 'piel de gallina!!'],
        [1, 'me acuerdo que volvimos afónicos jaja'],
      ),
      post(
        '2008-12-20',
        'entradas',
        'Me las guardé',
        'Todavía tengo las entradas de 2007 en la primera hoja de la carpeta. Mañana subo una del show.',
        [2, 'mori de envidiaaaaa'],
      ),
    ],
  },
  {
    nick: 'diego_35mm',
    owner: 'diego',
    title: 'Córdoba en fotos',
    city: 'Córdoba',
    bio: 'Salgo a caminar con la cámara en el bolsillo. Una foto por día, cuando me acuerdo.',
    color: '#00598f',
    bg: '#f6f8fa',
    ink: '#172e42',
    friends: [1, 3, 0, 5, 2],
    entries: [
      post(
        '2009-10-20',
        'buenpastor',
        'El Buen Pastor',
        'Esperé que prendieran las luces de la fuente. Si miran bien, todavía queda un poquito de día atrás.',
        [0, 'acá nos juntamos el viernes!'],
        [3, 'buenísima diego, va de fondo de pantalla'],
      ),
      post(
        '2009-10-17',
        'catedral',
        'En pleno centro',
        'Siempre paso apurado por la plaza. Hoy perdí el colectivo y aproveché para mirar para arriba.',
        [2, 'me encanta esa parte del centro'],
      ),
      post(
        '2009-10-10',
        'noria',
        'La rueda del parque',
        'Buscando un rincón donde apoyar la cámara para que no saliera movida. Sirvió el banco de la plaza.',
        [1, 'te salio mortal!'],
      ),
      post(
        '2009-02-28',
        'parque',
        'Sarmiento',
        'Una vuelta por el parque antes de que se largue a llover. Increíble tener esto en el medio de la ciudad.',
        [5, 'para ir con el mate y quedarse toda la tarde'],
      ),
      post(
        '2008-12-27',
        14,
        'Quiero retruco',
        'En casa de mis abuelos los porotos se usan para anotar los tantos. Perdimos a las treinta y encima nos tocó lavar los platos.',
        [3, 'con la cara que ponés cuando te toca el ancho es imposible perder jaja'],
      ),
    ],
  },
  {
    nick: 'anita_del_sur',
    owner: 'ana',
    title: '~ ani & compañía ~',
    city: 'Mar del Plata',
    bio: 'Ana. Mar, mates y bichos. Si veo algún bicho en la calle, paro a saludar.',
    color: '#126440',
    bg: '#e3ffe8',
    ink: '#173e31',
    friends: [2, 0, 4, 1, 3],
    entries: [
      post(
        '2009-03-19',
        15,
        'El dueño de la Rambla',
        'Media hora esperando a que no pasara nadie y se me puso él adelante. Así quedó mejor ♥',
        [0, 'aaaa muero de amor!'],
        [2, 'lo quiero para mí!'],
      ),
      post(
        '2009-03-12',
        'botanico',
        'Siesta en el Botánico',
        'Revisando el CD de las vacaciones del año pasado. Soy la única capaz de ir a Buenos Aires y sacarles veinte fotos a los gatos.',
        [1, 'jajaja quién pudiera dormir así'],
      ),
      post(
        '2009-03-09',
        'santelmo',
        'Otra del viaje',
        'Domingo de feria en San Telmo. Gasté la última foto de la memoria en este señor y no me quedó ni una del resto de la feria :P',
        [0, 'te faltó subir la nuestra!'],
      ),
      post(
        '2009-02-14',
        'ruta',
        'Por la costa',
        'Camino a Chapadmalal con la ventanilla baja y un CD que se traba siempre en la misma canción.',
        [3, 'te grabo otro si querés!'],
      ),
      post(
        '2008-12-31',
        'atardecer',
        'Chau 2008!',
        'Última del año. Mi deseo para el que viene es poder ver más seguido a los que están lejos. Feliz año para todos!',
        [4, 'feliz año Ani, a ver cuándo te venís para acá!'],
      ),
    ],
  },
]
export const flDay = (date: string) => date.slice(8) + '/' + date.slice(5, 7) + '/' + date.slice(2, 4)
export const flKey = (i: number, j = 0) => flogs[i].nick + '/' + flogs[i].entries[j].day
export const flArchive = (i: number) => flogs[i].nick + '/archivo'
export function flParse(raw: string) {
  const address = raw.trim().toLowerCase()
  // Solo se reconocen las portadas. Las búsquedas y los otros servicios
  // de Google continúan en el navegador real por HTTPS.
  if (
    address === 'google' ||
    /^(?:https?:\/\/)?(?:www\.)?google\.com(?:\.ar)?(?:\/(?:webhp)?)?(?:[?#].*)?$/.test(address)
  )
    return 'google'
  const path = address
    .replace(/^https?:\/\/(?:www\.)?fotolog\.com(?=\/|$)/, '')
    .replace(/^(?:www\.)?fotolog\.com(?=\/|$)/, '')
    .replace(/^\/+|\/+$/g, '')
  if (!path || path === 'inicio') return 'inicio'
  if (path === 'portal' || path === 'about:home' || path === 'http://inicio') return 'portal'
  if (['miembros', 'fotos', 'ayuda', 'creditos'].includes(path)) return path
  if (path.startsWith('buscar/')) {
    try {
      return 'buscar/' + encodeURIComponent(decodeURIComponent(path.slice(7)).slice(0, 60))
    } catch {
      return ''
    }
  }
  const [nick, date, more] = path.split('/')
  const n = flogs.findIndex((f) => f.nick === nick)
  if (n < 0 || more !== undefined) return ''
  if (!date) return flKey(n)
  if (date === 'archivo' || flogs[n].entries.some((p) => p.day === date)) return path
  return ''
}
export function flSearch(term: string) {
  const plain = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
  return flogs
    .flatMap((f, i) => f.entries.map((post, j) => ({ f, i, j, post })))
    .filter(({ f, post }) =>
      plain([f.nick, f.title, f.owner, f.city, post.title, post.text].join(' ')).includes(plain(term)),
    )
    .sort((a, b) => b.post.day.localeCompare(a.post.day))
}
