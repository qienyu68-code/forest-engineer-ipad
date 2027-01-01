import previous,{format,download,btn,clock} from '../rescue/app.js'
import {fleetStore,fleetHistory} from './store.mjs'
import {LIMIT,unpack} from './format.mjs'
import {summary,reasons} from '../rescue/retention.mjs'
import {esc,glyph} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import css from './style.css'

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
    const base=await super.manage(row,button)
    return base.replace(/<h3>带走这份进度<\/h3>.*?<div class="buttons">/,'<div class="buttons">')
      .replace('可以导入早期联动 JSON 和 0.7 至 0.16 备份。含绘本闯关的备份请用 0.15 或 0.16 恢复。','兼容 0.7 至 0.16 的单世界联动 JSON。')
  }
  allControls(rows,folder){
    const {list,count}=this.dashboard,last=list[0],temp=this.isTemporary
    const warn=temp?this.notes.join(' '):this.fleetWarning
    const status=temp?'临时模式 · 请先导出当前世界':this.compact?'简易存储 · 已开启自动备份':'本机自动备份'
    const lastLine=last?'最近一份　'+format(last.time)+' · '+esc(last.info.worlds)+' 个世界':'还没有总备份'
    return '<div class="rvHome"><section class="flTop">'+islands+'<div><strong>家庭总备份</strong><span>学习记录 + '+(count??'全部')+' 个世界</span>'+
      '<small class="localStatus'+(temp?' warn':'')+'">'+status+'</small></div></section>'+
      (warn?'<p class="rvError">'+esc(warn)+'</p>':'')+
      '<div class="flStamp">'+lastLine+'</div><div class="rvControls flControls">'+
      action('save',icon('save')+'立即全部备份','primary',temp)+action('history',clock+'总备份历史'+(list.length?' · '+list.length:''),'rvHistory')+'</div>'+
      '<div class="flTransfer"><h3>升级或换电脑</h3><p>一个文件带走所有世界、背包、学习记录和建造星。清理浏览器或移动网页前，请先下载。</p>'+
      '<div class="rvControls flControls">'+action('export',icon('export')+'下载总备份','flBlue',temp)+action('import',icon('import')+'一键恢复','flBlue',temp)+'</div></div>'+
      (temp?'':'<div class="rvFolder">'+folder+'</div>')+
      '<h3>单个世界 · '+esc(this.label)+'</h3><p>误拆方块时，可以单独找回这个世界。下方的联动备份只包含当前世界和学习记录。</p>'+
      (this.problem?'<p class="rvError">'+esc(this.problem)+'</p>':'')+
      '<div class="rvControls flControls">'+btn('save','留存当前世界','pale',temp)+btn('history','单世界历史 · '+rows.length)+'</div></div>'
  }
}
function listHTML(store,rows){
  const items=rows.map(r=>action('view:'+r.id,
    '<span class="rvGlyph">'+glyph('cube')+'</span><span><b>'+esc(r.info.worlds)+' 个世界</b> <em>'+reasons[r.reason]+'</em>'+
    '<small>'+format(r.time)+'</small><small>上次在 '+esc(r.label)+'　★ '+esc(r.info.stars)+'</small></span>'+icon('arrow'),'rvPoint')).join('')
  return '<div class="rvList">'+action('back','‹ 返回存档','rvLink')+
    '<p>每份都含全部学习记录和当时的所有世界。按北京时间排列，点开可查看详情、下载或恢复。</p>'+
    (items||'<p>还没有总备份。可以返回存档页，选择电脑上的总备份文件。</p>')+
    '<p>本机最多保留 '+store.vault.limit.count+' 份，空间不足时会更少。清理浏览器会同时清除这些备份。</p></div>'
}
function preview(store,source,data){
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
    '<ul class="flWorlds">'+worlds+'</ul><p>恢复前会保护当前进度。学习成果合并，已花的星不退回。已有世界保留，未变化的同一世界会跳过。恢复后继续上次的世界。</p>'+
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
    if(src.file.size>LIMIT)throw Error('总备份文件不能超过 128 MiB。')
    const raw=await src.file.text()
    if(!raw.includes('"sprout-fleet/1"'))throw Error('请选择总备份 JSON。旧版单世界文件请用下方的「导入备份」。')
    return raw
  }
  async function show(src){
    const raw=await load(src)
    const data=unpack(store,raw)
    if(!popup.open)return
    source=src
    modal('核对总备份',preview(store,src,data))
  }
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
      downloadAll({time:Date.now(),raw:await store.exportFleet()})
      return alert('请在下载列表中确认总备份 JSON 已保存。')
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
    if(cmd==='file'){
      unpack(store,raw)
      downloadAll({time:source.file?.lastModified||store.fullList.find(r=>r.id===source.key)?.time||Date.now(),raw})
      return alert('请在下载列表中确认总备份 JSON 已保存。')
    }
    if(cmd==='restore'){
      const {added,total}=await store.restoreFleet(raw)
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
