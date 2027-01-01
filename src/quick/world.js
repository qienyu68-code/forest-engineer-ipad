// The public starter island uses the sandbox engine but never opens a family
// library. World chunks and the associated bill are committed together.
import {Library} from '../world/src/library.js'
import {fresh} from '../world/src/simulation.js'
import {Slots,openDB,transaction,id,crc32,validate} from '../world/src/storage.js'
import {Wallet} from '../family/island/wallet.mjs'
import {freshIsland,validateIsland,mergeIsland,totals} from '../family/island/rules.mjs'
import {snapshot,prepare,commit} from '../family/fleet/primary.mjs'

const DB='sprout-bay.quick-world.v1',FORMAT='sprout-quick-world/1'
const LIMIT=128*1024*1024
const emptyCatalog={groups:[],by:{}}
const blank=()=>({...fresh(),mode:'gather'})
const account=bills=>validateIsland({...freshIsland(),bills},emptyCatalog)
const validId=value=>typeof value==='string'&&/^\d{1,10}(-\d{1,10}){3}$/.test(value)
function check(condition){
  if(!condition)throw Error('芽芽湾备份不完整或版本不匹配，请保留原文件。')
}
function exact(obj,...keys){
  check(obj&&Object.getPrototypeOf(obj)===Object.prototype&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)))
}
function checksum(data){
  const raw=JSON.stringify(data)
  if(raw.length>LIMIT)throw Error('芽芽湾备份超过 128 MiB，请保留本机存档。')
  return crc32(raw)
}
function inspect(data){
  exact(data,'format','active','rows','bills','crc32')
  const {format,active,rows,bills}=data
  check(format===FORMAT&&Array.isArray(rows)&&data.crc32===checksum({format,active,rows,bills}))
  const entry=account(bills)
  const seen=new Set()
  let changes=0
  for(const row of rows){
    exact(row,'slot','label','time','state')
    const {slot,label,time,state}=row
    check(validId(slot)&&!seen.has(slot))
    seen.add(slot)
    check(typeof label==='string'&&label.trim().length&&label.length<=96&&
      !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(label))
    check(Number.isSafeInteger(time)&&time>=0&&time<=8640000000000000)
    check(validate(state).mode==='gather')
    for(const patch of Object.values(state.chunks))changes+=Object.keys(patch).length
  }
  check(rows.length?seen.has(active):active===null&&!Object.keys(bills).length)
  return {worlds:rows.length,changes,spent:totals(entry).spent}
}

class Islands extends Library{
  constructor(owner){
    super(()=>{},()=>{})
    this.owner=owner
    this.count=0
  }
  attach(state){
    const world=super.attach(state)
    world.state.mode='gather'
    world.wallet=this.owner.wallet
    return world
  }
  fallback(error){
    this.db?.db.close()
    super.fallback(error)
    this.current=id()
    this.count=this.world?1:0
  }
  async boot(){
    const slots=this.db=new Slots(await openDB(DB))
    const db=slots.db
    db.onversionchange=()=>this.fallback()
    const {active,slots:heads}=await slots.list()
    this.count=heads.length
    check(active?heads.some(h=>h.slot===active):!heads.length)
    const profile=await transaction(db,'readwrite',(head,patch,meta,done,fail)=>{
      meta.get('shelf').onsuccess=e=>{
        const value=e.target.result
        if(value!==undefined)return done(value)
        if(active)return fail(Error('未能读取建造星账单，请保留本机存档。'))
        meta.add(this.owner.profile,'shelf')
        done(this.owner.profile)
      }
    })
    validateIsland(profile.island,emptyCatalog)
    this.owner.profile=profile
    // No empty island is created just to show the home page or check a file.
    if(active)this.attach(await slots.load(active))
  }
  async create(kind,file){
    if(file||!['copy','new'].includes(kind)||!this.db)throw Error('请回书屋，用「存档」导入完整进度。')
    const rows=await this.rows()
    const copy=kind==='copy'
    const state=copy?structuredClone(this.world.state):blank()
    const previous=this.db.current
    await this.db.create(state,(copy?'建造副本 ':'芽芽湾 ')+(rows.length+1),(meta,slot,fail)=>{
      meta.get('active').onsuccess=e=>{
        if((e.target.result??null)!==previous)fail(Error('另一个窗口已切换世界，请重新打开书屋。'))
      }
    })
    this.count=rows.length+1
    return this.attach(state)
  }
  async ensure(){
    if(this.world)return
    if(this.db)await this.create('new')
    else{
      this.count=1
      this.attach(blank())
    }
  }
}

class Bay{
  constructor(getStars){
    this.getStars=getStars
    this.profile={work:'quick',sites:{},island:freshIsland()}
    this.lib=new Islands(this)
    this.wallet=new Wallet(this,id())
    this.seq=0
  }
  get slot(){return this.lib.db?.current??this.lib.current}
  get isTemporary(){return !this.lib.db}
  get island(){return this.profile.island}
  get spent(){return totals(this.island).spent}
  ledger(p=this.profile){
    const earned=this.getStars()
    return {balance:(Number.isSafeInteger(earned)?earned:0)-totals(p.island).spent}
  }
  // Adapter for the shared fleet restore transaction. A backup contributes
  // spending only. Learning credits always come from the separate word store.
  mergeProfile(p,entry){
    for(const [key,[rev,net]] of Object.entries(entry.bills)){
      const old=p.island.bills[key]
      if(old)check(Math.abs(net-old[1])<=3*Math.abs(rev-old[0]))
    }
    mergeIsland(p.island,entry,emptyCatalog)
  }
  encodeProfile(state,p){validate(state);return p.island}
  decodeProfile(island){return validateIsland(island,emptyCatalog)}
  syncSites(){}
  async read(){
    await this.lib.flush()
    if(!this.lib.world){
      if(this.lib.db&&(await this.lib.db.list()).slots.length)
        throw Error('另一个窗口已创建世界，请重新打开书屋。')
      return {rows:[],profile:this.profile,origins:{}}
    }
    if(this.isTemporary){
      const row={slot:this.slot,label:this.lib.label,time:Date.now(),state:structuredClone(this.lib.world.state)}
      return {active:this.slot,rows:[row],profile:structuredClone(this.profile)}
    }
    return snapshot(this)
  }
  async exportData(){
    const current=await this.read()
    const rows=current.rows.map(({slot,label,time,state})=>({slot,label,time,state}))
    const data={format:FORMAT,active:current.active??null,rows,bills:{...current.profile.island.bills}}
    data.crc32=checksum(data)
    inspect(data)
    return data
  }
  async importData(source){
    const incoming=structuredClone(source)
    inspect(incoming)
    const before=await this.read()
    if(this.isTemporary)throw Error('当前无法保存世界，请在允许本机存储的浏览器中重新打开。')
    if(!incoming.rows.length)return {added:0,worlds:before.rows.length,spent:this.spent}
    const plan=prepare(this,before,{
      active:incoming.active,work:'quick',entry:account(incoming.bills),
      rows:incoming.rows.map(row=>({...row,sites:{}}))
    })
    // Keep a vacant source ID on a fresh device. An unchanged A → B → A
    // transfer then matches the original. Conflicts retain the new copy ID.
    const occupied=new Set(before.rows.map(row=>row.slot))
    for(const row of plan.added){
      const key=row.slot,source=plan.origins[key]
      if(occupied.has(source))continue
      row.slot=source
      plan.profile.sites[source]=plan.profile.sites[key]
      delete plan.profile.sites[key]
      delete plan.origins[key]
    }
    await commit(this,before,plan)
    this.lib.count=before.rows.length+plan.added.length
    return {added:plan.added.length,worlds:this.lib.count,spent:this.spent}
  }
}

export async function openBay(getStars,onReturn){
  const bay=new Bay(getStars),lib=bay.lib
  try{await lib.boot()}catch(error){lib.fallback(error)}
  let game,playing=false
  const el=id=>document.getElementById(id)
  function showWorld(show){
    document.body.classList.toggle('studying',!show)
    document.body.classList.toggle('quickBay',show)
    el('welcome').hidden=show
    playing=show
  }
  async function leave(target){
    if(!playing||!game)return
    playing=false
    await game.sleep()
    if(document.fullscreenElement)try{await document.exitFullscreen()}catch{}
    showWorld(false)
    onReturn?.(target)
  }
  async function play(){
    if(playing)return
    await lib.ensure()
    showWorld(true)
    try{
      if(game){game.resume();return}
      // No DOM work (including style insertion) for a transfer-only session.
      const {default:css}=await import('./world.css')
      const {start}=await import('../world/src/main.js')
      if(!el('schoolTools')){
        const style=document.createElement('style')
        style.textContent=css
        document.head.append(style)
        el('hud').insertAdjacentHTML('beforeend','<div id="schoolTools"><button id="returnClub"><i data-i="undo"></i>回书屋</button><button id="earnStars"></button><button id="gateToggle">切换世界</button></div>')
      }
      game=await start({lib,intercept:()=>false,switched(){},frame(){}})
      el('save').onclick=()=>leave('save')
      el('returnClub').onclick=()=>leave()
      el('earnStars').onclick=()=>leave('words')
      el('gateToggle').onclick=()=>game.command('save')
      if(lib.warning)game.notify(lib.warning,true)
    }catch(error){
      showWorld(false)
      throw Error('无法启动 3D 画面，请开启图形加速或使用支持 WebGL 2 的浏览器。',{cause:error})
    }
  }
  return {
    play,preview:inspect,exportData:()=>bay.exportData(),
    async importData(data){
      if(playing)throw Error('请先回到书屋，再导入存档。')
      return bay.importData(data)
    },
    get spent(){return bay.spent},
    get touched(){return !!lib.count||!!bay.spent},
    get temporary(){return bay.isTemporary}
  }
}
