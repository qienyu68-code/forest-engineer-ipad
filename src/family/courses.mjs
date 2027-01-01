// Public identifiers and digests only. Media always comes from private storage.
import {editions as editions} from 'device:course'
import {check} from '../world/club/learning.js'
import {MAX_FILE,crc32,validate} from '../world/src/storage.js'
import {decode,encode,validSite} from '../world/club/store.js'
export const works=editions
export const first='school'
export function edition(work=first){
  const e=works.find(w=>w.id===work)
  if(!e)throw Error('学习记录的书目不匹配。')
  return e
}
export const studyKey=work=>work===first?'study':'study/'+edition(work).id
export const receipt=(work,task)=>work===first?task:edition(work).id+'/'+task
const valid=ok=>{if(!ok)throw Error('多册备份不完整，原存档已保留。')}
function verify(data){
  validate(data.world)
  for(const map of [data.studies,data.sites])valid(map&&Object.getPrototypeOf(map)===Object.prototype)
  valid(Object.keys(data.studies).length>0)
  for(const [k,v] of Object.entries(data.studies))check(v,edition(k))
  for(const [k,v] of Object.entries(data.sites)){edition(k);validSite(v)}
  return data
}
export function collection(world,studies,sites){
  if(Object.keys(studies).length===1&&studies.school&&!Object.keys(sites).some(k=>k!==first))
    return encode(world,studies.school,sites.school??null)
  const data=verify({format:'sprout-shelf/2',world,studies,sites})
  const raw=JSON.stringify({...data,crc32:crc32(JSON.stringify(data))})
  valid(new TextEncoder().encode(raw).length<=MAX_FILE)
  return raw
}
export function readCollection(raw){
  const parsed=JSON.parse(raw)
  if(parsed?.format==='sprout-shelf/2'){
    const {crc32:sum,...data}=parsed
    valid(Object.keys(data).length===4&&sum===crc32(JSON.stringify(data)))
    return verify(data)
  }
  const {study,world,gate}=decode(raw)
  return {world,studies:study?{school:study}:{},sites:gate?{school:gate}:{}}
}
