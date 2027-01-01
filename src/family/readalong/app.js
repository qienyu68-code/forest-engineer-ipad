import {clips,rates,slowLabel,button,speak,repeat,stopIcon,wave,path,shared} from '../listen/app.js'
import {meanings} from '../listen/answers.mjs'
import {glyph,esc} from '../../world/club/ui.js'
import {marks,tokenize,cursor,phraseBounds} from './words.js'
import {segment} from './segment.js'
import original from '../listen/style.css'
import words from './words.css'
import style from './style.css'

const playIcon=path('<path fill="currentColor" d="M7 4v16l13-8z"/>')
const pauseIcon=path('<path stroke-width="4" d="M8 5v14m8-14v14"/>')
const tick=path('<path stroke-width="3" d="m4 12 5 5L20 6"/>')
const iconLabel=(op,icon,label,css)=>button(op,icon+label,css)
const waitButton=()=>iconLabel('again',repeat,'再听这句','again')+iconLabel('ready',tick,'我读好了','ready')
function toolbar(i){
  return '<div class="storyFlow" id="storyFlow">'+
    '<div class="flowStart">'+iconLabel('book',playIcon,'整本朗读','startBook')+
    iconLabel('follow',glyph('talk'),'逐句跟读','startFollow')+'</div>'+
    '<span class="flowInfo">从头听故事，或从第 '+(i+1)+' 幅开始跟读</span></div>'
}
function connect(options,mic,current,reader,lookup=false){
  const {page,q,root,alert,voice}=options
  let slow=false,active=null
  // Keep the same media element for page changes on mobile Safari.
  const player=new Audio()
  const parts=shared(()=>slow)
  const deck=(key,kind)=>parts.deck(key,kind,'<div class="myTurn" hidden></div>')
  const controls=()=>q('speakingControls')
  const flow=()=>q('storyFlow')
  const note=(text,on=false)=>{
    const label=q('listenNote')
    if(label)label.innerHTML=(on?wave:'')+esc(text)
  }
  function soundAllowed(){
    if(!mic.busy())return true
    alert('先停止录音，再听示范吧。')
    return false
  }
  function deckState(s){
    const el=controls()
    if(!el)return
    const phase=s?.phase||'idle'
    el.dataset.phase=phase
    const turn=el.querySelector('.myTurn')
    turn.hidden=phase!=='turn'
    turn.innerHTML=turn.hidden?'':waitButton()
    el.querySelector('.listenActions').hidden=!turn.hidden
    for(const a of el.querySelectorAll('.listenActions button')){
      if(a.dataset.orig){a.innerHTML=a.dataset.orig;delete a.dataset.orig;a.classList.remove('listening')}
    }
    if(!s){note(el.dataset.note);return}
    const label=el.querySelector('[data-story="audio:'+s.mode+'"]')
    if(label&&!s.series&&s.key===el.dataset.focus){
      label.dataset.orig=label.innerHTML
      label.innerHTML=stopIcon+'停止'
      label.classList.add('listening')
    }
    if(phase==='turn'){
      note('轮到你啦，慢慢读')
      if(!s.series)turn.insertAdjacentHTML('beforeend',iconLabel('stop',stopIcon,'结束','endTurn'))
    }else if(phase==='paused')note('已暂停')
    else if(phase==='gap')note(s.mode==='three'?'再听一次…':'准备翻页…')
    else if(phase==='done')note(s.mode==='book'?'整本听完啦！':'跟读完成啦！')
    else if(phase==='saving')note('已听完这一幅')
    else{
      const name=s.key==='title'?'听书名':s.key==='ask'?'听问题':s.key==='answer'?'听回答':s.echo?'听一句，读一句':'听示范'
      note(name+(s.mode==='three'?' '+s.round+' / 3':''),true)
    }
  }
  function reflect(s){
    deckState(s)
    const bar=flow()
    if(!bar)return
    if(!s?.series||s.phase==='done'){
      bar.outerHTML=toolbar(reader.index())
      if(s?.phase==='done')flow().querySelector('.flowInfo').textContent=s.mode==='book'?'故事听完啦，可以再听一遍':'读完啦，想再练一次也可以'
      return
    }
    const paused=s.phase==='paused',waiting=s.phase==='turn'
    bar.className='storyFlow isRunning'
    bar.dataset.mode=s.mode
    bar.innerHTML='<span class="flowState">'+(s.echo?glyph('talk')+'逐句跟读':speak+'整本朗读')+
      '<small>'+(s.key==='title'?'书名':'第 '+s.key+' / 6 幅')+'</small></span>'+
      '<div class="flowActions">'+(waiting?'':iconLabel('pause',paused?playIcon:pauseIcon,paused?'继续':'暂停','toggleFlow'))+
      iconLabel('stop',stopIcon,'结束','endFlow')+'</div>'
  }
  function cleanAudio(s){
    clearTimeout(s.timer)
    cancelAnimationFrame(s.frame)
    s.highlight?.(-1)
    s.nodes?.forEach(n=>n.classList.remove('sounding','echoLine'))
    s.groups?.flat().forEach(w=>w.classList.remove('yourWords'))
    const el=s.audio
    if(el){
      el.onplaying=el.onended=el.onerror=el.ontimeupdate=el.onloadedmetadata=null
      el.pause()
      el.removeAttribute('src')
      el.load()
      if(s.url)URL.revokeObjectURL(s.url)
      s.url=null
      s.audio=null
    }
    if(s.meter)s.meter.style.width='0%'
  }
  function stop(){
    const s=active
    if(!s)return
    active=null
    cleanAudio(s)
    s.effects?.stop?.()
    reflect(null)
  }
  function valid(s){
    if(active!==s)return false
    if(current()!==s.book||document.hidden||!reader.valid()){stop();return false}
    return true
  }
  function fail(s,message){
    if(s!==active)return
    stop()
    alert(message||'请检查音量和浏览器的声音权限，再点一次试试。')
  }
  function speed(){
    slow=!slow
    const b=page.querySelector('.voiceRate')
    b.textContent=slowLabel(slow)
    b.setAttribute('aria-pressed',String(slow))
    if(active?.audio)active.audio.playbackRate=rates[Number(slow)]
  }
  function pause(){
    const s=active
    if(!s?.series)return
    if(s.phase==='paused'){
      if(s.beforePause==='gap')return advance(s)
      s.phase='hear'
      reflect(s)
      if(s.url)s.audio.play().catch(()=>{if(s.phase==='hear')fail(s)})
    }else if(s.phase==='hear'||s.phase==='gap'){
      s.beforePause=s.phase
      s.phase='paused'
      clearTimeout(s.timer)
      cancelAnimationFrame(s.frame)
      s.audio.pause()
      reflect(s)
    }
  }
  function finish(s){
    stop()
    s.effects?.done?.()
    if(s.series)reflect({...s,phase:'done'})
    else note(s.mode==='three'?'听完 3 遍啦':s.echo?'这句练好啦！':lookup?'点单词看图听音':'点英文听整句')
  }
  function advance(s){
    if(!valid(s))return
    if(s.mode==='three'&&s.round<3){
      s.round++
      return load(s)
    }
    if(s.echo&&s.part+1<s.bounds.length){
      s.part++
      return load(s)
    }
    if(!s.series||s.key==='6')return finish(s)
    s.key=s.key==='title'?'1':String(Number(s.key)+1)
    s.part=0
    load(s,true)
  }
  async function ended(s,el){
    if(!valid(s)||el!==s.audio||s.phase!=='hear')return
    s.phase='saving'
    cancelAnimationFrame(s.frame)
    el.onended=el.ontimeupdate=el.onplaying=null
    el.pause()
    s.highlight(-1)
    s.nodes.forEach(n=>n.classList.remove('sounding'))
    if(s.meter)s.meter.style.width='100%'
    const last=!s.echo||s.part===s.bounds.length-1
    if(s.series&&s.key!=='title'&&last&&!s.credited){
      try{
        await reader.complete(Number(s.key)-1)
        if(!valid(s)||el!==s.audio)return
        s.credited=true
        reader.lit(Number(s.key)-1)
      }catch(e){return fail(s,e.message||'保存没有完成，请先检查存档。')}
    }
    if(s.echo){
      s.phase='turn'
      s.nodes.forEach(n=>n.classList.add('echoLine'))
      const [a,b]=s.bounds[s.part]
      for(const group of s.groups)group.forEach((w,i)=>{
        const span=s.cue.spans[i]
        if(span&&a<=span[0]&&span[1]<=b)w.classList.add('yourWords')
      })
      reflect(s)
      return
    }
    if(s.mode==='three'?s.round<3:s.series&&s.key!=='6'){
      s.phase='gap'
      reflect(s)
      if(s.pauseAfterSave){
        s.pauseAfterSave=false
        pause()
      }else s.timer=setTimeout(()=>advance(s),s.mode==='three'?850:700)
    }else finish(s)
  }
  function bind(s){
    s.nodes=[...page.querySelectorAll('[data-line="'+s.key+'"]')]
    s.groups=s.nodes.map(node=>{
      const words=tokenize(node)
      const hole=node.querySelector('.missingWord')
      if(hole&&words.length+1===s.cue.spans.length){
        const i=words.findIndex(w=>hole.compareDocumentPosition(w)&Node.DOCUMENT_POSITION_FOLLOWING)
        words.splice(i<0?words.length:i,0,hole)
      }
      return words
    }).filter(g=>g.length===s.cue.spans.length)
    s.highlight=cursor(s.groups,s.cue)
    s.meter=page.querySelector('.listenTrack i')
  }
  async function load(s,turnPage=false){
    if(!valid(s))return
    cleanAudio(s)
    if(turnPage){
      s.credited=false
      reader.draw(s.key==='title'?0:Number(s.key)-1,s.key!=='title')
    }
    const id=s.book.id+'-'+s.key
    s.cue=marks[id]
    if(!s.cue||!clips[id])return fail(s,'没有找到这句的音频，请重新打开书屋。')
    s.bounds=phraseBounds(s.cue)
    const [a,b]=s.echo?s.bounds[s.part]:[0,s.cue.ms]
    const sliced=s.echo&&s.bounds.length>1
    s.phase='hear'
    const hint=page.querySelector('.talkBody details')
    if(hint&&['answer','3'].includes(s.key))hint.open=true
    bind(s)
    reflect(s)
    const el=s.audio=player
    try{
      const raw=Uint8Array.from(atob(clips[id]),c=>c.charCodeAt(0))
      const blob=sliced?await segment(id,raw,a,b):new Blob([raw],{type:'audio/mpeg'})
      if(!valid(s)||el!==s.audio)return
      s.url=URL.createObjectURL(blob)
    }catch{
      if(el===s.audio)fail(s,'这句话未能分段，请试试听整句。')
      return
    }
    el.preload='auto'
    el.preservesPitch=true
    el.defaultPlaybackRate=s.effects?.rate??rates[Number(slow)]
    el.playbackRate=el.defaultPlaybackRate
    el.src=s.url
    const update=()=>{
      if(s!==active||s.audio!==el||s.phase!=='hear')return
      const ms=a+el.currentTime*1000
      s.highlight(ms)
      if(s.meter)s.meter.style.width=Math.min(100,Math.max(0,(ms-a)*100/(b-a)))+'%'
    }
    const frame=()=>{
      if(s!==active||s.audio!==el||s.phase!=='hear')return
      update()
      if(s.phase==='hear')s.frame=requestAnimationFrame(frame)
    }
    el.onplaying=()=>{
      if(s!==active||s.audio!==el||s.phase!=='hear')return
      s.nodes.forEach(n=>n.classList.add('sounding'))
      cancelAnimationFrame(s.frame)
      frame()
    }
    el.ontimeupdate=update
    el.onended=()=>ended(s,el)
    el.onerror=()=>{if(el===s.audio)fail(s)}
    if(s.phase==='hear')el.play().catch(()=>{if(el===s.audio&&s.phase==='hear')fail(s)})
  }
  function play(key,mode='once',effects){
    if(!key||!soundAllowed())return
    stop()
    mic.pause()
    voice.stop()
    const series=mode==='follow'||mode==='book'
    const s=active={book:current(),mode,key,effects,echo:mode==='echo'||mode==='follow',series,part:0,round:1,credited:false}
    load(s,series)
  }
  function run(op){
    if(op==='speed')return speed()
    if(op==='pause')return pause()
    if(op==='stop'){
      const reset=lookup&&active?.series&&active.key!=='title'&&!active.credited
      stop()
      if(reset)reader.draw(reader.index())
      return
    }
    if(op==='again'||op==='ready'){
      if(active?.phase!=='turn')return
      return op==='again'?load(active):advance(active)
    }
    if(op==='book')return play('title','book')
    if(op==='follow')return play(String(reader.index()+1),'follow')
    if(['once','three','echo'].includes(op)){
      const key=controls()?.dataset.focus
      if(active?.mode===op&&active?.key===key)return stop()
      if(op==='echo'&&flow()&&(!lookup||key!=='ask'))return play(String(reader.index()+1),'follow')
      return play(key,op)
    }
    if(active?.phase==='turn'&&op===active.key)return load(active)
    play(op)
  }
  page.addEventListener('play',e=>{if(e.target.id==='myTake'){stop();voice.stop()}},true)
  root.addEventListener('click',e=>{
    if(e.target.closest?.('[data-act],[data-w]')){stop();mic.pause();if(mic.busy())mic.clear()}
  },true)
  window.addEventListener('pagehide',()=>{stop();mic.clear()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stop();mic.pause();if(mic.busy())mic.clear()}
  })
  // The card borrows audio focus. Preserve a child's turn and an explicitly paused book.
  function inspect(){
    if(active?.phase==='turn'||active?.phase==='paused')return
    if(active?.series){
      if(active.phase==='hear'||active.phase==='gap')pause()
      else if(active.phase==='saving')active.pauseAfterSave=true
      return
    }
    stop()
  }
  return {...parts,deck,toolbar,run,stop,play,speak,soundAllowed,inspect,answerHint:()=>meanings[current().id]}
}
export default {connect,version:'0.13',style:original+words+style}
