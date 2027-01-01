import {GEN,SEED,HEIGHT,SIZE,resources,items,materials,places,region} from './land.js'
import {deeds,pinTypes} from './simulation.js'

const demand=(ok,reason='存档数据不完整')=>{if(!ok)throw Error(reason)}
const integer=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max
const numeric=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max
const plain=o=>o&&Object.getPrototypeOf(o)===Object.prototype
function exact(obj,fields){
  const keys=fields.split(' ')
  demand(plain(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)))
}
function coords(key,size){
  const list=key.split(',').map(Number)
  demand(list.length===size&&list.every(n=>Number.isSafeInteger(n)&&Math.abs(n)<10000100)&&list.join(',')===key)
  return list
}
function locationFields(s){
  const {player:p,camera:c}=s
  exact(p,'x y z bearing fly');exact(c,'yaw pitch radius')
  demand(numeric(p.x,-1e7,1e7)&&numeric(p.z,-1e7,1e7)&&numeric(p.y,1,HEIGHT+6)&&
    typeof p.fly==='boolean'&&Number.isFinite(p.bearing)&&Math.abs(p.bearing)<=1000)
  demand(numeric(c.yaw,-100,100)&&numeric(c.pitch,.14,1.51)&&numeric(c.radius,4,32))
}
export function validate(s){
  demand(s?.version===1&&s.generator===GEN&&s.seed===SEED,'存档的世界版本不匹配，原文件已保留')
  exact(s,'version generator seed player camera bag mode selected elapsed crops hens feeds trade visits achievements chunks'+(Object.hasOwn(s,'pins')?' pins':''))
  locationFields(s)
  if(s.pins!==undefined){
    demand(Array.isArray(s.pins)&&s.pins.length<=64)
    for(const pin of s.pins){
      exact(pin,'type player camera')
      demand(integer(pin.type,pinTypes.length-1))
      locationFields(pin)
    }
  }
  demand(items.includes(s.selected)&&['free','gather'].includes(s.mode))
  exact(s.bag,Object.keys(resources).join(' '))
  demand(Object.values(s.bag).every(q=>integer(q,1e9)))
  demand(integer(s.hens,8)&&s.hens>=2&&integer(s.feeds,1e9)&&integer(s.trade,1e9)&&numeric(s.elapsed,0,1e10))
  demand(Array.isArray(s.visits)&&s.visits.length<=places.length&&s.visits.every(n=>integer(n,places.length-1)))
  demand(Array.isArray(s.achievements)&&s.achievements.length<=deeds.length&&s.achievements.every(n=>deeds.some(([k])=>n===k)))
  demand(plain(s.chunks)&&plain(s.crops))
  for(const [k,map] of Object.entries(s.chunks)){
    const [cx,cz]=coords(k,2)
    demand(Math.max(Math.abs(cx),Math.abs(cz))<=Math.ceil(10000100/SIZE)&&plain(map))
    for(const [i,id] of Object.entries(map)){
      demand(String(+i)===i&&integer(+i,SIZE*SIZE*HEIGHT-1)&&+i>=SIZE*SIZE&&integer(id,materials.length-1)&&id!==35)
    }
  }
  demand(Object.keys(s.crops).length<=1024)
  for(const [key,time] of Object.entries(s.crops)){
    const [x,y,z]=coords(key,3)
    const cx=region(x),cz=region(z)
    demand(integer(y,HEIGHT-1)&&numeric(time,0,s.elapsed)&&
      s.chunks[cx+','+cz]?.[(y*SIZE+z-cz*SIZE)*SIZE+x-cx*SIZE]===20)
  }
  return s
}

// Accidental transfer errors only. A backup never carries script or a file path.
export function crc32(text){
  let v=-1
  for(const b of new TextEncoder().encode(text)){
    v^=b
    for(let n=0;n<8;n++)v=(v>>>1)^((v&1)?0xedb88320:0)
  }
  return ((v^-1)>>>0).toString(16).padStart(8,'0')
}
export const MAX_FILE=32*1024*1024
export function exportWorld(s){
  validate(s)
  const out=JSON.stringify({format:'sprout-bay/1',state:s,crc32:crc32(JSON.stringify(s))})
  demand(out.length<=MAX_FILE,'地图已超出单个备份的大小限制，请保留浏览器存档')
  return out
}
export function importWorld(text){
  demand(text.length<=MAX_FILE,'单次导入上限为 32 MiB')
  let data
  try{data=JSON.parse(text)}catch{throw Error('文件无法读取，请选择导出的 JSON 备份')}
  demand(data?.format==='sprout-bay/1'&&data.state&&data.crc32===crc32(JSON.stringify(data.state)),'备份不完整或不是芽芽湾的备份')
  return validate(data.state)
}
export const id=()=>Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
export function transaction(db,mode,fn){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(['head','patch','meta'],mode)
    let value,error
    tx.oncomplete=()=>resolve(value)
    tx.onabort=()=>reject(error||tx.error||Error('无法保存'))
    const stores=['head','patch','meta'].map(k=>tx.objectStore(k))
    try{fn(...stores,result=>{value=result},e=>{error=e;tx.abort()})}
    catch(e){error=e;tx.abort()}
  })
}
export async function openDB(name='sprout-bay.private'){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(name,1)
    req.onupgradeneeded=()=>{for(const key of ['meta','head','patch'])req.result.createObjectStore(key)}
    req.onsuccess=()=>resolve(req.result)
    req.onblocked=req.onerror=()=>reject(Error('本机存储不可用'))
  })
}
export class Slots{
  constructor(db){this.db=db;this.current=null;this.rev=0;this.ticket=null}
  async list(){
    return transaction(this.db,'readonly',(heads,_,meta,done)=>{
      const result={}
      meta.get('active').onsuccess=e=>result.active=e.target.result
      heads.getAll().onsuccess=e=>result.slots=e.target.result
      done(result)
    })
  }
  async load(slot){
    const result=await transaction(this.db,'readonly',(heads,patch,_,done,fail)=>{
      heads.get(slot).onsuccess=e=>{
        const row=e.target.result
        if(!row)return fail(Error('找不到这个存档'))
        row.state.chunks={}
        const cur=patch.openCursor(IDBKeyRange.bound([slot,''],[slot,'\uffff']))
        cur.onsuccess=()=>{
          const item=cur.result
          if(item){row.state.chunks[item.key[1]]=item.value;item.continue()}
          else done(row)
        }
      }
    })
    validate(result.state)
    this.current=slot;this.rev=result.rev;this.label=result.label;this.ticket=result.ticket??null
    return result.state
  }
  async switchTo(slot){
    const target=new Slots(this.db)
    const state=await target.load(slot)
    await transaction(this.db,'readwrite',(_,__,meta)=>meta.put(slot,'active'))
    this.current=target.current;this.rev=target.rev;this.label=target.label;this.ticket=target.ticket
    return state
  }
  async create(state,label,extra){
    validate(state)
    const slot=id(),ticket=id()
    const {chunks,...header}=state
    await transaction(this.db,'readwrite',(head,patch,meta,done,fail)=>{
      extra?.(meta,slot,fail)
      head.add({slot,state:header,rev:1,ticket,label,time:Date.now()},slot)
      for(const key in chunks)patch.add(chunks[key],[slot,key])
      meta.put(slot,'active')
    })
    this.current=slot;this.rev=1;this.label=label;this.ticket=ticket
  }
  // Each call starts a transaction synchronously. IndexedDB guarantees ordering.
  // A stale writer stops, even for two windows opened on the same saved world.
  save(world){
    // Numeric revisions alone can coincide after a failed write. Bind every
    // queued transaction to the unique parent it actually descends from.
    const {current:slot,label,ticket:parent}=this,rev=++this.rev
    const ticket=this.ticket=id()
    const {chunks,...header}=world.state
    const row={slot,rev,ticket,label,state:structuredClone(header),time:Date.now()}
    const changes=[...world.changed].map(k=>[k,chunks[k]?{...chunks[k]}:null])
    const debit=world.wallet?.stage()
    world.changed.clear()
    return transaction(this.db,'readwrite',(head,patch,meta,done,fail)=>{
      // The ledger and its corresponding chunk edit either both commit or neither does.
      debit?.(meta,slot,fail)
      head.get(slot).onsuccess=e=>{
        const current=e.target.result
        if(current?.rev!==rev-1||(current.ticket??null)!==parent)
          return fail(Error('另一个窗口已修改此存档，请先导出备份'))
        head.put(row,slot)
        for(const [key,map] of changes){
          if(map)patch.put(map,[slot,key]);else patch.delete([slot,key])
        }
        done(rev)
      }
    })
  }
}
