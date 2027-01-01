import previous,{format,download,btn,clock} from '../rescue/app.js'
import {fleetStore,fleetHistory} from './store.mjs'
import {unpack} from './format.mjs'
import {summary,reasons} from '../rescue/retention.mjs'
import {esc,glyph} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import css from './style.css'
import {exportDevice,splitDevice,restoreQuick,describe,readDevice} from '../../quick/transfer.js'

const islands=`<svg viewBox="0 0 122 98" class="flArt" aria-hidden="true">
 <path fill="#fff" opacity=".8" d="M6 29q0-8 8-8 5-12 15-6 4 1 5 6 10-1 10 8Z M82 17q1-6 6-6 4-9 12-5 3 1 5 6 7-1 7 5Z"/>
 <g stroke-linejoin="round"><path fill="#93e4d3" d="M5 62 58 40l58 23v9L59 96 5 72Z"/><path fill="#3bb6ac" d="M5 62 59 84v12L5 72Z"/><path fill="#147977" d="m59 84 57-21v9L59 96Z"/>
 <path fill="#29935f" d="M14 55 65 36l42 20v9L58 83 14 65Z"/><path fill="#87ce59" d="M14 55 65 35l42 21L58 74Z"/>
 <path fill="#ffdc8b" d="M35 42 58 32l22 8v18L57 67l-22-9Z"/><path fill="#fff3ce" d="m35 39 11-16 11 22v22l-22-9Z"/>
 <path fill="#d76138" d="m31 40 14-21 15 26-4 3-11-20-10 14Z"/><path fill="#ff8953" d="m45 19 25-8 15 25-25 9Z"/>
 <path fill="#78533f" d="m43 48 8 3v13l-8-3Z"/><path fill="#539dba" d="m66 48 8-3v9l-8 3Z"/>
 <path fill="#824733" d="M91 57V35h5v22Z"/><path fill="#0f8162" d="m79 45 14-29 15 29-15 7Z"/><path fill="#46b76c" d="m79 45 14-29v36Z"/>
 <path fill="#ffc432" stroke="#fff" stroke-width="2" d="m23 26 4 8 9 1-7 7 2 9-8-4-9 4 2-9-7-7 10-1Z"/></g></svg>`
const action=(cmd,label,style='pale',off=false)=>'<button data-fleet="'+cmd+'" class="'+style+'"'+(off?' disabled':'')+'>'+label+'</button>'
const downloadAll=item=>download(item,'Sprout-Fleet-')
const totals=(entry,store)=>summary(entry,entry.world,store.ledger(entry))
function tile(label,value){return '<div><b>'+esc(value)+'</b><small>'+label+'</small></div>'}
class Store extends fleetStore(previous.Store){
  async manage(row,button){
    await this.finishBatch()
    this.dashboard=await this.overview()
    return super.manage(row,button)
  }
  allControls(rows,folder,legacy){
    const {list,count}=this.dashboard,last=list[0],temp=this.isTemporary
    const warn=temp?this.notes.join(' '):this.fleetWarning
    const status=temp?'临时模式':this.compact?'本机自动保存 · 空间有限':'本机自动保存'
    const lastLine=last?'最近备份　'+format(last.time):'还没有历史备份'
    const f=this.folder.status
    const worlds=count==null?'全部世界':count+' 个世界'
    const old=legacy.replace('导出联动备份','导出当前世界').replace('导入备份','导入单世界')
    return '<div class="rvHome">'+
      '<section class="flTop">'+islands+'<div><strong class="localStatus'+(temp?' warn':'')+'">'+status+'</strong>'+
      '<span>学习记录、建造星、背包和 <b>'+worlds+'</b></span>'+
      '<small>'+(temp?'关闭前先在下方导出当前世界。':'进度保存在这台设备的当前浏览器中。')+'</small></div></section>'+
      (warn?'<p class="rvError">'+esc(warn.replace('下载总备份','导出进度'))+'</p>':'')+
      '<section class="flTransfer"><h3>换设备</h3><p>一个 JSON 包含家庭书屋和单词乐园的进度与世界。家庭课件请单独保留。</p>'+
      '<div class="rvControls flControls">'+action('export',icon('export')+'导出进度','primary',temp)+action('import',icon('import')+'导入进度','flBlue',temp)+'</div></section>'+
      '<div class="rvControls flControls flLinks"><button type="button" data-quick-home>'+icon('map')+'单词乐园</button>'+
      '<button type="button" data-open-materials>'+glyph('book')+'家庭课件</button></div>'+
      '<details class="flMore"'+(warn||f.connected&&!f.ready?' open':'')+'><summary>'+clock+'本机备份与历史'+icon('down')+'</summary>'+
      '<div class="flStamp">'+lastLine+'</div><div class="rvControls flControls">'+
      action('save',icon('save')+'立即备份','pale',temp)+action('history','总备份历史'+(list.length?' · '+list.length:''),'rvHistory')+'</div>'+
      (!temp&&f.supported?'<div class="rvFolder">'+folder+'</div>':'')+'</details>'+
      '<details class="flMore"'+(temp||this.problem?' open':'')+'><summary>'+glyph('cube')+'单个世界与旧版备份'+icon('down')+'</summary>'+
      '<p>只备份「'+esc(this.label)+'」和学习记录。误拆方块时可以从单世界历史找回。</p>'+
      (this.problem?'<p class="rvError">'+esc(this.problem)+'</p>':'')+
      '<div class="rvControls flControls">'+btn('save','留存当前世界','pale',temp)+btn('history','单世界历史 · '+rows.length)+'</div>'+
      old+'</details></div>'
  }
}
function listHTML(store,rows){
  const items=rows.map(r=>action('view:'+r.id,
    '<span class="rvGlyph">'+glyph('cube')+'</span><span><b>'+esc(r.info.worlds)+' 个世界</b> <em>'+reasons[r.reason]+'</em>'+
    '<small>'+format(r.time)+'</small><small>上次在 '+esc(r.label)+'　★ '+esc(r.info.stars)+'</small></span>'+icon('arrow'),'rvPoint')).join('')
  return '<div class="rvList">'+action('back','‹ 返回存档','rvLink')+
    '<p>每份都含全部学习记录和当时的所有世界。按北京时间排列，点开可查看详情、下载或恢复。</p>'+
    (items||'<p>还没有总备份。可返回存档页，点「导入进度」选择备份文件。</p>')+
    '<p>本机最多保留 '+store.vault.limit.count+' 份，空间不足时会更少。清理浏览器会同时清除这些备份。</p></div>'
}
function preview(store,source,data,quick){
  const info=totals(data.entry,store)
  const worlds=data.rows.map(row=>{
    const n=Object.values(row.state.chunks).reduce((sum,c)=>sum+Object.keys(c).length,0)
    return '<li>'+glyph('cube')+'<div><b>'+esc(row.label)+'</b>'+(row.slot===data.active?'<em>上次在这里</em>':'')+
      '<small>地图改动 '+n+'　木材 '+row.state.bag.wood+'　水晶 '+row.state.bag.crystal+'</small></div></li>'
  }).join('')
  return '<section class="rvPreview">'+action(source.key?'history':'back',source.key?'‹ 返回总备份历史':'‹ 返回存档','rvLink')+
    '<section class="flTop">'+islands+'<div><strong>全部 '+data.rows.length+' 个世界</strong><span>学习记录已核对</span><small>'+esc(source.title)+'</small></div></section>'+
    '<div class="rvStats">'+tile('字母过关',info.letters)+tile('单词过关',info.completed)+tile('闯关题数',info.quests)+
    tile('已读画面',Object.values(data.entry.studies).reduce((n,r)=>n+Object.keys(r.read).length,0))+tile('原创故事记录',Object.keys(data.entry.tales.records).length)+tile('当时星数',info.stars)+'</div>'+
    (quick?'<p>'+describe(quick)+'</p>':'')+'<ul class="flWorlds">'+worlds+'</ul><p>恢复前会保护当前进度。学习成果合并，已花的星不退回。已有世界保留，未变化的同一世界会跳过。恢复后继续上次的世界。</p>'+
    '<div class="rvControls flControls">'+action('restore','一键恢复全部','primary',store.isTemporary)+action('file',icon('export')+'下载这份','pale')+'</div></section>'
}
function island(options){
  const api=previous.island(options)
  const {root,store,guard,modal,alert,act,syncBook}=options
  const popup=root.getElementById('popup')
  const input=document.createElement('input')
  input.id='fleetFile'
  input.type='file'
  input.accept='.json,application/json'
  input.hidden=true
  root.append(input)
  let source=null
  popup.addEventListener('close',()=>{if(!popup.open)source=null})
  async function load(src){
    if(src.key)return (await store.vault.read(src.key)).raw
    return readDevice(src.file)
  }
  async function show(src){
    const part=await splitDevice(await load(src))
    const body=part.familyRaw?preview(store,src,unpack(store,part.familyRaw),part.info):
      '<section class="rvPreview"><p>'+describe(part.info)+'</p><p>本次只合并单词乐园，保留原世界和家庭书屋进度。</p>'+
      '<div class="rvControls flControls">'+action('restore','确认导入','primary',store.isTemporary)+action('back','返回存档')+'</div></section>'
    if(!popup.open)return
    source=src
    modal('核对总备份',body)
  }
  // A fresh device may open the transfer file before selecting local books.
  root.host.addEventListener('open-transfer',event=>guard(async()=>{
    await act('manage')
    const file=event.detail
    if(file)await show({file,title:file.name})
  }))
  input.onchange=()=>{
    const file=input.files?.[0];input.value=''
    if(file)guard(()=>show({file,title:file.name}))
  }
  async function run(cmd,key){
    if(cmd==='import'){input.click();return}
    if(cmd==='back'){source=null;return act('manage')}
    if(cmd==='save'){
      const result=await store.manualFleet()
      await act('manage')
      const note=result.copied?'电脑文件已核对。':store.folder.status.connected?'电脑文件未写入，请检查连接。':''
      return alert(result.local?'已备份全部 '+result.count+' 个世界和学习记录。'+note:'本机历史不可用，已写入电脑文件夹并核对。')
    }
    if(cmd==='export'){
      downloadAll({time:Date.now(),raw:await exportDevice(await store.exportFleet())})
      return alert('请在下载列表中找到 Sprout-Fleet 文件，传到新设备后点「导入进度」。')
    }
    if(cmd==='history'){
      source=null
      return modal('总备份历史',listHTML(store,await store.fleetList()))
    }
    if(cmd==='view'){
      const row=store.fullList.find(r=>r.id===key)
      if(row)return show({key,title:format(row.time)+'　北京时间'})
      throw Error('请返回重新选择备份。')
    }
    if(!source)throw Error('请重新选择总备份。')
    const raw=await load(source)
    const part=await splitDevice(raw)
    if(part.familyRaw)unpack(store,part.familyRaw)
    if(cmd==='file'){
      downloadAll({time:source.file?.lastModified||store.fullList.find(r=>r.id===source.key)?.time||Date.now(),raw})
      return alert('请在下载列表中确认总备份 JSON 已保存。')
    }
    if(cmd==='restore'){
      if(!part.familyRaw){
        await restoreQuick(part)
        source=null
        await act('manage')
        return alert('单词乐园进度已合并，点「单词乐园」继续。')
      }
      const {added,total}=await store.restoreFleet(part.familyRaw)
      try{await restoreQuick(part)}
      catch{throw Error('家庭书屋已恢复。请保留文件，检查本机空间后再导入一次，补齐单词乐园。')}
      source=null
      await syncBook()
      popup.close()
      await api.landing()
      alert('已接续 '+total+' 个世界，新增 '+added+' 个。正在使用「'+store.label+'」。')
    }
  }
  root.addEventListener('click',event=>{
    const op=event.target.closest?.('[data-fleet]')?.dataset.fleet
    if(op)guard(()=>run(...op.split(':')))
  })
  return api
}
export default {...previous,island,Store,style:previous.style+css,
  recover:gateway=>previous.recover(gateway,[fleetHistory(false),fleetHistory(true)])}
