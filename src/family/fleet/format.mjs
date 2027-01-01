// The active world lives inside the verified 0.16 single-world envelope.
// Other rows carry terrain and per-book sites only. All worlds share one
// course history, one set of receipts and one construction ledger.
import {crc32,validate} from '../../world/src/storage.js'
import {validSite} from '../../world/club/store.js'
import {works} from '../courses.mjs'

export const LIMIT=128*1024*1024
const format='sprout-fleet/1'
const titles=works.map(w=>w.id)
const fields=['work','studies','sites','today','island','letters','daily','tales','trail','steps']
const plain=x=>x!=null&&Object.getPrototypeOf(x)===Object.prototype
const validId=s=>typeof s==='string'&&/^\d{1,10}(-\d{1,10}){3}$/.test(s)
const invalid=()=>Error('整份备份不完整或版本不符，已保留现有进度。')
function check(ok){if(!ok)throw invalid()}
function exact(value,keys){
  check(plain(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k)))
}
function bounded(s){
  check(typeof s==='string')
  if(s.length>LIMIT||new TextEncoder().encode(s).length>LIMIT)
    throw Error('全部世界备份超过 128 MiB，请保留本机存档并分别导出世界。')
}
function checkSites(sites){
  check(plain(sites))
  for(const [work,site] of Object.entries(sites)){
    check(titles.includes(work)&&site!==undefined)
    validSite(site)
  }
}
function checkRow(row,seen){
  check(plain(row)&&validId(row.slot)&&!seen.has(row.slot))
  const {slot,label,time}=row
  check(typeof label==='string'&&label.trim().length&&label.length<=96&&
    !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(label))
  check(Number.isSafeInteger(time)&&time>=0&&time<=8639999971200000)
  seen.add(slot)
}
function checkLearning(owner,learning){
  // Older decoders intentionally accept several legacy formats. This format
  // requires the complete six-book chain and no additional envelope fields.
  let story=learning
  if(story?.format==='sprout-steps/1'){
    exact(story,['format','base','steps','crc32'])
    story=story.base
  }
  if(story?.format==='sprout-quest/1'){
    exact(story,['format','base','trail','crc32'])
    story=story.base
  }
  check(story?.format==='sprout-stories/1'&&story.base?.format==='sprout-daily/1')
  let words=story.base.base
  if(words?.format==='sprout-letters/1'){
    exact(words,['format','base','letters','crc32'])
    words=words.base
  }
  check(words?.format==='sprout-island/1'&&words.shelf?.format==='sprout-shelf/2')
  exact(words,['format','shelf','island','crc32'])
  const entry=owner.decodeProfile(JSON.stringify(learning))
  check(Object.hasOwn(entry,'steps')===(learning.format==='sprout-steps/1'))
  exact(entry.studies,titles)
  check(entry.world.mode==='gather'&&entry.daily&&entry.island&&entry.tales)
  checkSites(entry.sites)
  return entry
}
export function pack(owner,{active,profile,rows}){
  check(plain(profile)&&Object.keys(profile).every(k=>fields.includes(k)))
  check(titles.includes(profile.work)&&plain(profile.sites)&&Array.isArray(rows))
  exact(profile.studies,titles)
  const seen=new Set(),output=[]
  let learning
  for(const row of rows){
    checkRow(row,seen)
    const {slot,label,time}=row,meta={slot,label,time}
    const sites=Object.hasOwn(profile.sites,slot)?profile.sites[slot]:{}
    checkSites(sites)
    // Pre-island worlds can have a free flag on disk. Never mutate the source.
    const state={...validate(row.state),mode:'gather'}
    if(slot===active){
      // The older encoder can advance its daily route and initialize words.
      const copy=structuredClone(profile)
      if(!Object.hasOwn(copy,'today'))copy.today=null
      learning=JSON.parse(owner.encodeProfile(state,copy,slot))
      // A store without the optional exercise codec must not silently omit it.
      check(Object.hasOwn(profile,'steps')===(learning.format==='sprout-steps/1'))
      checkLearning(owner,learning)
      output.push(meta)
    }else output.push({...meta,state,sites})
  }
  check(seen.has(active))
  for(const [key,sites] of Object.entries(profile.sites)){
    checkSites(sites)
    check(seen.has(key)||!Object.keys(sites).length)
  }
  const body=JSON.stringify({format,active,work:profile.work,learning,rows:output})
  bounded(body)
  const raw=body.slice(0,-1)+',"crc32":"'+crc32(body)+'"}'
  if(raw.length>LIMIT/3)bounded(raw)
  return raw
}
export function unpack(owner,raw){
  bounded(raw)
  try{
    const value=JSON.parse(raw.replace(/^\uFEFF/,''))
    exact(value,['format','active','work','learning','rows','crc32'])
    const {crc32:sum,...body}=value
    const {active,work,learning,rows}=body
    check(body.format===format&&validId(active)&&titles.includes(work)&&Array.isArray(rows))
    check(sum===crc32(JSON.stringify(body)))
    const entry=checkLearning(owner,learning),seen=new Set()
    for(const row of rows){
      checkRow(row,seen)
      if(row.slot===active){
        exact(row,['slot','label','time'])
        row.state=entry.world
        row.sites=entry.sites
      }else{
        exact(row,['slot','label','time','state','sites'])
        validate(row.state)
        check(row.state.mode==='gather')
        checkSites(row.sites)
      }
    }
    check(seen.has(active))
    return {active,work,entry,rows}
  }catch{throw invalid()}
}
