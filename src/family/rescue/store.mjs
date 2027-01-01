import {Archive,committed,encode,reclaim} from './archive.mjs'
import {Folder} from './folder.mjs'
import {period} from './retention.mjs'

const historyUnavailable='未能保留本机历史，请先导出联动备份。'
const isQuota=e=>e?.name==='QuotaExceededError'
const retryFirst='未能保护操作前的存档，已暂停恢复。请先导出联动备份并检查存储空间。'
export function rescueStore(Base){
  return class Rescue extends Base{
    constructor(update){
      super(update)
      this.chain=Promise.resolve()
      this.diskChain=Promise.resolve()
      this.diskTimes=new Map()
      this.pendingDisk=new Map()
      this.folder=new Folder(()=>this.signal?.())
      this.problem=''
      this.lastEdit=0
      this.lastCut=0
      this.rows=[]
    }
    bootCompact(raw){
      this.triedCompact=true
      return super.bootCompact(raw)
    }
    async boot(){
      await super.boot()
      this.archive=new Archive(!!this.triedCompact)
      this.folderInit=this.folder.init()
      this.active=true
      if(!this.isTemporary)this.point('start')
      else this.signal?.()
      const finish=()=>this.finishBatch().then(()=>this.fleetChain).then(()=>this.diskChain).then(()=>this.finishDisk())
      document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()})
      window.addEventListener('pagehide',finish)
    }
    async history(){
      await this.chain
      try{
        this.rows=await this.archive.list()
        return this.rows
      }catch{
        this.problem=historyUnavailable
        this.signal?.()
        return []
      }
    }
    queueDisk(item,force=false,deadline=false){
      const f=this.folder
      if(!f.status.ready)return Promise.resolve(false)
      const ready=f.entry
      const execute=async()=>{
        if(!f.status.ready||f.entry!==ready)return false
        const t=this.diskTimes.get(item.slot)||(ready.copy?.slot===item.slot&&ready.copy)
        const pending=this.pendingDisk.get(item.slot)
        if(deadline&&pending?.item!==item)return false
        if(!force&&t&&t.digest===item.digest){
          this.cancelDisk(item.slot)
          return false
        }
        if(!force&&!deadline&&t&&item.time>=t.time&&item.time-t.time<period&& !['import','restore','change'].includes(item.reason)){
          const timer=pending?.timer??setTimeout(()=>this.finishDisk(item.slot),period-(item.time-t.time))
          this.pendingDisk.set(item.slot,{item,timer})
          return false
        }
        this.cancelDisk(item.slot)
        const ok=await f.write(item)
        if(ok)this.diskTimes.set(item.slot,{time:item.time,digest:item.digest})
        return ok
      }
      this.diskChain=this.diskChain.then(execute).catch(()=>false)
      return this.diskChain
    }
    cancelDisk(slot){
      for(const [key,entry] of this.pendingDisk){
        if(slot&&slot!==key)continue
        clearTimeout(entry.timer)
        this.pendingDisk.delete(key)
      }
    }
    finishDisk(slot){
      for(const [key,entry] of this.pendingDisk){
        if(slot&&slot!==key)continue
        clearTimeout(entry.timer)
        entry.timer=null
        if(this.folder.status.ready)this.queueDisk(entry.item,false,true)
        else this.cancelDisk(key)
      }
    }
    async diskNow(){
      await this.ready()
      if(this.isTemporary)throw Error('当前是临时模式，请直接导出联动备份。')
      const item=encode(this,await committed(this),Date.now(),'disk')
      return this.queueDisk(item,true)
    }
    // Start the primary read synchronously before yielding. Only archive
    // writes are serialized here. A failed backup never rejects a game save.
    point(reason){
      if(!this.active||this.isTemporary)return Promise.resolve(null)
      const time=Date.now()
      let read
      try{read=committed(this).catch(()=>null)}catch{read=Promise.resolve(null)}
      const run=async()=>{
        const data=await read
        if(!data)throw Error('无法核对本机存档。')
        const item=encode(this,data,time,reason)
        let plan
        try{
          plan=await this.archive.add(item)
          this.rows=plan.keep
          this.problem=''
        }finally{
          // A full browser archive need not prevent a second copy on disk.
          if(!this.wholeFolder)this.folderInit.then(()=>this.queueDisk(item,reason==='manual'||document.hidden)).catch(()=>{})
        }
        this.signal?.()
        return item
      }
      this.chain=this.chain.then(run).catch(()=>{
        this.problem=historyUnavailable
        this.signal?.()
        return null
      })
      return this.chain
    }
    batch(reason){
      if(!this.active||this.isTemporary)return
      this.dirty=reason
      if(!this.timer)this.timer=setTimeout(()=>this.finishBatch(),1100)
    }
    finishBatch(){
      if(!this.dirty)return this.chain
      const reason=this.dirty
      this.clearBatch()
      return this.point(reason)
    }
    clearBatch(){
      clearTimeout(this.timer)
      this.timer=this.dirty=null
    }
    beforeEdit(world){
      if(!this.active||this.isTemporary)return
      const now=Date.now()
      const digging=world.undoStack.at(-1)?.dest===0
      // Extra protection for the first removal after building. A continuous
      // run of edits shares one baseline, not one growing file per block.
      if(!this.lastEdit||now-this.lastEdit>20000||now-this.lastCut>=period||digging&&!this.digging){
        this.clearBatch()
        this.point('edit')
        this.lastCut=now
      }
      this.digging=digging
      this.lastEdit=now
    }
    afterFlush(pending,edited){
      if(!this.active||this.isTemporary)return
      const slot=this.slot
      pending.then(()=>{
        if(this.slot!==slot||this.isTemporary)return
        if(edited||Date.now()-(this.lastMove||0)>period){
          this.lastMove=Date.now()
          this.batch('game')
        }
      }).catch(()=>{})
    }
    async write(...args){
      const result=await super.write(...args)
      this.batch('study')
      return result
    }
    saveCompact(){
      super.saveCompact()
      if(this.active&&this.compact&&!this.lib.flushing)this.batch('study')
    }
    releaseSpace(e){
      const restore=isQuota(e)&&reclaim()
      if(!restore)return false
      this.problem='空间不足，已优先保留当前进度。请导出联动备份。'
      this.signal?.()
      return restore
    }
    temporary(message){
      super.temporary(message)
      this.signal?.()
    }
    async connect(){
      await super.connect()
      this.clearBatch()
      this.lastEdit=0
      this.lastMove=Date.now()
      this.inGame=true
      await this.point('play')
    }
    async refresh(){
      await super.refresh()
      if(!this.inGame)return
      this.inGame=false
      this.clearBatch()
      await this.point('game')
      const slot=this.slot
      this.diskChain.then(()=>this.finishDisk(this.wholeFolder?undefined:slot))
    }
    async beforeChange(reason){
      if(!this.active||this.isTemporary)return false
      await this.ready()
      this.clearBatch()
      this.lastEdit=0
      const prior=await this.point(reason)
      return !!prior
    }
    async newWorld(entry,label,reason){
      const secured=await this.beforeChange(reason)
      if(reason==='restore'&&!secured)throw Error(retryFirst)
      const world=await super.create(entry,label)
      if(secured&&this.isTemporary)throw Error('仅在本次打开中切换了世界，原档仍在。请导出联动备份后再关闭。')
      this.clearBatch()
      await this.point('open')
      return world
    }
    async create(entry,label){
      return this.newWorld(entry,label,Object.keys(entry.studies||{}).length?'import':'change')
    }
    async restore(raw){
      const entry=this.decodeProfile(raw.replace(/^\uFEFF/,''))
      if(entry.world){
        await this.newWorld(entry,'恢复的世界','import')
        return '已另存为新世界，原世界保留。六册进度和已领取记录会合并。'
      }
      await this.beforeChange('import')
      return super.restore(raw)
    }
    async checked(key){
      const item=await this.archive.read(key)
      const data=this.decodeProfile(item.raw)
      if(!data.world||!data.daily||!data.tales)throw Error('这份历史备份不完整，已保留当前进度。')
      return {item,data}
    }
    async recover(key){
      if(this.isTemporary)throw Error('无法持久保存。请下载这份历史备份，到可保存的浏览器中导入。')
      // Fetch and validate again after confirmation. Keep this value even
      // if archiving the present state now rotates out the requested entry.
      const {data}=await this.checked(key)
      await this.newWorld(data,'找回的世界','restore')
    }
  }
}
