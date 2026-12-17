// MercadoLibre Argentina • décimo aniversario. El catálogo es ficticio y local.
type MlPhoto = [string, string, string]
type MlItem = [number, string, string, string, number, string, string, string, string, number]
type MlAsset = (s: string) => string
const mlH = (s: unknown) => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const mlClean = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
const mlDecode = (s:string) => {try{return decodeURIComponent(s)}catch{return ''}}
const mlLink = (path:string,label:string,style='') => `<a data-ml="${mlH(path)}" class="${style}" href="#mercadolibre/${mlH(path.slice(3))}">${label}</a>`
const mlCost = (n:number) => `<span class="ml-price">$ ${Math.floor(n).toLocaleString('es-AR')}<sup>${n.toFixed(2).split('.')[1]}</sup></span>`
const mlTop = 'MercadoLibre Argentina'
const mlHouse = 'http://www.mercadolibre.com.ar/'
const mlCats: Record<string,string> = {celulares:'Celulares y Telefonía',computacion:'Computación',consolas:'Consolas y Videojuegos',audio:'Electrónica, Audio y Video',camaras:'Cámaras y Accesorios',musica:'Instrumentos Musicales',autos:'Autos, Motos y Otros'}
const mlHeads: Record<string,string> = {'ayuda':'Ayuda','cuenta':'Mi MercadoLibre','vender':'Vender','fotos':'Créditos de las fotos','ofertas':'Ofertas aniversario','todos':'Todos los artículos','subastas':'Subastas','vendidos':'Los más vendidos','mercadopago':'MercadoPago'}
const mlSeller = [
 ['DIGITAL_SHOP','Capital Federal','1.526','99,8','MercadoLíder Platinum'],
 ['FUTURO_PC','Córdoba','786','99,1','MercadoLíder Gold'],
 ['GAMEWORLD_2000','Buenos Aires','2.933','99,9','MercadoLíder Platinum'],
 ['MARIAN_ROS','Santa Fe','58','98,3','Vendedor particular'],
 ['EL_GRAN_BAZAR','Buenos Aires','317','99,0','MercadoLíder'],
 ['MUSIC_SHOP','Capital Federal','420','98,8','MercadoLíder'],
]
const mlLogo = `<svg viewBox="0 0 228 63" aria-label="MercadoLibre" role="img">
 <ellipse cx="44" cy="33" rx="42" ry="25" fill="#1c306c"/><ellipse cx="44" cy="30" rx="40" ry="23" fill="#ffdf00" stroke="white" stroke-width="1.3"/>
 <g stroke="#162d64" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="#fff">
 <path d="M7 21Q24 29 31 23Q38 18 46 22L62 35L53 47Q48 51 43 48L23 38L6 31Q5 26 7 21Z"/>
 <path d="M80 21Q69 26 57 22Q43 14 35 24L30 29Q34 34 41 28Q44 25 49 29L63 40L66 36L82 30Q82 24 80 21Z"/>
 <path d="M49 29L63 40Q64 45 59 43L53 38L59 43Q60 48 55 47L49 42L55 47Q53 51 49 49L44 45"/>
 <path d="M24 38Q24 33 29 35L30 37Q34 33 37 39Q41 38 43 43Q49 42 47 48Q42 54 38 49Q33 50 31 46Q27 46 27 42Q23 42 24 38Z"/>
 </g><g font-family="Arial, sans-serif" font-style="italic" font-weight="1000" font-size="33" text-anchor="middle" stroke-linejoin="round" stroke-width="4.7" paint-order="stroke" stroke="#1f326b" letter-spacing="-1">
 <text x="156" y="30" fill="white" textLength="132" lengthAdjust="spacingAndGlyphs">mercado</text><text x="158" y="54" fill="#ffeb00" textLength="76" lengthAdjust="spacingAndGlyphs">libre</text></g></svg>`
const mlParty = `<svg viewBox="0 0 180 116" aria-hidden="true">
 <defs><linearGradient id="mlCake"><stop stop-color="#ae6f33"/><stop stop-color="#f6c88b" offset=".48"/><stop stop-color="#bc7a2f" offset="1"/></linearGradient></defs>
 <path d="M10 61 Q16 39 42 54 T82 43 M111 77 Q151 27 162 58 T147 100" stroke="#202971" fill="none" stroke-width="9"/>
 ${Array.from({length:37},(_,i)=>`<rect x="-2" y="-2" width="${i%5+2}" height="4" transform="translate(${11+(i*43%157)} ${5+i*23%72}) rotate(${i*103})" fill="${['#0492cb','#ffcd00','#047f40','#de1260','#172483'][i%5]}"/>`).join('')}
 <ellipse fill="#eaeaea" cx="88" cy="106" rx="48" ry="7"/><path d="M48 70L60 102Q88 115 117 102L127 70Z" fill="url(#mlCake)"/>
 ${Array.from({length:10},(_,i)=>`<path d="M${54+i*7.5} 72L${62+i*5.8} 103" stroke="#86572c" opacity=".45"/>`).join('')}
 <ellipse fill="#efa600" cx="88" cy="71" rx="43" ry="15"/><ellipse fill="#ffdf00" cx="88" cy="68" rx="43" ry="14"/>
 <path d="M67 40L78 32V64M91 44C91 26 111 26 111 44V52C111 71 91 71 91 52Z" fill="none" stroke="#db2067" stroke-linejoin="round" stroke-width="9"/>
 <path fill="#ff8f00" d="M77 25Q68 24 78 8Q88 24 77 25M100 23Q90 21 101 6Q112 22 100 23"/>
 </svg>`

// Foto, categoría, rubro, título, precio ARS, estado, descripción, envío, presentación, vendedor.
const mlStock:MlItem[]=[
 [3,'celulares','Motorola','Motorola V3i RAZR Liberado Con Bluetooth Y Cámara',459,'Usado','Abre perfecto. Incluye cargador de pared, cable de datos y memoria microSD.','Envíos a todo el país','GSM • 1,23 Mpx',3],
 [42,'consolas','PlayStation','Sony PlayStation 2 Slim + 2 Joysticks Y Memory Card',799,'Nuevo','La consola finita, con dos controles y tarjeta de memoria de 8 MB. En caja, lista para conectar al televisor.','Envío gratis','PS2 • Slim • NTSC',2],
 [24,'computacion','Netbooks','Netbook Asus Eee PC Blanca Wi Fi ¡En Caja!',1499,'Nuevo','Ideal para el colegio y para el MSN. Incluye batería, fuente y funda de regalo.','Envío gratis','7 pulgadas • 512 MB RAM',1],
 [47,'audio','iPod','Apple iPod Touch 8 Gb 2da Generación Original',999,'Nuevo','Pantalla táctil y Wi-Fi. Se entrega con cable USB y auriculares en caja sellada.','Envíos a todo el país','8 GB • 3,5 pulgadas',0],
 [54,'autos','Ford','Ford Ka 1.0 2005 Rojo Impecable, Titular',23500,'Usado','Uso familiar, papeles al día. Se puede ver los sábados por la mañana.','Retiro en persona','Nafta • 54.000 km • 3 puertas',3],
 [10,'consolas','Nintendo','Nintendo Wii Completa Con Wii Remote + Nunchuk',1490,'Nuevo','Incluye barra sensora, base vertical, fuente y un juego de controles.','Envío gratis','Wii • NTSC',2],
 [0,'celulares','Nokia','Nokia N95 GPS Wi-Fi Cámara 5 Mpx Liberado',1199,'Usado','Funciona con las tres empresas. Con caja y todos sus manuales.','Envíos a todo el país','Symbian • 5 Mpx',4],
 [2,'celulares','Nokia','Nokia 5800 XpressMusic 3G Táctil Con Memoria',1589,'Nuevo','Incluye tarjeta de 8 GB, lápiz y auriculares originales.','Envío gratis','3G • Wi-Fi • GPS',0],
 [5,'celulares','Sony Ericsson','Sony Ericsson W580i Walkman MP3 + Auriculares',689.90,'Nuevo','Modelo slider con radio FM y reproductor de música.','Envíos a todo el país','2 Mpx • Bluetooth',0],
 [1,'celulares','Nokia','Nokia 1100 Con Linterna Y Cargador Original',79,'Usado','Anda todo, incluso la linterna. Con el juego de la viborita.','Retiro en persona','GSM • Monocromático',3],
 [4,'celulares','Motorola','Motorola L7 SLVR Negro Ultrafino GSM',239,'Usado','Tiene algunas marcas de uso en la carcasa. Incluye cable USB.','Envíos a todo el país','Bluetooth • VGA',4],
 [6,'celulares','Sony Ericsson','Sony Ericsson K800i Cyber-shot Liberado',549,'Usado','Con flash de xenón y tapa protectora de lente. Muy cuidado.','Envíos a todo el país','3,2 Mpx • Bluetooth',4],
 [45,'consolas','Nintendo','Nintendo DS Lite Negra Con Lápiz Y Cargador',719,'Nuevo','Doble pantalla con brillo regulable. Viene con lápiz extra.','Envíos a todo el país','DS Lite • Wi-Fi',2],
 [11,'consolas','Sega','Sega Mega Drive 16 Bits Con Joystick',129.99,'Usado','Consola de colección probada. Se entrega con un mando y fuente.','Retiro en persona','16 bits • Cartuchos',3],
 [13,'consolas','Nintendo','Game Boy Color Transparente Funcionando',149,'Usado','Pantalla sin rayones. Funciona con dos pilas AA.','Envíos a todo el país','Portátil • Pantalla color',4],
 [8,'consolas','PlayStation','Sony PSP 1000 Con Estuche ¡Oportunidad!',689,'Usado','Con su cargador y bolso para llevarla de viaje.','Envíos a todo el país','PSP • UMD',3],
 [36,'consolas','Nintendo','Nintendo 64 Con Joystick Original',210,'Usado','Con fuente y cables de audio y video. Excelente estado.','Envíos a todo el país','N64 • 64 bits',4],
 [50,'consolas','Xbox','Microsoft Xbox 360 Pro + Control Inalámbrico',1799,'Nuevo','Incluye un joystick inalámbrico. Garantía escrita del local.','Envío gratis','Xbox 360 • Disco rígido',2],
 [25,'computacion','Notebooks','Apple MacBook Blanca Intel Core 2 Duo',3750,'Usado','Con cargador MagSafe. Teclado en español y cámara iSight integrada.','Retiro en persona','13 pulgadas • 2 GB RAM',1],
 [48,'audio','iPod','iPod Nano 3ra Generación 4 Gb Con Video',420,'Usado','Ideal para salir a correr. Con auriculares y cable para sincronizar.','Envíos a todo el país','4 GB • USB',5],
 [18,'audio','Audio portátil','Discman Sony D-145 Reproductor De CD',69,'Usado','Clásico reproductor de CD portátil. Probado y funcionando.','Retiro en persona','CD de audio • Estéreo',3],
 [41,'audio','Video','DVD Portátil Philips Con Pantalla Color',699,'Nuevo','Con cargador para auto. Ideal para viajes largos.','Envíos a todo el país','Pantalla LCD • DVD',0],
 [23,'camaras','Nikon','Cámara Digital Réflex Nikon D40 Con Lente',2290,'Usado','Muy pocos disparos, incluye batería y bolso. Se entrega con lente de 50 mm.','Envío gratis','6,1 Mpx • Tarjeta SD',1],
 [19,'audio','Audio portátil','Sony Walkman WM-28 Reproductor De Casetes',49,'Usado','Probado con casetes originales. Incluye auriculares.','Retiro en persona','Estéreo • A pilas',3],
 [20,'camaras','Canon','Canon EOS 400D Réflex Digital Solo Cuerpo',1890,'Usado','Se entrega con cargador y batería. No incluye lente.','Retiro en persona','10,1 Mpx • CompactFlash',1],
 [21,'camaras','Canon','Canon PowerShot A20 Zoom Óptico 3x',195,'Usado','Con funda, cable y tarjeta de memoria.','Envíos a todo el país','2,1 Mpx • CompactFlash',3],
 [35,'musica','Guitarras','Guitarra Eléctrica Fender Stratocaster Con Funda',3790,'Nuevo','Se entrega calibrada, con juego extra de cuerdas y funda acolchada.','Envío gratis','6 cuerdas • 3 micrófonos',5],
]
const mlId=(item:MlItem)=>91237000+item[0]*119
const mlTo=(item:MlItem)=>'ml/p/'+mlId(item)
function mlRead(path:string){
 const [url,query]=path.split('?'),[,page='',key='']=url.split('/')
 const item=mlStock.find(i=>String(mlId(i))===key)
 const q=page==='b'?mlDecode(key).slice(0,90):''
 const cat=page==='c'&&Object.hasOwn(mlCats,key)?mlCats[key]:''
 const title=cat||q||((page==='p'&&item)?item[3]:Object.hasOwn(mlHeads,page)?mlHeads[page]:'')
 return {page,key,url,item,title,q,cat,params:new URLSearchParams(query)}
}
export function mercadoTitle(path:string){
 const {title}=mlRead(path)
 return (title?title+' - ':'')+mlTop
}
export function mercadoAddress(path:string){
 const {page,url,item,key,params}=mlRead(path)
 const suffix=params.size?'?'+params:''
 if(page==='p'&&item)return 'http://articulo.mercadolibre.com.ar/MLA-'+key+'-'+mlClean(item[3]).replaceAll(' ','-')+'-_JM'+suffix
 if(page==='b')return 'http://listado.mercadolibre.com.ar/'+key+suffix
 return mlHouse+(page==='c'?'categorias/'+key:url.slice(3))+suffix
}
export function mercadoRoute(input:string):string|null{
 let s=input.trim()
 if(s.startsWith('#mercadolibre/'))s=('ml/'+s.slice('#mercadolibre/'.length)).replace(/\/$/,'')
 if(/^ml(?:\/|$)/.test(s))return s
 if(!/^(?:https?:\/\/)?(?:(?:www|articulo|listado)\.)?mercadolibre\.com\.ar(?:[/?#]|$)/i.test(s))return null
 try{
  const u=new URL(/^https?:/i.test(s)?s:'http://'+s)
  const p=u.pathname.replace(/^\/+|\/+$/g,'')
  const article=/^mla-(\d+)/i.exec(p)
  if(article)return 'ml/p/'+article[1]+u.search
  if(u.hostname.startsWith('listado.')&&p)return 'ml/b/'+encodeURIComponent(mlDecode(p).replaceAll('-',' '))+u.search
  if(!p)return 'ml'
  return 'ml/'+p.replace(/^categorias\//,'c/')+u.search
 }catch{return null}
}


const mlCredits:Record<number,MlPhoto>={
 "3": [
  "Motorola_RAZR_V3i_01.JPG",
  "OptoScalpel",
  "Public domain"
 ],
 "42": [
  "PS2-Versions.jpg",
  "Evan-Amos",
  "Public domain"
 ],
 "24": [
  "ASUS_Eee_White_Alt.jpg",
  "Red at English Wikipedia",
  "CC BY 3.0"
 ],
 "47": [
  "IPod_touch_2G.png",
  "Kyro",
  "CC BY 3.0"
 ],
 "54": [
  "Ford_Ka_front_20071011.jpg",
  "Rudolf Stricker",
  "CC BY-SA 3.0"
 ],
 "10": [
  "Wii-Console.png",
  "Evan-Amos",
  "Public domain"
 ],
 "0": [
  "Nokia_N95_Front_1.jpg",
  "Asim18",
  "CC BY-SA 3.0"
 ],
 "2": [
  "Nokia_5800_XpressMusic_3Q.jpg",
  "Conrad Longmore",
  "CC0"
 ],
 "5": [
  "Sony_Ericsson_W580i.png",
  "AnVuong1222004 (2)",
  "CC BY-SA 4.0"
 ],
 "1": [
  "Nokia1100_new.jpg",
  "Original uploader was Haxorjoe at English Wikipedia",
  "CC BY-SA 3.0"
 ],
 "4": [
  "Motorola_SLVR_L7_flickr_214905784.jpg",
  "matalyn",
  "CC BY 2.0"
 ],
 "6": [
  "K800i-front.jpg",
  "Asim18 at English Wikipedia",
  "CC BY-SA 3.0"
 ],
 "45": [
  "Nintendo-DS-Lite-w-stylus.png",
  "Evan-Amos",
  "Public domain"
 ],
 "11": [
  "Sega-Mega-Drive-JP-Mk1-Console-Set.jpg",
  "Evan-Amos",
  "Public domain"
 ],
 "13": [
  "Nintendo-Game-Boy-Color-FL.png",
  "Evan-Amos , modified by Gunnar.offel",
  "Public domain"
 ],
 "8": [
  "PSP-1000.png",
  "Psp-1000.jpg : Evan-Amos derivative work: Alphathon ™ ( talk )",
  "CC BY-SA 3.0"
 ],
 "36": [
  "Nintendo-64-wController-L.jpg",
  "Evan-Amos",
  "Public domain"
 ],
 "50": [
  "Xbox-360-Pro-wController.jpg",
  "Evan-Amos",
  "Public domain"
 ],
 "25": [
  "MacBook_LMSD_Issue_2009.jpeg",
  "User:ifly6",
  "CC BY-SA 3.0"
 ],
 "48": [
  "Ipod_nano_3g.jpg",
  "User:Løken",
  "CC BY-SA 3.0"
 ],
 "18": [
  "Sony_Discman_D-145_face_20160921b.jpg",
  "MiNe",
  "CC BY 2.0"
 ],
 "41": [
  "Philips-portable-dvd-player.jpg",
  "Evan-Amos",
  "Public domain"
 ],
 "23": [
  "Nikon_D40_with_Nikkor_50_f1.8_AF.jpg",
  "Phiarc",
  "CC BY-SA 3.0"
 ],
 "19": [
  "Sony_Walkman_WM-28_(1).jpg",
  "Retired electrician",
  "CC0"
 ],
 "20": [
  "Canon_EOS_400D.jpg",
  "Thomas Wolf ( Der Wolf im Wald )",
  "CC BY-SA 3.0"
 ],
 "21": [
  "Canon_PowerShotA20_front.jpg",
  "Rios",
  "CC BY-SA 4.0"
 ],
 "35": [
  "Fender_Stratocaster_004-2.jpg",
  "Fender_Stratocaster_004.JPG : Stra2caster derivative work: Atlantictire ( talk )",
  "Public domain"
 ]
}

const mlAuction=(i:MlItem)=>[11,13,18,19,21,36].includes(i[0])
const mlFeatured=(i:MlItem)=>[3,42,24,47,10,45,0,54].includes(i[0])
const mlPic=(i:MlItem,file:MlAsset)=>`<img src="${file('mercado/'+i[0]+'.jpg')}" alt="${mlH(i[3])}">`
const mlCount=(i:MlItem)=>i[5]==='Nuevo'?19+(i[0]*7)%43:0
const mlCrumb=(leaf:string)=>`<div class="ml-trail">${mlLink('ml','Inicio')} &gt; ${leaf}</div>`
function mlHeader(home:boolean,q:string){
 const logo=mlLink('ml',mlLogo+(home?'<em>Donde comprás y vendés de todo</em>':''),'ml-logo')
 const nav=`<div class="ml-nav">${home?'Argentina &nbsp; | &nbsp; ':mlLink('ml','Inicio')+' | '+mlLink('ml/vender','Vender')+' | '}${mlLink('ml/cuenta','Mi MercadoLibre')} | ${mlLink('ml/mercadopago','MercadoPago')} | ${mlLink('ml/ayuda','Ayuda')}</div>`
 const bar=`<form class="ml-search" autocomplete="off"><input name="q" type="search" aria-label="Buscar en MercadoLibre" maxlength="90" value="${mlH(q)}" required><button class="ml-blue">Buscar</button>${home?'<b>¡10 años!</b>':''}<div class="ml-suggest" hidden></div></form>`
 return home?`<div class="ml-mast">${logo}${nav}</div>${bar}`:`<div class="ml-compact">${logo}<div>${nav}${bar}</div></div>`
}
const mlCard=(i:MlItem,file:MlAsset,to=mlTo(i))=>mlLink(to,mlPic(i,file)+`<span>${i[3]}</span>`+mlCost(i[4]),'ml-card')
function mlHome(file:MlAsset){
 const category=(id:string,name?:string)=>mlLink('ml/c/'+id,name||mlCats[id])
 const sub=(id:string)=>Array.from(new Set(mlStock.filter(i=>i[1]===id).map(i=>i[2]))).map(name=>mlLink('ml/c/'+id+'?rubro='+encodeURIComponent(name),name)).join('')
 return `<div class="ml-home">${mlHeader(true,'')}
 <div class="ml-index"><h2>Clasificados</h2>${category('autos')}<h2>Categorías</h2>
 ${['camaras','celulares','computacion','consolas','audio','musica'].map(id=>category(id)).join('')}
 ${mlLink('ml/todos','Ver todas las categorías')}<hr><h2>Celulares</h2>${sub('celulares')}<hr><h2>Videojuegos</h2>${sub('consolas')}<hr><h2>Computación</h2>${sub('computacion')}</div>
 <div class="ml-panel ml-main"><h2>Artículos destacados</h2><div class="ml-grid">${mlStock.slice(0,10).map(i=>mlCard(i,file)).join('')}</div>${mlLink('ml/todos','Ver todos los artículos »')}</div>
 <div class="ml-side"><div class="ml-panel"><h2>Vendé en MercadoLibre</h2>${mlLink('ml/vender','Publicar ahora','ml-blue')}</div>
 <h2>Promoción especial</h2><strong>¡10 años juntos!</strong>${mlLink('ml/ofertas',mlParty+'<span>Festejemos con estas<br> increíbles ofertas</span>','ml-promo')}
 <div class="ml-index">${mlLink('ml/vendidos','Artículos más vendidos')}${mlLink('ml/subastas','Subastas más ofertadas')}${mlLink('ml/todos?envio=gratis','Envío gratis')}${mlLink('ml/todos?orden=menor','Los más económicos')}</div>
 <div class="ml-panel ml-mp"><h2>MercadoPago</h2>Pagá en hasta 12 cuotas<br>${mlLink('ml/mercadopago','Conocé cómo funciona')}</div></div></div>`
}
function mlList(path:string,file:MlAsset){
 const {url,params,page,key,cat,q,title}=mlRead(path)
 const change=(k:string,v='')=>{
  const p=new URLSearchParams(params)
  if(v)p.set(k,v);else p.delete(k)
  if(k!=='pag')p.delete('pag')
  return url+(p.size?'?'+p:'')
 }
 const list=mlStock.filter(i=>{
  if(cat&&i[1]!==key||page==='ofertas'&&!mlFeatured(i)||page==='subastas'&&!mlAuction(i)||page==='vendidos'&&!mlCount(i))return false
  const words=mlClean([i[3],i[2],mlCats[i[1]],i[8],i[3].includes('PlayStation 2')?'play 2 ps2':''].join(' ')).replaceAll(' ','')
  return !q||mlClean(q).split(' ').every(x=>words.includes(x))
 })
 const filter=(k:string,v:string,label=v)=>mlLink(change(k,v),mlH(label))
 const options=(k:string,vals:string[])=>[...new Set(vals)].map(n=>filter(k,n)).join('')
 const headings=cat?options('rubro',list.map(i=>i[2])):[...new Set(list.map(i=>i[1]))].map(id=>filter('categoria',id,mlCats[id])).join('')
 const search=`<div class="ml-filters"><div><b>${cat?'Subcategorías':'Categorías'}</b>${headings}</div><div><b>Ubicación</b>${options('ubicacion',list.map(i=>mlSeller[i[9]][1]))}</div><div><b>O refinar por</b>${filter('estado','Nuevo')}${filter('estado','Usado')}${filter('envio','gratis','Envío gratis')}${filter('tipo','subasta','Subastas')}</div></div>`
 const k=params.get('orden')
 const test=(name:string,val:string)=>!params.get(name)||params.get(name)===val
 const all=list.filter(i=>test('rubro',i[2])&&test('categoria',i[1])&&test('ubicacion',mlSeller[i[9]][1])&&test('estado',i[5])&&test('envio',i[7]==='Envío gratis'?'gratis':'pago')&&test('tipo',mlAuction(i)?'subasta':'venta'))
 all.sort((a,b)=>k==='menor'?a[4]-b[4]:k==='mayor'?b[4]-a[4]:page==='vendidos'?mlCount(b)-mlCount(a):0)
 const pages=Math.ceil(all.length/10)
 const num=Math.max(1,Math.min(pages,Math.floor(Number(params.get('pag'))||1)))
 const start=(num-1)*10
 const grid=params.get('vista')==='galeria'
 const items=all.slice(start,start+10)
 const sort=(v:string,label:string)=>v===(k||'')?`<b>${label}</b>`:filter('orden',v,label)
 const detail=(i:MlItem)=>mlTo(i)+'?desde='+encodeURIComponent(path)
 const rows=items.map(i=>`<div class="ml-result">${mlLink(detail(i),mlPic(i,file))}<div>${mlLink(detail(i),i[3])}<small>${i[6]}</small></div><div>${mlCost(i[4])}<small>${mlAuction(i)?'Subasta · '+i[0]+' ofertas':'12 pagos de '+mlCost(i[4]/12)+'<br>MercadoPago'}</small></div><small>Artículo ${i[5].toLowerCase()}<br>${mlCount(i)?mlCount(i)+' vendidos<br>':''}${mlSeller[i[9]][1]}</small></div>`).join('')
 const active=[...params].filter(([p])=>['rubro','estado','envio','ubicacion','tipo','categoria'].includes(p))
 return mlCrumb('<b>'+mlH(q?'“'+q+'”':title)+'</b>')+
 (cat?`<div class="ml-catbar">${cat} ${mlLink('ml/ayuda','¿Cómo comprar?')}${mlLink('ml/vender','¿Cómo vender?')}</div>`:'')+search+
 (active.length?`<div class="ml-active">${active.map(([p,v])=>mlLink(change(p),mlH((p==='envio'?'Envío ':'')+v)+' ×')).join(' ')} ${mlLink(url,'Quitar filtros')}</div>`:'')+
 `<div class="ml-order">${filter('vista',grid?'':'galeria',grid?'Ver listado':'Galería de fotos')}<span>${all.length?'Artículos <b>'+(start+1)+'-'+(start+items.length)+'</b> de '+all.length:'0 artículos'}</span><span>Ordenar por &nbsp; ${sort('','Más relevantes')} | ${sort('menor','Menor precio')} | ${sort('mayor','Mayor precio')}</span></div>`+
 (!items.length?`<div class="ml-note">No encontramos artículos con estos criterios. ${mlLink(active.length?url:'ml/todos',active.length?'Quitar filtros':'Ver todas las categorías')}</div>`:grid?' <div class="ml-grid">'+items.map(i=>mlCard(i,file,detail(i))).join('')+'</div>':rows)+
 (pages>1?' <div class="ml-pages">Páginas &nbsp; '+Array.from({length:pages},(_,j)=>j+1===num?'<b>'+num+'</b>':filter('pag',String(j+1))).join(' &nbsp; ')+'</div>':'')
}


function mlProduct(i:MlItem,file:MlAsset,from:string){
 const [n,id,r,name,price,condition,description,shipping,spec]=i
 const [seller,place,count,rep,level]=mlSeller[i[9]]
 const auction=mlAuction(i)
 const back=/^ml\/(?:b\/|c\/|todos|ofertas|subastas|vendidos)/.test(from)?from:'ml/c/'+id
 const qa=(q:string,a:string,d:number)=>`<div class="ml-qa"><div><b>Pregunta</b> &nbsp; ${q}</div><div><b>Respuesta</b> &nbsp; ${a} Saludos, ${seller}. <small>${d}/08/2009</small></div></div>`
 return `<div class="ml-trail">${mlLink(back,'Volver al listado')}<span>${mlLink('ml','Inicio')} &gt; ${mlLink('ml/c/'+id,mlCats[id])} &gt; ${mlLink('ml/c/'+id+'?rubro='+encodeURIComponent(r),r)}</span></div>
 <div class="ml-product"><div><button class="ml-zoom" data-action="zoom">${mlPic(i,file)}<span>Ampliar foto</span></button></div>
 <div><h1>${name}</h1>
 <dl><dt>${auction?'Oferta actual':'Precio'}</dt><dd>${mlCost(price)} <small>(Artículo ${condition.toLowerCase()})</small></dd>
 ${auction?'<dt>Finaliza en</dt><dd>2 días 14 horas</dd>':'<dt>Cuotas</dt><dd>12 de '+mlCost(price/12)+' &nbsp; <b class="ml-visa">VISA</b> &nbsp; '+mlLink('ml/mercadopago','MercadoPago')+'</dd>'}
 <dt>Ubicación</dt><dd>${place}</dd><dt>Entrega</dt><dd>${shipping}</dd>
 <dt>${auction?'Ofertas':'Vendidos'}</dt><dd>${auction?n:mlCount(i)} &nbsp; <button data-action="opiniones">¿Qué dijeron sus compradores?</button></dd></dl>
 <button class="ml-blue ml-buy" data-action="buy">${auction?'Ofertar':'Comprar'}</button> &nbsp; <small>Simulación • Sin cargo</small>
 <div class="ml-confirm" hidden>${auction?'Oferta de prueba por '+mlCost(price+1):'Compra de prueba por '+mlCost(price)}. No se genera una operación real. <button data-action="confirm">Confirmar</button> | <button data-action="cancel">Cancelar</button></div>
 <hr><h3>Conocé al vendedor</h3>${seller} (${count}) &nbsp; <b>${level}</b>
 <p>Reputación &nbsp; <span class="ml-meter">▼</span> &nbsp; ${rep}% positivas</p>
 </div></div><div class="ml-trail"><button data-action="ask">Hacer una pregunta al vendedor</button> <span>Publicación #${mlId(i)}</span></div>
 <div class="ml-tabs">${[['descripcion','Descripción'],['ficha','Ficha técnica'],['opiniones','★★★★ Opiniones']].map(([id,text],j)=>`<button aria-pressed="${!j}" data-action="${id}">${text}</button>`).join('')}</div>
 <div class="ml-details">
 <div data-tab="descripcion"><h2>${name}</h2><p>${description}</p>${shipping}. Consultá antes de ofertar.</div>
 <div data-tab="ficha" hidden>${r} &nbsp; • &nbsp; ${spec} &nbsp; • &nbsp; ${condition}</div>
 <div data-tab="opiniones" hidden><b>★★★★★</b> Todo tal cual lo publicado. Recomiendo a ${seller}. — GABY_82<br><b>★★★★</b> Muy buena atención, gracias. — LEO2001</div>
 </div>
 <h3>Preguntas al vendedor</h3>
 ${qa('Hola, ¿todavía lo tenés?', 'Sí, sigue disponible.',22)}
 ${qa('¿Se puede retirar personalmente?', 'Sí, coordinamos después de la compra.',21)}
 <form class="ml-question" autocomplete="off"><label>Hacé una pregunta de prueba. No incluyas datos personales.<textarea required maxlength="240" name="pregunta" rows="2"></textarea></label><button>Hacer una pregunta al vendedor</button><div role="status"></div></form>
 <h3>También te puede interesar</h3><div class="ml-grid">${mlStock.filter(x=>x!==i).sort((a,b)=>Number(b[1]===id)-Number(a[1]===id)).slice(0,2).map(x=>mlCard(x,file)).join('')}</div>`
}
function mlInfo(page:string,title:string){
 const articles:Record<string,string>={
  ayuda:'Buscá un artículo o elegí una categoría. Revisá la reputación y hacé preguntas antes de comprar. Las ofertas y las preguntas son de prueba y desaparecen al cambiar de página.',
  cuenta:'Estás navegando como visitante. No necesitás registrarte. Podés consultar las publicaciones y probar cómo se hacía una oferta en 2009.',
  vender:'En 2009 elegías una categoría, describías tu artículo y fijabas un precio o una base de subasta. En esta edición de muestra sólo se pueden recorrer publicaciones.',
  mercadopago:'En esta recreación los precios y las cuotas en pesos argentinos son ilustrativos. No se procesan pagos ni se solicitan datos bancarios.',
 }
 return mlCrumb(mlH(title))+`<div class="ml-note"><h2>${mlH(title)}</h2>${page==='fotos'?'Fotos de Wikimedia Commons, redimensionadas para el catálogo. Cada foto conserva su licencia original.<ul>'+Object.values(mlCredits).map(([name,author,license])=>{
  const code=license.split(' ')
  const legal=license.startsWith('CC ')?'https://creativecommons.org/licenses/'+code[1].toLowerCase()+'/'+code[2]+'/':''
  return `<li><a href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name)}" rel="noreferrer" target="_blank">${mlH(name)}</a> — ${mlH(author)} · ${legal?`<a href="${legal}" rel="noreferrer" target="_blank">${license}</a>`:license}</li>`
 }).join('')+'</ul>':Object.hasOwn(articles,page)?articles[page]:'No se encontró la publicación.'}<p>${mlLink('ml/todos','Ver todos los artículos')}</p></div>`
}
export function renderMercado(path:string,file:MlAsset):string{
 const {page,item,q,title,cat,params}=mlRead(path)
 const body=!page?mlHome(file):mlHeader(false,q)+(page==='p'&&item?mlProduct(item,file,params.get('desde')||''):cat||['b','ofertas','subastas','vendidos','todos'].includes(page)?mlList(path,file):mlInfo(page,title))
 return `<div class="ml09">${body}<div class="ml-footer">${mlLink('ml','Inicio')} | ${mlLink('ml/ayuda','Cómo comprar')} | ${mlLink('ml/vender','Cómo vender')} | ${mlLink('ml/fotos','Créditos de las fotos')}<br>MercadoLibre Argentina · Agosto de 2009 · Recreación con publicaciones ficticias, sin operaciones reales.</div></div>`
}
export function bindMercado(container:HTMLElement,path:string,navigate:(path:string)=>void):void{
 const root=container.querySelector<HTMLElement>('.ml09')!
 const find=(s:string)=>root.querySelector<HTMLElement>(s)!
 const suggest=find('.ml-suggest')
 const input=root.querySelector<HTMLInputElement>('.ml-search input')!
 const confirm=find('.ml-confirm')
 input.oninput=()=>{
  const query=mlClean(input.value)
  const selected=query?mlStock.filter(i=>mlClean(i[3]).includes(query)).slice(0,5):[]
  suggest.hidden=!selected.length
  suggest.innerHTML=selected.map(i=>mlLink(mlTo(i),i[3])).join('')
 }
 input.onkeydown=e=>{if(e.key==='Escape')suggest.hidden=true}
 root.addEventListener('focusout',e=>{if(!suggest.contains(e.relatedTarget as Node)&&e.relatedTarget!==input)suggest.hidden=true})
 root.onsubmit=e=>{
  e.preventDefault()
  e.stopPropagation()
  const form=e.target as HTMLFormElement
  if(form.matches('.ml-search')){
   const query=input.value.trim()
   if(query)navigate('ml/b/'+encodeURIComponent(query))
  }else{
   const field=form.querySelector('textarea')!
   if(!field.value.trim())return
   const message=document.createElement('div')
   message.textContent='Tu pregunta de prueba · '+field.value.trim()+' (sólo visible en esta página)'
   find('.ml-question [role=status]').append(message)
   field.value=''
  }
 }
 root.onclick=e=>{
  const el=(e.target as Element).closest<HTMLElement>('[data-ml],[data-action]')
  if(!el)return
  e.preventDefault()
  e.stopPropagation()
  if(el.dataset.ml){navigate(el.dataset.ml);return}
  const a=el.dataset.action
  if(a==='zoom')el.classList.toggle('ml-expanded')
  if(a==='ask')find('.ml-question textarea').focus()
  if(a==='buy'||a==='cancel')confirm.hidden=a==='cancel'
  if(a==='confirm'){
   confirm.textContent='¡Listo! Finalizó la simulación. No se realizó ningún pago.'
   find('.ml-buy').hidden=true
  }
  if(a==='descripcion'||a==='ficha'||a==='opiniones'){
   root.querySelectorAll<HTMLElement>('[data-tab]').forEach(t=>t.hidden=t.dataset.tab!==a)
   root.querySelectorAll<HTMLElement>('.ml-tabs button').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.action===a)))
   if(!el.closest('.ml-tabs'))find('.ml-tabs').scrollIntoView({block:'nearest'})
  }
 }
}

