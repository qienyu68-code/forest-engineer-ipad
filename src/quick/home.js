import {icon,tile} from '../world/src/icons.js'
import {byKey,themes} from './words.mjs'
import {session,exportDevice,splitDevice,readDevice,describe,restoreQuick} from './transfer.js'

const el=id=>document.getElementById(id)
const text=(id,value)=>{el(id).textContent=value}
const panel=el('wbPanel'),note=msg=>text('wbNote',msg)
const books='<svg viewBox="0 0 56 52" aria-hidden="true"><path fill="#336899" d="M1 10q11-4 27 3 15-7 27-3v36q-13-4-27 2Q13 42 1 46Z"/><path fill="#fffdf1" d="M5 5q11-3 23 5 12-8 23-5v36Q40 38 28 44 16 38 5 41Z"/><path fill="#dceafb" d="M28 10q12-8 23-5v36Q40 38 28 44Z"/><path fill="#fc7f62" d="M37 6q3-2 7-2v19l-3.5-3-3.5 3Z"/><path fill="none" stroke="#e09d53" stroke-width="3" stroke-linecap="round" d="M11 15q5-1 11 2M11 23q5-1 11 2M11 31q5-1 9 2"/></svg>'
const atlas='<svg viewBox="0 0 56 52" aria-hidden="true"><g transform="rotate(-12 25 30)"><rect x="5" y="5" width="34" height="41" rx="6" fill="#f48b48"/><rect x="5" y="3" width="34" height="39" rx="6" fill="#ffce5a"/></g><g transform="rotate(10 35 25)"><rect x="17" y="5" width="34" height="44" rx="6" fill="#138f79"/><rect x="17" y="4" width="34" height="41" rx="6" fill="#fffdf0" stroke="#49b696" stroke-width="3"/><path d="m25 35 9-21 9 21m-14-7h10" fill="none" stroke="#119782" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g></svg>'
export function decorate(){
  const art={books,atlas,cube:tile(1)}
  for(const e of document.querySelectorAll('[data-wb]'))e.innerHTML=art[e.dataset.wb]||icon(e.dataset.wb)
  for(const e of document.querySelectorAll('[data-dismiss]'))e.onclick=()=>e.closest('dialog').close()
}
function modal(title,html){
  text('wbPanelTitle',title)
  note('')
  el('wbBody').innerHTML=html
  if(!panel.open)panel.showModal()
  panel.scrollTop=0
}
function problem(e){return e?.name==='Error'?e.message:'这次没有完成。请检查本机存储空间并重试。'}
function speak(key){
  const unavailable=()=>text(panel.open?'wbNote':'wbStatus','未找到本机英语语音，可以先看图认词。')
  try{
    const synth=window.speechSynthesis
    const voices=synth.getVoices().filter(v=>v.localService&&/^en([-_]|$)/i.test(v.lang))
    if(!voices.length)return unavailable()
    synth.cancel()
    const u=new SpeechSynthesisUtterance(key)
    u.voice=voices.find(v=>/^en[-_]US$/i.test(v.lang))||voices[0]
    u.lang=u.voice.lang
    u.rate=.83
    u.onerror=e=>{if(!['canceled','interrupted'].includes(e.error))unavailable()}
    synth.speak(u)
  }catch{unavailable()}
}
function shuffled(items){
  const a=items.slice()
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
function download(raw){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}))
  a.download='Sprout-Progress-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
export async function home({cached,warning,materials,transfer}){
  const {store,bay}=await session(where=>{
    render()
    if(where==='words')quiz()
    if(where==='save')save()
  })
  const balance=()=>Math.max(0,store.snapshot().stars-bay.spent)
  const temporary=()=>store.snapshot().temporary||bay.temporary
  const status=()=>text('wbStatus',temporary()?'临时模式 · 离开前请导出进度':'进度自动保存在本机 · 换设备请打开「存档」')
  const warn=msg=>{el('wbWarning').hidden=!msg;text('wbWarning',msg)}
  warn(warning||(temporary()?'本机存储不可用，部分进度仅保留到本次关闭前。':''))
  function render(){
    const {answers,words,stats}=store.snapshot()
    const group=themes[byKey[words[0]].group]
    const n=words.filter(k=>answers[k].correct).length
    text('wbGroup','第 '+(group.index+1)+' 组')
    text('wbTitle',group.title)
    text('wbEnglish',group.english)
    text('wbStars',balance())
    text('wbProgress',n+' / 5')
    text('wbLearned','已收集 '+Object.values(stats).filter(s=>s.successes>0).length+' / 100')
    el('wbPips').innerHTML=words.map(k=>'<i class="'+(answers[k].correct?'done':'')+'"></i>').join('')
    el('wbStart').firstElementChild.textContent=n===5?'再练一次':n?'继续闯关':'开始闯关'
    el('wbCards').innerHTML=words.map(k=>{
      const w=byKey[k]
      return '<button data-say="'+k+'">'+(answers[k].correct?'<i>'+icon('check')+'</i>':'')+
        icon('sound')+'<span aria-hidden="true">'+w.art+'</span><b lang="en">'+k+'</b><small>'+w.zh+'</small></button>'
    }).join('')
    if(cached)text('wbShelf','回到每日任务')
    status()
  }
  function quiz(){
    const {date,words,answers}=store.snapshot()
    const fresh=words.filter(k=>!answers[k].correct)
    const list=shuffled(fresh.length?fresh:words)
    let i=0
    function next(){
      if(i===list.length){
        modal('今日闯关完成','<div class="wb-end">'+icon('star')+'<strong>5 个单词都找到了！</strong>'+
          '<p>你现在有 '+balance()+' 颗建造星。再练一次不重复发星。</p></div>'+
          '<div class="wb-actions"><button id="wbAgain">再练一次</button><button id="wbGo" class="wb-primary">去建造</button></div>')
        el('wbGo').onclick=play
        el('wbAgain').onclick=quiz
        return
      }
      const key=list[i],w=byKey[key]
      const choices=shuffled([key,...shuffled(words.filter(k=>k!==key)).slice(0,2)])
      modal('找一找 · '+(i+1)+' / '+list.length,
        '<p class="wb-help">哪个是这个单词？点一下图片。</p>'+
        '<button class="wb-listen" data-say="'+key+'"><b lang="en">'+key+'</b>'+icon('sound')+'</button>'+
        '<div class="wb-choices">'+choices.map(k=>'<button data-pick="'+k+'"><span aria-hidden="true">'+byKey[k].art+'</span>'+byKey[k].zh+'</button>').join('')+'</div>'+
        '<div id="wbResult" role="status"></div><button id="wbNext" class="wb-primary" hidden>继续 '+icon('arrow')+'</button>')
      el('wbNext').onclick=()=>{i++;next()}
      const buttons=[...panel.querySelectorAll('[data-pick]')]
      for(const b of buttons)b.onclick=async()=>{
        for(const btn of buttons)btn.disabled=true
        const right=b.dataset.pick===key
        try{
          const {earned}=await store.answer(key,right,date)
          render()
          if(!panel.open||!b.isConnected)return
          if(right){
            b.classList.add('wb-right')
            text('wbResult','答对啦！'+key+' 是'+w.zh+(earned?'，建造星 +1':'。'))
            el('wbNext').hidden=false
          }else{
            b.classList.add('wb-tried')
            text('wbResult','再找一找，'+key+' 是「'+w.zh+'」。')
            for(const btn of buttons)btn.disabled=btn.classList.contains('wb-tried')
          }
        }catch(e){note(problem(e))}
      }
      speak(key)
    }
    next()
  }
  async function play(){
    panel.close()
    document.body.dataset.quickGame='true'
    try{await store.refresh();await bay.play()}catch(e){warn(problem(e))}
  }
  function save(){
    if(cached)return transfer()
    modal('存档','<div class="wb-local">'+icon('save')+'<div><b>'+(temporary()?'临时模式':'本机自动保存')+
      '</b><p>单词进度、建造星和所有世界都在这台设备的当前浏览器里。</p></div></div>'+
      '<h3>换设备</h3><p>导出一个 JSON 文件，传给新设备，再打开同一网址，点「存档」导入。清理浏览器数据前也请先导出。</p>'+
      '<div class="wb-actions"><button id="wbExport" class="wb-primary">'+icon('export')+'导出进度</button><button id="wbImport">'+icon('import')+'导入进度</button></div>')
    el('wbExport').onclick=async()=>{
      try{download(await exportDevice());note('请在下载列表中保留 Sprout-Progress 文件。')}catch(e){note(problem(e))}
    }
    el('wbImport').onclick=()=>el('wbFile').click()
  }
  el('wbFile').onchange=async e=>{
    const file=e.target.files[0]
    e.target.value=''
    if(!file)return
    try{
      const data=await splitDevice(await readDevice(file))
      if(!panel.open)return
      if(data.familyRaw){
        panel.close()
        return materials(file)
      }
      modal('核对进度','<div class="wb-local">'+icon('save')+describe(data.info)+'</div>'+
        '<p>单词记录会合并。保留原有世界，有变化的世界另存，相同的不会重复导入。</p>'+
        '<div class="wb-actions"><button id="wbBack">返回</button><button id="wbRestore" class="wb-primary">确认导入</button></div>')
      el('wbBack').onclick=save
      el('wbRestore').onclick=async e=>{
        const btn=e.currentTarget
        btn.disabled=true
        try{
          await restoreQuick(await splitDevice(await readDevice(file)))
          render()
          save()
          note('已导入进度。关闭存档就能继续玩。')
        }catch(e){btn.disabled=false;note(problem(e))}
      }
    }catch(e){note(problem(e))}
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest?.('[data-say]')
    if(button)speak(button.dataset.say)
  })
  el('wbIndex').onclick=()=>{
    const {stats}=store.snapshot()
    modal('单词图鉴',themes.map(group=>'<h3>'+group.title+'</h3><div class="wb-mini">'+
      group.words.map(w=>'<button data-say="'+w.key+'"><span>'+w.art+'</span><b lang="en">'+w.key+'</b>'+w.zh+(stats[w.key].successes?' ✓':'')+'</button>').join('')+'</div>').join(''))
  }
  panel.onclose=()=>window.speechSynthesis?.cancel()
  el('wbSave').onclick=save
  el('wbStart').onclick=async()=>{
    try{await store.refresh();render();quiz()}catch(e){warn(problem(e))}
  }
  el('wbBuild').onclick=play
  window.speechSynthesis?.getVoices()
  const update=()=>{
    if(!document.hidden&&!el('welcome').hidden)store.refresh().then(render).catch(e=>warn(problem(e)))
  }
  document.addEventListener('visibilitychange',update)
  window.addEventListener('focus',update)
  render()
}
