// All reads for a backup share one transaction. All new slots in a restore
// share another one. The old heads, chunk rows and generator are read-only.
import {transaction,id} from '../../world/src/storage.js'
const MAIN='sprout-bay.offline.v1.compact',ORIGINS='fleet.sources'
const stale=()=>Error('存档已在另一窗口更新，请重新打开书屋再试。')
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const incomplete=()=>Error('有世界未能完整读取，请保留原存档。')
const failure=()=>Error('未能恢复全部世界，原存档已保留。请检查可用空间后重试。')

export function snapshot(owner){
  if(owner.isTemporary)throw Error('临时模式下无法读取所有世界，请先导出当前世界。')
  const slot=owner.slot,slots=owner.lib.db
  if(!slots){
    if(!owner.compact)throw stale()
    const data=JSON.parse(localStorage.getItem(MAIN))
    if(!data||data.active!==slot||data.stamp!==owner.seen)throw stale()
    const rows=data.rows.map(([key,value])=>{
      if(value.slot!==key)throw incomplete()
      return value
    })
    return Promise.resolve({active:slot,rows,profile:data.profile,stamp:data.stamp,origins:data.sources||{}})
  }
  const {ticket,rev}=slots
  return transaction(slots.db,'readonly',(head,patch,meta,done,fail)=>{
    const active=meta.get('active'),profile=meta.get('shelf'),origins=meta.get(ORIGINS)
    const keys=head.getAllKeys(),all=head.getAll()
    const positions=patch.getAllKeys(),chunks=patch.getAll()
    chunks.onsuccess=()=>{
      try{
        const rows=all.result,map=new Map()
        rows.forEach((row,i)=>{
          if(row.slot!==keys.result[i]||Object.hasOwn(row.state,'chunks'))throw incomplete()
          row.state.chunks={}
          map.set(row.slot,row)
        })
        const current=map.get(slot)
        if(!current||active.result!==slot||current.rev!==rev||(current.ticket??null)!==ticket)throw stale()
        const parts=chunks.result
        positions.result.forEach((pos,i)=>{
          if(!Array.isArray(pos)||pos.length!==2||!map.has(pos[0])||typeof pos[1]!=='string'||! /^-?\d+,-?\d+$/.test(pos[1]))
            throw incomplete()
          map.get(pos[0]).state.chunks[pos[1]]=parts[i]
        })
        done({active:slot,profile:profile.result,origins:origins.result||{},rows})
      }catch(e){fail(e)}
    }
  })
}

// The same source may legitimately have two identical castles. Match on
// source identity AND unmodified state, never just a label or a checksum.
function sameWorld(row,incoming,sites){
  const {chunks:a,...one}=row.state,{chunks:b,...two}=incoming.state
  one.mode='gather'
  return equal(one,two)&&equal(sites||{},incoming.sites)&&
    Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>equal(a[k],b[k]))
}
function uniqueName(used,label){
  let name=label
  for(let i=1;used.has(name);i++){
    const end=' · 找回'+(i===1?'':' '+i)
    name=label.slice(0,96-end.length)+end
  }
  used.add(name)
  return name
}
export function prepare(owner,before,incoming){
  const profile=structuredClone(before.profile),origins={...before.origins}
  const used=new Set(before.rows.map(x=>x.label)),chosen=new Set(),added=[]
  const sourceMap=new Map()
  function index(key,row){
    if(!sourceMap.has(key))sourceMap.set(key,[])
    sourceMap.get(key).push(row)
  }
  for(const row of before.rows){
    index(row.slot,row)
    if(origins[row.slot])index(origins[row.slot],row)
  }
  let active
  for(const source of incoming.rows){
    let match=sourceMap.get(source.slot)?.find(r=>!chosen.has(r.slot)&&sameWorld(r,source,profile.sites[r.slot]))
    if(!match){
      const slot=id()
      match={slot,label:uniqueName(used,source.label),state:source.state,time:source.time,rev:1,ticket:id()}
      added.push(match)
      origins[slot]=source.slot
      profile.sites[slot]=source.sites
    }
    chosen.add(match.slot)
    if(source.slot===incoming.active)active=match
  }
  if(!active)throw incomplete()
  // Run the same lesson/receipt/ledger merge only once for the entire set.
  owner.mergeProfile(profile,incoming.entry,active.slot)
  profile.work=incoming.work
  // Reuse all application-level checks on the merged result before writing.
  owner.decodeProfile(owner.encodeProfile(active.state,structuredClone(profile),active.slot))
  return {added,profile,origins,active,total:incoming.rows.length}
}
function commitCompact(owner,before,plan){
  const {added,profile,origins:sources,active}=plan
  const rows=[...before.rows,...added].map(({slot,label,time,state})=>[slot,{slot,label,time,state}])
  const next={stamp:id(),active:active.slot,profile,rows,sources}
  const text=JSON.stringify(next)
  if(JSON.parse(localStorage.getItem(MAIN))?.stamp!==before.stamp||owner.seen!==before.stamp)throw stale()
  // If this fails, neither the live object graph nor the previous key changed.
  localStorage.setItem(MAIN,text)
  owner.seen=next.stamp
  owner.sources=sources
  owner.lib.temp=new Map(rows)
  owner.lib.current=active.slot
  owner.lib.label=active.label
}
async function commitDB(owner,before,plan){
  const slots=owner.lib.db
  await transaction(slots.db,'readwrite',(head,patch,meta,done,fail)=>{
    const previous=meta.get('active'),current=meta.get('shelf'),all=head.getAll()
    all.onsuccess=()=>{
      try{
        const heads=all.result
        // An intervening save from another tab invalidates the protected
        // snapshot. Do not apply a merge based on an outdated ledger.
        if(owner.lib.db!==slots||previous.result!==before.active||!equal(current.result,before.profile)||
          heads.length!==before.rows.length||heads.some(({slot,rev,ticket},i)=>{
            const old=before.rows[i]
            return slot!==old.slot||ticket!==old.ticket||rev!==old.rev
          }))throw stale()
        for(const row of plan.added){
          const {chunks,...state}=row.state
          head.add({...row,state},row.slot)
          for(const [key,value] of Object.entries(chunks))patch.add(value,[row.slot,key])
        }
        if(plan.added.length)meta.put(plan.origins,ORIGINS)
        meta.put(plan.profile,'shelf')
        meta.put(plan.active.slot,'active')
        done(true)
      }catch(e){fail(e)}
    }
  })
  const {slot:current,label,rev,ticket=null}=plan.active
  Object.assign(slots,{current,label,rev,ticket})
}
export async function commit(owner,before,plan){
  try{
    if(owner.isTemporary)throw stale()
    if(owner.lib.db)await commitDB(owner,before,plan)
    else if(owner.compact)commitCompact(owner,before,plan)
    else throw stale()
  }catch(e){
    if(e?.message===stale().message)throw e
    throw failure()
  }
  ++owner.seq
  owner.profile=plan.profile
  owner.lib.attach(plan.active.state)
  owner.syncSites()
}
