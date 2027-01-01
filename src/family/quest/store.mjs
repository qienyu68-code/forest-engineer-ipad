import {crc32,MAX_FILE} from '../../world/src/storage.js'
import {dayNumber} from '../island/rules.mjs'
import {check,apply,combine,income,fresh} from './rules.mjs'

const format='sprout-quest/1'
function bounded(s){
  if(new TextEncoder().encode(s).length>MAX_FILE)throw Error('联动备份超过 32 MiB，请保留原档案。')
  return s
}
export function extend(Store){
  return class QuestStore extends Store{
    async boot(){
      await super.boot()
      if(this.profile.trail)check(this.profile.trail)
    }
    ledger(p=this.profile){
      const x=super.ledger(p),n=income(p.trail)
      return {...x,study:x.study+n,balance:x.balance+n}
    }
    async adventure(action){
      await this.ready()
      ++this.seq
      const change=p=>apply(p,action,dayNumber())
      let gained
      if(this.lib.db){
        const work=this.work
        const {profile,result}=await this.write(change)
        profile.work=work
        this.profile=profile
        this.syncSites()
        gained=result
      }else{
        gained=change(this.profile)
        this.saveCompact()
      }
      this.update()
      return gained
    }
    encodeProfile(world,p,slot){
      const raw=super.encodeProfile(world,p,slot)
      if(!p.trail)return raw
      const entry={format,base:JSON.parse(raw),trail:check(p.trail)}
      return bounded(JSON.stringify({...entry,crc32:crc32(JSON.stringify(entry))}))
    }
    decodeProfile(raw){
      const obj=JSON.parse(bounded(raw))
      if(obj?.format!==format)return super.decodeProfile(raw)
      const {crc32:sum,...entry}=obj
      if(Object.keys(entry).length!==3||entry.base?.format!=='sprout-stories/1'||crc32(JSON.stringify(entry))!==sum)
        throw Error('绘本闯关备份校验失败，请保留原件。')
      const trail=check(entry.trail)
      return {...super.decodeProfile(JSON.stringify(entry.base)),trail}
    }
    mergeProfile(p,entry,slot){
      const trail=entry.trail&&combine(p.trail??fresh(),entry.trail)
      super.mergeProfile(p,entry,slot)
      if(trail)p.trail=trail
    }
    async manage(row,button){
      const html=await super.manage(row,button)
      return html.replace('备份含原创故事、闯关','备份含绘本闯关、原创故事、日常游戏')
        .replace('可导入 0.7 至 0.10 及早期联动 JSON。含原创故事的新备份可用 0.11 至 0.15 恢复。','可以导入早期联动 JSON 和 0.7 至 0.15 备份。含绘本闯关的备份请用 0.15 恢复。')
    }
  }
}
