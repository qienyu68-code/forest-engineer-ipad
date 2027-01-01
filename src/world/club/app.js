import {start} from '../src/main.js'
import {icon} from '../src/icons.js'
import {MAX_FILE} from '../src/storage.js'
import {Store} from './store.js'
import {checkGate} from './gate.js'
import {project} from './project.js'
import {tasks,byId,pending,recommend,earned} from './learning.js'
const cachedBook=async()=>null
const selectBook=async()=>{throw Error('请在首页选择家庭课件。')}
import {reader} from './reader.js'
import {esc,top,header,taskCards,board,depth,glyph,loot,totals} from './ui.js'
import css from './style.css'

// The original entry boots itself. Multi-book builds inject the shelf, book
// provider and storage. Only the server-backed client needs a lease or polling.
if(!document.getElementById('gateway'))mountClub()
export function mountClub(family){
const shelf=family?.shelf
const host=document.querySelector('#campus'),root=host.attachShadow({mode:'open'})
const get=id=>root.getElementById(id)
root.innerHTML='<style>'+css+(shelf?.style||'')+'</style>'+top()+`
  <main id="main" class="wrap">
    ${header()}
    <div id="notes" hidden></div>
    <section id="library" hidden></section>
    <div class="shelves">
      <section><div class="head"><h2>今天的冒险</h2><button id="next"></button></div><div id="tasks" class="tasks"></div></section>
      <section id="backpack"></section>
    </div>
    ${depth()}
  </main>
  <div id="readerbar" hidden><div class="wrap desk" id="desk"></div></div>
  <section id="reader" hidden></section>
  <dialog id="popup" aria-labelledby="dialogTitle">
    <header class="row"><h2 id="dialogTitle"></h2><button id="dismiss" data-act="close" aria-label="关闭">${icon('close')}</button></header>
    <section id="inside"></section><div role="status" id="message" hidden></div>
  </dialog>
  <input type="file" id="select" accept=".html,text/html" hidden>
  <input type="file" id="restore" accept=".json,application/json" hidden>
  <div id="toast" role="status" hidden></div>`
const popup=get('popup'),store=family?new family.Store(render):new Store(render)
let opened=null,book=null,assets=null,game=null,link=null,ready=false,busy=false,location='home',active={},delay,site=null
const lib=store.lib,route=['read','game','say']
const island=family?.island?.({root,host,store,alert,modal,guard,act,syncBook})
const nameOf=t=>family?store.taskName(t):t.title
const buildLabel=()=>store.mission?.action||'搭校门'
const button=(act,text,cls='pale')=>'<button class="'+cls+'" data-act="'+act+'">'+text+'</button>'
const row=(act,title,desc,right,cls='')=>'<button class="record '+cls+'" data-act="'+act+'"><span>'+esc(title)+'<small>'+esc(desc)+'</small></span><b>'+right+'</b></button>'
const labelGift=g=>Object.entries(g).map(([k,n])=>({wood:'木材',crystal:'水晶',seed:'种子',stone:'石料'}[k])+' +'+n).join('　')
function alert(msg){
  if(popup.open){get('message').textContent=msg;get('message').hidden=false;return}
  const el=get('toast')
  el.textContent=msg;el.hidden=false;clearTimeout(delay)
  delay=setTimeout(()=>{el.hidden=true},3500)
}
function modal(name,body){
  get('dialogTitle').textContent=name;get('inside').innerHTML=body
  get('message').hidden=true
  if(!popup.open)popup.showModal()
  get('inside').scrollTop=0
}
function setLocation(where){
  if(island){
    if(where!=='island')island.stop()
    get('island').hidden=where!=='island'
  }
  location=where
  for(const b of root.querySelectorAll('nav button')){
    b.classList.toggle('active',where===b.dataset.act)
    b.setAttribute('aria-pressed',String(where===b.dataset.act))
  }
  const home=where==='home'
  get('main').hidden=!home
  get('readerbar').hidden=get('reader').hidden=home||where==='island'
}
function desk(){
  const s=store.study,n=pending(s).length
  let id=active.id
  const t=byId[id]
  const ok=t&&earned(s,t)
  const main=!t?'<span class="tiny">导读 · 正文共 5 幅</span>':ok?
    '<span class="stamp">'+icon('check')+(t.kind==='read'?(s.read[t.index]==='listened'?'已听完':'已自读'):t.kind==='say'?'已开口':'已答对')+' · '+(s.sent[t.id]?'已领取':labelGift(t.gift))+'</span>':
    t.kind==='read'?button('confirm','我读完这幅了')+'<span class="tiny">听完整幅也会记录 · 木材 +4</span>':
    '<span class="tiny">'+(t.kind==='game'?'首次答对':'开口后点「我说了」')+'</span>'+loot(t.gift)
  const reread=family&&ok&&t.kind==='read'&&!store.readToday(t.index)?button('confirm','今天我也读完了'):''
  get('desk').innerHTML='<div class="row">'+main+reread+'</div><div class="row">'+(n?button('send',glyph('box')+'领材料 · '+n,'gold'):'')+button('build',glyph('cube')+buildLabel(),'primary')+'</div>'
}
function render(){
  if(!ready)return
  const s=store.study,suggest=family?store.suggest():recommend(s)
  get('recordCount').textContent=tasks.filter(t=>earned(s,t)).length+' / 17'
  island?.refresh()
  if(location==='island')return
  if(location!=='home'){desk();return}
  get('begin').innerHTML=glyph(assets?'book':'folder')+(assets?((s.page>1||Object.keys(s.read).length)?'继续阅读':'开始阅读'):'选入绘本')+icon('arrow')
  get('next').innerHTML=suggest?'<span>'+suggest.why+' · </span>'+esc(nameOf(suggest))+icon('arrow'):'今日回顾'+icon('arrow')
  get('next').dataset.act=suggest?.id||'progress'
  get('tasks').innerHTML=taskCards(s,suggest,nameOf)
  get('backpack').innerHTML=board(store)
  get('missionHint').textContent=store.mission.name+' · '+store.mission.cost
  const notes=[...store.notes]
  if(!store.slots&&!store.isTemporary)notes.push('本机保存已暂停，请导出联动备份。')
  if(family){
    get('begin').innerHTML=glyph('book')+(assets?(s.page>1||Object.keys(s.read).length?'继续阅读':'开始阅读'):'查看绘本')+icon('arrow')
    shelf.render(root,store)
    notes.push(store.plan())
    if(store.notice)notes.push(store.notice)
    if(!assets)notes.push('请家长在「绘本资源」放入家庭课件。')
    if(store.info.playing)notes.push('其他设备正在建造中。')
  }
  if(!family&&!assets)notes.push('第一次使用，点「选入绘本」，选择原来的 家庭课件。只在本机读取。')
  get('notes').textContent=notes.join('　')
  get('notes').hidden=!notes.length
  get('notes').classList.toggle('alert',!store.slots||!!store.failed)
}
function atPage(mode,spread,round,spoken){
  setLocation(route[mode])
  active={id:mode===0?'read'+spread:mode===1?'game'+round:'say'+spoken}
  desk()
}
function openBook(mode,index){
  if(!assets){
    if(family)return modal('我的绘本','<p>请家长登录，在「绘本资源」放入家庭课件。还可以先去芽芽湾看看。</p>'+button('world','去芽芽湾'))
    opened={mode,index}
    modal('把绘本放进书屋',`<div class="hero-icon">${glyph('book')}</div><h3>当前绘本</h3>
      <p>点下方按钮，选择第三阶段下载的 <strong>家庭课件</strong>。书页和原声只在这个浏览器里使用。选好一次后，通常可以直接打开。</p>
      <div class="buttons">${button('choose',glyph('folder')+'选择绘本文件','primary')}${button('world','先去芽芽湾')}</div>
      <p>文件里没有你的学习进度。若使用过旧版，可以在「存档」里查看已接续的记录。</p>`)
    return
  }
  if(!book)book=reader(get('reader'),assets,store,atPage)
  book.open(mode,index)
  host.scrollTop=0
}
async function home(){
  book?.close()
  setLocation('home')
  document.title='芽芽湾 · '+(store.edition?.title||'当前绘本')
  try{await store.refresh()}catch(e){
    if(!family)throw e
    store.failed=true
  }
  site=await store.site()
  render()
  host.scrollTop=0
}
function progress(){
  const s=store.study
  const stats=['听读画面','英语练习','开口自评']
  let html='<p>星星记录已经完成的项目。复习不会扣材料。点任意一项可以回到那项练习。</p>'
  html+=route.map((kind,j)=>{
    const set=tasks.filter(t=>t.kind===kind)
    return '<h3>'+stats[j]+'　'+set.filter(t=>earned(s,t)).length+' / '+set.length+'</h3>'+set.map(t=>{
      const i=t.index,r=s.sent[t.id],ok=earned(s,t)
      const extra=kind==='game'?'尝试 '+(s.tries[i]||0)+' 次 · 错 '+(s.mistakes[i]||0)+' 次'+(s.review[i]?' · 再练一次':s.practice[i]?' · 复习 '+new Date(s.practice[i].due).toLocaleDateString('zh-CN'):'')+'　':kind==='read'?(s.read[i]==='listened'?'已听完 · ':s.read[i]?'自读确认 · ':''):''
      return row(t.id,nameOf(t),extra+(r?'已送入 '+r.label:labelGift(t.gift)),r?'已领取':ok?'待领取':'去试试',ok&&!r?'new':'')
    }).join('')
  }).join('')
  modal('我的学习足迹',html)
}
async function manage(){
  if(family)return modal(family.local?'本机存档与备份':'家庭存档',await store.manage(row,button))
  await store.refresh()
  const rows=await lib.rows(),old=await store.legacyList().catch(()=>[])
  modal('存档与备份',`
    <p>${store.slots?'已开启本机自动保存。':'目前只能临时保存。'} 联动备份包括《当前绘本》的进度、领取记录、当前世界和校门位置。每个世界请单独导出。</p>
    <div class="buttons">${button('export',icon('export')+'导出联动备份','primary')}${button('import',icon('import')+'导入备份')}</div>
    <h3>本机世界</h3>
    ${rows.map(r=>row('switch:'+encodeURIComponent(r.slot),r.label,new Date(r.time).toLocaleString('zh-CN')+' · 木材 '+r.state.bag.wood+' · 水晶 '+r.state.bag.crystal,r.here?'当前世界':'进入',r.here?'new':'')).join('')}
    ${old.length?'<h3>第四阶段的世界</h3>'+old.map(r=>row(r.copied?'copied':'legacy:'+encodeURIComponent(r.slot),r.label,'旧版存档保留原样',r.copied?'已复制':'复制过来')).join(''):''}
    <h3>接续之前的进度</h3>
    <p>首次打开时，自动复制此浏览器能找到的当前世界和本版课程进度。旧书屋记过页码、答题和开口自评，没有记录哪些画面读完了。</p>
    <div class="buttons">${button('reread','再次合并旧书屋记录')}${button('progress','查看学习足迹')}</div>
    <p>可导入第四阶段的世界 JSON 或联动备份。世界会另存为副本，已领记录合并。同一浏览器内每项奖励只能领一次，所有世界共用。</p>
    <details><summary>本机的绘本</summary><p>${assets?'《当前绘本》已就绪。':'还没有选入绘本。'} 本机缓存与存档分开。清除网站数据前先导出各世界的备份，另存原来的绘本 HTML。</p><div class="buttons">${button('choose','重新选入绘本')}</div></details>`)
}
function download(raw){
  const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url;a.download=(family?.local?'Sprout-Local-':'School-Club-')+new Date().toISOString().slice(0,19).replaceAll(':','-')+'.json'
  document.body.append(a);a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function leave(role=false){
  if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{})
  if(family&&document.getElementById('panel').open)document.getElementById('close').click()
  await game.sleep()
  if(lib.server)await lib.end()
  document.body.classList.add('studying');host.hidden=false
  try{if(island?.landing&&location==='island'&&!role)await island.landing();else await home()}catch{store.failed=true;render()}
  if(role==='words')await act('island')
  else if(role)openBook(2,3)
}
async function enter(build){
  island?.stop()
  if(family)await store.connect()
  else await store.ready()
  book?.close()
  host.hidden=true
  document.body.classList.remove('studying')
  try{
    link??=Object.assign(project(store,leave),{backup:async()=>download(await store.export())})
    if(game)game.resume()
    else game=await start(link)
    await link.open(game,build)
    if(lib.server){
      document.getElementById('status').textContent='家庭已同步'
      lib.watch(async()=>{
        try{await leave()}catch{render()}
        alert('先休息一下吧，回书屋看看！')
      })
    }
    if(build)game.notify(island?'点加号搭一块 · 每块消耗建造星和材料':'点加号搭一块 · 每块用一份背包材料')
    document.title='芽芽湾 · Sprout Bay'
  }catch(error){
    if(game)await game.sleep()
    if(lib.server)await lib.end()
    document.body.classList.add('studying');host.hidden=false
    await home()
    alert('暂时无法打开世界，请启用 WebGL 2 和图形加速。绘本可以继续使用。')
  }
}
async function send(){
  const result=await store.send()
  if(!result)return
  if(!result.count){render();return alert('这些材料已经领取过啦。')}
  if(location!=='home')book?.close()
  render()
  modal('材料已放进背包',`<div class="hero-icon">${glyph('box')}</div><h3>${esc(store.label)}</h3>
    <div class="buttons">${loot(result.gift)}</div>
    <p>来${buildLabel()}吧！点亮的加号一次搭一块。需要${store.mission?.cost||'木材 4　水晶 1　种子 1'}。也可以把材料留给自己的建筑。</p>
    <div class="buttons">${button('build',glyph('cube')+'去'+buildLabel(),'primary')}${button('close','继续学习')}</div>`)
}
function installBook(data){
  book?.dispose()
  get('reader').replaceWith(Object.assign(document.createElement('section'),{id:'reader',hidden:true}))
  book=null;assets=data;site=null
}
async function syncBook(){
  if(assets?.books?.[0]?.id!==store.work)installBook(await family.book(store.work))
  site=await store.site()
}
async function act(action){
  if(family&&action==='logout')return store.logout()
  if(family&&action.startsWith('volume-')){
    const work=action.slice(7)
    if(store.work===work&&assets)return openBook(0)
    const data=await family.book(work)
    await store.choose(work)
    installBook(data)
    document.title='芽芽湾 · '+store.edition.title
    host.scrollTop=0
    render()
    return
  }
  if(action==='close'){popup.close();opened=null;return}
  if(action==='choose'){get('select').click();return}
  if(action==='import'){get('restore').click();return}
  if(action==='export'){download(await store.export());alert('请在下载列表里确认联动备份已保存。');return}
  if(action==='reread'){
    const raw=localStorage.getItem('story.club.family.v1')
    if(!raw)return alert('未读到旧记录。请在以前使用的浏览器和用户配置中打开。')
    await store.restore(raw);popup.close();await home();alert('已合并原来的学习记录。');return
  }
  if(action==='copied')return alert('世界副本在上面的列表里。')
  if(popup.open)popup.close()
  if(island&&action==='island'){
    book?.close()
    await store.refresh()
    setLocation('island')
    island.home()
    return
  }
  if(action==='home')return home()
  if(action==='begin')return openBook(0)
  if(route.includes(action))return openBook(route.indexOf(action))
  if(Object.hasOwn(byId,action)){
    const t=byId[action];return openBook(route.indexOf(t.kind),t.index)
  }
  if(action==='world'||action==='build')return enter(action==='build')
  if(action==='confirm'&&location==='read'&&store.study.page){
    const again=store.study.read[store.study.page]
    store.event({kind:'read',index:store.study.page})
    alert(again?'记下今天的阅读啦！':'记下这幅啦！点「领材料」放进背包。');return
  }
  if(action==='send')return send()
  if(action==='progress'||action==='manage'){
    if(location!=='home')book?.close()
    await store.refresh();render()
    return action==='progress'?progress():manage()
  }
  if(action.startsWith('legacy:')||action.startsWith('switch:')){
    const slot=decodeURIComponent(action.split(':')[1])
    if(action.startsWith('legacy:'))await store.copyOld(slot)
    else if(slot!==store.slot)await lib.switchTo(slot)
    if(island?.landing)await island.landing();else await home()
    alert('正在使用 '+store.label)
  }
}
async function guard(fn){
  if(busy)return
  busy=true
  try{await fn()}catch(e){
    alert(e.name==='Error'?e.message:'这次没有完成操作，原记录已保留。请检查文件或浏览器设置。')
  }finally{busy=false}
}
root.addEventListener('click',e=>{
  const action=e.target.closest?.('[data-act]')?.dataset.act
  if(action&&ready)guard(()=>act(action))
})
get('select').onchange=e=>{
  const file=e.target.files?.[0];e.target.value=''
  if(!file)return
  guard(async()=>{
    const {book:data,stored}=await selectBook(file)
    assets=data;popup.close();render()
    if(opened){const {mode,index}=opened;opened=null;openBook(mode,index)}
    alert(stored?'绘本和原声已放入本机书屋。':'本次可以阅读，下次可能需要重新选入。')
  })
}
get('restore').onchange=e=>{
  const file=e.target.files?.[0];e.target.value=''
  if(!file)return
  guard(async()=>{
    if(file.size>MAX_FILE)throw Error('单份备份不能超过 32 MiB。')
    const message=await store.restore(await file.text())
    popup.close();if(island?.landing)await island.landing();else await home();alert(message)
  })
}
async function boot(){
  setLocation('home')
  get('begin').textContent='打开书屋…'
  if(family){
    await store.boot()
    await shelf.fetchCovers(store.info)
    if(store.info.book)assets=await family.book(store.work)
    const poll=async()=>{
      if(busy||lib.token||document.hidden||popup.open||host.hidden)return
      if(location==='island'&&island){await island.focus();return}
      if(location!=='home'){if(store.events?.size)await store.push().catch(()=>{});return}
      try{
        await store.refresh()
        if(busy||lib.token)return
        await shelf.fetchCovers(store.info)
        if(!assets&&store.info.book&&!busy)assets=await family.book(store.work)
      }catch{store.failed=true}
      if(!lib.token)render()
    }
    if(lib.server)setInterval(poll,6500)
    window.addEventListener('focus',poll)
    if(lib.server)window.addEventListener('online',poll)
  }else await Promise.all([store.boot(),cachedBook().then(data=>assets=data).catch(()=>{})])
  site=await store.site()
  ready=true;render()
  if(island){setLocation('island');island.home()}
}
return boot().catch(e=>{if(family)throw e;get('notes').hidden=false;get('notes').textContent='暂时无法载入，请保留原文件并重新打开。'})
}
