import {course} from 'device:course'
import previous from '../readalong/app.js'
import {clips,speak,path} from '../listen/app.js'
import {tokenize,cursor,marks} from '../readalong/words.js'
import {esc,glyph} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import {hunt} from './hunt.js'
import {gloss} from './meanings.mjs'
import style from './style.css'
import gameCSS from './hunt.css'

const glass=path('<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6M7 10h6m-3-3v6"/>')
const btn=(action,label,cls='',attrs='')=>'<button type="button" data-story="'+esc(action)+'" class="'+cls+'" '+attrs+'>'+label+'</button>'
const normalized=t=>t.toLowerCase().replaceAll('’',"'")
const split=line=>line.match(/[a-z]+(?:['’][a-z]+)*/ig)
const context=(b,key)=>({title:b.title,ask:b.question,answer:b.answer})[key]??b.pages[Number(key)-1]?.en
const {pictureKeys}=course.glossary
// Keep the current line and all of its punctuation available to the old player.
// The original text button becomes a line of sibling buttons, never nested ones.
function activate(line){
  const key=line.dataset.line
  const container=document.createElement('span')
  container.className=line.className+' lexLine'
  container.lang='en'
  container.dataset.line=key
  container.append(...line.childNodes)
  const hole=container.querySelector('.missingWord')
  for(const [i,node] of tokenize(container).entries()){
    const pos=i+Number(!!hole&&!!(hole.compareDocumentPosition(node)&Node.DOCUMENT_POSITION_FOLLOWING))
    const word=document.createElement('button')
    word.type='button'
    word.className='spokenWord'
    word.dataset.story='word:'+key+'-'+pos
    word.textContent=node.textContent
    word.setAttribute('aria-label','听单词 '+node.textContent)
    node.replaceWith(word)
  }
  if(key==='title'){
    container.querySelector('svg')?.remove()
    container.insertAdjacentHTML('beforeend',btn('audio:title',speak,'lexTitleSound','aria-label="听书名"'))
  }
  line.replaceWith(container)
}
function connect(options,mic,current,reader){
  const audio=previous.connect(options,mic,current,reader,true)
  const {art,arrow,cat,page,voice}=options
  function wordplay(deps){
    const {small,scene,stopGames}=deps
    const game=hunt(deps)
    let card=null,sound=null
    function shut(){
      const s=sound
      if(!s)return
      sound=null
      if(card)delete card.dialog.dataset.playing
      voice.stop()
      if(s.el){
        cancelAnimationFrame(s.frame)
        s.mark(-1)
        s.el.onended=s.el.onplaying=s.el.onerror=null
        s.el.pause()
        s.el.removeAttribute('src')
        s.el.load()
        URL.revokeObjectURL(s.url)
      }
    }
    function close(){
      if(!card)return
      shut()
      const {dialog}=card
      card=null
      dialog.close()
      dialog.remove()
    }
    function stop(){
      close()
      if(page.querySelector('.huntBoard'))game.suspend()
      else game.stop()
    }
    function play(mode){
      shut()
      const {key,word,dialog,book}=card
      const s=sound={}
      dialog.dataset.playing=mode
      const notice=dialog.querySelector('.lexNotice')
      notice.textContent=''
      function finish(error=false){
        if(s!==sound)return
        shut()
        if(error)notice.textContent='请检查音量和声音权限，再点一次喇叭。'
      }
      if(mode==='hear'){
        const source=cat.by[word]?word:['bath','drum','crab'].includes(word)?'words/'+word:'demo/'+word
        return voice.play(source,false,()=>finish(),()=>finish(true))
      }
      // This small independent player cannot advance a page, submit a reading
      // event or consume "我读好了" on a suspended read-along session.
      const id=book.id+'-'+key
      const el=s.el=new Audio()
      s.mark=cursor([tokenize(dialog.querySelector('.lexExample'))],marks[id])
      const bytes=Uint8Array.from(atob(clips[id]),c=>c.charCodeAt(0))
      s.url=URL.createObjectURL(new Blob([bytes],{type:'audio/mpeg'}))
      el.src=s.url
      el.defaultPlaybackRate=el.playbackRate=mode==='slow' ? .8 : 1
      el.preservesPitch=true
      const frame=()=>{
        if(sound!==s)return
        s.mark(el.currentTime*1000)
        s.frame=requestAnimationFrame(frame)
      }
      el.onplaying=()=>{cancelAnimationFrame(s.frame);frame()}
      el.onended=()=>finish()
      el.onerror=()=>finish(true)
      el.play().catch(()=>finish(true))
    }
    function topic(index){
      const b=current(),key=String(index+1)
      const n=split(context(b,key)).findIndex(t=>normalized(t)===b.words[index])
      open(key,n)
    }
    function open(key,index){
      if(!audio.soundAllowed())return
      const b=current(),line=context(b,key)
      const token=line&&split(line)[index]
      if(!token)return
      shut()
      audio.inspect()
      mic.pause()
      voice.unlock()
      const word=normalized(token),position=b.words.indexOf(word)
      const label=gloss(b.id,key,index,token,cat)
      const artKey=cat.by[word]?word:pictureKeys[word]
      const pageIndex=key==='title'?0:['answer','ask'].includes(key)?5:Number(key)-1
      const picture=artKey?small(artKey,122):scene(b,pageIndex,key!=='ask'&&key!=='title','thumb')
      const first=!card
      const dialog=card?.dialog||document.createElement('dialog')
      card={dialog,book:b,key,word}
      if(first){
        dialog.className='lexCard'
        dialog.setAttribute('aria-labelledby','lexName')
        dialog.addEventListener('cancel',e=>{e.preventDefault();close()})
        dialog.addEventListener('click',e=>{if(e.target===dialog)close()})
        page.append(dialog)
      }
      const source=cat.by[word]||['bath','drum','crab'].includes(word)?'单词原音':'示范音'
      dialog.innerHTML='<div class="lexSheet"><div class="lexTop">'+
        '<b>'+art('open-book')+(position<0?'故事里的词':'本书重点词 · '+(position+1)+' / 5')+'</b>'+
        btn('card:close',icon('close'),'lexClose','aria-label="关掉词卡，回到故事"')+'</div>'+
        '<div class="lexPair">'+btn('card:hear',picture,'lexPicture '+(artKey?'':'lexScene'),'aria-label="看图再听一遍"')+
        '<div><h2 lang="en" id="lexName" class="'+(word.length>7?'lexLong':'')+'">'+esc(word==='i'?'I':word==="teddy's"?token:word)+'</h2><strong>'+esc(label)+'</strong>'+
        btn('card:hear',speak+'再听单词','lexReplay','aria-label="再听单词，'+source+'" autofocus')+'</div></div>'+
        '<div class="lexContext"><div class="lexExample" lang="en">'+esc(line)+'</div><div class="lexListen">'+
        btn('card:line',speak+(key==='title'?'听书名':'听整句'),'lexSentence')+
        btn('card:slow','慢慢听 · 0.8×','lexSlow')+'</div></div><div class="lexNotice" role="status"></div>'+
        '<div class="lexTopic"><b>点图认一认</b><div class="lexStrip">'+b.words.map((w,i)=>
          btn('topic:'+i,small(w,42),'lexThumb','aria-label="听 '+esc(w)+'" aria-pressed="'+(i===position)+'"')).join('')+'</div></div>'+
        '<div class="lexActions">'+btn('card:close',glyph('book')+'回故事','pale')+
        btn('find',art('headphone')+'听音找词'+arrow,'primary')+'</div></div>'
      const tokens=tokenize(dialog.querySelector('.lexExample'))
      tokens[index].classList.add('lexChosen')
      // Looking up a neighbouring word in the fill task must not solve it.
      if(key==='3'&&page.querySelector('.missingWord')&&!page.querySelector('.talkBody details')?.open){
        const hidden=tokens.find(el=>normalized(el.textContent)===b.words[2])
        if(hidden&&hidden!==tokens[index])hidden.textContent='?'
      }
      if(first)dialog.showModal()
      else dialog.querySelector('.lexThumb[aria-pressed=true]')?.focus({preventScroll:true})
      play('hear')
    }
    function onShow(name){
      close()
      if(name!=='story-play'||!page.querySelector('.huntBoard'))game.stop()
      if(!['story-read','story-say','story-end'].includes(name))return
      for(const line of page.querySelectorAll('button.hearText[data-line]'))activate(line)
      page.querySelectorAll('.listenTile').forEach((tile,i)=>{tile.dataset.story='topic:'+i})
      const row=page.querySelector('.taleWords')
      row?.insertAdjacentHTML('beforeend',btn('find',art('headphone')+'听音找词'+arrow,'lexStart'))
      const action=page.querySelector('.tSpeak')
      if(action){
        const i=current().words.indexOf(action.dataset.story.slice(6))
        if(i>=0){
          action.dataset.story='topic:'+i
          action.innerHTML=glass+'看图认词'
        }
      }
    }
    function route(cmd,arg){
      if(cmd==='word'){
        const [key,i]=arg.split('-')
        return open(key,Number(i))
      }
      if(cmd==='topic')return topic(Number(arg))
      if(cmd==='card'){
        if(arg==='close')return close()
        if(card)return play(arg)
        return
      }
      if(!audio.soundAllowed())return
      close()
      audio.stop()
      mic.clear()
      voice.unlock()
      if(cmd==='find'){stopGames();return game.start()}
      return game.route(arg)
    }
    return {stop,onShow,route,handles:cmd=>['word','topic','card','find','hunt'].includes(cmd)}
  }
  const deck=(...args)=>audio.deck(...args).replaceAll('点英文听整句','点单词看图听音')
  const huntEntry=()=>btn('find',art('headphone')+'<b>听音找词</b><span>听单词，找英文。和捞泡泡共用进度和 3 颗星。</span>'+arrow,'lexBooth')
  return {...audio,wordplay,deck,huntEntry}
}
export default {connect,version:'0.14',style:previous.style+style+gameCSS}
