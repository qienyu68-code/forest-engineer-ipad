import {crc32,MAX_FILE} from '../../world/src/storage.js'
import {dayNumber,plan,dateTag,freshIsland} from '../island/rules.mjs'
import {progress,updateRoute,validateRoute,validateToday} from './rules.mjs'

const format='sprout-daily/1'
const sized=raw=>{
  if(new TextEncoder().encode(raw).length>MAX_FILE)throw Error('联动备份不能大于 32 MiB，请保留原存档。')
  return raw
}

function mergeDay(p,t){
  if(!t||t.date!==dateTag(dayNumber()))return
  if(p.today?.date!==t.date){p.today=structuredClone(t);return}
  for(const k of ['read','game','say'])Object.assign(p.today[k],t[k])
}
export function extend(Store,cat){
  return class DailyStore extends Store{
    async boot(){
      await super.boot()
      if(this.profile.daily)validateRoute(this.profile.daily,cat)
      await this.ensureDay()
    }
    async refresh(){
      await super.refresh()
      await this.ensureDay()
    }
    async ensureDay(){
      const d=dayNumber(),r=this.profile.daily,topic=plan(this.island,cat,d).today
      if(r?.day===d&&(!topic||topic.id===r.topic))return
      if(!this.lib.db){
        updateRoute(this.profile,cat)
        this.saveCompact()
        return
      }
      const seq=this.seq,work=this.work
      try{
        const {profile}=await this.write(()=>{})
        if(seq===this.seq){
          profile.work=work;this.profile=profile
          this.syncSites()
        }
      }catch{
        // Keep an existing world readable if storage becomes unavailable.
        updateRoute(this.profile,cat)
        this.lib.fallback()
      }
    }
    // Reading, practice and theme selection update the same profile transaction.
    // A midnight change is handled before the first answer of the new day.
    write(callback,withWorld=false){
      return super.write((p,...args)=>{
        const now=Date.now()
        updateRoute(p,cat,now)
        const result=callback(p,...args)
        updateRoute(p,cat,now)
        return result
      },withWorld)
    }
    applyStudy(p,work,event,time){
      updateRoute(p,cat,time)
      super.applyStudy(p,work,event,time)
    }
    async practice(action){
      await this.ensureDay()
      return super.practice(action)
    }
    saveCompact(){
      if(this.profile.daily)updateRoute(this.profile,cat)
      super.saveCompact()
    }
    encodeProfile(world,p,slot){
      const base=JSON.parse(super.encodeProfile(world,p,slot))
      const route=validateRoute(updateRoute(p,cat),cat)
      const today=validateToday(p.today,p.studies)
      const data={format,base,route,today}
      return sized(JSON.stringify({...data,crc32:crc32(JSON.stringify(data))}))
    }
    decodeProfile(raw){
      const obj=JSON.parse(sized(raw))
      if(obj?.format!==format)return super.decodeProfile(raw)
      const {crc32:sum,...data}=obj
      if(!['sprout-island/1','sprout-letters/1'].includes(data.base?.format)||
        Object.keys(data).length!==4||crc32(JSON.stringify(data))!==sum)
        throw Error('每日任务备份不完整，原存档已保留。')
      const entry=super.decodeProfile(JSON.stringify(data.base))
      entry.daily=validateRoute(data.route,cat)
      entry.today=validateToday(data.today,entry.studies)
      const {review,topic,day}=entry.daily
      if(review.some(k=>!entry.island.words[k]||entry.island.words[k].first>=day)||
        topic!=null&&cat.groups[topic].words.some(k=>entry.island.words[k]?.first<day))
        throw Error('每日任务和单词清单不一致，原存档已保留。')
      return entry
    }
    mergeProfile(p,entry,slot){
      p.island??=freshIsland()
      const now=Date.now(),d=dayNumber(now),original=updateRoute(p,cat,now)
      const active=p.today?.date===dateTag(d)||Object.values(p.letters?.records||{}).some(r=>r.last===d)||
        Object.values(p.island?.words||{}).some(r=>r.last===d)
      super.mergeProfile(p,entry,slot)
      if(!Object.keys(entry.studies).length)return // Empty world or copy.
      mergeDay(p,entry.today)
      const incoming=entry.daily
      if(!active){
        if(incoming&&incoming.day<=d)p.daily=structuredClone(incoming)
        else delete p.daily
      }
      const r=updateRoute(p,cat,now)
      const previous=[...r.recent,...original.recent,...(incoming?.recent||[])]
      if(active&&incoming&&incoming.day<d){
        const {done,total,stars}=progress(entry,cat,incoming)
        previous.push({day:incoming.day,work:incoming.book.work,done,total,stars})
      }
      const dates=new Map()
      for(const row of previous){
        if(row.day<d&&(!dates.has(row.day)||dates.get(row.day).done<row.done))dates.set(row.day,row)
      }
      r.recent=[...dates.values()].sort((a,b)=>b.day-a.day).slice(0,14)
      if(r.topic!==null&&cat.groups[r.topic].words.some(k=>p.island.words[k]?.first<d)){
        const {today,next}=plan(p.island,cat,d)
        r.topic=(today||next)?.id??null
      }
    }
    async manage(row,button){
      return (await super.manage(row,button))
        .replace('备份含字母','备份含每日任务、字母')
        .replace('可导入 0.7、0.8 和早期联动 JSON。含字母或拼读的新备份请用 0.9 恢复。',
          '可导入 0.7、0.8、0.9 和早期的联动 JSON。每日任务备份请用 0.10 恢复。')
    }
  }
}
