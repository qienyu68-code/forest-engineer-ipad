import {cache,unpack} from './pack.mjs'
import {home,decorate} from './quick/home.js'

const el=id=>document.getElementById(id)
const input=el('course-file'),panel=el('materials'),gateway=el('gateway')
const notice=msg=>{el('pack-note').textContent=msg}
const mode=new URL(location.href).searchParams.get('mode')
const go=mode=>location.replace(location.pathname+(mode?'?mode='+mode:''))
let cached=false,reading=false,pending=null,working=false
decorate()
function materials(file=null){
  if(cached&&!reading)return go('')
  pending=file
  notice(file?'这份进度含家庭书屋记录。请先放入原课件，再核对进度。':reading?'本机已添加家庭课件。':'')
  panel.showModal()
}
document.addEventListener('click',e=>{
  const path=e.composedPath()
  if(path.some(n=>n.hasAttribute?.('data-quick-home')))return go('words')
  if(path.some(n=>n.hasAttribute?.('data-open-materials')))materials()
})
panel.oncancel=e=>{if(working)e.preventDefault()}
panel.onclose=()=>{pending=null}
el('wbChoose').onclick=()=>input.click()
function lock(value){
  working=value
  input.disabled=value
  for(const btn of panel.querySelectorAll('button'))btn.disabled=value
}
async function launch(prepared,file=null){
  reading=true
  gateway.hidden=false
  el('welcome').hidden=true
  try{
    globalThis.sproutCourse=prepared.course
    document.body.appendChild(prepared.nodes)
    const app=await import('./family/offline/main.js')
    await app.ready
    if(file||mode==='transfer'){
      history.replaceState(null,'',location.pathname)
      el('campus').dispatchEvent(new CustomEvent('open-transfer',{detail:file}))
    }
  }catch{
    gateway.textContent='书屋未能打开，请保留存档并刷新。'
  }finally{delete globalThis.sproutCourse}
}
input.onchange=async()=>{
  const file=input.files[0]
  input.value=''
  if(!file||working)return
  if(file.size>70*1024*1024)return notice('请选择 Sprout-iPad-0.18.sprout。')
  lock(true)
  notice('正在本机检查课件…')
  try{
    const local=new Blob([await file.arrayBuffer()],{type:'application/octet-stream'})
    const prepared=await unpack(local)
    await cache(local)
    // Only one instance of the 3D engine can own the canvas on a page.
    if(reading||document.body.hasAttribute('data-quick-game')){
      go(pending?'transfer':'')
      return
    }
    const transfer=pending
    panel.close()
    cached=true
    history.replaceState(null,'',location.pathname)
    await launch(prepared,transfer)
  }catch(e){
    notice(e.name==='Error'?e.message:'未能保存课件。请检查本机可用空间，并使用普通浏览窗口。')
  }finally{lock(false)}
}
async function open(){
  let warning=''
  try{
    const saved=await cache()
    if(saved){
      if(mode!=='words')return launch(await unpack(saved))
      cached=true
    }
  }catch{warning='未能读取本机课件。原进度保留，可从家庭书屋重新添加。'}
  await home({cached,warning,materials,transfer:()=>go('transfer')})
  gateway.hidden=true
  el('welcome').hidden=false
}
open().catch(()=>{
  gateway.textContent='无法读取本机进度，请关闭其他书屋页面后刷新。请保留已有存档。'
})
