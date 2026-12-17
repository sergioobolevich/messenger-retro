export const msnWallNames=['Sin fondo','Carreras','Peces','Corazones','Lavanda','Planetas','Burbujas','Destellos','Aurora']
export const isMsnWall=(n:unknown):n is number=>typeof n==='number' && Number.isInteger(n) && n>=0 && n<msnWallNames.length
type WallRecord={blob:Blob,url:string,name:string}
type WallStore={
  read:(k:string)=>unknown
  write:(k:string,v:number|null)=>void
  temporary:(id:string)=>boolean
}
// No se guardan imágenes, URLs temporales, claves de usuarios ni grupos reales en el almacenamiento persistente.
export class ConversationWalls{
  private next=100
  private overrides=new Map<string,number>()
  readonly photos=new Map<number,WallRecord>()
  readonly recent:number[]=[]
  private store:WallStore
  constructor(store:WallStore){this.store=store}
  valid(n:unknown):n is number{return isMsnWall(n)||(typeof n==='number'&&this.photos.has(n))}
  get(id=''):number{
    const key=id?'wall:'+id:'defaultWall'
    const saved=this.overrides.get(id)
    if(saved!==undefined&&this.valid(saved))return saved
    const value=(id&&this.store.temporary(id)?undefined:this.store.read(key))
    return isMsnWall(value)?value:id?this.get():0
  }
  choose(id:string,n:number|null){
    if(n!==null&&!this.valid(n))return
    if((id&&this.store.temporary(id))||(n!==null&&this.photos.has(n))){
      if(n===null)this.overrides.delete(id)
      else this.overrides.set(id,n)
    }else{
      this.overrides.delete(id)
      this.store.write(id?'wall:'+id:'defaultWall',n)
    }
    if(n){
      const i=this.recent.indexOf(n)
      if(i!==-1)this.recent.splice(i,1)
      this.recent.unshift(n)
      this.recent.length=Math.min(this.recent.length,4)
    }
  }
  add(blob:Blob){
    if(this.photos.size>=10)throw Error('Quitá una de las 10 imágenes de esta sesión antes de agregar otra.')
    if(!['image/png','image/jpeg'].includes(blob.type)||!blob.size||blob.size>8*1024*1024)throw Error('Imagen de fondo no válida.')
    const n=this.next++
    this.photos.set(n,{blob,url:URL.createObjectURL(blob),name:'Mi fondo '+(n-99)})
    return n
  }
  remove(n:number){
    const photo=this.photos.get(n)
    if(!photo)return
    URL.revokeObjectURL(photo.url)
    this.photos.delete(n)
    for(const [id,value] of this.overrides)if(value===n)this.overrides.delete(id)
    const i=this.recent.indexOf(n)
    if(i!==-1)this.recent.splice(i,1)
  }
  name(n:number){return this.photos.get(n)?.name || msnWallNames[n] || msnWallNames[0]}
  clear(){
    for(const n of this.photos.keys())this.remove(n)
    this.overrides.clear()
    this.recent.length=0
  }
}
