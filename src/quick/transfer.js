import {crc32} from '../world/src/storage.js'
import {openBay} from './world.js'
import {openQuick} from './progress.mjs'
import {keys} from './words.mjs'

const format='sprout-device/1',limit=128*1024*1024
let opening
export function session(onReturn){
  return opening??=(async()=>{
    const store=await openQuick(keys)
    const bay=await openBay(()=>store.snapshot().stars,onReturn)
    return {store,bay}
  })()
}
function check(value){
  if(!value)throw Error('请选择完整的进度 JSON 文件。旧版单世界文件请到家庭书屋的「存档」中导入。')
}
function size(bytes){
  if(bytes>limit)throw Error('进度文件超过 128 MiB，请保留原文件。')
}
export async function exportDevice(familyRaw=null){
  const {store,bay}=await session()
  await store.refresh()
  const quick=JSON.parse(store.exportJSON())
  // A family-only download remains readable by the previous release.
  const worlds=await bay.exportData()
  if(familyRaw&&!Object.keys(quick.days).length&&!worlds.rows.length)return familyRaw
  const body={format,quick,bay:worlds,family:familyRaw?JSON.parse(familyRaw):null}
  const raw=JSON.stringify({...body,crc32:crc32(JSON.stringify(body))})
  size(new TextEncoder().encode(raw).length)
  return raw
}
export async function readDevice(file){
  size(file.size)
  return file.text()
}
export async function splitDevice(raw){
  let data
  try{data=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{check(false)}
  if(data?.format==='sprout-fleet/1')return {familyRaw:raw}
  check(data?.format===format&&Object.keys(data).length===5)
  const {quick,bay:world,family}=data
  check(family===null||family?.format==='sprout-fleet/1')
  check(data.crc32===crc32(JSON.stringify({format,quick,bay:world,family})))
  const {store,bay}=await session()
  const words=JSON.stringify(quick)
  const info={...store.preview(words),...bay.preview(world)}
  return {familyRaw:family?JSON.stringify(family):null,info,words,world}
}
export function describe({days,words,worlds,stars,spent}){
  return '单词乐园 · '+days+' 天，学会 '+words+' 个词，剩余 '+Math.max(0,stars-spent)+' 颗星，'+worlds+' 个世界'
}
export async function restoreQuick(part){
  if(!part.info)return
  const {store,bay}=await session()
  if(store.snapshot().temporary||bay.temporary)throw Error('本机存储不可用，请在普通浏览窗口中导入。')
  // Debits before credits. Both merges are idempotent, including a retry
  // after the browser runs out of storage between the two transactions.
  await bay.importData(part.world)
  try{await store.importJSON(part.words)}
  catch{throw Error('世界已合并，单词进度未完成。请保留文件，腾出空间后重新导入。')}
}
