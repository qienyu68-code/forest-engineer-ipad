import {Slots,openDB,id,transaction,crc32,importWorld,validate,MAX_FILE} from '../src/storage.js'
import {Library} from '../src/library.js'
import {fresh} from '../src/simulation.js'
import {STUDY,OLD_KEY,freshStudy,fromLegacy,change,grant,check,mergeStudy} from './learning.js'

const DB='sprout-bay.school.v1'
const LEGACY='sprout-bay.private'
const flag=slot=>'gate/'+slot
const requireField=(ok,reason='备份不完整，原记录已保留。')=>{if(!ok)throw Error(reason)}
export function validSite(p){
  if(p==null)return null
  requireField(Array.isArray(p)&&p.length===4&&p.every(Number.isSafeInteger)&&
    Math.abs(p[0])<10000010&&Math.abs(p[2])<10000010&&p[1]>0&&p[1]<=61&&[0,1].includes(p[3]))
  return p
}
export function encode(state,study,gate){
  const data={format:'sprout-school/1',world:validate(state),study:check(study),gate:validSite(gate)}
  const out=JSON.stringify({...data,crc32:crc32(JSON.stringify(data))})
  requireField(new Blob([out]).size<=MAX_FILE,'超过 32 MiB 备份上限，请保留本机记录。')
  return out
}
export function decode(raw){
  requireField(typeof raw==='string'&&raw.length<=MAX_FILE)
  const payload=JSON.parse(raw)
  if(payload?.format==='sprout-bay/1')return {world:importWorld(raw),gate:null}
  if(payload?.v===1&&payload.books){
    requireField(Object.hasOwn(payload.books,freshStudy().revision),'找不到匹配的 当前绘本 课程版本。')
    return {study:fromLegacy(raw)}
  }
  requireField(payload?.format==='sprout-school/1')
  const {crc32:expected,...data}=payload
  requireField(expected===crc32(JSON.stringify(data)))
  return {world:validate(data.world),study:check(data.study),gate:validSite(data.gate)}
}
const metaGet=(db,k)=>transaction(db,'readonly',(_,__,m,done)=>{m.get(k).onsuccess=e=>done(e.target.result)})
// Never create or upgrade the old database just to look for it.
async function oldWorlds(){
  if(indexedDB.databases&&!(await indexedDB.databases()).some(d=>d.name===LEGACY))return null
  return new Promise(resolve=>{
    const req=indexedDB.open(LEGACY)
    req.onupgradeneeded=()=>req.transaction.abort()
    req.onblocked=req.onerror=()=>resolve(null)
    req.onsuccess=()=>{
      req.result.onversionchange=()=>req.result.close()
      resolve(new Slots(req.result))
    }
  })
}
export class Store{
  constructor(update){
    this.lib=new Library(()=>{},()=>{})
    this.update=update
    this.study=freshStudy()
    this.jobs=Promise.resolve()
    this.isTemporary=false
    this.temporarySites=new Map()
    this.legacy=null
    this.notes=[]
  }
  get slots(){return this.lib.db}
  get slot(){return this.slots?.current??this.lib.current}
  get label(){return this.slots?.label??this.lib.label}
  async boot(){
    let legacy=freshStudy()
    try{legacy=fromLegacy(localStorage.getItem(OLD_KEY))}catch{this.notes.push('旧书屋记录无法自动读取，原记录未改动。')}
    this.study=legacy
    let base=fresh()
    try{
      const timeout=new Promise((_,reject)=>setTimeout(()=>reject(Error('请检查本机存储设置。')),4500))
      this.db=await Promise.race([openDB(DB),timeout])
      const slots=this.lib.db=new Slots(this.db)
      const {active}=await slots.list()
      try{
        this.legacy=await Promise.race([oldWorlds(),timeout])
        if(!active&&this.legacy){
          const {active:old}=await this.legacy.list()
          if(old)base=await this.legacy.load(old)
        }
      }catch{this.notes.push('未自动复制旧世界，可用原来的游戏备份导入。')}
      if(active)base=await slots.load(active)
      else{
        const copy=this.legacy?.current
        try{
          await slots.create(base,copy?'原世界副本 · '+this.legacy.label:'芽芽湾 1',(meta,_,fail)=>{
            meta.get('active').onsuccess=e=>{if(e.target.result)fail(Error('另一个窗口已初始化'))}
            meta.put(legacy,STUDY)
            if(copy)meta.put(true,'copied/'+copy)
          })
        }catch(e){
          const other=(await slots.list()).active
          if(!other)throw e
          base=await slots.load(other)
        }
      }
      this.study=check(await metaGet(this.db,STUDY))
      this.lib.attach(base)
      this.db.onversionchange=()=>{this.db.close();this.lib.fallback();this.update()}
    }catch{
      this.isTemporary=true
      this.lib.fallback()
      this.lib.attach(base)
      this.notes.push('只能临时保存。离开前请导出联动备份。')
    }
  }
  async legacyList(){
    if(!this.legacy||!this.slots)return []
    const {slots}=await this.legacy.list()
    return Promise.all(slots.map(async r=>({slot:r.slot,label:r.label,copied:!!await metaGet(this.db,'copied/'+r.slot)})))
  }
  async copyOld(slot){
    await this.ready()
    if(!this.legacy||!this.slots)throw Error('现在无法读取旧世界')
    const state=await this.legacy.load(slot)
    await this.slots.create(state,'原世界副本 · '+this.legacy.label,(meta,_,fail)=>{
      const key='copied/'+slot
      meta.get(key).onsuccess=e=>{if(e.target.result)fail(Error('已复制过，请在世界列表里选择。'))}
      meta.put(true,key)
    })
    this.lib.attach(state)
  }
  // All writes read the latest course row inside a single read/write transaction.
  // A failed append stops grants and keeps the visible session exportable.
  mutate(fn){
    return transaction(this.db,'readwrite',(_,__,m,done,fail)=>{
      m.get(STUDY).onsuccess=e=>{
        try{const next=fn(check(e.target.result));m.put(next,STUDY);done(next)}catch(e){fail(e)}
      }
    })
  }
  event(event){
    const now=Date.now()
    this.study=change(this.study,event,now)
    if(this.slots&&!this.failed){
      const n=this.seq=(this.seq||0)+1
      this.jobs=this.jobs.then(async()=>{
        if(this.failed)return
        try{
          const current=await this.mutate(s=>change(s,event,now))
          if(n===this.seq){this.study=current;this.update()}
        }catch{
          this.failed=true;this.notes.push('进度没有写入本机，请先导出备份。');this.update()
        }
      })
    }
    this.update()
  }
  async ready(){
    await this.jobs
    await this.lib.flush()
  }
  async refresh(){
    await this.ready()
    if(this.slots&&!this.failed)this.study=check(await metaGet(this.db,STUDY))
  }
  async site(){
    if(!this.slots)return this.temporarySites.get(this.slot)??null
    return validSite(await metaGet(this.db,flag(this.slot)))
  }
  async setSite(site){
    validSite(site)
    if(!this.slots){this.temporarySites.set(this.slot,site);return}
    const slot=this.slot
    await transaction(this.db,'readwrite',(_,__,m)=>m.put(site,flag(slot)))
  }
  async send(){
    if(this.sending)return null
    this.sending=true
    try{
      await this.ready()
      const slots=this.slots,world=this.lib.world
      if(!slots&&this.isTemporary&&!this.failed){
        const result=grant(this.study,world.state.bag,this.label)
        this.study=result.study;world.state.bag=result.bag
        return result
      }
      requireField(slots&&!this.failed,'当前记录发生冲突，请导出备份，重新打开再试。')
      const slot=slots.current
      // Commit the receipt and stock together. No mutation of the live bag
      // before commit, and no cached study snapshot is trusted for a grant.
      const result=await transaction(this.db,'readwrite',(head,_,meta,done,fail)=>{
        const active=meta.get('active'),row=head.get(slot)
        meta.get(STUDY).onsuccess=e=>{
          try{
            const current=row.result
            requireField(active.result===slot&&current?.rev===slots.rev&&current.ticket===slots.ticket,
              '另一个窗口切换或修改了世界。请刷新，核对背包后再领。')
            const r=grant(e.target.result,current.state.bag,current.label)
            if(r.count){
              current.state.bag=r.bag;current.time=Date.now()
              current.rev++;current.ticket=id()
              head.put(current,slot);meta.put(r.study,STUDY)
            }
            done({...r,rev:current.rev,ticket:current.ticket})
          }catch(e){fail(e)}
        }
      })
      slots.rev=result.rev;slots.ticket=result.ticket
      world.state.bag=result.bag;this.study=result.study
      return result
    }finally{this.sending=false}
  }
  async export(){
    await this.ready()
    if(!this.failed&&this.slots)await this.refresh()
    return encode(this.lib.world.state,this.study,await this.site())
  }
  async restore(raw){
    const data=decode(raw)
    await this.ready()
    requireField(!this.failed&&(this.slots||this.isTemporary),'请先导出备份并重新打开。')
    if(!data.world){
      this.study=this.slots?await this.mutate(s=>mergeStudy(s,data.study)):mergeStudy(this.study,data.study)
      return '学习记录已合并'
    }
    const rows=await this.lib.rows()
    if(this.slots){
      let combined
      await this.slots.create(data.world,'恢复的世界 '+(rows.length+1),(meta,slot,fail)=>{
        if(data.gate)meta.put(data.gate,flag(slot))
        meta.get(STUDY).onsuccess=e=>{
          try{
            const live=check(e.target.result)
            combined=data.study?mergeStudy(live,data.study):live
            meta.put(combined,STUDY)
          }catch(error){fail(error)}
        }
      })
      this.study=combined
      this.lib.attach(data.world)
    }else{
      await this.lib.create('import',new Blob([JSON.stringify({format:'sprout-bay/1',state:data.world,crc32:crc32(JSON.stringify(data.world))})]))
      if(data.study)this.study=mergeStudy(this.study,data.study)
      if(data.gate)await this.setSite(data.gate)
    }
    return data.study?'已恢复为新世界，学习记录已合并。':'已导入第四阶段的世界副本。'
  }
}
