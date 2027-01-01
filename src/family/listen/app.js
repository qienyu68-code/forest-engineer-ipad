import style from './style.css'
import {meanings} from './answers.mjs'
import {esc,glyph} from '../../world/club/ui.js'

const path=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true" class="icon">'+d+'</svg>'
const speak=path('<path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 9q3 3 0 6m3-9q5 6 0 12"/>')
const repeat=path('<path d="M3 11V9Q3 5 7 5h13m-4-4 4 4-4 4M21 13v2q0 4-4 4H4m4 4-4-4 4-4"/>')
const stopIcon=path('<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>')
const wave='<span class="soundBars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>'
const rates=[1,.8]
const slowLabel=s=>s?'慢速 0.8×':'常速 1×'
const encoded=document.getElementById('story-speech')
const clips=JSON.parse(encoded.textContent)
encoded.remove()
const tagline='点英文听整句'
const button=(op,txt,cls='')=>'<button type="button" class="'+cls+'" data-story="audio:'+op+'">'+txt+'</button>'
const demo=(key,html,cls,label)=>'<button type="button" lang="en" class="hearText '+cls+'" data-line="'+key+'" data-story="audio:'+key+'" aria-label="'+esc(label)+'">'+html+'</button>'
export function shared(getSlow){
  function title(b){
    return demo('title',esc(b.title)+speak,'storyTitle','听书名 '+b.title)
  }
  function phrase(k,html,style,question){
    return demo(k,html,style,question)
  }
  function deck(k,kind='page',extra=''){
    const slow=getSlow()
    const chat=kind==='chat'
    const label=chat?'听回答':kind==='page'?'听整句':kind==='ask'?'听问题':'听示范'
    const note=chat?'先听问题，再试着回答':kind==='fill'?'想好后，听完整的句子':kind==='ask'?'听一听，猜猜看':tagline
    return '<div id="speakingControls" class="listenDeck" data-focus="'+k+'" data-note="'+note+'">'+
      '<div class="listenActions">'+button('once',speak+label,'listenOnce')+button('three',repeat+'听 3 遍','listenThree')+
      button('echo',glyph('talk')+'跟我读','listenEcho')+'</div>'+extra+
      '<div class="listenMeta"><span id="listenNote" role="status" aria-live="polite">'+note+'</span>'+
      '<button type="button" class="voiceRate" data-story="audio:speed" aria-label="切换常速与慢速" aria-pressed="'+slow+'">'+slowLabel(slow)+'</button></div>'+
      '<div class="listenTrack" aria-hidden="true"><i></i></div></div>'
  }
  return {title,phrase,deck}
}
export {clips,rates,slowLabel,button,speak,repeat,stopIcon,wave,path}
function connect(options,mic,current){
  const {root,page,q,alert,voice}=options
  let active=null,slow=false
  const tag=()=>q('speakingControls')?.dataset.focus
  const {title,phrase,deck}=shared(()=>slow)
  const text=(message,left=false)=>{
    const n=q('listenNote')
    if(n)n.innerHTML=(left?wave:'')+esc(message)
  }
  const track=()=>page.querySelector('.listenTrack i')
  function reset(){
    page.querySelectorAll('.hearText.sounding').forEach(el=>el.classList.remove('sounding'))
    const panel=q('speakingControls')
    if(!panel)return
    panel.removeAttribute('data-phase')
    const btn=panel.querySelector('[data-plain]')
    if(btn){btn.innerHTML=btn.dataset.plain;delete btn.dataset.plain;btn.classList.remove('listening')}
    const t=track()
    t.style.transition='none'
    t.style.width='0%'
    text(panel.dataset.note)
  }
  function dispose(){
    const s=active
    if(!s)return
    active=null
    clearTimeout(s.timer)
    cancelAnimationFrame(s.frame)
    s.audio.onplaying=s.audio.onended=s.audio.onerror=null
    s.audio.pause()
    s.audio.removeAttribute('src')
    s.audio.load()
    URL.revokeObjectURL(s.url)
    reset()
  }
  function stop(){dispose()}
  function soundAllowed(){
    if(!mic.busy())return true
    alert('先停止录音，再听示范吧。')
    return false
  }
  function setRate(el){
    slow=!slow
    el.textContent=slowLabel(slow)
    el.setAttribute('aria-pressed',String(slow))
    if(active)active.audio.defaultPlaybackRate=active.audio.playbackRate=rates[Number(slow)]
  }
  function trackTime(s){
    if(active!==s)return
    const t=track()
    if(!t)return
    const pos=s.audio.currentTime/(s.audio.duration||1)
    t.style.width=Math.min(100,pos*100)+'%'
    s.frame=requestAnimationFrame(()=>trackTime(s))
  }
  function play(key,mode='once'){
    if(!key||!soundAllowed())return
    const book=current()
    const id=book.id+'-'+key
    const data=clips[id]
    if(!data){alert('这句示范音没有加载，请重新打开书屋。');return}
    dispose()
    mic.pause()
    voice.stop()
    const panel=q('speakingControls')
    if(panel&&['answer','3'].includes(key)&&panel.dataset.focus===key){
      const hint=page.querySelector('.talkBody details')
      if(hint)hint.open=true
    }
    const blob=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'audio/mpeg'})
    const url=URL.createObjectURL(blob)
    const audio=new Audio()
    const s=active={key,mode,audio,url,round:0,total:mode==='three'?3:mode==='echo'?2:1}
    audio.preload='auto'
    audio.preservesPitch=true
    audio.defaultPlaybackRate=rates[Number(slow)]
    audio.playbackRate=audio.defaultPlaybackRate
    audio.src=url
    const action=mode==='once'&&key!==tag()?null:panel?.querySelector('[data-story="audio:'+mode+'"]')
    if(action){
      action.dataset.plain=action.innerHTML
      action.innerHTML=stopIcon+'停止'
      action.classList.add('listening')
    }
    const error=()=>{
      if(s!==active)return
      dispose()
      text('点按钮再听一次')
      alert('点「听」再试一次，并检查浏览器的声音权限。')
    }
    const next=()=>{
      if(active!==s)return
      if(s.round===s.total){
        dispose()
        if(mode==='echo')text('两轮听完啦，还能再练一次')
        else if(mode==='three')text('听完 3 遍啦')
        return
      }
      s.round++
      const t=track()
      if(t){t.style.transition='none';t.style.width='0%'}
      audio.currentTime=0
      audio.playbackRate=rates[Number(slow)]
      audio.play().catch(error)
    }
    audio.onerror=error
    audio.onplaying=()=>{
      if(active!==s)return
      if(panel)panel.dataset.phase='hear'
      page.querySelectorAll('[data-line="'+key+'"]').forEach(el=>el.classList.add('sounding'))
      const note=key==='title'?'听书名':key==='ask'?'听问题':key==='answer'?'听回答':'听示范'
      text(note+(s.total>1?' '+s.round+' / '+s.total:''),true)
      cancelAnimationFrame(s.frame)
      trackTime(s)
    }
    audio.onended=()=>{
      if(active!==s)return
      cancelAnimationFrame(s.frame)
      page.querySelectorAll('.hearText.sounding').forEach(el=>el.classList.remove('sounding'))
      const echo=mode==='echo'
      if(!echo&&s.round===s.total)return next()
      const gap=echo?Math.max(4000,Math.round(audio.duration*1800/audio.playbackRate+1100)):850
      if(panel){
        panel.dataset.phase=echo?'turn':'gap'
        text(echo?'轮到你啦，读一遍':'再听一次…')
        const t=track()
        t.style.width='100%'
        void t.offsetWidth
        t.style.transition='width '+gap+'ms linear'
        t.style.width='0%'
      }
      s.timer=setTimeout(next,gap)
    }
    next()
  }
  function run(op){
    if(op==='speed')return setRate(page.querySelector('.voiceRate'))
    if(['once','three','echo'].includes(op)){
      if(active?.mode===op&&active?.key===tag())return stop()
      return play(tag(),op)
    }
    play(op)
  }
  // A repeat or a delayed turn never survives a change of context.
  page.addEventListener('play',e=>{
    if(e.target.id==='myTake'){
      stop()
      voice.stop()
    }
  },true)
  root.addEventListener('click',e=>{
    if(e.target.closest?.('[data-act],[data-w]')){stop();mic.pause();if(mic.busy())mic.clear()}
  },true)
  window.addEventListener('pagehide',()=>{stop();mic.clear()})
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stop();mic.pause();if(mic.busy())mic.clear()}
  })
  return {phrase,title,deck,run,stop,play,speak,soundAllowed,answerHint:()=>meanings[current().id]}
}
export default {connect,version:'0.12',style}
