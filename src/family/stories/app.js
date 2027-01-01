import {assigned,ids,record,score,firstMissing,games,library,dailyState} from './rules.mjs'
import {extend} from './store.mjs'
import {illustrations} from './pictures.js'
import {playground} from './play.js'
import {microphone} from './microphone.js'
import {dayNumber} from '../island/rules.mjs'
import {esc,glyph} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import {tales as raw} from 'device:course'
import style from './style.css'
import listen from 'offline:listen'
const version=listen?.version||'0.11'

const sections=['read','play','say']
const captions=['读绘本','玩一玩','开口说']
const marks=['book','game','talk']
const btn=(cmd,label,cls='')=>'<button data-story="'+cmd+'" class="'+cls+'">'+label+'</button>'
const check=icon('check')
const numbers=['一','二','三']
const label=(text)=>'<span class="storyEn" lang="en">'+esc(text)+'</span>'
function connect(options,home){
  const {root,page,q,store,show,warning,voice,screen,cat,alert,guard,act,modal,art,button,arrow,star}=options
  const all=library(raw,cat)
  const {scene,small,fox}=illustrations(art,cat)
  const mic=microphone(q,voice)
  const nav=root.querySelector('nav')
  const shelf=nav.querySelector('[data-act=home]')
  const recordButton=root.querySelector('.utilities [data-act=progress]')
  const bar=root.querySelector('.bar')
  bar.classList.add('taleHeader')
  const logo=bar.querySelector('.logo')
  logo.removeAttribute('data-act')
  logo.dataset.w='day:home'
  const tabs=sections.map((section,i)=>{
    const el=nav.querySelector('[data-act="'+['read','game','say'][i]+'"]')
    el.removeAttribute('data-act')
    el.dataset.w='day:tale:'+section
    return el
  })
  shelf.innerHTML=glyph('book')+'牛津树'
  nav.append(shelf)
  recordButton.insertAdjacentHTML('beforebegin',button('day:tale:gallery',art('books')+'故事集','storyShelf'))
  q('main').insertAdjacentHTML('afterbegin','<div class="oxBadge"><h2>牛津树 · 独立书架</h2>'+button('day:home','回今日任务'+arrow,'pale')+'</div>')
  const today=()=>all[assigned(store.profile.daily,cat)]
  const active=()=>screen().startsWith('story')&&!page.hidden
  let book=null,day=0,idx=0,speech=0
  const data=()=>record(store.profile,book.id,day)
  const stats=()=>score(store.profile,book.id,day)
  const submit=(type,index,right)=>store.tale({id:book.id,day,type,index,right})
  const money=key=>store.profile.tales?.wins[book.id+'/'+key]?check+' 已得星':star('+3')
  let painting=false
  const audio=listen?.connect(options,mic,()=>book,{
    index:()=>idx,
    valid:()=>active()&&day===dayNumber()&&!q('popup').open,
    draw(i,preview=false){
      painting=true
      try{read(i,preview)}finally{painting=false}
    },
    complete:i=>submit('read',i),
    // Keep the illustration, translation, in-page focus and playback controls
    // in place after hearing a page. Only the saved progress indicators change.
    lit(i){
      if(i!==idx)return
      const state=data()
      const dot=page.querySelectorAll('.tDot')[i]
      dot.classList.add('lit')
      dot.innerHTML=check
      page.querySelector('.pageTurn').innerHTML=check+' 已点亮'
      page.querySelector('.storyTabs [data-story=read] small').textContent=stats().read+'/6'
      if(i<5)page.querySelectorAll('.listenTile')[i].innerHTML=small(book.words[i],33)+label(book.words[i])+check
      if(i===5){
        const next=page.querySelector('.pageFoot .primary')
        next.dataset.story=state.read===63?'play':'page:'+firstMissing(state.read,6)
        next.innerHTML=(state.read===63?'去玩一玩':'找漏掉的画面')+arrow
      }
    }
  })
  const gamesUI=playground({options,audio,scene,small,fox,btn,submit,book:()=>book,data,money,display,stats,finish,guard})
  const lex=audio?.wordplay?.({options,small,fox,scene,book:()=>book,data,submit,money,display,back:()=>read(idx),
    readLine:key=>audio.play(key),stopGames:gamesUI.stop})
  const quest=audio?.quest?.({options,small,fox,scene,book:()=>book,day:()=>day,display,back:()=>read(idx),stopGames:gamesUI.stop})
  function stop(){
    quest?.suspend()
    lex?.stop()
    audio?.stop()
    mic.clear()
    gamesUI.stop()
    voice.stop()
  }
  function onShow(name){
    if(!painting)audio?.stop()
    lex?.onShow(name)
    quest?.onShow(name)
    mic.clear()
    if(name!=='story-play')gamesUI.stop()
    if(!name.startsWith('story')){
      for(const el of tabs){el.classList.remove('active');el.setAttribute('aria-pressed','false')}
    }else{
      for(const el of nav.querySelectorAll('button')){
        const on=el.dataset.w==='day:tale:'+name.slice(6)
        el.classList.toggle('active',on)
        el.setAttribute('aria-pressed',String(on))
      }
    }
  }
  function refresh(){
    recordButton.hidden=!page.hidden
    bar.querySelector('.storyShelf').hidden=page.hidden
  }
  function gallery(){
    const d=dayNumber()
    modal('芽芽湾 · 故事集','<p>选一本加读，今天的学习主题保持不变。回到「今日任务」可以继续当天的故事。</p><div class="storyGallery">'+
      all.map(b=>{
        const r=score(store.profile,b.id,d)
        const wins=games.filter(k=>store.profile.tales?.wins[b.id+'/'+k]).length
        return btn('open:'+b.group,'<span>'+scene(b,0,true,'thumb')+'</span><b>'+esc(b.zh)+'</b><small>'+(today()===b?'今日 · ':'')+cat.groups[b.group].title+'　'+(r.done===12?'已完成':'游戏 '+wins+'/3')+'</small>'+(quest?.shelf(b)||''))
      }).join('')+'</div>')
  }
  function display(section,html,top=true){
    const r=stats()
    const next=section==='end'?'':section
    const title=audio&&section!=='play'?audio.title(book):esc(book.title)
    const head='<div class="storyTop"><div><small>'+(book===today()?'今日故事':'加读故事')+' · '+cat.groups[book.group].title+'</small>'+
      '<h1>'+title+' <span>'+esc(book.zh)+'</span></h1></div><div class="storyTabs">'+
      [r.read,r.play,r.say].map((n,i)=>btn(sections[i],glyph(marks[i])+captions[i]+' <small>'+n+'/'+[6,3,3][i]+'</small>',next===sections[i]?'selected':'')).join('')+'</div></div>'
    show('story-'+section,warning()+'<section class="storyFrame'+(audio?' voiceEdition':'')+'">'+head+html+'</section>',top)
    document.title=book.title+' · 芽芽湾 '+version
  }
  function words(){
    return '<div class="taleWords">'+book.words.map((w,i)=>btn('sound:'+w,small(w,33)+label(w)+(data().read&1<<i?check:''),'listenTile')).join('')+'</div>'
  }
  const audioBtn=(w,review=false)=>btn('sound:'+w,art('speaker-high-volume')+(review?'复习 ':'听 ')+w,'tSpeak')
  const listenHint=w=>btn('sound:'+w,art('speaker-high-volume')+'听提示','tSpeak')
  function pageWord(p){
    const keys=p.en.toLowerCase().split(/[^a-z]+/)
    if(cat.by[p.key]&&keys.includes(p.key))return p.key
    return [...book.words,book.targets[0]].find(w=>cat.by[w]&&keys.includes(w))
  }
  function line(p){
    if(audio){
      const key=String(book.pages.indexOf(p)+1)
      const target=pageWord(p)
      const parts=p.en.split(/([a-zA-Z]+)/).map(t=>t.toLowerCase()===target?'<span class="targetWord">'+esc(t)+'</span>':esc(t)).join('')
      return audio.phrase(key,parts,'tLine',p.en)
    }
    const target=pageWord(p)
    const parts=p.en.split(/([a-zA-Z]+)/)
    return '<span class="tLine" lang="en">'+parts.map(s=>s.toLowerCase()===target?btn('sound:'+target,esc(s),'targetWord'):esc(s)).join('')+'</span>'
  }
  function read(i,preview=false){
    idx=i
    const p=book.pages[i],state=data(),lit=!!(state.read&1<<i),open=preview||lit
    const guessing=i===5&&!open
    const done=state.read===63
    const missing=firstMissing(state.read,6)
    const w=pageWord(p)||book.words[4]
    const next=i<5?'page:'+(i+1):done?'play':'page:'+missing
    const cta=i<5?'下一幅':done?'去玩一玩':'找漏掉的画面'
    const caption=open?(i===5?'结局揭晓！':idx===4?'再翻一页看结局':'发现啦！'):'点画面，找一找'
    const navDots=book.pages.map((_,n)=>btn('page:'+n,state.read&1<<n?check:String(n+1),'tDot'+(i===n?' now':'')+(state.read&1<<n?' lit':''))).join('')
    const puzzle=audio?audio.phrase('ask',esc(book.question),'endMystery',book.question):'<span class="endMystery" lang="en">'+esc(book.question)+'</span>'
    const inner=(audio?.toolbar?.(i)||'')+'<div class="storyPage"><div class="pageRibbon"><span>'+art('fox')+(i===0?esc(book.intro):'第 '+(i+1)+' 幅 · '+caption)+'</span><b>'+(i+1)+' / 6</b></div>'+
      '<div class="tSpread"><button id="pictureScene" data-story="peek" class="sceneTouch '+(open?'open':'closed')+'" aria-label="'+(open?(audio?'再听整句':'再听重点词'):'点画面揭晓故事')+'">'+
      scene(book,i,open)+(open?'':'<span class="tapMark" aria-hidden="true">?</span>')+'</button>'+
      '<div class="tPaper"><span class="pageTurn">'+(lit?check+' 已点亮':preview?'听完这一幅就点亮':'轻点插图揭晓')+'</span>'+
      (guessing?puzzle+'<span>'+esc(book.prompt)+' 先猜一猜。</span>':line(p)+
        '<details class="meaningHint"><summary>看看中文</summary><p>'+esc(p.meaning)+'</p></details>')+
      (audio?audio.deck(guessing?'ask':String(i+1),guessing?'ask':'page'):'')+
      (guessing?'':'<div class="tSoundRow">'+audioBtn(w,!pageWord(p))+btn('dubbing',glyph('talk')+(audio?'录音回听':'亲子配音'),'tDub')+'</div><div id="dubBox"></div>')+'</div></div>'+
      '<div class="pageFoot"><button class="pale" data-story="page:'+Math.max(0,i-1)+'" '+(i===0?'disabled':'')+'>上一幅</button><div class="tDots">'+navDots+'</div>'+
      btn(open?next:'peek',(open?cta:'点亮画面')+arrow,'primary')+'</div></div>'+words()
    display('read',inner,!painting)
  }
  async function navigate(n){
    await submit('page',n)
    read(n)
  }
  async function reveal(){
    const p=book.pages[idx],w=pageWord(p)||book.words[4]
    if(!(data().read&1<<idx)){
      await submit('read',idx)
      read(idx)
    }
    if(audio)audio.play(String(idx+1))
    else voice.play(w)
  }
  function say(index){
    speech=index
    const p=book.pages[[0,2,5][index]]
    const word=index===2?book.words[4]:p.key
    const hint=esc(index===2?book.answer:p.en)
    const help=esc(audio&&index===2?audio.answerHint():p.meaning)
    const step=['我来配音','少一个词','结局我来讲'][index]
    const prompt=index===0?'看图读一句，也可以先说彩色的词。':index===1?'看图填上藏起来的词，大声说一遍。':'小狐狸来提问，用一个词或一句话回答它。'
    const fill=esc(p.en).replace(new RegExp('\\b'+word+'\\b','i'),'<span class="missingWord">?</span>')
    const speaking=['1','3','answer'][index]
    const promptLine=index===1?fill:esc(book.question)
    const task=(index===0?line(p):audio?audio.phrase(index===1?'3':'ask',promptLine,'tLine',index===1?'听完整示范':book.question):
      '<p class="tLine" lang="en">'+promptLine+'</p>')+
      (index===2?'<p class="talkQuestion">'+esc(book.prompt)+(audio?btn('audio:ask',audio.speak+'听问题','listenAsk'):'')+'</p>':'')
    const model=index===0?'':audio?audio.phrase(speaking,hint,'storyEn modelLine',hint):'<p class="storyEn" lang="en">'+hint+'</p>'
    const guide=audio?['先听一句，再给画面配音。','猜猜少了哪个词，再听完整示范。','先听问题，试着回答。想不起来就听示范。'][index]:prompt
    const r=data()
    display('say','<div class="talkSteps">'+[0,1,2].map(n=>btn('talk:'+n,(r.say&1<<n?check:'第'+numbers[n]+'步')+' '+['配音','补词','对话'][n],index===n?'selected':'')).join('')+'</div>'+
      '<div class="talkPanel"><div class="talkPicture">'+scene(book,[0,2,5][index],true,'thumb')+
      '<div class="talkCloud">'+art('fox')+'<div><b>'+step+'</b><p>'+guide+'</p></div></div></div>'+
      '<div class="talkBody">'+task+'<details class="meaningHint"><summary>'+(index===0?'看中文':'给我一点提示')+'</summary>'+
      model+'<p>'+help+'</p></details>'+
      (audio?audio.deck(speaking,['say','fill','chat'][index]):index===0?audioBtn(word):index===1?listenHint(word):cat.by[book.targets[0]]?listenHint(book.targets[0]):'')+
      '<div id="dubBox">'+mic.panel()+'</div>'+
      btn('said',(r.say&1<<index?'再说一遍，继续':'我说好啦')+arrow,'primary')+
      '<p class="sayNote">自己确认就好。不会打分，也不用上传声音。</p></div></div>'+words())
  }
  function finish(){
    const s=stats()
    const first=s.section
    const cta=first==='end'?button('day:home','回今日任务'+arrow,'primary'):btn(first,'继续'+captions[sections.indexOf(first)]+arrow,'primary')
    display('end','<div class="tFinish"><div class="miniFinal">'+scene(book,5,true,'thumb')+'</div><div><small>'+esc(book.zh)+'</small><h2>'+(first==='end'?'你把故事讲完啦！':'讲得好！再去探险吧！')+'</h2>'+
      '<p>点亮 '+s.read+' / 6 幅　游戏 '+s.play+' / 3　开口 '+s.say+' / 3</p><p>口袋里有 '+star(store.wallet.balance)+' 颗建造星。</p>'+
      '<div class="buttons">'+cta+'<button data-act="world" class="gold">'+glyph('cube')+'去芽芽湾</button></div></div></div>'+words())
  }
  async function open(mode,chosen){
    voice.unlock()
    const same=active()&&day===dayNumber()&&mode!=='resume'&&!chosen
    if(q('popup').open)q('popup').close()
    if(page.hidden)await act('island')
    await store.refresh()
    if(!same)book=chosen||today()
    day=store.profile.daily.day
    const r=data()
    let section=mode==='resume'||mode==='open'?stats().section:mode
    if(section==='end')section='read'
    if(section==='read'){
      const page=mode==='resume'?firstMissing(r.read,6):r.page
      return read(page??0)
    }
    if(section==='quest'&&quest)return quest.menu()
    if(section==='play')return gamesUI.menu()
    say(firstMissing(r.say,3)??0)
  }
  async function run(mode){
    if(mode==='gallery')return gallery()
    return open(mode)
  }
  async function route(cmd,arg){
    if(cmd==='open')return open('open',all[Number(arg)])
    if(!active())return
    if(day!==dayNumber()){
      await home()
      return alert('新的一天，新的故事在今日任务里等你。')
    }
    if(cmd==='quest'&&quest)return quest.route(arg)
    if(lex?.handles(cmd))return lex.route(cmd,arg)
    if(cmd==='audio'&&audio)return audio.run(arg)
    audio?.stop()
    if(cmd==='sound'){if(audio&&!audio.soundAllowed())return;voice.unlock();mic.pause();return voice.play(arg)}
    if(cmd==='mic')return mic.toggle()
    if(cmd==='dubbing'){
      q('dubBox').innerHTML=mic.panel()
      page.querySelector('.tDub').hidden=true
      return
    }
    voice.unlock()
    if(sections.includes(cmd))return open(cmd)
    if(cmd==='page')return navigate(Number(arg))
    if(cmd==='peek')return reveal()
    if(cmd==='talk')return say(Number(arg))
    if(cmd==='said'){
      mic.clear()
      await submit('say',speech)
      const next=firstMissing(data().say,3)
      return next==null?finish():say(next)
    }
    return gamesUI.route(cmd,arg)
  }
  root.addEventListener('click',e=>{
    const cmd=e.target.closest?.('[data-story]')?.dataset.story
    if(cmd)guard(()=>route(...cmd.split(':')))
  })
  function ribbon(s){
    const b=today()
    return '<section class="tRibbon"><span class="ribbonFace">'+fox+'</span><span class="ribbonName"><small>今天的 5 个词，藏在同一个故事里</small><b>'+esc(b.zh)+'</b></span><div>'+
      [s.read,s.play,s.say].map((n,i)=>button('day:tale:'+sections[i],glyph(marks[i])+captions[i]+' <small>'+n+'/'+[6,3,3][i]+'</small>',s.section===sections[i]?'now':'')).join('')+'</div></section>'+(quest?.daily(b)||'')
  }
  function history(s){
    const r=store.profile.daily
    const log=(store.profile.tales?.log||[]).filter(x=>x.day<r.day)
    const old=r.recent.filter(row=>!log.some(x=>x.day===row.day))
    const prior=[...log,...old].sort((a,b)=>b.day-a.day).slice(0,14)
    return [{day:r.day,key:s.story.key,done:s.done,total:s.total,stars:s.stars},...prior.map(x=>({...x,stars:x.stars+(quest?.earned(x.day)||0)}))]
  }
  function reason({story:s}){
    const b=today(),r=record(store.profile,b.id)
    return '<h3>原创故事 · '+esc(b.zh)+'</h3><p>'+esc(b.title)+'　'+(store.profile.daily.topic!=null?'按今日单词主题选书。':store.profile.daily.review.length?'选择今天复习词最集中的主题。':'旧词都熟悉了，今天轮读一个故事。')+
      '重点词为 '+b.words.join('、')+'。点亮 '+s.read+' / 6 幅，游戏 '+s.play+' / 3，开口自评 '+s.say+' / 3，游戏中再试 '+r.miss+' 次。</p>'+
      '<p>每关每本首次完成得 3 星。'+(lex?'听音找词与捞泡泡共用一关。':'')+'看图和口语自评不加星。录音只在这一步回放。牛津树原书的记录在独立书架。</p>'+(quest?.report(b)||'')
  }
  return {stop,onShow,refresh,run,history,reason,ribbon,name:k=>esc(all[ids.indexOf(k)].title),title:()=>esc(today().zh),
    cover:()=>'<span class="tCover">'+scene(today(),0,true,'thumb')+'</span>'}
}
export default {connect,version,extend:(Store,cat)=>{
  const Base=extend(Store,cat,version)
  return listen?.extend?listen.extend(Base):Base
},dailyState:(p,cat)=>{
  const state=dailyState(p,cat)
  if(listen?.earned)state.stars+=listen.earned(p,p.daily.day)
  return state
},style:style+(listen?.style||'')}
