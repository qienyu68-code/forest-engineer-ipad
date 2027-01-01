import {crc32,MAX_FILE} from '../../world/src/storage.js'
import {dayNumber} from '../island/rules.mjs'
import {apply,check,combine,fresh} from './rules.mjs'

const format='sprout-steps/1'
const prior=['sprout-quest/1','sprout-stories/1']
function bounded(raw){
  if(typeof raw!=='string'||raw.length>MAX_FILE||new TextEncoder().encode(raw).length>MAX_FILE)
    throw Error('联动备份超过 32 MiB，请保留原档案。')
  return raw
}
export function extend(Base){
  return class StepsStore extends Base{
    // DailyStore calls this during both boot and refresh, before rollover can
    // write to either backend. Leave an unreadable primary profile untouched.
    async ensureDay(){
      if(Object.hasOwn(this.profile,'steps'))check(this.profile.steps)
      return super.ensureDay()
    }
    async step(action){
      await this.ready()
      ++this.seq
      const change=p=>apply(p,action,dayNumber())
      let answer
      if(this.lib.db){
        const work=this.work
        const {profile,result}=await this.write(change)
        profile.work=work
        this.profile=profile
        this.syncSites()
        answer=result
      }else{
        // The rules validate a new record before replacing the old one.
        answer=change(this.profile)
        this.saveCompact()
      }
      this.update()
      return answer
    }
    encodeProfile(world,p,slot){
      const raw=super.encodeProfile(world,p,slot)
      if(!Object.hasOwn(p,'steps'))return raw
      const entry={format,base:JSON.parse(raw),steps:check(p.steps)}
      return bounded(JSON.stringify({...entry,crc32:crc32(JSON.stringify(entry))}))
    }
    decodeProfile(raw){
      const obj=JSON.parse(bounded(raw))
      if(obj?.format!==format)return super.decodeProfile(raw)
      const {crc32:sum,...entry}=obj
      if(Object.keys(entry).length!==3||!Object.hasOwn(entry,'steps')||
        !prior.includes(entry.base?.format)||sum!==crc32(JSON.stringify(entry)))
        throw Error('「每日一句」备份不完整，原存档已保留。')
      const steps=check(entry.steps)
      return {...super.decodeProfile(JSON.stringify(entry.base)),steps}
    }
    mergeProfile(p,entry,slot){
      const merged=entry.steps&&combine(p.steps??fresh(),entry.steps)
      super.mergeProfile(p,entry,slot)
      if(merged)p.steps=merged
    }
    async manage(row,button){
      return (await super.manage(row,button)).replace(/<p class="localHint">[^<]*<\/p>/,
        '<p class="localHint">兼容 0.7 至 0.17 的单世界联动 JSON。导入的世界会另存副本。含「每日一句」的备份请用 0.18 或支持该格式的新版恢复。</p>')
    }
  }
}
