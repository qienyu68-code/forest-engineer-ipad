import {id,crc32,MAX_FILE,transaction} from '../../world/src/storage.js'
import {normal,small,retain,reasons,summary} from './retention.mjs'

const NAME='sprout-bay.history.v1',INDEX='history',STORE='copies'
const SMALL='sprout-bay.offline.v1.compact'
const failure=()=>Error('备份校验失败，请选另一份。当前进度没有改变。')
const bytes=s=>new TextEncoder().encode(s).length
const validId=s=>typeof s==='string'&&/^\d{1,10}(-\d{1,10}){3}$/.test(s)
function indexOf(rows,maximum=MAX_FILE){
  if(rows===undefined)return []
  if(!Array.isArray(rows)||rows.length>normal.count||new Set(rows.map(x=>x.id)).size!==rows.length)throw failure()
  for(const r of rows){
    if(!validId(r.id)||!validId(r.slot)||typeof r.reason!=='string'||!Object.hasOwn(reasons,r.reason)||typeof r.label!=='string'||
      !Number.isSafeInteger(r.time)||r.time<0||r.time>8639999971200000||
      !Number.isSafeInteger(r.size)||r.size<=0||r.size>maximum||!r.info||
      !/^[0-9a-f]{8}$/.test(r.digest))throw failure()
  }
  return rows
}
function connection(name){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(name,1)
    let closed=false
    const fail=()=>{clearTimeout(timer);closed=true;reject(Error('无法打开本机历史备份。'))}
    const timer=setTimeout(fail,4000)
    req.onupgradeneeded=()=>req.result.createObjectStore(STORE)
    req.onblocked=req.onerror=fail
    req.onsuccess=()=>{
      clearTimeout(timer)
      if(closed)return req.result.close()
      req.result.onversionchange=()=>req.result.close()
      resolve(req.result)
    }
  })
}
function transact(db,mode,action,maximum){
  return new Promise((resolve,reject)=>{
    const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE)
    let result,error
    tx.onabort=()=>reject(error||tx.error||failure())
    tx.oncomplete=()=>resolve(result)
    store.get(INDEX).onsuccess=e=>{
      try{result=action(indexOf(e.target.result,maximum),store)}
      catch(err){error=err;tx.abort()}
    }
  })
}
function local(name,maximum){
  const text=localStorage.getItem(name)
  if(text===null)return {rows:[],files:{}}
  const data=JSON.parse(text)
  if(!data.files||!Array.isArray(data.rows))throw failure()
  indexOf(data.rows,maximum)
  return data
}
// The small fallback must always yield space to the current save. Only this
// branch's disposable automatic history is eligible, never the live profile.
export function reclaim(name=NAME){
  try{
    const old=localStorage.getItem(name)
    if(!old)return false
    localStorage.removeItem(name)
    return ()=>{
      try{if(!localStorage.getItem(name))localStorage.setItem(name,old)}catch{}
    }
  }catch{return false}
}
export class Archive{
  constructor(compact=false,{name=NAME,maximum=MAX_FILE,limit=compact?small:normal}={}){
    this.name=name
    this.maximum=maximum
    this.compact=compact
    this.limit=limit
  }
  async db(){
    if(!this.handle)this.handle=connection(this.name).catch(e=>{this.handle=null;throw e})
    return this.handle
  }
  async list(){
    if(this.compact)return local(this.name,this.maximum).rows
    return transact(await this.db(),'readonly',rows=>rows,this.maximum)
  }
  async read(key){
    if(!validId(key))throw failure()
    let item,raw
    if(this.compact){
      const data=local(this.name,this.maximum)
      item=data.rows.find(x=>x.id===key)
      raw=data.files[key]
    }else{
      await transact(await this.db(),'readonly',(rows,store)=>{
        item=rows.find(x=>x.id===key)
        if(item)store.get(key).onsuccess=e=>{raw=e.target.result}
      },this.maximum)
    }
    if(!item)throw Error('这份备份已不在列表里，请返回后重新查看。')
    if(typeof raw!=='string'||bytes(raw)!==item.size||crc32(raw)!==item.digest)throw failure()
    return {...item,raw}
  }
  async add(snapshot){
    const {raw,...row}=snapshot
    indexOf([row],this.maximum)
    if(this.compact){
      const data=local(this.name,this.maximum),plan=retain(data.rows,row,this.limit)
      if(!plan.skip){
        data.rows=plan.keep
        data.files[row.id]=raw
        for(const old of plan.drop)delete data.files[old.id]
        const text=JSON.stringify(data)
        if(text.length+(localStorage.getItem(SMALL)||'').length>1600000)throw Error('简易存储空间有限，请先导出备份。')
        localStorage.setItem(this.name,text)
      }
      return plan
    }
    // Leave headroom for primary writes even on constrained origins. An
    // unavailable estimate is normal for file:// and does not disable saves.
    let estimate
    try{estimate=await navigator.storage?.estimate?.()}catch{}
    if(estimate?.quota>0&&estimate.quota-estimate.usage<2*row.size+1024*1024)
      throw Error('本机空间有限，请先导出备份。')
    return transact(await this.db(),'readwrite',(rows,store)=>{
      const plan=retain(rows,row,this.limit)
      if(!plan.skip){
        store.add(raw,row.id)
        store.put(plan.keep,INDEX)
        for(const old of plan.drop)store.delete(old.id)
      }
      return plan
    },this.maximum)
  }
}
// Read the saved world, receipts and chunks from one transaction. In particular
// a pre-edit read is queued before the game writes the modified chunks.
export function committed(owner){
  const slot=owner.slot,slots=owner.lib.db
  if(!slots){
    if(!owner.compact)throw Error('当前是临时模式，请直接导出联动备份。')
    const data=JSON.parse(localStorage.getItem(SMALL))
    if(data?.active!==slot||data.stamp!==owner.seen)throw Error('存档已在另一窗口更新。')
    const row=new Map(data.rows).get(slot)
    return Promise.resolve({slot,label:row.label,world:row.state,profile:data.profile})
  }
  const rev=slots.rev,ticket=slots.ticket
  return transaction(slots.db,'readonly',(head,patch,meta,done,fail)=>{
    const range=IDBKeyRange.bound([slot,''],[slot,'\uffff'])
    const active=meta.get('active'),row=head.get(slot),p=meta.get('shelf')
    const keys=patch.getAllKeys(range),maps=patch.getAll(range)
    maps.onsuccess=()=>{
      const r=row.result
      if(!r||active.result!==slot||r.rev!==rev||(r.ticket??null)!==ticket)
        return fail(Error('另一窗口已修改世界，请回书屋刷新后再备份。'))
      const chunks=Object.fromEntries(keys.result.map((k,i)=>[k[1],maps.result[i]]))
      done({slot,label:r.label,world:{...r.state,chunks},profile:p.result})
    }
  })
}
export function encode(owner,{profile,slot,world,label},time,reason){
  world.mode='gather'
  const raw=owner.encodeProfile(world,profile,slot)
  owner.decodeProfile(raw)
  const info=summary(profile,world,owner.ledger(profile))
  return {id:id(),slot,label,time,reason,info,size:bytes(raw),digest:crc32(raw),raw}
}
