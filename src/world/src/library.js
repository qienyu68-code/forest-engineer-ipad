import {World,fresh} from './simulation.js'
import {openDB,Slots,exportWorld,importWorld,MAX_FILE} from './storage.js'

// If local storage goes away, continue in memory. The old DB is left alone.
export class Library{
  constructor(status,notify){
    this.status=status
    this.notify=notify
    this.db=null
    this.temp=new Map()
    this.serial=0
    this.pending=Promise.resolve()
    this.unsaved=false
    this.warning=''
  }
  get autoSave(){return !!this.db}
  attach(state){
    this.world=new World(state)
    this.unsaved=false
    this.status(this.autoSave?'本机已保存':'请导出备份',!this.autoSave)
    return this.world
  }
  fallback(error){
    if(!this.db&&this.warning)return
    this.warning=error?.message?.includes('另一个窗口')?error.message:'本机自动保存不可用，请在关闭前导出备份。'
    this.db=null
    this.current='tmp'+(++this.serial)
    this.label='临时世界 '+this.serial
    this.status('请导出备份',true)
    this.notify(this.warning,true)
  }
  async boot(){
    let initial=fresh()
    try{
      this.db=new Slots(await Promise.race([openDB(),new Promise((_,reject)=>setTimeout(reject,4500))]))
      const {active,slots}=await this.db.list()
      if(active)initial=await this.db.load(active)
      else await this.db.create(initial,'芽芽湾 '+(slots.length+1))
      this.db.db.onversionchange=()=>{this.db?.db.close();this.fallback()}
    }catch(error){this.fallback(error)}
    return this.attach(initial)
  }
  mark(now=false){
    this.unsaved=true
    if(now)this.flush()
  }
  flush(){
    if(!this.unsaved||!this.db)return this.pending
    this.unsaved=false
    const db=this.db
    try{
      this.status('保存中…',false)
      this.pending=db.save(this.world).then(rev=>{
        if(this.db===db&&rev===db.rev)this.status('本机已保存',false)
      }).catch(error=>this.fallback(error))
    }catch(error){this.fallback(error)}
    return this.pending
  }
  async rows(){
    await this.flush()
    if(this.db){
      const {slots}=await this.db.list()
      return slots.map(row=>({...row,here:row.slot===this.db.current})).sort((a,b)=>b.time-a.time)
    }
    this.temp.set(this.current,{slot:this.current,label:this.label,state:structuredClone(this.world.state),time:Date.now()})
    return [...this.temp.values()].map(row=>({...row,here:row.slot===this.current}))
  }
  async create(kind,file){
    let state
    if(file){
      if(file.size>MAX_FILE)throw Error('备份文件不能大于 32 MiB')
      state=importWorld(await file.text())
    }else state=kind==='copy'?structuredClone(this.world.state):fresh()
    const rows=await this.rows()
    const label=(file?'恢复的世界':kind==='copy'?'建造副本':'芽芽湾')+' '+(rows.length+1)
    if(this.db)await this.db.create(state,label)
    else{this.current='tmp'+(++this.serial);this.label=label}
    return this.attach(state)
  }
  async switchTo(slot){
    await this.flush()
    if(this.db)return this.attach(await this.db.switchTo(slot))
    const row=this.temp.get(slot)
    if(!row)throw Error('请先导出当前世界')
    this.current=row.slot;this.label=row.label
    return this.attach(structuredClone(row.state))
  }
  exportFile(){
    const out=exportWorld(this.world.state)
    const a=document.createElement('a')
    const url=URL.createObjectURL(new Blob([out],{type:'application/json'}))
    a.href=url
    a.download='Sprout-Bay-'+new Date().toISOString().slice(0,19).replace(/[T:]/g,'-')+'.json'
    document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }
}
