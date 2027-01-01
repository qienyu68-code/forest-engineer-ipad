import {esc,glyph} from '../../world/club/ui.js'
import {bits} from '../stories/rules.mjs'
import {drawHunt,resumeHunt} from './hunt-rules.mjs'

const sky=`<svg class="huntBay" viewBox="0 0 1020 250" preserveAspectRatio="none" aria-hidden="true">
  <path fill="#fff" opacity=".78" d="M-30 58Q-4 15 23 37C43 4 82 7 93 41Q127 28 143 58Z M748 45Q767 19 796 33Q827 1 857 36Q875 22 894 45Z"/>
  <path stroke="#41879a" stroke-linecap="round" stroke-width="3.5" fill="none" d="M137 84q12-5 20 5q4-12 16-14m-54-11q8-5 14 2q3-9 12-11M908 91q10-4 16 4q3-11 14-11"/>
  <path fill="#82cdb2" d="M0 119q36-38 86 7t59 20q58-28 106 22L0 192ZM1020 128q-72-57-129 8t-152 27l281 22Z"/>
  <path fill="#5eb898" d="M0 131q35-8 53 3q9-41 21-11q3 10 11 11q17-15 39 12q14-3 43 25H0ZM1020 138q-24-14-51 0q-19-57-33 2q-19-20-66 30h150Z"/>
  <path fill="#50c9d0" d="M0 159h1020v91H0z"/>
  <path fill="#76dfe0" d="M0 169Q149 198 318 172T618 177T1020 170V250H0Z"/>
  <path fill="none" stroke="#e0fffc" stroke-width="4" stroke-linecap="round" d="M8 195h60m41-10h45m-72 34h22m700-13h40m133-15h49m-147 23h30m44-7h12"/>
  <g transform="translate(891 177)">
    <path fill="#ff7252" d="M-44-1h85l-12 13h-54z"/>
    <path fill="#fff3c7" d="M-39-1h77l-3 4h-69z"/>
    <path fill="#fff" d="M-5-9h-32l32-49Z"/>
    <path fill="#ffcc45" d="M1-9v-68L36-9Z"/>
    <path fill="#e97655" d="M1-81v-13l-23 8Z"/>
    <path stroke="#fff" stroke-width="3" stroke-linecap="round" d="M-44 13h89"/>
  </g>
  <path fill="#ffdfa3" d="M0 232q119-29 265-10t295 3t268-4t192 10v19H0Z"/>
  <path fill="#fff0c0" d="M0 238q148-26 262-9t291 2t269-2t198 8v13H0Z"/>
</svg>`

function treasure(found){
  return '<svg viewBox="0 0 48 46" aria-hidden="true">'+
    (found?'<path fill="#ffbc30" d="m24 0 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z"/><path fill="#ffdf61" d="m24 0v24l-10 6 2-11-8-8 11-1Z"/>':'')+
    '<g fill="'+(found?'#e98a32':'#c1d9d5')+'" stroke="'+(found?'#9f5626':'#719997')+'" stroke-width="2.2" stroke-linejoin="round">'+
    (found?'':'<path d="M4 24v-5q0-8 8-8h24q8 0 8 8v5Z"/>')+
    '<path d="M4 23h40v14q0 4-4 4H8q-4 0-4-4Z"/><path stroke="'+(found?'#ffe582':'#edf9f6')+'" stroke-width="4" d="M11 '+(found?25:13)+'v'+(found?14:26)+'m26 0V'+(found?25:13)+'"/>'+
    '<path d="M4 23h40"/><rect x="19" y="20" width="10" height="11" rx="3" fill="'+(found?'#ffe278':'#eff6f2')+'"/></g></svg>'
}

const button=(op,label,cls,attrs='')=>'<button type="button" class="'+cls+'" data-story="hunt:'+op+'" '+attrs+'>'+label+'</button>'
const en=w=>'<span class="huntEn" lang="en">'+esc(w)+'</span>'

export function hunt({options,small,fox,book,data,submit,money,display,back,readLine}){
  const {voice,page,cat,mix,art,arrow,star}=options
  const sound=art('speaker-high-volume')
  let session=null,ticket=0
  const zh=w=>esc(cat.by[w].zh)
  function stop(){
    clearTimeout(session?.hintTimer)
    if(session)voice.stop()
    session=null
    ticket++
  }
  // Keep the open board usable after a tab switch. If playback was interrupted
  // before the first full word, wait for an explicit replay to enable choices.
  function suspend(){
    const s=session
    if(!s)return
    ticket++
    voice.stop()
    if(s.el?.querySelector('.huntHear'))resetHear(s)
  }
  function start(){
    stop()
    session={story:book(),mask:resumeHunt(data().catch),gain:0}
    draw()
  }
  function board(phase,body){
    const s=session,count=bits(s.mask)
    s.phase=phase
    const trail=Array.from({length:5},(_,i)=>treasure(i<count)).join('')
    display('play','<section class="huntBoard" aria-label="听音找词" data-phase="'+phase+'">'+
      '<div class="huntTop">'+button('back',glyph('book')+'回绘本','huntBack')+
      '<strong>听音找词</strong><span class="huntTrail">'+trail+'</span>'+
      '<b class="huntProgress">'+count+' / 5</b></div>'+body+'</section>')
    s.el=page.querySelector('.huntBoard')
  }
  function draw(){
    const s=session
    const round=drawHunt(s.story.words,s.mask,mix)
    if(!round)return finish()
    s.round=round
    round.misses=new Set()
    const cards=round.choices.map((w,i)=>button('pick-'+w,'<span class="huntLetter">'+
      'ABC'[i]+'</span>'+en(w),'huntChoice','disabled')).join('')
    board('hearing','<div class="huntScene">'+sky+'<div class="huntFox">'+fox+'</div>'+
      '<div class="huntBubble"><div class="huntMessage" role="status">听一听，我说的是哪个词？</div>'+
      '<div class="huntTools">'+button('hear',sound+'<span>仔细听…</span>','huntHear primary')+
      button('hint','看图提示','huntHint','aria-expanded="false"')+'</div></div></div>'+
      '<div class="huntOptions">'+cards+'</div>'+
      '<div class="huntCaption" role="status">找齐 5 个词，和「听音捞泡泡」共用奖励 '+money('catch')+'</div>')
    hear()
  }
  function resetHear(s){
    clearTimeout(s.hintTimer)
    s.el.querySelector('.huntHear span').textContent='再听一次'
    s.el.querySelector('.huntHear').classList.remove('huntPlaying')
  }
  function hear(){
    const s=session,{el,round}=s
    const id=++ticket
    clearTimeout(s.hintTimer)
    const label=el.querySelector('.huntHear span')
    label.textContent='仔细听…'
    el.querySelector('.huntHear').classList.add('huntPlaying')
    // A failed decode or a backgrounded audio context may not deliver onended.
    // Keep retries available without treating the missed clip as a full listen.
    s.hintTimer=setTimeout(()=>{
      if(ticket!==id||!el.isConnected)return
      resetHear(s)
      const caption=el.querySelector('.huntCaption')
      if(caption)caption.textContent='没听到？打开音量，点喇叭再试试。'
    },6000)
    voice.play(round.word,false,()=>{
      if(ticket!==id||s!==session||s.round!==round||!el.isConnected)return
      resetHear(s)
      if(s.phase!=='hearing')return
      s.phase=el.dataset.phase='choose'
      for(const b of el.querySelectorAll('.huntChoice'))b.disabled=false
    })
  }
  function hint(s){
    if(!['hearing','choose'].includes(s.phase))return
    const btn=s.el.querySelector('.huntHint')
    const open=btn.getAttribute('aria-expanded')==='true'
    btn.setAttribute('aria-expanded',String(!open))
    btn.textContent=open?'看图提示':'藏起图片'
    const w=s.round.word
    s.el.querySelector('.huntMessage').innerHTML=open?'听一听，我说的是哪个词？':
      '<span class="huntPicture">'+small(w,60)+zh(w)+'</span>'
  }
  async function pick(s,w){
    const r=s.round
    if(s.phase!=='choose'||s.saving||!r.choices.includes(w)||r.misses.has(w))return
    const right=w===r.word
    s.saving=true
    let gain
    try{gain=await submit('catch',r.index,right)}finally{s.saving=false}
    if(s!==session||s.round!==r||!s.el.isConnected)return
    if(!right){
      r.misses.add(w)
      const b=s.el.querySelector('[data-story="hunt:pick-'+w+'"]')
      b.disabled=true
      b.classList.add('huntMiss')
      s.el.querySelector('.huntCaption').textContent='没关系，再试一次。听听开头的声音！'
      hear()
      return
    }
    ticket++
    clearTimeout(s.hintTimer)
    voice.stop()
    s.mask|=1<<r.index
    s.gain+=gain
    const line=s.story.pages[r.index]
    const sentence=esc(line.en).replace(new RegExp('\\b'+w+'\\b','ig'),'<strong>$&</strong>')
    board('reveal','<div class="huntAnswer"><div class="huntAnswerTop">'+
      '<span class="huntPicture">'+small(w,126)+'</span><div><b>找到宝藏啦！</b><div class="huntWord">'+en(w)+zh(w)+'</div>'+
      button('hear',sound+'<span>再听一次</span>','huntHear primary')+'</div></div>'+
      button('line','<span class="huntLineHelp">'+sound+'听原句</span><span lang="en" data-line="'+(r.index+1)+'">'+sentence+'</span>','huntLine')+
      '<p>'+esc(line.meaning)+'</p>'+button('next',(s.mask===31?'看成果':'下一个词')+arrow,'huntNext gold')+'</div>')
  }
  function finish(){
    const s=session
    board('done','<div class="huntPrize">'+art('trophy')+'<h2>5 个宝藏找齐啦！</h2>'+
      '<p>'+(s.gain?'获得 '+star('+'+s.gain)+' 颗建造星':'又练了一遍！这组建造星已经领过啦。')+'</p>'+
      '<div class="huntCollection">'+s.story.words.map(w=>button('word-'+w,small(w,73)+en(w)+
        '<span class="huntMeaning">'+sound+zh(w)+'</span>','huntGem')).join('')+'</div>'+
      button('again','再玩一次'+arrow,'primary')+'</div>')
  }
  async function route(arg){
    const s=session
    if(!s?.el?.isConnected||s.story!==book())return
    if(arg==='back'){stop();return back()}
    if(arg==='again'&&s.phase==='done')return start()
    if(arg==='next'&&s.phase==='reveal')return draw()
    if(arg==='hear'&&s.phase!=='done')return hear()
    if(arg==='hint')return hint(s)
    if(arg==='line'&&s.phase==='reveal'){
      ticket++
      voice.stop()
      resetHear(s)
      return readLine(String(s.round.index+1))
    }
    if(arg.startsWith('pick-'))return pick(s,arg.slice(5))
    if(arg.startsWith('word-')&&s.phase==='done'&&s.story.words.includes(arg.slice(5)))return voice.play(arg.slice(5))
  }
  return {start,stop,route,suspend}
}
