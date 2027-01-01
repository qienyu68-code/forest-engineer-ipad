import {LocalStore} from '../offline/store.js'
import {collection,readCollection} from '../courses.mjs'
import {id,crc32,MAX_FILE} from '../../world/src/storage.js'
import {Wallet} from './wallet.mjs'
import {dayNumber,totals,validateIsland,mergeIsland,freshIsland,answer,startGroup,winQuest} from './rules.mjs'
const ensure=p=>p.island??=freshIsland()
const size=s=>{if(new TextEncoder().encode(s).length>MAX_FILE)throw Error('备份超过 32 MiB，请保留浏览器中的原存档。')}

export function storeType(cat){
  return class IslandStore extends LocalStore{
    constructor(update){
      super(update)
      this.wallet=new Wallet(this,id())
      this.earnedNotice=''
    }
    get island(){return ensure(this.profile)}
    ledger(p=this.profile){return totals(ensure(p))}
    configureWorld(w){w.state.mode='gather';w.wallet=this.wallet}
    async boot(){
      await super.boot()
      validateIsland(this.island,cat)
    }
    applyStudy(p,work,event,time){
      super.applyStudy(p,work,event,time)
      if(event.kind==='game'&&event.ok){
        const a=ensure(p),key=work+'/'+event.index
        if(!a.books[key]){
          a.books[key]=dayNumber(time)
          if(p===this.profile)this.earnedNotice='理解练习答对啦！建造星 +3'
        }
      }
    }
    // The committed result drives feedback. Two tabs answering the same
    // word race inside an IndexedDB transaction, not on a cached balance.
    async practice(action){
      await this.ready()
      ++this.seq
      const d=dayNumber()
      const apply=p=>{
        const a=ensure(p)
        if(action.type==='letters'&&this.learnLetter)return this.learnLetter(p,action,d)
        if(action.type==='start'){startGroup(a,cat,action.id,d);return 0}
        if(action.type==='quest')return winQuest(a,cat,action.id,d)
        if(action.type==='answer')return answer(a,action,d)
        throw Error('请回单词岛再试一次。')
      }
      let earned
      if(this.lib.db){
        const work=this.work
        const {profile,result}=await this.write(apply)
        profile.work=work;this.profile=profile
        this.syncSites()
        earned=result
      }else{
        earned=apply(this.profile)
        this.saveCompact()
      }
      this.update()
      return earned
    }
    encodeProfile(world,p,slot){
      const island=validateIsland(ensure(p),cat)
      const base=JSON.parse(collection(world,p.studies,p.sites[slot]||{}))
      const data={format:'sprout-island/1',shelf:base,island}
      const out=JSON.stringify({...data,crc32:crc32(JSON.stringify(data))})
      size(out)
      return out
    }
    decodeProfile(raw){
      size(raw)
      const obj=JSON.parse(raw)
      if(obj?.format!=='sprout-island/1')return readCollection(raw)
      const {crc32:sum,...data}=obj
      if(crc32(JSON.stringify(data))!==sum||data.shelf?.format!=='sprout-shelf/2')throw Error('备份不完整，原存档已保留。')
      const entry=readCollection(JSON.stringify(data.shelf))
      entry.island=validateIsland(data.island,cat)
      for(const key in entry.island.books){
        const [work,i]=key.split('/')
        if(!entry.studies[work]?.done[i])throw Error('练习记录与建造星不匹配，原存档已保留。')
      }
      return entry
    }
    mergeProfile(p,entry,slot){
      super.mergeProfile(p,entry,slot)
      if(entry.island)mergeIsland(ensure(p),entry.island,cat)
    }
    async manage(row,button){
      const ledger=this.ledger()
      const current=await super.manage(row,button)
      return current.replace('备份含六册进度','备份含单词、复习日程、建造星、六册进度')
        .replace('可选家庭版导出的 JSON 或早期联动备份。','可导入 0.7 和早期联动 JSON。0.8 的联动备份请用新版恢复。')
        .replace('<h3>芽芽湾的世界','<div class="coinLine">★ 已赚 '+ledger.study+'　已用 '+ledger.spent+'　可用 '+this.wallet.balance+'</div><h3>芽芽湾的世界')
    }
    plan(){return '★ 建造星 '+this.wallet.balance+'　·　'+super.plan()}
  }
}
