import {Library} from '../../world/src/library.js'
import {fresh} from '../../world/src/simulation.js'
import {Slots,openDB,transaction,id,validate,importWorld,MAX_FILE} from '../../world/src/storage.js'
import {validSite} from '../../world/club/store.js'
import {change,grant,check,freshStudy,mergeStudy} from '../../world/club/learning.js'
import {icon} from '../../world/src/icons.js'
import {esc} from '../../world/club/ui.js'
import {works,edition,collection,readCollection} from '../courses.mjs'
import {adventures,nextTask} from '../adventures.mjs'

// This namespace never opens the server, single-story or old standalone stores.
// Book identities remain independent of asset digests and HTML filenames.
const DB='sprout-bay.offline.v1', PROFILE='shelf', SMALL=DB+'.compact', PRIMARY=DB+'.primary'
const freshProfile=()=>({
  work:'school',studies:Object.fromEntries(works.map(w=>[w.id,freshStudy(w)])),
  sites:{},today:null
})
function checked(p){
  edition(p.work)
  for(const w of works)check(p.studies[w.id],w)
  for(const map of Object.values(p.sites)){
    for(const [key,site] of Object.entries(map)){edition(key);validSite(site)}
  }
  return p
}
const day=ms=>new Date(ms+8*3600e3).toISOString().slice(0,10)
const emptyDay=ms=>({date:day(ms),read:{},say:{},game:{}})
function applyEvent(profile,work,event,time){
  profile.studies[work]=change(profile.studies[work],event,time,edition(work))
  const {kind,index,ok}=event
  if(kind==='page'||(kind==='game'&&!ok))return
  if(profile.today?.date!==day(time))profile.today=emptyDay(time)
  profile.today[kind][work+'/'+index]=true
}
function merge(profile,entry,slot){
  for(const [key,incoming] of Object.entries(entry.studies))
    profile.studies[key]=mergeStudy(profile.studies[key],incoming,edition(key))
  if(slot)profile.sites[slot]=entry.sites
}
function readProfile(meta,fn,fail){
  meta.get(PROFILE).onsuccess=e=>{
    try{fn(checked(e.target.result))}catch(error){fail(error)}
  }
}
const stale='另一个窗口已修改存档，请先导出备份，再重新打开书屋。'
function verifyRow(slots,row,active){
  if(active!==slots.current||row?.rev!==slots.rev||row.ticket!==slots.ticket)throw Error(stale)
}

// Use the same sparse chunk writer, undo history and version checks as Sprout Bay.
// The in-game slot picker and the bookshelf always share one live World object.
class LocalWorlds extends Library{
  constructor(owner){
    super(()=>{},()=>{})
    this.owner=owner
    this.sites={}
  }
  get slot(){return this.db?.current??this.current}
  attach(state){
    const world=super.attach(state)
    this.owner.configureWorld?.(world)
    return world
  }
  get autoSave(){return super.autoSave||this.owner.compact}
  get name(){return this.db?.label??this.label}
  fallback(error){
    const sites=this.sites
    super.fallback(error)
    this.owner.profile.sites[this.current]=sites
    this.owner.temporary(this.warning)
  }
  async switchTo(slot){
    if(slot==='new')return this.create('new')
    if(slot===this.slot)return this.world
    // Keep the previous in-memory snapshot too when browser storage is blocked.
    if(!this.db)await this.rows()
    await this.owner.beforeChange?.('change')
    const w=await super.switchTo(slot)
    this.owner.syncSites()
    this.owner.saveCompact()
    this.owner.point?.('open')
    return w
  }
  async create(kind,file){
    if(file&&file.size>MAX_FILE)throw Error('备份文件不能大于 32 MiB')
    const state=file?importWorld(await file.text()):kind==='copy'?structuredClone(this.world.state):fresh()
    const sites=kind==='copy'?structuredClone(this.sites):{}
    const label=file?'恢复的世界':kind==='copy'?'建造副本':'芽芽湾'
    return this.owner.create({world:state,sites,studies:{}},label)
  }
  flush(){
    const edited=this.unsaved&&!!this.world?.changed.size
    const save=this.unsaved
    if(edited)this.owner.beforeEdit?.(this.world)
    if(!this.db&&this.unsaved&&this.owner.compact){
      this.unsaved=false
      this.flushing=true
      try{this.owner.saveCompact()}finally{this.flushing=false}
      if(this.owner.compact){this.world.changed.clear();this.status('本机已保存',false)}
    }
    const pending=super.flush()
    if(save)this.owner.afterFlush?.(pending,edited)
    return pending
  }
}

export class LocalStore{
  constructor(update){
    this.update=update
    this.lib=new LocalWorlds(this)
    this.profile=freshProfile()
    this.notes=[]
    this.pending=new Set()
    this.seq=0
    this.failed=false
    this.isTemporary=false
    this.compact=false
    this.seen=null
  }
  get work(){return this.profile.work}
  get edition(){return edition(this.work)}
  get mission(){return adventures[this.work]}
  get study(){return this.profile.studies[this.work]}
  get info(){
    return {book:true,library:works.map(({id,title})=>({id,title,ready:true,study:this.profile.studies[id]}))}
  }
  get slots(){return this.lib.db||this.compact}
  get slot(){return this.lib.slot}
  get label(){return this.lib.name}
  get storageText(){
    return this.isTemporary?'临时模式 · 请在离开前导出备份':'本机自动保存'
  }
  get today(){
    const now=Date.now()
    return this.profile.today?.date===day(now)?this.profile.today:emptyDay(now)
  }
  readToday(i){return !!this.today.read[this.work+'/'+i]}
  taskName(t){return t.kind==='read'?this.mission.scenes[t.index-1]:t.title}
  suggest(){return nextTask(this.study)}
  plan(){
    const today=this.today,n=key=>Object.keys(today[key]).length
    return this.storageText+'　·　今天听读 '+n('read')+' 幅　练习 '+n('game')+' 项　开口 '+n('say')+' 次'
  }
  temporary(message){
    this.isTemporary=true
    this.compact=false
    this.failed=true
    this.notes=[message||'存储不可用。请在关闭前点「存档」导出备份。']
    if(this.lib.world)this.update()
  }
  syncSites(){this.lib.sites=this.profile.sites[this.slot]||{}}
  async boot(){
    const lib=this.lib
    let compact,primary
    try{
      primary=localStorage.getItem(PRIMARY)
      if(!primary)compact=localStorage.getItem(SMALL)
    }catch{}
    if(!compact){
      let db,timedOut=false,timeout
      try{
        const opening=openDB(DB).then(conn=>{if(timedOut)conn.close();else return conn})
        db=await Promise.race([opening,new Promise(resolve=>{
          timeout=setTimeout(()=>{timedOut=true;resolve(null)},6000)
        })])
      }catch{}finally{clearTimeout(timeout)}
      if(db){
        try{
          const slots=lib.db=new Slots(db)
          let {active,slots:existing}=await slots.list()
          if(!active){
            if(existing.length)throw Error('请先检查本机存档')
            try{
              await slots.create(fresh(),'芽芽湾 1',(meta,slot,fail)=>{
                meta.get('active').onsuccess=e=>{if(e.target.result)fail(Error('另一个窗口已初始化'))}
                meta.add(this.profile,PROFILE)
              })
              active=slots.current
            }catch(e){
              active=(await slots.list()).active
              if(!active)throw e
            }
          }
          const state=await slots.load(active)
          this.profile=await this.loadProfile()
          lib.attach(state)
          this.syncSites()
          try{localStorage.setItem(PRIMARY,'1')}catch{}
          db.onversionchange=()=>{db.close();lib.fallback()}
          return
        }catch{
          // Never reset an unreadable primary database or silently replace it.
          db.close()
          lib.db=null
          lib.fallback()
          lib.attach(fresh())
          this.temporary('未能读取本机存档，原记录仍保留。请检查存储权限，或在关闭前导出本次备份。')
          return
        }
      }
      if(primary||timedOut){
        lib.fallback()
        lib.attach(fresh())
        this.temporary('本机存档暂时无法打开，请稍后重试。请在关闭前导出本次备份。')
        return
      }
    }
    this.bootCompact(compact)
  }
  // Browsers that refuse IndexedDB for local files may still offer Web Storage.
  // One atomic JSON replacement includes all worlds and their grant receipts.
  bootCompact(raw){
    const lib=this.lib
    try{
      const saved=raw?JSON.parse(raw):null
      if(saved){
        this.profile=checked(saved.profile)
        lib.temp=new Map(saved.rows)
        for(const [,r] of lib.temp)validate(r.state)
        this.seen=saved.stamp
        lib.current=saved.active
        lib.label=lib.temp.get(lib.current).label
        lib.attach(structuredClone(lib.temp.get(lib.current).state))
      }else{
        lib.current=id();lib.label='芽芽湾 1';lib.attach(fresh())
      }
      this.syncSites()
      this.compact=true
      this.notes=['使用浏览器简易存储，空间有限，请定期导出备份。']
      if(!saved)this.saveCompact()
    }catch{
      lib.temp.clear()
      this.profile=freshProfile()
      lib.current=id();lib.label='临时世界';lib.attach(fresh())
      this.temporary('本机存档未打开，原文件保留。请在离开前导出本次备份。')
    }
  }
  saveCompact(){
    if(!this.compact)return
    const lib=this.lib
    try{
      const existing=localStorage.getItem(SMALL)
      if((existing?JSON.parse(existing).stamp:null)!==this.seen)throw Error(stale)
      const stamp=id()
      lib.temp.set(lib.current,{slot:lib.current,label:lib.label,state:lib.world.state,time:Date.now()})
      const next=JSON.stringify({stamp,profile:this.profile,active:this.slot,rows:[...lib.temp],...this.compactExtra?.()})
      try{localStorage.setItem(SMALL,next)}catch(e){
        const rollback=this.releaseSpace?.(e)
        if(!rollback)throw e
        try{
          if(localStorage.getItem(SMALL)!==existing)throw Error(stale)
          localStorage.setItem(SMALL,next)
        }catch(retry){rollback();throw retry}
      }
      this.seen=stamp
    }catch(e){
      lib.warning=e.message===stale?stale:'本机存储空间不足或未获允许。关闭前请导出备份。'
      lib.status('请导出备份',true)
      this.temporary(lib.warning)
    }
  }
  loadProfile(){
    return transaction(this.lib.db.db,'readonly',(_,__,m,done,fail)=>readProfile(m,done,fail))
  }
  // Reads and mutations happen within the same transaction. Every call starts
  // synchronously, including the last click just before a page is closed.
  write(fn,withWorld=false){
    const slots=this.lib.db
    const {current,rev,ticket}=slots
    return transaction(slots.db,'readwrite',(head,_,meta,done,fail)=>{
      const row=withWorld&&head.get(current),active=withWorld&&meta.get('active')
      readProfile(meta,p=>{
        if(withWorld)verifyRow({current,rev,ticket},row.result,active.result)
        const result=fn(p,row?.result,head)
        meta.put(p,PROFILE)
        done({profile:p,result})
      },fail)
    })
  }
  applyStudy(profile,work,event,time){applyEvent(profile,work,event,time)}
  mergeProfile(profile,entry,slot){merge(profile,entry,slot)}
  encodeProfile(world,profile,slot){return collection(world,profile.studies,profile.sites[slot]||{})}
  decodeProfile(raw){return readCollection(raw)}
  event(event){
    const now=Date.now(),work=this.work,seq=++this.seq
    this.applyStudy(this.profile,work,event,now)
    if(this.lib.db){
      const write=this.write(p=>{this.applyStudy(p,work,event,now);p.work=work}).then(({profile})=>{
        if(seq===this.seq&&this.lib.db)this.profile=profile
      }).catch(()=>{if(this.lib.db)this.lib.fallback()}).finally(()=>{
        this.pending.delete(write)
        if(!this.pending.size)this.update()
      })
      this.pending.add(write)
    }else this.saveCompact()
    this.update()
  }
  async ready(){
    while(this.pending.size)await Promise.all([...this.pending])
    await this.lib.flush()
  }
  async refresh(){
    await this.ready()
    const slots=this.lib.db
    if(!slots)return
    const seq=this.seq,work=this.work,ticket=slots.ticket
    const {profile,active,row}=await transaction(slots.db,'readonly',(head,_,meta,done,fail)=>{
      meta.get('active').onsuccess=e=>{
        const key=e.target.result
        if(!key)return fail(Error(stale))
        const record=head.get(key)
        readProfile(meta,profile=>done({profile,active:key,row:record.result}),fail)
      }
    })
    let replacement,state
    if(active!==slots.current||ticket!==row?.ticket){
      replacement=new Slots(slots.db)
      state=await replacement.load(active)
      verifyRow(replacement,row,active)
    }
    if(seq!==this.seq||this.pending.size||this.lib.db!==slots||slots.ticket!==ticket)return
    if(replacement){this.lib.db=replacement;this.lib.attach(state)}
    profile.work=work
    this.profile=profile
    this.syncSites()
  }
  async choose(work){
    edition(work)
    await this.ready()
    ++this.seq
    if(this.lib.db)this.profile=(await this.write(p=>{p.work=work})).profile
    else{this.profile.work=work;this.saveCompact()}
    this.syncSites()
  }
  async connect(){
    await this.refresh()
    if(!this.lib.db)return
    const slots=this.lib.db
    const {slots:rows,active}=await slots.list()
    const row=rows.find(r=>r.slot===slots.current)
    verifyRow(slots,row,active)
  }
  async site(){return this.lib.sites[this.work]??null}
  async setSite(site){
    validSite(site)
    const work=this.work,slot=this.slot
    const save=p=>{(p.sites[slot]??={})[work]=site}
    if(this.lib.db){
      const {profile}=await this.write(save,true)
      this.profile.sites=profile.sites
    }else{save(this.profile);this.saveCompact()}
    this.syncSites()
  }
  async send(){
    await this.ready()
    const w=this.work,world=this.lib.world,slots=this.lib.db
    if(!slots){
      const r=grant(this.study,world.state.bag,this.label,Date.now(),edition(w))
      world.state.bag=r.bag
      this.profile.studies[w]=r.study
      this.saveCompact()
      return r
    }
    const {profile,result}=await this.write((p,row,head)=>{
      const r=grant(p.studies[w],row.state.bag,row.label,Date.now(),edition(w))
      if(r.count){
        p.studies[w]=r.study
        row.state.bag=r.bag
        row.time=Date.now();row.rev++;row.ticket=id()
        head.put(row,row.slot)
      }
      return {...r,rev:row.rev,ticket:row.ticket}
    },true)
    slots.rev=result.rev;slots.ticket=result.ticket
    world.state.bag=result.bag
    profile.work=w;this.profile=profile
    this.syncSites()
    return result
  }
  async export(){
    await this.ready()
    const slots=this.lib.db
    if(slots){
      // Tie the snapshot to the saved inventory. A stale tab must never
      // export new receipts together with an older, pre-grant inventory.
      const world=this.lib.world.state
      const {current,rev,ticket}=slots
      const profile=await transaction(slots.db,'readonly',(head,_,meta,done,fail)=>{
        const row=head.get(current)
        readProfile(meta,profile=>{
          verifyRow({current,rev,ticket},row.result,current)
          done(profile)
        },fail)
      })
      return this.encodeProfile(world,profile,current)
    }
    return this.encodeProfile(this.lib.world.state,this.profile,this.slot)
  }
  async create(entry,label){
    await this.ready()
    const lib=this.lib,work=this.work
    const rows=await lib.rows(),name=label+' '+(rows.length+1)
    if(lib.db){
      let merged
      await lib.db.create(entry.world,name,(meta,slot,fail)=>{
        readProfile(meta,profile=>{
          this.mergeProfile(profile,entry,slot)
          profile.work=work
          meta.put(profile,PROFILE)
          merged=profile
        },fail)
      })
      this.profile=merged
    }else{
      const slot=id()
      this.mergeProfile(this.profile,entry,slot)
      lib.current=slot;lib.label=name
    }
    lib.attach(entry.world)
    this.syncSites()
    this.saveCompact()
    return lib.world
  }
  async restore(raw){
    const entry=this.decodeProfile(raw.replace(/^\uFEFF/,''))
    if(entry.world){
      await this.create(entry,'恢复的世界')
      return '已另存为新世界，原世界保留。六册进度和已领取记录会合并。'
    }
    await this.ready()
    const work=this.work
    if(this.lib.db)this.profile=(await this.write(p=>{merge(p,entry);p.work=work})).profile
    else{merge(this.profile,entry);this.saveCompact()}
    this.syncSites()
    return '已合并旧版学习记录。'
  }
  async manage(row,button){
    const worlds=await this.lib.rows()
    const summary=works.map(({id,title})=>{
      const s=this.profile.studies[id]
      const counts=[s.read,s.done,s.spoken,s.review].map(v=>Object.keys(v).length)
      return '<tr><th scope="row">'+esc(title)+'</th><td>'+counts[0]+'/5</td><td>'+counts[1]+'/7</td><td>'+counts[2]+'/5</td><td>'+counts[3]+'</td></tr>'
    }).join('')
    return '<div class="localStatus'+(this.isTemporary?' warn':'')+'">'+icon('save')+'<b>'+this.storageText+'</b></div>'+
      '<p>'+(this.notes.length?esc(this.notes.join(' ')):'进度保存在当前浏览器。换电脑、移动网页或清理浏览数据前，请先备份。')+
      ' 备份含六册进度、已领材料、当前世界和各册工地。多个世界请分别导出。</p>'+
      '<div class="buttons">'+button('export',icon('export')+'导出联动备份','primary')+button('import',icon('import')+'导入备份')+'</div>'+
      '<p class="localHint">可选家庭版导出的 JSON 或早期联动备份。导入的世界会另存副本。</p>'+
      '<h3>芽芽湾的世界</h3>'+
      worlds.map(r=>row('switch:'+encodeURIComponent(r.slot),r.label,new Date(r.time).toLocaleString('zh-CN')+' · 木材 '+r.state.bag.wood+' · 水晶 '+r.state.bag.crystal,r.here?'当前世界':'进入',r.here?'new':'')).join('')+
      '<div class="buttons">'+button('switch:new',icon('plus')+'新建世界')+button('home','回书屋')+'</div>'+
      '<h3>六册学习记录</h3><table class="studyGrid"><thead><tr><th>绘本</th><th>听读</th><th>练习</th><th>开口</th><th>错题</th></tr></thead><tbody>'+summary+'</tbody></table>'+
      '<p class="localHint">开口由孩子自评。录音只在当次练习中回放。单文件版不连接家庭服务器。</p>'
  }
}
