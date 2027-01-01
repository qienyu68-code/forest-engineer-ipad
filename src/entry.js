import {cache,unpack} from './pack.mjs'

const el=id=>document.getElementById(id)
const notice=text=>el('pack-note').textContent=text
const input=el('course-file')
let working=false,saved
function lock(state){
  working=state
  input.disabled=state
  el('launch').disabled=state
  el('retry').hidden=true
}
async function run(blob,persist){
  if(working)return
  lock(true)
  notice('正在本机检查课件…')
  let prepared
  try{
    prepared=await unpack(blob)
  }catch(err){
    lock(false)
    saved=null
    el('pick').hidden=false
    el('launch').hidden=true
    notice(err.message?.startsWith('请')||err.message?.startsWith('课件')?err.message:'无法读取文件。请先保存到「我的 iPad」，再重新选择。')
    return
  }
  if(persist){
    notice('正在把课件保存在这台设备上…')
    try{
      await cache(blob)
    }catch{
      saved=blob
      lock(false)
      el('launch').hidden=false
      el('pick').hidden=true
      notice('浏览器无法留存课件。可以继续本次学习，下次需再选一次。请记得下载总备份。')
      return
    }
  }
  notice('正在打开书屋…')
  try{
    globalThis.sproutCourse=prepared.course
    document.body.appendChild(prepared.nodes)
    const app=await import('./family/offline/main.js')
    await app.ready
    delete globalThis.sproutCourse
    el('welcome').remove()
    saved=null
  }catch{
    delete globalThis.sproutCourse
    notice('启动未完成。请保留存档，关闭其他书屋页面后重试。')
    el('pick').hidden=el('launch').hidden=true
    el('retry').hidden=false
  }
}
input.addEventListener('change',async()=>{
  const file=input.files[0]
  input.value=''
  if(!file||working)return
  if(file.size>70*1024*1024){notice('文件太大，请选择 Sprout-iPad-0.18.sprout。');return}
  // Keep an independent copy, not a file reference that could be moved later.
  lock(true)
  notice('正在读取本机课件…')
  try{
    const local=new Blob([await file.arrayBuffer()],{type:'application/octet-stream'})
    lock(false)
    await run(local,true)
  }catch{
    lock(false)
    notice('读取失败，请从「我的 iPad」中重新选择课件。')
  }
})
el('retry').onclick=()=>location.reload()
el('launch').onclick=()=>run(saved,false)
async function open(){
  lock(true)
  notice('正在查看本机书架…')
  try{
    saved=await cache()
    if(saved){
      el('pick').hidden=true
      el('launch').hidden=false
      notice('本机已有家庭课件')
    }else notice('')
  }catch{notice('未能打开本机书架。可重新选择课件，请避免使用无痕浏览。')}
  lock(false)
}
open()
