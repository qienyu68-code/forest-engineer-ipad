import previous from '../island/app.js'
import {esc,glyph} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import {rescueStore} from './store.mjs'
import {summary,reasons} from './retention.mjs'
import {Archive} from './archive.mjs'
import css from './style.css'

const shield='<svg viewBox="0 0 84 86" aria-hidden="true" class="rvBadge"><path fill="#aadacf" d="M0 58l43-16 41 16v10L44 85 0 68z"/><path fill="#ecffef" d="M0 58l43-16 41 16-40 17z"/><path fill="#108878" d="M11 15L42 3l31 12v25Q71 60 42 72 13 60 11 40Z"/><path fill="#43c6a0" d="M11 15L42 3v69Q13 60 11 40Z"/><path d="M27 36l10 10 20-22" stroke="#fff" fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path fill="#ffc143" d="M70 44l4.6 9 10 1.6-7.2 7 1.8 10-9.2-4.8-9 4.8 1.7-10-7.3-7 10-1.6z"/></svg>'
const clock='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l3 2"/></svg>'
const format=t=>new Date(t+28800000).toISOString().slice(0,19).replace('T',' ')
const btn=(cmd,title,style='pale',off=false)=>'<button data-rescue="'+cmd+'" class="'+style+'"'+(off?' disabled':'')+'>'+title+'</button>'
function download(item,prefix='Sprout-History-'){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([item.raw],{type:'application/json'}))
  a.download=prefix+format(item.time).replace(/[ :]/g,'-')+'.json'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function numbers(i){
  return '<div class="rvStats">'+[['地图改动',i.blocks],['木材',i.wood],['当时星数',i.stars],['字母过关',i.letters],['单词过关',i.completed],['闯关题数',i.quests]]
    .map(([title,n])=>'<div><b>'+esc(n)+'</b><small>'+title+'</small></div>').join('')+'</div>'
}
function storage(store,rows,legacy){
  if(store.wholeFolder)return store.allControls(rows,folder(store.folder.status,true),legacy)
  const last=rows.find(r=>r.slot===store.slot)
  const warn=store.isTemporary||!!store.problem
  return '<div class="rvHome"><section class="rvTop'+(warn?' caution':'')+'">'+shield+
    '<div><strong>'+esc(store.label)+'</strong><span class="localStatus'+(store.isTemporary?' warn':'')+'">'+
    (store.isTemporary?'临时模式 · 离开前请导出':store.compact?'简易存储 · 本机自动保存':'本机自动保存')+'</span>'+
    '<small>'+(store.isTemporary?esc(store.notes.join(' ')||'暂时无法保存到浏览器'):store.problem?esc(store.problem):last?'最近备份　'+format(last.time):'尚无历史备份')+'</small></div></section>'+
    '<div class="rvControls">'+btn('save',icon('save')+'立即备份','primary',store.isTemporary)+btn('history',clock+'找回进度'+(rows.length?' · '+rows.length:''),'rvHistory')+'</div>'+
    (store.isTemporary?'':'<div class="rvFolder">'+folder(store.folder.status)+'</div>')+'</div>'
}
function folder(f,whole=false){
  const desc=f.connected?(f.ready?'已连接':'需要重连')+' · '+esc(f.name):'备份到电脑'
  return '<div>'+glyph('folder')+'<div><b>'+desc+'</b><small>'+esc(whole?f.message.replace('导出联动备份','导出进度'):f.message)+'</small>'+
    (f.last?'<small>文件已核对　'+format(f.last)+'</small>':'')+'</div></div>'+
    (f.supported?(whole?'<p>选择私人文件夹后，进度变化时约每 5 分钟保存一份总备份，包含全部世界。电脑上的旧文件会保留。</p>':'<p>请选择家里的私人文件夹。有变化时约每 5 分钟另存一份，立即备份也会写入。电脑上的旧文件会保留。</p>')+
    '<div class="rvRow">'+(f.connected&&f.ready?btn('write','立即写入'):f.connected?btn('reconnect','重新连接'):'')+
    btn('choose',f.connected?'换文件夹':'选择文件夹')+(f.connected?btn('disconnect','停止自动写入','rvLink'):'')+'</div>':'')
}
class Store extends rescueStore(previous.Store){
  async manage(row,button){
    await this.finishBatch()
    const [base,rows]=await Promise.all([super.manage(row,button),this.history(),this.folderInit])
    const controls=base.slice(base.indexOf('<div class="buttons">'))
      .replace('含绘本闯关的备份请用 0.15 恢复。','含绘本闯关的备份请用 0.15 或 0.16 恢复。')
      .replace('0.7 至 0.15','0.7 至 0.16')
    // The existing single-world buttons and compatibility note precede the world list.
    const end=controls.indexOf('</p>')+4
    if(this.wholeFolder)return storage(this,rows,controls.slice(0,end))+controls.slice(end)
    return storage(this,rows)+'<h3>带走这份进度</h3><p>联动备份含学习进度、建造星、当前世界和背包。</p>'+controls
  }
}
function history(store,list){
  const rows=list.map(r=>btn('view:'+r.id,
    '<span class="rvGlyph">'+(r.reason==='study'?glyph('book'):['edit','game','play'].includes(r.reason)?glyph('cube'):icon('save'))+'</span>'+
    '<span><b>'+esc(r.label)+'</b> <em>'+reasons[r.reason]+'</em><small>'+format(r.time)+'</small>'+
    '<small>地图改动 '+esc(r.info.blocks)+'　木材 '+esc(r.info.wood)+'　建造星 '+esc(r.info.stars)+'</small></span>'+icon('arrow'),'rvPoint')).join('')
  return '<div class="rvList">'+btn('manage','‹ 返回存档','rvLink')+
    '<p>选一个时间查看详情。这里使用北京时间，最新备份排在前面。恢复会新建世界，原世界仍保留。</p>'+
    (store.problem?'<p class="rvError">'+esc(store.problem)+'</p>':'')+
    (rows||'<p>还没有历史备份。可以回存档页导入电脑上的 JSON。</p>')+
    '<p>所有世界合计最多保留 '+store.archive.limit.count+' 份，空间有限时会更少。清理浏览器数据也会清除这里的备份。</p></div>'
}
function preview(store,item,data){
  const info=summary(data,data.world,store.ledger(data))
  return '<section class="rvPreview">'+btn('history','‹ 返回历史备份','rvLink')+
    '<div class="rvTop">'+shield+'<div><strong>'+esc(item.label)+'</strong><div>'+reasons[item.reason]+'</div><small>'+format(item.time)+'　北京时间</small></div></div>'+
    numbers(info)+'<h3>恢复后会怎样？</h3>'+
    '<p>地图、背包和位置会在一个新世界中打开。'+(store.isTemporary?'':'「'+esc(store.label)+'」仍可在存档里进入。')+'</p>'+
    '<p>学习进度会合并，已花的星不会退回，也不会重复发奖。现在可用 '+store.wallet.balance+' 颗星。</p>'+
    (store.isTemporary?'<p class="rvError">临时模式下请先下载这份备份，恢复存储权限后导入。</p>':'')+
    '<div class="rvControls">'+btn('restore:'+item.id,'恢复为新世界','primary',store.isTemporary)+
    btn('download:'+item.id,icon('export')+'下载这份 JSON')+'</div></section>'
}
function island(options){
  const api=previous.island(options)
  const {root,guard,act,store,modal,alert}=options
  const button=root.querySelector('[data-act="manage"]')
  const update=store.signal=()=>{
    const f=store.folder.status
    const warn=store.isTemporary||store.problem||store.fleetWarning||f.connected&&!f.ready
    button.classList.toggle('rvWarn',!!warn)
    button.title=store.isTemporary?'当前进度未能保存，请导出备份':store.fleetWarning||store.problem||(f.connected&&!f.ready?f.message:'本机存档与备份')
    const panel=root.querySelector('.rvFolder')
    if(panel)panel.innerHTML=store.isTemporary?'请先导出联动备份。':folder(f,store.wholeFolder)
  }
  async function run(cmd,key){
    if(cmd==='manage')return act('manage')
    if(cmd==='history')return modal('找回进度',history(store,await store.history()))
    if(cmd==='view'){
      const {item,data}=await store.checked(key)
      return modal('查看备份',preview(store,item,data))
    }
    if(cmd==='download'){
      download((await store.checked(key)).item)
      return alert('请在下载列表中确认 JSON 已保存。')
    }
    if(cmd==='restore'){
      await store.recover(key)
      root.getElementById('popup').close()
      await api.landing()
      return alert('已进入「'+store.label+'」，原世界已保留。')
    }
    if(cmd==='save'){
      await store.ready()
      store.clearBatch()
      const item=await store.point('manual')
      if(item&&store.folder.status.ready)await store.diskChain
      await act('manage')
      return alert(item?'本机历史备份已保存，可在「找回进度」中查看。':store.problem||'未能保存，请导出联动备份。')
    }
    if(cmd==='disconnect'){
      store.cancelDisk()
      store.diskTimes.clear()
      await store.folder.disconnect()
      return
    }
    if(['choose','reconnect','write'].includes(cmd)){
      if(cmd!=='write'){
        const ok=await store.folder[cmd]()
        if(!ok)return
        store.cancelDisk()
        store.diskTimes.clear()
      }
      const success=await store.diskNow()
      alert(success?'文件夹备份已写入并核对。':store.folder.status.message)
    }
  }
  root.addEventListener('click',e=>{
    const op=e.target.closest?.('[data-rescue]')?.dataset.rescue
    if(op)guard(()=>run(...op.split(':')))
  })
  // The 3D save panel pauses the simulation first. Keep its original controls.
  const body=document.getElementById('body')
  new MutationObserver(()=>{
    const bar=body.querySelector('[data-do=backup]')?.parentElement
    if(!bar||bar.querySelector('#bayCheckpoint'))return
    const node=document.createElement('button')
    node.id='bayCheckpoint'
    node.textContent='备份到本机历史'
    node.disabled=store.isTemporary
    node.onclick=async()=>{
      node.disabled=true
      try{
        await store.ready()
        store.clearBatch()
        node.textContent=await store.point('manual')?'已备份 · 回书屋点存档找回':'未能备份，请导出联动备份'
      }catch{node.textContent='未能备份，请导出联动备份'}
      finally{node.disabled=false}
    }
    bar.prepend(node)
  }).observe(body,{childList:true})
  return api
}
async function recover(gateway,extra=[]){
  // Recovery remains read-only even if an invalid profile stops normal boot.
  const panel=document.createElement('div')
  panel.style.cssText='width:min(94vw,560px);max-height:70vh;overflow:auto;background:white;padding:16px;border-radius:16px'
  for(const archive of [...extra,new Archive(),new Archive(true)]){
    try{
      for(const row of await archive.list()){
        const b=document.createElement('button')
        b.style.cssText='display:block;width:100%;margin:10px 0;padding:12px;color:#164b49;white-space:normal'
        b.textContent=(extra.includes(archive)?'下载总备份 · ':'下载备份 · ')+row.label+' · '+format(row.time)
        b.onclick=async()=>{
          try{download(await archive.read(row.id),extra.includes(archive)?'Sprout-Fleet-':undefined)}
          catch{b.textContent='无法读取这份备份，请尝试另一份。'}
        }
        panel.append(b)
      }
    }catch{}
  }
  if(panel.childElementCount){
    gateway.style.cssText+=';display:flex;flex-direction:column;gap:14px;justify-content:center'
    gateway.textContent='原存档未改写。请先下载历史备份，再在新浏览器中打开书屋，从「存档」导入。'
    gateway.append(panel)
  }
}
export {format,download,btn,clock}
export default {...previous,island,recover,Store,style:previous.style+css}
