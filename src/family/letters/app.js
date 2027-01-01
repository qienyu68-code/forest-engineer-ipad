import style from './style.css'
import {extend} from './store.mjs'
import {alphabet,letters,cards,groups,units,lessons,status,parts,tasks,reward} from './rules.mjs'
import {dayNumber,dateTag} from '../island/rules.mjs'
import {icon} from '../../world/src/icons.js'
import {esc} from '../../world/club/ui.js'
import drawings from './pictures.js'
import {traceSheet} from './trace.js'

const node=document.getElementById('letter-data')
const media=JSON.parse(node.textContent)
node.remove()
const names={name:'字母乐园',sound:'字母发音',blend:'拼读工坊'}
const sound=key=>'sounds/'+key,letter=key=>'names/'+key
const word=key=>media.voices['words/'+key]?'words/'+key:key
const ipa=key=>media.lock.voices[sound(key)].ipa
function install(data){
  Object.assign(data.voices,media.voices)
  Object.assign(data.sourceVoices,media.sourceVoices)
  Object.assign(data.art,media['icons.json'],drawings)
  const face=new FontFace('SproutABC','url(data:font/woff2;base64,'+media['andika.woff2']+')',{weight:'700'})
  document.fonts.add(face)
  face.load().catch(()=>{})
}
const abc=k=>'<span class="alpha" lang="en">'+k+'</span>'
const mark=c=>c.word.slice(0,c.pos)+'<em>'+c.focus+'</em>'+c.word.slice(c.pos+c.focus.length)
const pair=k=>k.toUpperCase()+k
const label=c=>c.kind==='blend'?c.word:c.kind==='name'?pair(c.base):c.focus
const spell=c=>c.kind==='blend'?c.word:c.kind==='name'?pair(c.base):c.focus+' '+ipa(c.sound)
const confused={b:'dpq',d:'bpq',p:'qbd',q:'pbd',m:'nw',n:'mh',i:'lj',l:'it',u:'vn',v:'uw',w:'vm',f:'te',e:'fc',g:'qj',z:'sx'}
function connect({q,page,show,warning,host,store,alert,modal,voice,home,art,button,star,mix,arrow,version='0.9'}){
  const state=()=>store.letters,stats=k=>status(state(),k)
  const btn=(cmd,body,cls='')=>button('abc:'+cmd,body,cls)
  const speak=art('speaker-high-volume')
  const select=s=>page.querySelector(s)
  const active=()=>!page.hidden&&!host.hidden&&!!q('abcPage')
  const tiles=(word,cls='')=>'<span class="blockLetters '+cls+'" aria-hidden="true">'+[...word].map(k=>'<i>'+k+'</i>').join('')+'</span>'
  const links=()=>{
    const a=stats('name'),b=stats('sound'),c=stats('blend')
    const link=(k,visual,title,description,n,t)=>btn('map:'+k,visual+'<span class="trackInfo"><b>'+title+'</b><small>'+description+'</small></span><span class="trackTally">'+n+' / '+t+'</span>'+arrow,'trackLink '+k)
    return '<div class="learnTracks">'+link('name',tiles('ABC'),'字母乐园',a.due.length?'今天复习 '+a.due.length+' 个字母':'听名字 · 认大小写 · 描一描',a.known,26)+
      link('sound',tiles('cat','smallTiles'),'自然拼读',b.due.length+c.due.length?'有 '+(b.due.length+c.due.length)+' 项等你复习':'听字母音 · 试拼单词',b.known+c.known,56)+'</div>'
  }
  const rewards='<p>每个新字母过关得 3 星，学会在例词中辨认一个字母音得 3 星。每个新拼读词过关得 4 星。按时或稍后复习，每项再得 1 星。随时预习和描写都不消耗星。</p>'
  function credits(){
    return '<details><summary>字母与拼读 · 真人录音和字体</summary><p>字母名和新增的整词音频来自 KDE GCompris en_US，原始 Ogg。单独的拼读音来自 Ramble Hollow Phonics Sounds，美式英语，CC0 1.0。播放使用 FFmpeg 解码的本机 PCM 副本。点击条目可另存原始录音。</p><p class="wrapText">github.com/mdostal/ramble-hollow-phonics-sounds/tree/'+media.lock.ramble+'</p>'+
      [...new Set(Object.values(media.lock.voices).map(v=>v.credit))].map(t=>'<h4>'+esc(t)+'</h4>'+Object.entries(media.lock.voices).filter(([,r])=>r.credit===t).map(([k,v])=>button('source:'+k,esc(v.path),'credit')).join('')).join('')+
      '<p>字母字体 Andika · SIL Open Font License 1.1</p><pre class="wrapText">'+esc(media['OFL.txt'])+'</pre><pre class="wrapText">'+esc(media['CC0.txt'])+'</pre></details>'
  }
  let kind='name',batch=[],cursor=0,session=null,turn=null,chain=0,reading=false
  function cancel(){
    chain++;reading=false
    if(q('listenAZ'))q('listenAZ').textContent='顺序听 A–Z'
    page.querySelectorAll('.sounding').forEach(b=>b.classList.remove('sounding'))
  }
  function play(sequence,onStep=null,done=null){
    const serial=++chain
    let i=0
    function advance(){
      if(serial!==chain||!active())return
      if(i===sequence.length){onStep?.(-1);done?.();return}
      onStep?.(i)
      voice.play(sequence[i++],false,advance)
    }
    advance()
  }
  function display(body,cls=''){
    show('letters',warning()+'<div id="abcPage" class="'+cls+'">'+body+'</div>')
    document.title=names[kind]+' · 芽芽湾 '+version
  }
  const progress=(text,n,max,back='map:'+kind)=>'<div class="wPlayHead">'+btn(back,icon('close'),'smallIcon')+'<strong>'+text+'</strong><div class="wBar"><span style="width:'+Math.round(n/max*100)+'%"></span></div><b>'+n+' / '+max+'</b></div>'


  function map(k){
    kind=k
    const s=stats(k),a=kind==='name',b=kind==='blend',list=lessons[k],next=s.next
    const defaultAction=s.due.length?'review':next!==null?'set:'+next:'set:0'
    const intro=a?'听字母名，找出大写和小写。':b?'先逐个听音，再把声音连成一个词。':'听字母在单词里的声音，留意嘴巴怎么动。'
    const title=a?'认识 26 个字母':b?'把声音拼起来':'字母在词里怎么读？'
    const pick=next!==null?list[next].map(id=>label(cards[id])).join(' · '):''
    const hero='<section class="abcHero '+k+'"><div><small>'+intro+'</small><h2>'+title+'</h2><div class="abcTotals">过关 <b>'+s.known+' / '+s.total+'</b>　熟记 '+s.strong+'　待复习 '+s.due.length+'</div>'+
      '<div class="abcBar"><i style="width:'+s.known/s.total*100+'%"></i></div></div><div class="abcHeroAction">'+
      btn(defaultAction,(s.due.length?'复习 '+Math.min(3,s.due.length)+' 项':next===null?'再练一组':'学这一组')+arrow,'primary')+
      '<span>'+(s.due.length?'每项 +1 ★':next===null?'自由练习，不重复发星':pick)+'</span></div></section>'
    const tabs='<div class="trackTabs">'+btn('exit',icon('undo')+'单词岛','abcBack')+'<div>'+Object.entries(names).map(([mode,name])=>btn('map:'+mode,name,mode===kind?'here':'')).join('')+'</div>'+btn('guide','怎么玩','abcHelp')+'</div>'
    const board=b?'':'<section class="abcPanel"><div class="abcHead"><h3>'+(a?'点一个字母，听听看':'听音小卡')+'</h3>'+(a?'<button id="listenAZ" data-w="abc:az">顺序听 A–Z</button>':'<small>亮色是已过关的音</small>')+'</div>'+
      '<div class="letterGrid">'+alphabet.map(key=>{
        const id=k+'-'+key,c=cards[id],r=state().records[id]
        return btn('single:'+key,abc(a?pair(key):c.focus)+(a?'':art(c.pic))+(r?.level?'<i>'+(r.due<=dayNumber()?'↻':r.level>=3?'★':'✓')+'</i>':''),'letterCell '+(r?.level?'learned ':'')+('aeiou'.includes(key)?'vowel':''))
      }).join('')+'</div></section>'
    const sets='<section class="abcPanel"><div class="abcHead"><h3>'+(b?'从三个音到字母组合':'每次学一小组')+'</h3>'+
      (s.mistakes.length?btn('mistakes','再练易错项 · '+s.mistakes.length):'<small>随时可以换组</small>')+'</div><div class="lessonRows">'+
      list.map((ids,i)=>{
        const count=ids.filter(id=>state().records[id]?.level).length
        const title=b?units[i][0]:ids.map(id=>label(cards[id])).join('　')
        return btn('set:'+i,'<i>'+String(i+1).padStart(2,'0')+'</i><span><b class="'+(b?'':'alpha')+'">'+title+'</b><small>'+ids.map(id=>cards[id].word).join(' · ')+'</small></span><small>'+count+' / '+ids.length+'</small>'+arrow,(next===i?'suggested ':'')+(count===ids.length?'finished':''))
      }).join('')+'</div></section>'
    display(tabs+hero+board+sets+'<p class="abcFoot">第一次过关后，再完成两轮到期复习就记为「熟记」。'+(a?' 橙色是 a、e、i、o、u 五个元音字母。':'')+'</p>','mapPage')
  }
  function guide(){
    modal('一起学字母和拼读','<h3>先学名字，再听声音</h3><p>每次挑两三个字母，先听名字、找大小写、用手指描一描。熟悉 S、A、T 后，可以到「字母发音」听这三个音，再去「拼读工坊」拼 sat。不用等 26 个全部学完。</p>'+
      '<p>字母可能有几种读法，这里先学例词里的读法。c 和 k 都能发 /k/。qu 常一起发 /kw/，fox 末尾的 x 发 /ks/。音标只给大人参考，孩子可以直接点喇叭。</p>'+
      '<h3>分几天记得更牢</h3><p>过关后，按第 1、3、7、14、30 天再练，以后每 30 天一次。晚复习会顺延。每次推荐最多 3 项。熟记代表已过关并完成至少两轮复习，不评判孩子的口音或书写。</p>'+rewards+
      '<p>字母和拼读不占每日 5 个新词。描写只在当前画布上练，不保存笔迹。家长可在单词岛下方查看发音来源。</p>')
  }
  function listenAZ(){
    if(reading){voice.stop();cancel();return}
    reading=true
    q('listenAZ').textContent='停止播放'
    play(alphabet.map(letter),i=>{
      select('.letterCell.sounding')?.classList.remove('sounding')
      if(i>=0){
        const item=page.querySelectorAll('.letterCell')[i]
        item.classList.add('sounding')
        item.scrollIntoView({block:'nearest'})
      }
    },cancel)
  }
  const color=(s,i)=>s?' silent':i%2?' coral':''
  function set(index,key){
    batch=key?[kind+'-'+key]:lessons[kind][index]
    cursor=0;card()
  }
  function card(){
    const c=cards[batch[cursor]],r=state().records[c.id],a=kind==='name',b=kind==='blend'
    const thumb='<div class="cardArt">'+art(c.pic)+'</div>'
    const soundText=c.base==='q'?'听 qu 的音':c.base==='x'?'听尾音':'听字母音'
    const letterFace='<div class="letterFace"><div class="bigGlyph">'+abc(pair(c.base))+'</div><div class="hearBtns">'+btn('name',speak+'听字母名',a?'selected':'')+
      btn('sound',speak+soundText,a?'':'selected')+'</div>'+btn('trace',art('pencil')+'描一描','traceButton')+'</div>'
    const right=b?'':'<div class="exampleFace">'+thumb+'<b class="exampleWord">'+abc(mark(c))+'</b><span>'+c.meaning+'</span>'+btn('word',speak+'听例词','hear')+'</div>'
    const hint=c.base==='x'?'注意词尾':c.base==='q'?'听 qu':c.focus+' 在这个词里读'
    const letterPanel=b?'':'<div class="letterPanel">'+letterFace+right+'</div><p class="mouthTip"><b>'+hint+' '+ipa(c.sound)+'</b>　'+c.hint+'</p>'
    const blendPanel=!b?'':'<div class="combine">'+thumb+'<h2>'+c.meaning+'</h2><div class="soundBlocks">'+
      c.segments.map((p,i)=>btn('segment:'+i,abc(p)+'<small>'+(c.phones[i]?ipa(c.phones[i]):'不发音')+'</small>','soundPiece'+color(!c.phones[i],i))).join('')+'</div>'+
      '<div class="hearBtns">'+btn('slow',speak+'逐个听音','selected')+btn('word',speak+'听整词')+'</div><p class="mouthTip"><b>'+c.title+'</b>　'+c.hint+'</p></div>'
    display(progress(b?'拼一拼':a?'认识字母':'听字母音',cursor+1,batch.length)+'<div class="wSection lessonCard">'+letterPanel+blendPanel+
      '<div class="abcButtons">'+(cursor?btn('prev','上一个','pale'):'')+btn('next',(cursor+1===batch.length?'开始闯关':'下一个')+arrow,'primary')+'</div></div>'+
      '<p class="abcFoot">'+(r?.level?'已过关 '+r.level+' 次　下次复习 '+dateTag(r.due):'每项过关 +'+reward(c,0)+' ★')+(r?.miss?'　再试过 '+r.miss+' 次':'')+'</p>')
    if(b)slow(c)
    else play([a?letter(c.base):sound(c.sound)])
  }
  function slow(c){
    const blocks=page.querySelectorAll('.soundPiece'),indices=c.phones.flatMap((x,i)=>x?[i]:[])
    play([...c.phones.filter(Boolean).map(sound),word(c.word)],i=>{
      blocks.forEach((el,n)=>el.classList.toggle('sounding',i===indices.length||indices[i]===n))
    })
  }
  function launch(ids){
    const scheduled=ids.filter(id=>!state().records[id]||state().records[id].due<=dayNumber())
    const list=scheduled.length?scheduled:ids
    const available=tasks(state(),list)
    const queue=[]
    for(const bit of parts[kind]){
      const row=mix(available.filter(x=>x.part===bit))
      if(row.length>1&&row[0].id===queue.at(-1)?.id)row.reverse()
      queue.push(...row)
    }
    session={queue,list,total:queue.length,passed:0,stars:0,practice:!scheduled.length}
    question()
  }
  function examples(c){
    if(kind==='blend')return mix(lessons.blend[c.index])
    const keys=[...mix(confused[c.base]||''),...mix(alphabet)]
    const target=new Set([c.sound]),ids=[c.id]
    for(const k of keys){
      if(k===c.base)continue
      const phone=letters[k][0]
      if(kind==='sound'&&target.has(phone))continue
      target.add(phone)
      const id=kind+'-'+k
      if(!ids.includes(id))ids.push(id)
      if(ids.length===3)break
    }
    return mix(ids)
  }
  function question(){
    if(!session.queue.length)return finish()
    const t=turn={...session.queue.shift(),answered:false,heard:false,placed:[]},c=cards[t.id]
    const a=kind==='name',b=kind==='blend',match=a&&t.part===2,build=b&&t.part===2
    const prompt=a?(match?'帮大写字母找到小写伙伴':t.part===1?'听名字，找大写字母':'听名字，找小写字母'):
      b?(build?'听完整的词，按顺序拼好它':'把听到的音连起来，选出这个词'):
      t.part===1?'听发音，找对应的字母':c.base==='x'?'听例词，找最后的字母':'听例词，找开头的字母或组合'
    t.clips=match?[]:a?[letter(c.base)]:b&&t.part===1?c.phones.filter(Boolean).map(sound):
      !b&&t.part===1?[sound(c.sound)]:[word(c.word)]
    let cue=match?'<div class="capitalCue">'+abc(c.base.toUpperCase())+'</div>':btn('listen',speak+'<span id="abcListen">听一听</span>','speakBig')
    if(!a&&!b&&t.part===2)cue='<div class="cluePicture">'+art(c.pic)+'</div>'+cue
    let choices=''
    if(build){
      let order=mix(c.segments.map((_,i)=>i))
      if(order.every((n,i)=>n===i))order.reverse()
      choices='<div class="joinGaps">'+c.segments.map(()=>'<i class="alpha">·</i>').join('')+'</div><div class="joinParts">'+
        order.map(i=>btn('put:'+i,abc(c.segments[i]),'quizPick')).join('')+'</div>'
    }else{
      choices='<div class="abcChoices">'+examples(c).map(id=>{
        const v=cards[id]
        const inner=b?art(v.pic)+'<small>'+v.meaning+'</small>':abc(a?(t.part===1?v.base.toUpperCase():v.base):v.focus)
        return btn('answer:'+id,inner,'quizPick'+(b?' imagePick':''))
      }).join('')+'</div>'
    }
    display(progress(session.practice?'温习 · 不计星':names[kind],session.passed,session.total)+'<div class="wSection abcQuiz"><h2>'+prompt+'</h2><div class="quizSound">'+cue+'</div>'+choices+'<div id="abcFeedback" aria-live="polite"></div></div>')
    if(match)t.heard=true
    else{
      page.querySelectorAll('.quizPick').forEach(b=>b.disabled=true)
      listen()
    }
  }
  function listen(){
    const t=turn
    if(t.answered)return
    const label=q('abcListen')
    label.textContent='仔细听…'
    play(t.clips,null,()=>{
      if(t!==turn||t.answered)return
      t.heard=true;label.textContent='再听一次'
      page.querySelectorAll('.quizPick:not(.used)').forEach(b=>b.disabled=false)
    })
  }
  async function answerPick(value,isPiece){
    const t=turn
    if(!t||!t.heard||t.answered||!q('abcFeedback'))return
    const c=cards[t.id]
    let right=value===c.id
    if(isPiece){
      const piece=select('[data-w="abc:put:'+value+'"]')
      if(!piece||piece.disabled)return
      right=c.segments[Number(value)]===c.segments[t.placed.length]
      if(right){
        piece.disabled=true;piece.classList.add('used')
        const gap=page.querySelectorAll('.joinGaps i')[t.placed.length]
        gap.textContent=c.segments[Number(value)]
        gap.classList.add('filled')
        const phone=c.phones[t.placed.length]
        t.placed.push(value)
        if(t.placed.length<c.segments.length){
          if(phone)play([sound(phone)])
          return
        }
      }else piece.classList.add('retry')
    }
    t.answered=true;voice.stop()
    let stars=0
    if(t.graded){
      try{stars=await store.practice({type:'letters',id:c.id,level:t.level,part:t.part,day:t.day,right})}
      catch(e){await store.refresh();map(kind);throw e}
    }
    if(!right){
      const {id,level,part,day,graded}=t
      session.queue.splice(Math.min(2,session.queue.length),0,{id,level,part,day,graded})
    }else{session.passed++;session.stars+=stars}
    for(const b of page.querySelectorAll('.quizPick')){
      b.disabled=true
      if(!isPiece&&b.dataset.w.endsWith(':'+c.id))b.classList.add('yes')
      if(!right&&!isPiece&&b.dataset.w.endsWith(':'+value))b.classList.add('retry')
    }
    const note=right?(stars?'这一项过关啦！':'答对啦！'):'听一听，一会儿再试。'
    q('abcFeedback').innerHTML='<div class="abcReply">'+btn('repeat',speak,'smallIcon')+
      '<span>'+abc(spell(c))+'<small>'+note+'</small></span>'+(stars?star('+'+stars):'')+'</div>'+
      btn('advance',(session.queue.length?'下一题':'看成果')+arrow,'primary')
    repeat()
  }
  function repeat(){
    const c=cards[turn.id]
    play(kind==='name'?[letter(c.base)]:kind==='sound'?[sound(c.sound),word(c.word)]:[word(c.word)])
  }
  function finish(){
    const s=stats(kind)
    const first=cards[session.list[0]],group=first.index
    const connect=kind==='name'?btn('sounds:'+group,'试试这一组的发音','gold'):
       kind==='sound'?btn('blend:0','试拼 sat、mat、cat','gold'):''
    const again=s.due.length?btn('review','再复习一组','pale'):''
    const line=session.practice?'这次温习不重复发星。':'这次获得 '+star('+'+session.stars)+'　现在有 '+store.wallet.balance+' 颗建造星。'
    display('<div class="wSection abcDone">'+art('trophy')+'<h2>这一组过关啦！</h2><div class="abcMedals">'+
      session.list.map(id=>'<b>'+abc(label(cards[id]))+'</b>').join('')+'</div><p>'+line+'</p>'+
      '<p>已经过关 '+s.known+' / '+s.total+'　熟记 '+s.strong+'</p><div class="abcButtons">'+btn('map:'+kind,'回课程','pale')+again+connect+
      '<button class="primary" data-act="world">去芽芽湾</button></div></div>')
  }
  async function run(op,arg){
    voice.unlock()
    const c=cards[batch[cursor]]
    if(op==='az')return listenAZ()
    if(reading){cancel();voice.stop()}
    switch(op){
      case 'exit':return home()
      case 'guide':return guide()
      case 'map':return map(arg)
      case 'set':return set(Number(arg))
      case 'single':return set(0,arg)
      case 'name':return play([letter(c.base)])
      case 'sound':return play([sound(c.sound)])
      case 'word':cancel();return play([word(c.word)])
      case 'slow':return slow(c)
      case 'segment':{
        cancel();voice.stop()
        const phone=c.phones[Number(arg)]
        if(!phone)return alert('词尾的 e 安静地站在这里，不单独发音。')
        return play([sound(phone)])
      }
      case 'trace':voice.stop();return traceSheet(c.base,modal,q)
      case 'prev':cursor--;return card()
      case 'next':if(++cursor<batch.length)return card();return launch(batch)
      case 'mistakes':return launch(stats(kind).mistakes.slice(0,3))
      case 'review':{
        const due=stats(kind).due.slice(0,3)
        if(!due.length)return map(kind)
        return launch(due)
      }
      case 'listen':return listen()
      case 'answer':return answerPick(arg,false)
      case 'put':return answerPick(arg,true)
      case 'repeat':return repeat()
      case 'advance':return question()
      case 'sounds':kind='sound';return set(Number(arg))
      case 'blend':kind='blend';return set(Number(arg))
    }
  }
  function lesson(ids){
    kind=cards[ids[0]].kind
    batch=ids
    cursor=0
    const rows=state().records
    if(ids.every(id=>rows[id]?.level)||ids.some(id=>rows[id]?.last===dayNumber()&&rows[id].passed))return launch(ids)
    card()
  }
  return {links,rewards,credits,run,cancel,lesson}
}
export default {extend,style,connect,install}
