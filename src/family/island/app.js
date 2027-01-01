import {course} from 'device:course'
import extension from 'offline:letters'
import daily from 'offline:daily'
import {words as raw} from 'device:course'
import style from './style.css'
import {cove as cove} from 'device:course'
import {glyph,esc} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import {edition} from '../courses.mjs'
import {storeType} from './store.js'
import {catalog,skill,dayNumber,dateTag,plan,passed,mastered} from './rules.mjs'
const cat=catalog(raw)
const {groups,stages,by,keys}=cat
const data=JSON.parse(document.getElementById('island-data').textContent)
document.getElementById('island-data').remove()
extension?.install(data)
const extraWords=document.getElementById('word-demos')
if(extraWords){
  for(const [word,src] of Object.entries(JSON.parse(extraWords.textContent)))data.voices['demo/'+word]=src
  extraWords.remove()
}
const swatches=['#dcf5ea','#ffe8ce','#e5edff','#f9e4ee','#eae4ff']
const stageIcons=['apple','shirt','school','sun','brick']
const num=n=>String(n).padStart(2,'0')
function mix(arr){
  const x=[...arr]
  for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]]}
  return x
}
const art=(name,cls='')=>'<svg class="wi '+cls+'" viewBox="0 0 32 32" aria-hidden="true">'+data.art[name]+'</svg>'
const image=w=>art(by[w].art,'picture')
const star=n=>'<span class="ws">'+art('star')+n+'</span>'
const button=(cmd,text,cls='')=>'<button class="'+cls+'" data-w="'+cmd+'">'+text+'</button>'
const text=(w,extra='')=>'<span class="en '+extra+'" lang="en">'+w+'</span>'
const exit=()=>button('back',icon('close'),'smallIcon backIcon')
const title=(name,extra='')=>'<div class="wHead"><h2>'+name+'</h2>'+extra+'</div>'
const arrow=icon('arrow')
Object.assign(data.art,course.extras)
for(const key of Object.keys(course.extras))by[key].art=key
function player(notify){
  let ctx,node,serial=0
  const buffer=new Map()
  let story=null
  const stop=()=>{serial++;if(node){node.onended=null;try{node.stop()}catch{}node.disconnect();node=null}}
  function unlock(){
    if(!window.AudioContext)return
    if(!ctx||ctx.state==='closed')ctx=new AudioContext()
    if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }
  function decode(src){
    return ctx.decodeAudioData(Uint8Array.from(atob(src),c=>c.charCodeAt(0)).buffer)
  }
  async function play(key,context=false,end,failed){
    stop()
    const stamp=serial
    try{
      unlock()
      if(!ctx)throw Error()
      let audio,start=0,duration
      if(context){
        const c=data.cues[key]
        if(story?.id!==c.id){
          const book=JSON.parse(document.getElementById('book-'+c.id).textContent).books[0]
          story={id:c.id,audio:decode(book.src)}
        }
        audio=await story.audio;start=c.from/1000;duration=(c.to-c.from)/1000
      }else{
        if(!buffer.has(key))buffer.set(key,decode(data.voices[key]))
        audio=await buffer.get(key)
      }
      if(stamp!==serial)return
      if(ctx.state!=='running')await Promise.race([ctx.resume(),new Promise((_,no)=>setTimeout(no,1800))])
      if(stamp!==serial)return
      node=ctx.createBufferSource()
      node.buffer=audio;node.connect(ctx.destination)
      node.onended=()=>{if(serial===stamp)end?.()}
      if(duration)node.start(0,start,duration)
      else node.start()
    }catch{
      buffer.delete(key)
      if(stamp===serial)(failed||notify)('没有播出声音。请检查音量，用新版 Edge 或 Chrome 点喇叭重试。')
    }
  }
  return {stop,unlock,play}
}

function island({root,host,store,alert,modal,guard,act}){
  const q=id=>root.getElementById(id),voice=player(alert)
  root.querySelector('nav').insertAdjacentHTML('afterbegin','<button data-act="island">'+art('desert-island')+'单词岛</button>')
  root.querySelector('.utilities').insertAdjacentHTML('afterbegin',button('coins','','wPurse'))
  q('main').insertAdjacentHTML('beforebegin','<section class="wrap" id="island" hidden></section>')
  root.querySelector('.bar').classList.add('v8nav')
  root.querySelector('.utilities [data-act=progress] .icon').outerHTML=glyph('book')
  const page=q('island'),a=()=>store.island,info=()=>plan(a(),cat)
  let screen='home',selected=0,batch=[],position=0,round=null,practice=null,lastDay=0
  let listFilter='all',listStage=-1,groupId=0,matching=null,letters=null
  const version=daily?.version||(daily?'0.10':extension?'0.9':'0.8')
  const school=extension?.connect({root,q,page,show,warning,host,store,alert,modal,voice,home,art,button,star,mix,arrow,version})
  const journey=daily?.connect({root,host,q,page,show,warning,store,alert,modal,voice,art,button,star,arrow,cat,act,
    cove,school,start,mix,guard,review:words=>launch(words,'review'),footer:()=>footer(),screen:()=>screen})
  const dashboard=()=>screen==='home'
  function show(name,html,top=true){
    school?.cancel()
    voice.stop()
    screen=name
    page.innerHTML=html
    journey?.onShow(name)
    if(top)host.scrollTop=0
    refresh()
  }
  function refresh(){
    root.querySelector('.wPurse').innerHTML=star(store.wallet.balance)
    root.querySelector('.wPurse').title='查看建造星收支'
    if(store.earnedNotice){alert(store.earnedNotice);store.earnedNotice=''}
    journey?.refresh()
    if(q('wSave'))q('wSave').textContent=store.storageText
    if(q('wAlert')){
      q('wAlert').hidden=!store.notes.length
      q('wAlert').textContent=store.notes.join(' ')
    }
  }
  function warning(){
    return '<div id="wAlert" role="status" hidden></div>'
  }
  const footer=()=>'<div class="wFoot"><span id="wSave"></span>'+button('help','玩法与发音来源')+'<span>芽芽湾 '+version+' · 家庭私用</span></div>'
  function coins(){
    const {study,spent}=store.ledger()
    modal('我的建造星','<div class="balance">'+art('star')+'可用 '+store.wallet.balance+' 颗</div><p>一共赚了 '+study+' 颗，建造用了 '+spent+' 颗。所有世界共用这些星。</p>'+
      '<h3>怎样赚星</h3><p>新词听音和认读都通过，加 6 星。学会后第 1、3、7、14、30 天复习通过依次加 3、3、5、5、8 星。之后每 30 天可再复习得 3 星。复习晚了会顺延。</p>'+
      '<p>每个主题首次完成寻宝加 5 星，每道绘本游戏在新版首次答对加 3 星。看卡片、翻页、口语自评或重复刷题不加星。</p>'+
      (['0.15','0.16','0.17','0.18'].includes(daily?.version)?'<p>原创故事的三项日常游戏每本首次过关各得 3 星。听音找词和捞泡泡共用一关。另有绘本闯关，听句选图和拼句子每本首次完成各得 3 星。看图复述由孩子确认，不发星。</p>':daily?.stories?'<p>原创故事有三个小游戏，每本每个游戏首次通关加 3 颗星。点画面、录音和自评不会发星。</p>':'')+
      (daily?.version==='0.18'?'<p>「每日一句」用来练习和复习，单独记录，不额外加星。</p>':'')+
      (school?school.rewards:'')+
      '<h3>怎样建造</h3><p>每放一块用 1–3 颗星和一份对应材料，清水只用星。星灯用 3 星，木板用 1 星。撤销搭建返还原价，拆除只收材料。新建世界不会多出星。</p>'+
      '<div class="buttons"><button data-act="island" class="primary">去单词岛</button><button data-act="world" class="gold">去芽芽湾</button></div>')
  }
  function help(){
    const {lock}=data
    const tags=[...new Set(Object.values(lock.voices).map(v=>v.credit))]
    modal('单词岛指南','<p>按北京时间，每天选一个主题，认识 5 个单词。听音找图、看图找词都答对才能得到星。答错可以重听，换一题后再来。跨天后未完成的词放入复习。</p>'+
    (daily?.version==='0.18'?'<p>进度保存在当前浏览器。换设备或清理浏览数据前，点「存档 → 导出进度」。在新设备打开「存档 → 导入进度」，选择之前导出的 JSON 文件。</p>':'<p>换电脑或移动网页前，请用「存档」导出联动备份。旧版 0.7 的联动 JSON 可在这里导入，新版的备份请用对应版本恢复。</p>')+
    '<h3>录音和图画</h3><p>100 段单词发音来自 KDE GCompris 美式英语词库。'+(['0.12','0.13','0.14','0.15','0.16','0.17','0.18'].includes(daily?.version)?'芽芽湾原创故事配有 Sound 生成的英语示范音，能整句点读和跟读。牛津树仍使用家庭提供的原版美音。':daily?.stories?'芽芽湾故事的重点词可以点听，原创短句供亲子共读。牛津树书架单独保留家庭提供的原版美音。':'故事原句使用家庭提供的六册美音。')+(['0.14','0.15','0.16','0.17','0.18'].includes(daily?.version)?'原创绘本的图词卡优先使用现有单词音，其他词使用 Sound 生成的读音示范。':'')+'插画使用 Microsoft Fluent Emoji Flat 和芽芽湾原创场景。例句为本课程编写。</p>'+
    (school?school.credits():'')+
    '<details><summary>单词录音原件与许可</summary><p>GCompris voices/en_US · 保留原始 Ogg。播放使用 FFmpeg 解码的本机 PCM 副本。62 段由 Art4Apps 提供，文件内署名 Smart4Kids.com（2011，CC BY-SA，含 book）。另有 38 段由 Joshua Shreve 录制（2019，GPL v3+）。以下按词保留上游声明。点击单词可保存相应录音原件。</p><p class="wrapText">https://github.com/KDE/gcompris-data/tree/'+lock.revision+'/voices/en_US</p>'+
    tags.map(t=>'<h4>'+esc(t)+'</h4>'+Object.entries(lock.voices).filter(([,v])=>v.credit===t).map(([w,v])=>button('source:'+w,w+' · '+v.path,'credit')).join('')).join('')+
    '<p>Art4Apps · Creative Commons BY-SA，版本沿用上游声明。https://creativecommons.org/licenses/by-sa/</p></details>'+
    '<details><summary>GNU GPL v3</summary><pre class="wrapText">'+esc(data.gpl)+'</pre></details><details><summary>Fluent Emoji · MIT</summary><pre class="wrapText">'+esc(data.mit)+'</pre></details>')
  }
  const tile=(g,current)=>'<button data-w="topic:'+g.id+'" class="isTile '+(current?'current':'')+'"><span class="wIcon" style="background:'+swatches[g.stage]+'">'+image(g.symbol)+'</span><span><b>'+g.title+'</b><small>'+(current?'今日主题 · ':'')+passed(a(),g)+' / 5</small></span>'+arrow+'</button>'
  function map(){
    const {today,next}=info(),current=today||next
    q('wStages').innerHTML=stages.map((s,i)=>'<button data-w="stage:'+i+'" aria-pressed="'+(selected===i)+'"><span>'+num(i+1)+'</span>'+s+'</button>').join('')
    q('wTopics').innerHTML=groups.filter(g=>g.stage===selected).map(g=>tile(g,current?.id===g.id)).join('')
  }
  function home(){
    const {today,next,due,known}=info()
    const first=g=>a().words[g.words[0]].first
    const g=today||next||groups.reduce((x,y)=>first(x)>first(y)?x:y)
    const n=passed(a(),g),done=n===5,all=!today&&!next
    selected=g.stage;lastDay=dayNumber()
    document.title='单词探险岛 · 芽芽湾 '+version
    const mission=all&&due.length?'review':done?(a().quests[g.id]?'pair:'+g.id:'quest:'+g.id):'start:'+g.id
    const goal=all&&due.length?'去复习':done?(a().quests[g.id]?'再玩配对':'去寻宝 · +5 ★'):n||today?'继续学习':'开始学习'
    show('home',warning()+'<div class="isHero"><div class="waves"></div><div class="skyBits"></div><img class="cove" src="'+cove+'" alt="芽芽湾小狐狸在灯塔和书本旁边招手">'+
      '<div class="isGreeting"><div class="wTag">'+art('compass')+' 第 '+(g.stage+1)+' 阶　'+stages[g.stage]+'</div><h1>单词探险岛</h1><p>'+(all?'20 个主题都见过啦，来巩固一下！':done?'今日新词已通过，去寻宝或建造吧！':'小探险家，今天和小狐狸认识 5 个单词吧！')+'</p>'+
      '<div class="buttons">'+button(mission,goal+arrow,'primary')+'<button class="white" data-act="world">'+glyph('cube')+'进芽芽湾</button></div></div></div>'+
      (school?school.links():'')+
      '<div class="wToday">'+title('<span class="dot"></span>'+(all?'最近主题':'今日主题')+' · '+g.title,'<span class="wCount">'+(all?'已过关':'今日新词')+' <b>'+n+' / 5</b></span>')+
      '<div class="todayGrid">'+g.words.map((k,i)=>'<button style="--wash:'+swatches[i]+'" class="wCard" data-w="peek:'+k+'"><span class="wBadge">'+(a().words[k]?.level?icon('check'):art('speaker-high-volume'))+'</span>'+image(k)+text(k)+'<small>'+by[k].zh+'</small></button>').join('')+'</div></div>'+
      '<div class="wLinks">'+button('review',art('backpack')+'<span><b>今日复习</b><small>'+(due.length?'有 '+due.length+' 个词等你复习':known?'今天复习好了，可以再练练':'学过的词明天来复习')+'</small></span>'+arrow)+
      button('notebook',art('books')+'<span><b>我的单词本</b><small>已过关 '+known+' / 100 个词</small></span>'+arrow)+
      button('games:'+g.id,art('puzzle-piece')+'<span><b>单词游戏</b><small>配对、拼词和寻宝</small></span>'+arrow)+'</div>'+
      '<div class="wMap">'+title('主题地图','<span class="wCount">5 阶 · 20 个主题</span>')+
      '<div id="wStages"></div><div id="wTopics"></div></div>'+footer())
    map()
  }
  function topic(id){
    groupId=id
    const g=groups[id],{today}=info(),started=!!a().words[g.words[0]],other=today&&today.id!==id&&!started
    const launch=other?button('home','回今日主题','primary'):!started||today===g&&!mastered(a(),g)?button('start:'+id,started?'继续学习':'选为今天的 5 词','primary'):
      button('refresh:'+id,'温习本组','primary')
    show('topic',warning()+'<div class="wSection">'+title('第 '+(g.stage+1)+' 阶 · '+g.title,exit())+'<p>'+(other?'今天的新词已选好。可以先看卡片、玩游戏，明天再选这个主题。':started?'每个词都能听发音。到期复习还可以获得建造星。':'每天选一组，开始后可以随时离开和继续。')+'</p>'+
    '<div class="wRows">'+g.words.map(wordRow).join('')+'</div><div class="buttons">'+launch+button('games:'+id,'单词游戏','pale')+'</div></div>'+footer())
  }
  function wordRow(k){
    const v=a().words[k]
    return button('peek:'+k,image(k)+'<span>'+text(k)+'<small>'+by[k].zh+'</small></span><span class="rowState">'+(!v?'未学习':v.fix?'再试一次':(v.level?skill(v.level):'初次认识')+(v.mistakes?' · 错 '+v.mistakes+' 次':''))+'<small>'+(v?.level?'复习 '+dateTag(v.due).slice(5):'')+'</small></span>'+art('speaker-high-volume'),'wRow')
  }
  function notebook(){
    show('list',warning()+'<div class="wSection">'+title('我的单词本',exit())+
      '<div class="wFilters"><select id="wordStage" aria-label="选择阶段"><option value="-1">全部阶段</option>'+stages.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select><span id="filters"></span></div><div class="wRows" id="wordRows"></div></div>'+footer())
    q('wordStage').value=listStage
    q('wordStage').onchange=()=>{listStage=Number(q('wordStage').value);filter()}
    filter()
  }
  function filter(){
    const options={all:'全部',due:'到期复习',fix:'易错词',pass:'已过关',new:'未学'}
    const {due}=info()
    const rows=keys.filter(w=>listStage<0||groups[by[w].group].stage===listStage)
    const pick=(w,type)=>{
      const r=a().words[w]
      return type==='due'?due.includes(w):type==='fix'?!!r?.mistakes:type==='pass'?!!r?.level:type==='new'?!r:true
    }
    q('filters').innerHTML=Object.entries(options).map(([id,label])=>button('filter:'+id,label+' '+rows.filter(w=>pick(w,id)).length,id===listFilter?'chosen':'')).join('')
    q('wordRows').innerHTML=rows.filter(w=>pick(w,listFilter)).map(wordRow).join('')||'<p>这里暂时没有单词。</p>'
  }
  function face(k){
    const w=by[k],c=daily?.stories?null:data.cues[k]
    return '<div class="facePic" style="--wash:'+swatches[w.group%5]+'">'+image(k)+'</div><div class="faceBody"><div class="pron">'+text(k)+button('speak:'+k,art('speaker-high-volume')+'<span>听发音</span>','hear')+'</div><p class="meaning">'+w.zh+'</p>'+
      '<p class="ex" lang="en">'+esc(w.example)+'</p>'+
      (c?'<div class="context">'+button('story:'+k,glyph('sound')+'听绘本原句','pale')+'<small>'+esc(edition(c.id).title)+(k==='mom'?' · Mum 也表示妈妈':k==='flower'?' · flowers 是复数':'')+'</small><p>'+esc(c.text)+'</p></div>':'')+'</div>'
  }
  function peek(k){
    voice.stop()
    const v=a().words[k]
    modal(groups[by[k].group].title,'<div class="wPeek">'+face(k)+'</div><p class="wDetail">'+(v?(v.level?skill(v.level):'初次认识')+'　答题 '+v.attempts+' 次　错 '+v.mistakes+' 次'+(v.level?'　下次复习 '+dateTag(v.due):''):'先听一听，开始学习后再闯关。')+'</p>')
    voice.play(k)
  }
  function head(label,n,total){
    return '<div class="wPlayHead">'+button('back',icon('close'),'smallIcon')+'<strong>'+label+'</strong><div class="wBar"><span style="width:'+Math.min(100,Math.round(n/total*100))+'%"></span></div><b>'+n+' / '+total+'</b></div>'
  }
  function flash(){
    const k=batch[position],last=position===batch.length-1
    show('flash',head('认识新词',position+1,batch.length)+warning()+'<p class="studyTip">先看图听发音，再闯两关。每个词听对、认对，得 6 颗建造星！</p>'+'<div class="flashFace">'+face(k)+'</div>'+
      '<div class="wActions">'+(position?button('prev','上一张','pale'):'')+button('next',(last?'开始闯关':'下一个')+arrow,'primary')+'</div>')
    voice.play(k)
  }
  async function start(id){
    groupId=id
    await store.practice({type:'start',id})
    batch=groups[id].words.filter(w=>!a().words[w].level);position=0
    if(!batch.length)return games(id)
    if(batch.some(w=>a().words[w].parts))return launch(batch,'new')
    flash()
  }
  function review(){
    const next=info().due.slice(0,5)
    if(next.length)return launch(next,'review')
    const seen=mix(keys.filter(w=>a().words[w]?.level))
    if(seen.length){
      const retries=seen.filter(w=>a().words[w].mistakes).slice(0,3)
      return launch([...retries,...seen.filter(w=>!retries.includes(w))].slice(0,5),'warm')
    }
    const g=info().today||info().next
    topic(g.id)
    alert('先认识几个词吧，学过的词会在这里等你。')
  }
  function launch(list,kind){
    const d=dayNumber(),queue=[]
    const graded=kind==='new'||kind==='review'
    for(const part of [1,2]){
      const set=mix(list)
      if(set[0]===queue.at(-1)?.word&&set.length>1)set.reverse()
      for(const word of set){
        const e=a().words[word]
        if(graded&&(e.due>d||e.last===d&&(e.parts&part)))continue
        queue.push({word,day:d,part,level:e?.level||0})
      }
    }
    if(!queue.length){home();return}
    practice={kind,graded,queue,list,total:queue.length,points:0,passed:0}
    question()
  }
  function options(k,count){
    const g=groups[by[k].group]
    return mix([k,...mix(g.words.filter(v=>v!==k)).slice(0,count-1)])
  }
  function listen(){
    const r=round
    if(!r||r.answered)return
    q('listenWord').classList.add('playing')
    voice.play(r.word,false,()=>{
      if(round!==r||screen!=='quiz'||r.answered)return
      q('listenWord').classList.remove('playing')
      page.querySelectorAll('[data-w^="pick:"]').forEach(b=>b.disabled=false)
      r.heard=true
      q('listenLabel').textContent='再听一次'
    })
  }
  function question(){
    if(!practice.queue.length)return finished()
    const r=round={...practice.queue.shift(),answered:false,heard:false}
    const {part,word:k}=r
    const audio=part===1,choices=options(k,3)
    const label=({new:'新词闯关',review:'间隔复习',warm:'自由温习 · 不计星'})[practice.kind]
    const cue=audio?'<button id="listenWord" class="speakBig" data-w="listen">'+art('speaker-high-volume')+'<span id="listenLabel">听单词</span></button>':image(k)
    show('quiz',head(label,practice.passed,practice.total)+warning()+
      '<div class="quiz wSection"><h2>'+(audio?'听一听，选出对应的图片':'看一看，找到英文单词')+'</h2><div class="quizCue">'+cue+'</div>'+
      '<div class="pickers">'+choices.map((w,i)=>'<button data-w="pick:'+w+'" aria-label="'+(audio?'图片 '+(i+1):w)+'" '+(audio?'disabled':'')+'>'+(audio?image(w):text(w))+'</button>').join('')+
      '<div class="wAnswer" aria-live="polite" id="wAnswer"></div></div>')
    if(audio)listen()
  }
  async function pick(value){
    const r=round
    if(!r||r.answered||r.part===1&&!r.heard||screen!=='quiz')return
    r.answered=true;voice.stop()
    const right=value===r.word
    let gained=0
    if(practice.graded){
      try{gained=await store.practice({type:'answer',word:r.word,part:r.part,day:r.day,level:r.level,right})}
      catch(e){await store.refresh();home();throw e}
    }
    if(!right){
      // Interleave a different item before retrying, with new distractors.
      practice.queue.splice(Math.min(2,practice.queue.length),0,r)
    }else{practice.points+=gained;practice.passed++}
    for(const b of page.querySelectorAll('[data-w^="pick:"]')){
      b.disabled=true
      const w=b.dataset.w.slice(5)
      if(w===r.word)b.classList.add('correct')
      else if(w===value)b.classList.add('retry')
    }
    const k=r.word
    q('wAnswer').innerHTML='<div class="explain">'+button('speak:'+k,art('speaker-high-volume'),'smallIcon')+'<span><b>'+k+' · '+by[k].zh+'</b><small>'+
      (right?(gained?'两项都通过啦！':r.part===1?'听对啦！':'认对啦！'):'听听正确发音，一会儿再试。')+'</small></span>'+
      (gained?star('+'+gained):'')+'</div>'+button('advance',(practice.queue.length?'下一题':'看成果')+arrow,'primary')
    voice.play(k)
  }
  function finished(){
    const g=groups[groupId],isNew=practice.kind==='new',reviewDue=info().due.length
    show('end','<div class="wSection trophy">'+art('trophy')+'<h2>'+practice.list.length+' 个词都通过啦！</h2>'+
      '<div class="result">'+practice.list.map(w=>button('peek:'+w,image(w)+text(w))).join('')+'</div>'+
      '<p>'+(practice.graded?'这轮获得 '+star('+'+practice.points)+'　现在有 '+store.wallet.balance+' 颗建造星。':'温习完成！到期复习时还可以赚星。')+'</p>'+
      '<p>'+(isNew?'明天再来复习这组词。':reviewDue?'还有 '+reviewDue+' 个词等你复习。':'今天的复习完成啦！')+'</p>'+
      '<div class="buttons">'+button('home','回单词岛','pale')+
      (isNew&&mastered(a(),g)&&!a().quests[g.id]?button('quest:'+g.id,'小狐狸寻宝 +5 ★','gold'):reviewDue?button('review','继续复习','gold'):'')+
      '<button data-act="world" class="primary">'+glyph('cube')+'去建造</button></div></div>'+footer())
  }
  function games(id){
    groupId=id
    const g=groups[id],ok=mastered(a(),g)
    show('games','<div class="wSection">'+title('单词游戏 · '+g.title,exit())+
      '<p>配对和拼词随时可以玩。通过本组 5 个词的听辨和认读后，寻宝成功可以赚星。</p>'+
      '<div class="gameTabs">'+button('pair:'+id,art('puzzle-piece')+'<b>图词连连看</b><small>把图片和单词配成对</small>')+
      button('spell:'+id,art('artist-palette')+'<b>拼装单词</b><small>听发音，点字母</small>')+
      button('quest:'+id,art('compass')+'<b>小狐狸寻宝</b><small>'+(a().quests[id]?'已得 5 星 · 再玩一次':ok?'首次通过 +5 星':'先来练一练')+'</small>')+'</div>'+
      '<div class="wActions">'+button('refresh:'+id,'温习听音与认读','pale')+button('topic:'+id,'看本组单词','primary')+'</div></div>')
  }
  function pair(id){
    groupId=id
    const ws=groups[id].words
    matching={pick:null,done:0}
    show('pair',head('图词连连看',0,5)+'<div class="wSection pairBoard"><h2>先点图片，再找对应的英文</h2>'+
      '<div class="twins">'+mix(ws).map(w=>button('card:'+w,image(w))).join('')+'</div><div class="twins">'+mix(ws).map(w=>button('twin:'+w,text(w))).join('')+'</div><div id="pairMsg" class="wActions">找到一对就会点亮它</div></div>')
  }
  function pairTap(k,first){
    if(screen!=='pair')return
    const sel=w=>page.querySelector('[data-w="card:'+w+'"]')
    if(first){
      if(matching.pick)sel(matching.pick).classList.remove('selected')
      matching.pick=k;sel(k).classList.add('selected');voice.play(k);return
    }
    if(!matching.pick)return alert('先选一张图片吧。')
    if(k!==matching.pick){q('pairMsg').textContent='听一听，再找一找。';voice.play(matching.pick);return}
    for(const b of [sel(k),page.querySelector('[data-w="twin:'+k+'"]')]){
      b.className='correct';b.disabled=true
    }
    matching.pick=null
    matching.done++
    voice.play(k)
    page.querySelector('.wPlayHead').outerHTML=head('图词连连看',matching.done,5)
    q('pairMsg').innerHTML=matching.done===5?'全部配对成功！'+button('games:'+groupId,'换个游戏','primary'):'配对成功！ '+k+' · '+by[k].zh
  }
  function spell(){
    const k=batch[position]
    let layout=mix([...k])
    if(layout.join('')===k)layout.reverse()
    letters={key:k,index:0}
    show('spell',head('拼装单词',position+1,batch.length)+'<div class="wSection spell">'+image(k)+'<h2>'+by[k].zh+'</h2>'+
      '<div class="wordSlots">'+[...k].map(()=>'<b>·</b>').join('')+'</div><div class="letters">'+layout.map((ch,i)=>button('letter:'+i,ch)).join('')+'</div>'+
      '<div class="wActions">'+button('speak:'+k,glyph('sound')+'再听一次','pale')+button('hint','提示','pale')+'<span id="spellNext"></span></div></div>')
    voice.play(k)
  }
  function letter(i){
    if(screen!=='spell')return
    const key=letters.key,target=page.querySelectorAll('.letters button')[i]
    if(target.disabled)return
    if(target.innerText!==key[letters.index]){alert('换一个字母试试。');return}
    target.disabled=true
    page.querySelectorAll('.wordSlots b')[letters.index].textContent=key[letters.index++]
    if(letters.index===key.length){
      voice.play(key)
      q('spellNext').innerHTML=button('spellNext',position<4?'下一个':'完成','primary')
    }
  }
  function quest(){
    const key=batch[position],g=groups[groupId]
    const clue=by[key].example
    const list=mix(g.words)
    show('quest',head('小狐狸寻宝',position,5)+'<div class="wSection hunt"><div class="request">'+art('fox')+'<div><small>帮我找到这张图</small><b lang="en">'+esc(clue).replace(new RegExp('\\b'+key+'\\b','i'),w=>'<em>'+w+'</em>')+'</b></div>'+
      button('speak:'+key,glyph('sound'),'smallIcon')+'</div><div class="twins">'+list.map(w=>button('treasure:'+w,image(w))).join('')+'</div><div class="wActions" id="huntMsg">'+(a().quests[g.id]?'本组已获得 5 颗星':mastered(a(),g)?'第一次完成寻宝可得 5 颗星':'练习模式 · 本组 5 个词过关后可得星')+'</div></div>')
  }
  async function treasure(k){
    if(screen!=='quest')return
    if(k!==batch[position]){alert('再找一找，点喇叭听听关键词。');return}
    voice.play(k)
    if(position===4){
      const gain=await store.practice({type:'quest',id:groupId})
      show('end','<div class="wSection trophy">'+art('trophy')+'<h2>宝物全部找到啦！</h2><p>'+(gain?star('+5')+' 建造星已放入口袋':a().quests[groupId]?'已经拿过本组的星啦。':'练习成功！通过本组听辨和认读后，再来寻宝赚星。')+'</p><div class="buttons">'+button('home','回单词岛','pale')+'<button class="primary" data-act="world">去芽芽湾</button></div></div>')
      return
    }
    page.querySelectorAll('[data-w^="treasure:"]').forEach(b=>{b.disabled=true;if(b.dataset.w==='treasure:'+k)b.classList.add('correct')})
    q('huntMsg').innerHTML='找到了！ '+k+' · '+by[k].zh+button('huntNext','继续','primary')
  }
  async function route(op,v,t){
    if(op==='day'&&journey)return journey.run(v,t)
    if(op==='abc'&&school)return school.run(v,t)
    const i=Number(v)
    if(['start','speak','peek','story','listen','next','review','refresh','spell','card'].includes(op))voice.unlock()
    switch(op){
      case 'home':case 'back':return home()
      case 'stage': selected=i;return map()
      case 'topic':return topic(i)
      case 'start':return start(i)
      case 'peek':return peek(v)
      case 'story':return voice.play(v,true)
      case 'speak':return voice.play(v)
      case 'prev':position--;return flash()
      case 'next':if(++position<batch.length)return flash();return launch(batch,'new')
      case 'pick':return pick(v)
      case 'listen':return listen()
      case 'advance':return question()
      case 'review':return review()
      case 'refresh':groupId=i;return launch(groups[i].words,'warm')
      case 'games':return games(i)
      case 'pair':return pair(i)
      case 'card':case 'twin':return pairTap(v,op==='card')
      case 'spell':groupId=i;batch=mix(groups[i].words);position=0;return spell()
      case 'letter':return letter(i)
      case 'hint':return alert(letters.key)
      case 'spellNext':if(++position<5)return spell();return games(groupId)
      case 'quest':groupId=i;batch=mix(groups[i].words);position=0;return quest()
      case 'treasure':return treasure(v)
      case 'huntNext':position++;return quest()
      case 'notebook':return notebook()
      case 'filter':listFilter=v;return filter()
      case 'coins':return coins()
      case 'help':return help()
      case 'source':{
        const bytes=Uint8Array.from(atob(data.sourceVoices[v]),c=>c.charCodeAt(0))
        const url=URL.createObjectURL(new Blob([bytes],{type:'audio/ogg'}))
        const link=document.createElement('a');link.href=url;link.download=v.replaceAll('/','-')+'.ogg';link.click()
        setTimeout(()=>URL.revokeObjectURL(url),30000)
      }
    }
  }
  root.addEventListener('click',e=>{
    const action=e.target.closest('[data-w]')?.dataset.w
    if(action)guard(()=>route(...action.split(':')))
  })
  q('popup').addEventListener('close',()=>{if(screen!=='quiz')voice.stop()})
  const stop=()=>{journey?.stop?.();school?.cancel();voice.stop()}
  window.addEventListener('pagehide',stop)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
  setInterval(()=>{if(!page.hidden&&dashboard()&&dayNumber()!==lastDay)home()},30000)
  return {landing:journey?.landing,home:journey?()=>journey.open(home):home,refresh,stop,async focus(){
    try{
      const snapshot=()=>JSON.stringify([a(),store.profile.letters])
      const before=snapshot()
      await store.refresh()
      if(journey?.onFocus())return
      if(dashboard()&&(before!==snapshot()||dayNumber()!==lastDay))home()
      else refresh()
    }catch{alert('请保留存档并重新打开书屋。')}
  }}
}
const Store=storeType(cat),Course=extension?extension.extend(Store):Store
export default {Store:daily?daily.extend(Course,cat):Course,island,style:style+(extension?.style||'')+(daily?.style||'')}
