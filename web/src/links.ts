// Catálogo de accesos. Las fichas y partidas solo se abren al pulsar su enlace.
export type Destination = {
  title: string
  short: string
  tag: string
  entries: [string, string, string, string][]
}
export const launchers: Record<string, Destination> = {
  cs: {
    title: 'Counter-Strike 1.6',
    short: 'Counter-Strike<br>1.6',
    tag: 'CS',
    entries: [
      ['MIXBR TEAM [4FUN]', 'Brasil', 'https://game.play-cs.com/en/de_dust2/27030/br', 'de_dust2'],
      ['MTFAKA - ARGENTINA', 'Brasil', 'https://game.play-cs.com/en/de_train/27104/br', 'de_train'],
      [
        'MIXBR TEAM SERVER 2 [4FUN]',
        'Brasil',
        'https://game.play-cs.com/en/de_mirage/27098/br',
        'de_mirage',
      ],
      [
        'MIXBR TEAM SERVER 3 [4FUN]',
        'Brasil',
        'https://game.play-cs.com/en/de_dust2_suncsm/27015/br',
        'de_dust2_suncsm',
      ],
      ['Todos los servidores', 'Mundo', 'https://game.play-cs.com/', 'Lista en vivo'],
    ],
  },
  gta: {
    title: 'GTA Vice City',
    short: 'GTA<br>Vice City',
    tag: 'VC',
    entries: [
      [
        'Vice City Online',
        'Navegador',
        'https://vco.wtf/',
        'Proyecto multijugador independiente. Requiere WebGL 2.',
      ],
    ],
  },
  duke: {
    title: 'Duke Nukem 3D',
    short: 'Duke Nukem<br>3D',
    tag: 'DN',
    entries: [
      [
        'Duke Nukem 3D · 1996',
        'Shareware',
        'https://www.dosgamesarchive.com/play/duke-nukem-3d',
        'DOS Games Archive · El primer episodio del clásico de 1996, L.A. Meltdown, jugable en el navegador.',
      ],
    ],
  },
  aoe: {
    title: 'Age of Empires II',
    short: 'Age of<br>Empires II',
    tag: 'II',
    entries: [
      [
        'The Conquerors · Skirmish',
        'Navegador',
        'https://shellbear.me/aoe2/',
        'Para jugar contra la computadora en Skirmish, elegí Age2XTrial.exe de la demo de The Conquerors o la carpeta de tu copia de Age of Empires II HD.',
      ],
    ],
  },
  ut: {
    title: 'Unreal Tournament',
    short: 'Unreal<br>Tournament',
    tag: 'UT',
    entries: [
      ['Unreal Tournament · 1999', 'Navegador', 'https://ut99.io/', 'Cliente de UT99.io para navegador.'],
    ],
  },
  redalert: {
    title: 'Command & Conquer Red Alert',
    short: 'C&C<br>Red Alert',
    tag: 'RA',
    entries: [
      [
        'Commandory · Red Alert',
        'Navegador',
        'https://commandory.teampandory.com/',
        'En Commandory elegí Red Alert de 1996 para jugar en solitario o en multijugador.',
      ],
    ],
  },
  commandos: {
    title: 'Commandos 2: Men of Courage',
    short: 'Commandos 2',
    tag: 'C2',
    entries: [
      [
        'Men of Courage · 2001',
        'Steam · PC',
        'https://store.steampowered.com/app/6830/Commandos_2_Men_of_Courage/',
        'Edición clásica de PC. Se abre su ficha de Steam. Para jugar necesitás tener el juego e instalarlo en tu equipo.',
      ],
      [
        'Commandos 2 + 3',
        'GOG · PC',
        'https://www.gog.com/en/game/commandos_2_3',
        'Paquete clásico de GOG para comprar e instalar en PC. No es una versión jugable desde el navegador.',
      ],
    ],
  },
}

// Los iconos personalizados tienen prioridad sobre los del catálogo de Steam.
// El proveedor sirve la imagen, sin descargar ningún archivo de instalación o juego.
export const desktopBrands: Readonly<Record<string, string>> = {
  'apps/ut.svg':
    'https://cdn.fastly.steamstatic.com/steamcommunity/public/images/apps/13240/a04bd3904f844d727829c167a403da0aa8c19a5f.ico',
  'apps/redalert.svg':
    'https://cdn.fastly.steamstatic.com/steamcommunity/public/images/apps/2229840/863b4478193b806dee09d542cbcd583afbd4e843.ico',
  'apps/cs.svg':
    'https://cdn.fastly.steamstatic.com/steamcommunity/public/images/apps/10/f16b5951eed02e3c3516389031374e95268d9ce7.ico',
  'apps/gta.svg':
    'https://cdn.fastly.steamstatic.com/steamcommunity/public/images/apps/12110/19c35a7ace65d72e934becd0b6d7f1e2486eaa9a.ico',
  'apps/aoe.svg':
    'https://cdn.fastly.steamstatic.com/steamcommunity/public/images/apps/221380/ab157f4ccec5803629762c1a42be8fd7372fb31a.ico',
  'apps/duke.svg':
    'https://cdn.fastly.steamstatic.com/steamcommunity/public/images/apps/225140/cfe8a8c8aaee8fd3c2e214e5b9d924979ca8de05.ico',
  'apps/commandos.svg':
    'https://cdn.fastly.steamstatic.com/steamcommunity/public/images/apps/6830/24760d9261a63f0fef726c5c0c7fe62eb9f4e033.ico',
}
export const webClassics = [
  {
    id: 'mines',
    direct: 'https://exebrowser.com/embed/minesweeper-open/',
    name: 'Buscaminas',
    links: [
      ['Buscaminas.eu', 'https://buscaminas.eu/'],
      ['Buscaminas Pro', 'https://buscaminas-pro.com/'],
    ],
  },
  {
    id: 'solitario',
    direct: 'https://exebrowser.com/embed/solitaire-open/',
    name: 'Solitario de Windows XP',
    links: [
      ['Solitario Online', 'https://solitario-online.es/solitario/solitario-xp/'],
      ['FreeCell.io', 'https://www.freecell.io/game/solitaire-windows-xp/'],
    ],
  },
  {
    id: 'pinball',
    direct: 'https://exebrowser.com/embed/space-cadet-open/',
    name: '3D Pinball · Space Cadet',
    links: [
      ['DOS.Zone', 'https://dos.zone/microsoft-3d-pinball-space-cadet/'],
      ['ClassicReload', 'https://classicreload.com/play/win9x-3d-pinball-space-cadet.html'],
    ],
  },
]
