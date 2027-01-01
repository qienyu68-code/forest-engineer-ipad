import {crc32,id} from '../../world/src/storage.js'
import {Archive,reclaim} from '../rescue/archive.mjs'
import {summary} from '../rescue/retention.mjs'
import {pack,unpack,LIMIT} from './format.mjs'
import {snapshot,prepare,commit} from './primary.mjs'

const NAME='sprout-bay.fleet.v1',GROUP='0-0-0-0'
const unavailable='全部世界备份未完成，请先下载总备份并检查存储空间。'
export const fleetHistory=compact=>new Archive(compact,{
  name:NAME,maximum:LIMIT,limit:compact?{count:2,bytes:384*1024}:{count:6,bytes:160*1024*1024}
})
function bundle(owner,data,reason,time){
  const raw=pack(owner,data)
  const current=data.rows.find(r=>r.slot===data.active)
  const info=summary(data.profile,current.state,owner.ledger(structuredClone(data.profile)))
  info.worlds=data.rows.length
  return {raw,time,reason,slot:GROUP,id:id(),label:current.label,info,
    size:new TextEncoder().encode(raw).length,digest:crc32(raw)}
}
export function fleetStore(Base){
  return class Fleet extends Base{
    constructor(update){
      super(update)
      this.wholeFolder=true
      this.fleetChain=Promise.resolve()
      this.fleetWarning=''
      this.fullList=[]
      this.sources={}
    }
    get vault(){return this._vault??=fleetHistory(!!this.triedCompact)}
    bootCompact(raw){
      if(raw)try{this.sources=JSON.parse(raw).sources||{}}catch{}
      super.bootCompact(raw)
    }
    compactExtra(){return {sources:this.sources}}
    releaseSpace(e){
      if(e?.name!=='QuotaExceededError')return false
      const restoreFleet=reclaim(NAME)
      if(!restoreFleet)return super.releaseSpace(e)
      this.fleetWarning=unavailable
      this.signal?.()
      return restoreFleet
    }
    async fleetList(){
      await this.fleetChain
      try{this.fullList=await this.vault.list()}
      catch{this.fullList=[];this.fleetWarning=unavailable;this.signal?.()}
      return this.fullList
    }
    async exportFleet(){
      await this.ready()
      return pack(this,await snapshot(this))
    }
    async diskNow(){
      await this.ready()
      const item=bundle(this,await snapshot(this),'disk',Date.now())
      return this.queueDisk({...item,label:'Fleet-'+item.info.worlds},true)
    }
    // Serialise the entire collection separately from the per-world journal.
    // Never let a single-world file enter the folder queue in this release.
    recordFleet(reason,protectedData=null){
      if(this.isTemporary||!this.active)return Promise.resolve(null)
      const run=async()=>{
        const data=protectedData||await snapshot(this)
        const item=bundle(this,data,reason,Date.now())
        let local=false
        try{
          const plan=await this.vault.add(item)
          this.fullList=plan.keep
          local=true
          this.fleetWarning=''
        }catch{this.fleetWarning=unavailable}
        this.signal?.()
        await this.folderInit
        const force=reason==='manual'||reason==='restore'
        const disk=this.queueDisk({...item,label:'Fleet-'+item.info.worlds},force)
        const copied=force||!local?await disk:false
        // Don't keep a full, potentially large backup alive via the queue.
        return {local,copied,count:item.info.worlds}
      }
      this.fleetChain=this.fleetChain.then(run).catch(()=>{
        this.fleetWarning=unavailable
        this.signal?.()
        return null
      })
      return this.fleetChain
    }
    point(reason){
      const single=super.point(reason)
      // The single-world read is enqueued immediately before a block edit.
      // Full saves run after committed changes, not on every click or step.
      if(reason==='edit')return single
      // An immediate jump into the game cancels the short study timer.
      // Capture those last answers even if the child leaves without building.
      if(reason==='play')return Promise.all([single,this.recordFleet('study')]).then(([result])=>result)
      const all=this.recordFleet(reason)
      return Promise.all([single,all]).then(([result])=>result)
    }
    async manualFleet(){
      await this.ready()
      await this.finishBatch()
      const result=await this.recordFleet('manual')
      if(!result?.local&&!result?.copied)throw Error(unavailable)
      return result
    }
    async restore(raw){
      if(raw.includes('"sprout-fleet/1"'))
        throw Error('这是一份总备份，请点上方的「一键恢复」核对所有世界。')
      return super.restore(raw)
    }
    async overview(){
      const list=await this.fleetList()
      let count=null
      if(!this.isTemporary)try{
        count=this.lib.db?(await this.lib.db.list()).slots.length:this.lib.temp.size
      }catch{this.fleetWarning=unavailable}
      return {list,count}
    }
    async restoreFleet(raw){
      if(this.isTemporary)throw Error('临时模式不能恢复全部世界，请先在可保存的浏览器中打开。')
      const incoming=unpack(this,raw)
      await this.ready()
      await this.finishBatch()
      await this.fleetChain
      const before=await snapshot(this)
      const plan=prepare(this,before,incoming)
      // The protection point and the merge use the very same data. The
      // commit checks for intervening changes after this asynchronous write.
      const guard=await this.recordFleet('restore',before)
      if(!guard?.local&&!guard?.copied)throw Error('未能保护恢复前的全部进度，已暂停恢复。请检查存储空间或连接备份文件夹。')
      await commit(this,before,plan)
      this.clearBatch()
      this.lastEdit=0
      await this.point('open')
      return {added:plan.added.length,total:plan.total}
    }
  }
}
