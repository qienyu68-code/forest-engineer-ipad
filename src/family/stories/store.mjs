import {crc32,MAX_FILE} from '../../world/src/storage.js'
import {dayNumber} from '../island/rules.mjs'
import {updateRoute} from '../daily/rules.mjs'
import {actOnStory,empty,merge,summarize,validate} from './rules.mjs'
const fmt='sprout-stories/1'
function sized(s){
  if(new TextEncoder().encode(s).length>MAX_FILE)throw Error('联动备份超过 32 MiB。请保留原存档。')
  return s
}
export function extend(Store,cat,version='0.11'){
  return class StoryStore extends Store{
    async boot(){
      await super.boot()
      if(this.profile.tales)validate(this.profile.tales)
    }
    ledger(p=this.profile){
      const totals=super.ledger(p),n=Object.keys(p.tales?.wins||{}).length*3
      return {study:totals.study+n,spent:totals.spent,balance:totals.balance+n}
    }
    write(callback,withWorld=false){
      return super.write((p,...args)=>{
        const value=callback(p,...args)
        updateRoute(p,cat)
        p.tales??=empty()
        summarize(p,cat)
        return value
      },withWorld)
    }
    saveCompact(){
      if(this.profile.daily){
        updateRoute(this.profile,cat)
        this.profile.tales??=empty()
        summarize(this.profile,cat)
      }
      super.saveCompact()
    }
    async tale(action){
      await this.ready()
      ++this.seq
      const apply=p=>actOnStory(p,action,dayNumber())
      let gained
      if(this.lib.db){
        const work=this.work
        const {profile,result}=await this.write(apply)
        profile.work=work;this.profile=profile
        this.syncSites()
        gained=result
      }else{
        gained=apply(this.profile)
        this.saveCompact()
      }
      this.update()
      return gained
    }
    encodeProfile(world,p,slot){
      const base=JSON.parse(super.encodeProfile(world,p,slot))
      const data={format:fmt,base,tales:validate(p.tales??empty())}
      return sized(JSON.stringify({...data,crc32:crc32(JSON.stringify(data))}))
    }
    decodeProfile(raw){
      const obj=JSON.parse(sized(raw))
      if(obj?.format!==fmt)return super.decodeProfile(raw)
      const {crc32:sum,...data}=obj
      if(Object.keys(data).length!==3||data.base?.format!=='sprout-daily/1'||crc32(JSON.stringify(data))!==sum)
        throw Error('故事备份不完整，原存档已保留。')
      return {...super.decodeProfile(JSON.stringify(data.base)),tales:validate(data.tales)}
    }
    mergeProfile(p,entry,slot){
      const combined=entry.tales&&merge(structuredClone(p.tales??empty()),entry.tales)
      super.mergeProfile(p,entry,slot)
      if(combined)p.tales=combined
      summarize(p,cat)
    }
    async manage(row,button){
      return (await super.manage(row,button))
        .replace('备份含每日任务','备份含原创故事、闯关、口语自评、每日任务')
        .replace('可导入 0.7、0.8、0.9 和早期的联动 JSON。每日任务备份请用 0.10 恢复。','可导入 0.7 至 0.10 及早期联动 JSON。含原创故事的新备份可用 0.11'+(version==='0.11'?'':['0.14','0.15','0.16','0.17','0.18'].includes(version)?' 至 '+(['0.16','0.17','0.18'].includes(version)?'0.15':version):version==='0.13'?'、0.12 或 0.13':' 或 '+version)+' 恢复。')
        .replace('六册学习记录','牛津树 · 独立学习记录')
    }
  }
}
