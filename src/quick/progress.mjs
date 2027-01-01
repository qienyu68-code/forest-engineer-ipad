import {crc32} from '../world/src/storage.js'

// Independent of the family library. The only stored values are word IDs,
// Beijing dates and answer receipts. Counts and rewards are always derived.
const DB='sprout-bay.quick.v1', FORMAT='sprout-quick/1'
export const QUICK_LIMIT=4*1024*1024
const today=ms=>new Date(ms+8*3600000).toISOString().slice(0,10)
const map=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype
const exact=(o,...keys)=>map(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k))
function valid(ok){
  if(!ok)throw Error('单词进度不完整或版本不匹配，原进度已保留。')
}
function encode(days){
  const data={format:FORMAT,days}
  const raw=JSON.stringify({...data,crc32:crc32(JSON.stringify(data))})
  valid(raw.length<=QUICK_LIMIT)
  return raw
}
function decode(raw,ids,lastDate){
  valid(typeof raw==='string'&&raw.length<=QUICK_LIMIT)
  let body
  try{body=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{valid(false)}
  valid(exact(body,'format','days','crc32')&&body.format===FORMAT&&map(body.days))
  const {days}=body
  for(const [date,row] of Object.entries(days)){
    valid(/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>='1970-01-01'&&date<=lastDate)
    const ms=Date.parse(date+'T00:00:00Z')
    valid(Number.isFinite(ms)&&today(ms)===date)
    valid(exact(row,'words','answers')&&Array.isArray(row.words)&&row.words.length===5)
    valid(new Set(row.words).size===5&&row.words.every(k=>ids.has(k))&&map(row.answers))
    valid(Object.keys(row.answers).length>0)
    for(const [key,a] of Object.entries(row.answers)){
      valid(ids.has(key)&&exact(a,'correct','mistakes')&&typeof a.correct==='boolean')
      valid(Number.isSafeInteger(a.mistakes)&&a.mistakes>=0&&a.mistakes<=1000000)
      valid(a.correct||a.mistakes>0)
    }
  }
  valid(body.crc32===crc32(JSON.stringify({format:FORMAT,days})))
  return days
}

function merge(into,from){
  for(const [date,other] of Object.entries(from)){
    // Preserve the local day's plan if two devices started different themes.
    // Keep both histories but count each day's successful word only once.
    if(!Object.hasOwn(into,date)){into[date]=structuredClone(other);continue}
    const target=into[date].answers
    for(const [key,a] of Object.entries(other.answers)){
      const old=target[key]
      target[key]={correct:old?.correct||a.correct,mistakes:Math.max(old?.mistakes??0,a.mistakes)}
    }
  }
  return into
}

function summary(days,keys,date){
  const stats=Object.fromEntries(keys.map(key=>[key,{successes:0,mistakes:0,lastPractice:null}]))
  let stars=0
  for(const [d,row] of Object.entries(days)){
    let count=0
    for(const [key,a] of Object.entries(row.answers)){
      const stat=stats[key]
      if(a.correct){stat.successes++;count++}
      stat.mistakes+=a.mistakes
      if(!stat.lastPractice||d>stat.lastPractice)stat.lastPractice=d
    }
    stars+=Math.min(5,count)
  }
  // Stay on a theme until every word has been learned. Revisit themes in
  // curriculum order after the first pass, without penalties for missed days.
  const minimum=Math.min(...keys.map(k=>stats[k].successes))
  const first=keys.findIndex(k=>stats[k].successes===minimum)
  const start=first-first%5
  const words=days[date]?.words.slice()??keys.slice(start,start+5)
  const answers=Object.fromEntries(words.map(key=>[key,{correct:false,mistakes:0,...days[date]?.answers[key]}]))
  return {date,words,answers,stats,stars}
}

// A read/modify/write transaction arbitrates concurrent tabs. Never propagate
// an answer to the UI until its commit succeeds.
function indexed(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open(DB,1)
    let blocked=false
    const fail=()=>{clearTimeout(timer);blocked=true;reject(Error('本机数据库无法使用'))}
    const timer=setTimeout(fail,6500)
    req.onupgradeneeded=()=>req.result.createObjectStore('quick')
    req.onerror=req.onblocked=fail
    req.onsuccess=()=>{
      clearTimeout(timer)
      const db=req.result
      if(blocked){db.close();return}
      db.onversionchange=()=>db.close()
      resolve({
        close:()=>db.close(),
        update:fn=>new Promise((done,fail)=>{
          const tx=db.transaction('quick','readwrite'),store=tx.objectStore('quick')
          let error
          tx.oncomplete=()=>done()
          tx.onabort=()=>fail(error||Error('本机未能保存，请保留当前页面并先导出进度。'))
          const read=store.get('progress')
          read.onsuccess=()=>{
            try{
              const next=fn(read.result)
              if(next!==read.result)store.put(next,'progress')
            }catch(e){error=e;tx.abort()}
          }
        })
      })
    }
  })
}

function fallback(storage){
  let value
  return {
    temporary:!storage,
    update:async fn=>{
      const write=()=>{
        const current=storage?storage.getItem(DB)??undefined:value
        const next=fn(current)
        if(!storage)value=next
        else if(next!==current)storage.setItem(DB,next)
      }
      if(!storage||!globalThis.navigator?.locks)return write()
      let error
      await navigator.locks.request(DB,()=>{
        try{write()}catch(e){error=e}
      })
      if(error)throw error
    }
  }
}

export async function openQuick(input,{now=Date.now}={}){
  const keys=[...input],ids=new Set(keys)
  valid(keys.length>=5&&keys.length%5===0&&ids.size===keys.length)
  valid(keys.every(k=>typeof k==='string'&&/^[a-zA-Z][a-zA-Z' -]{0,63}$/.test(k)&&!(k in Object.prototype)))
  let backend,storage,days={},queue=Promise.resolve()
  try{storage=globalThis.localStorage;storage.getItem(DB)}catch{storage=null}
  try{backend=await indexed()}catch{backend=fallback(storage)}
  const date=()=>today(now())
  const snapshot=()=>({...summary(days,keys,date()),temporary:!!backend.temporary})
  function commit(apply){
    async function run(){
      let next
      const d=date()
      let earned=0
      await backend.update(raw=>{
        // A clock reset must not prevent opening or exporting local data.
        // Backups are independently limited to the current date on import.
        next=raw===undefined?{}:decode(raw,ids,'9999-12-31')
        if(backend.close&&storage){
          const compact=storage.getItem(DB)
          if(compact!==null)merge(next,decode(compact,ids,'9999-12-31'))
        }
        merge(next,days)
        if(apply)earned=apply(next,d)||0
        return Object.keys(next).length?encode(next):undefined
      })
      days=next
      return {...snapshot(),earned}
    }
    const pending=queue.then(run)
    queue=pending.catch(()=>{})
    return pending
  }
  try{await commit()}catch(error){backend.close?.();throw error}
  return {
    snapshot,
    refresh:()=>commit(),
    close:()=>backend.close?.(),
    answer(key,correct,day=date()){
      return commit((data,d)=>{
        const {words}=summary(data,keys,d)
        if(day!==d||!words.includes(key))throw Error('今天的单词已更新，请回到首页再试。')
        valid(typeof correct==='boolean')
        const row=data[d]??={words,answers:{}}
        const a=row.answers[key]??={correct:false,mistakes:0}
        if(a.correct)return
        if(correct){
          a.correct=true
          return Number(Object.values(row.answers).filter(r=>r.correct).length<=5)
        }
        a.mistakes=Math.min(1000000,a.mistakes+1)
      })
    },
    exportJSON:()=>encode(days),
    preview(raw){
      const data=decode(raw,ids,date())
      const {stats,stars}=summary(data,keys,date())
      const words=Object.values(stats).filter(s=>s.successes).length
      return {version:FORMAT,days:Object.keys(data).length,words,stars}
    },
    importJSON:raw=>commit((data,d)=>{merge(data,decode(raw,ids,d))})
  }
}
