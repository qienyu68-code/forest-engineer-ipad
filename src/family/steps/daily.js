import daily from '../daily/app.js'
import reader from '../readalong/app.js'
import {speak} from '../listen/app.js'
import {illustrations} from '../stories/pictures.js'
import {microphone} from '../stories/microphone.js'
import {library,ids} from '../stories/rules.mjs'
import {tales as tales} from 'device:course'
import {dayNumber,dateTag} from '../island/rules.mjs'
import {cards} from '../letters/rules.mjs'
import {icon} from '../../world/src/icons.js'
import {glyph,esc} from '../../world/club/ui.js'
import {themes,sequence} from './course.mjs'
import {recommend,item,allFor,setFor,parts} from './rules.mjs'
import style from './style.css'

const tick=icon('check'),stages=['听句找图','补一个词','看图说话']
const btn=(action,body,css='',attrs='')=>'<button type="button" data-step="'+action+'" class="'+css+'" '+attrs+'>'+body+'</button>'
const en=t=>'<span lang="en">'+esc(t)+'</span>'
const tag=x=>x.id+':'+x.index
const date=d=>dateTag(d).slice(5).replace('-',' 月 ')+' 日'
const when=(d,day)=>d===day+1?'明天':d<=day?'今天':date(d)
function connect(options){
  const base=daily.connect(options)
  const {page,root,host,show,q,screen,art,button,warning,cat,store,guard,voice,alert,mix,arrow}=options
  const books=library(tales,cat),book=id=>books[ids.indexOf(id)]
  const {small,scene,fox}=illustrations(art,cat)
  const read=()=>store.profile
  const find=sel=>page.querySelector(sel)
  const mic=microphone(q,voice)
  let turn=null,slow=false,chapter='',serial=0
  const valid=()=>!!turn&&screen()==='step'&&!host.hidden&&!page.hidden&&!q('popup').open&&dayNumber()===turn.day
  // Borrow the verified page player in one-shot mode. It never advances
  // story reading, gives stars, or confirms a speaking attempt.
  const audio=reader.connect(options,mic,()=>turn?.b,{valid})
  function stop(){
    ++serial
    audio.stop()
    voice.stop()
    mic.clear()
  }
  function pause(){
    ++serial
    audio.stop()
    voice.stop()
    mic.pause()
    page.querySelectorAll('.spPhon.active').forEach(b=>b.classList.remove('active'))
  }
  const pcell=(n,i)=>'<span class="'+(i<n?'done':i===n?'here':'')+'"><i>'+(i<n?tick:i+1)+'</i>'+stages[i]+'</span>'
  const track=n=>'<div class="spTrack" aria-label="完成 '+n+' 步，共 3 步">'+stages.map((_,i)=>pcell(n,i)).join('')+'</div>'
  const toDaily=()=>button('day:home','回今日任务','pale')
  const toMap=()=>btn('map',glyph('book')+'成长册','spMapLink')
  const startBtn=(x,label,css='spGo')=>btn('open:'+tag(x),label+arrow,css)
  function prompt(x){
    return x.at===3?'今天练好了':x.at?'继续练':x.due?'再练一遍':!x.ready?'再听一遍':'开始练'
  }
  function panel(){
    const p=read(),{focus:x,review}=recommend(p,cat)
    const g=themes[x.id],finished=!x.ready
    const rest=p.daily.topic==null&&cat.groups.some(g=>!store.island.words[g.words[0]])
    const lesson=rest?'巩固日 · 只复习旧词':'选练 · 约 3 分钟'
    const again=review?startBtn(review,small(review.word,30)+'复习 '+en(review.word),'spReview'):''
    return '<section class="spHome" aria-label="每日一句"><div class="spIntro"><span class="spMascot">'+fox+'</span>'+
      '<div><small>每日一句　'+lesson+'</small><h2>'+esc(g.goal)+'</h2></div></div>'+
      track(finished?3:x.at)+'<div class="spButtons">'+startBtn(x,prompt(x)) +again+toMap()+'</div></section>'
  }
  function top(title,lead,extra){
    return warning()+'<div class="spHead"><div><small>'+lead+'</small><h1>'+title+'</h1></div>'+
      '<div class="spButtons">'+extra+toDaily()+'</div></div>'
  }
  function tip(text){const el=find('.spNote');if(el)el.textContent=text}
  function showHint(t){
    const el=find('.spClue')
    if(el){el.hidden=false;el.innerHTML=small(t.k,36)+'<span>'+esc(t.turn.clue)+'</span>'}
  }
  function storyTitle(x){
    const b=book(x.id)
    return cat.groups[b.group].title+' · '+esc(b.zh)
  }
  function insight(){
    const p=read(),{focus:x,review}=recommend(p,cat)
    const all=allFor(p),practiced=all.filter(s=>s.r?.rounds),independent=all.filter(s=>s.r?.solo)
    const due=all.filter(s=>s.due)
    const w=Object.values(p.island?.words||{})
    const l=Object.entries(p.letters?.records||{})
    const count=(prefix,n)=>l.filter(([k,r])=>k.startsWith(prefix)&&r.level>=n).length
    const status=x.due&&x.assisted?'先把 '+en(x.word)+' 放回句子，和孩子一起读一遍。':review?'先复习 '+en(review.word)+'，'+(review.assisted?'上次需要一点帮助。':'今天可以再试试。'):
      x.at===3?'今天已经开口啦，明天再学也可以。':'今天试试「'+esc(themes[x.id].goal)+'」。'
    const weak=Object.entries(p.island?.words||{}).filter(([,r])=>r.fix||!r.level&&r.mistakes)
    const habit='<h3>给家长的陪练建议</h3><p>'+status+'说得慢时，先等五秒，再放示范。只说出一个词也值得肯定。</p>'+
      (weak.length?'<p>这些词还需要帮忙，点一个带进句子里。</p><div class="spWeak">'+weak.slice(0,5).map(([word])=>{
        const id=ids[cat.by[word].group]
        return btn('open:'+id+':'+sequence[id].indexOf(word),en(word),'spSoft')
      }).join('')+'</div>':'')
    const stats=[['字母',count('name-',1),26],['辨音',count('sound-',1),26],['拼读',count('blend-',1),30],['单词',w.filter(r=>r.level>0).length,100]]
    return '<div class="spInsight"><div class="spLevels">'+stats.map(([name,n,max])=>'<div><b>'+name+' <strong>'+n+'</strong> / '+max+'</b><span><i style="width:'+n/max*100+'%"></i></span></div>').join('')+'</div>'+
      '<p>听到能选图，看到能认词。跨日通过至少 3 轮的单词有 '+w.filter(r=>r.level>=3).length+' 个。</p>'+
      '<p>练完 '+practiced.length+' 句，其中 '+independent.length+' 句曾无提示过关并自评能自己说。待复习 '+due.length+' 句。</p>'+
      habit+'<details><summary>怎样安排下一步</summary><p>每日一句跟着当天的故事走。听错、补词有提示或跟读的句子，次日优先再练。独立完成的句子按表现隔 1、3、7、14、30 天再见。复习晚了会顺延。口语由孩子自评，不做机器打分，也不另发星。</p>'+
      '<p>单词到期达到 10 个，或其中至少 3 个未过关或仍需纠错，次日排课时优先安排巩固，先练最多 5 个旧词。仍可在单词岛自选主题。</p></details></div>'
  }
  function map(id){
    const p=read(),{focus,review}=recommend(p,cat)
    chapter=ids.includes(id)?id:focus.id
    const selected=book(chapter),g=themes[chapter]
    const row=x=>{
      const r=x.r
      const note=!r?'试一句':x.due?'到期复习':x.at===1||x.at===2||r.at<3?'接着练':r.say===1?'跟着读了':'自己说了'
      const smallNote=r?.at===3&&!x.ready?' · '+when(r.due,p.daily.day)+'复习':''
      return btn('open:'+tag(x),small(x.word,43)+'<span><b>'+en(x.word)+'</b><small>'+note+smallNote+'</small></span>'+arrow,'spPick')
    }
    const picks=ids.map((k,i)=>{
      const n=setFor(p,k).filter(s=>s.r?.rounds).length
      const now=chapter===k
      return btn('chapter:'+k,small(sequence[k][0],32)+'<span>'+cat.groups[i].title+'</span><small>'+n+'/5</small>','spTab','aria-pressed="'+now+'"')
    })
    const backlog=allFor(p).filter(s=>s.due&&s.id!==chapter)
    show('step-map',top('我的成长册','每日一句 · 20 个主题',startBtn(focus,'今日一句'))+
      '<section class="spMap"><div><div class="spKit"><div class="spKitPic">'+scene(selected,0,true,'thumb')+'</div>'+
      '<div><small>'+esc(selected.zh)+'</small><h2>'+esc(g.goal)+'</h2><p>'+en(g.frame)+'</p></div></div>'+
      '<div class="spList">'+setFor(p,chapter).map(row).join('')+'</div>'+
      '<h3>换个主题</h3><div class="spTabs">'+picks.join('')+'</div></div>'+
      '<aside><h2>我的学习脚印</h2>'+insight()+(review?startBtn(review,'复习 '+en(review.word),'spReview'):'')+
      (backlog.length?'<details><summary>其他主题待复习的句子 · '+backlog.length+'</summary><div class="spList">'+backlog.map(row).join('')+'</div></details>':'')+'</aside></section>')
    document.title='我的成长册 · 芽芽湾 0.18'
  }
  function mask(t){
    const line=esc(t.p.en).replace(new RegExp('\\b'+t.k+'\\b','ig'),'<span class="missingWord spBlank" aria-label="空格">?</span>')
    return '<div class="spSentence" lang="en" data-line="'+(t.index+1)+'">'+line+'</div>'
  }
  function line(t){
    return btn('model','<span class="spSentence" lang="en" data-line="'+(t.index+1)+'">'+esc(t.p.en)+'</span>'+speak,'spLine')+
      '<p class="spZh">'+esc(t.p.meaning)+'</p>'
  }
  function pads(t){
    const picture=t.part===0
    return '<div class="spPads '+(picture?'spPics':'spWords')+'" style="--len:'+t.opts.length+'">'+t.opts.map((k,i)=>{
      const value=picture?small(k,108):en(k)
      return btn('pick:'+k,value,'spChoice','aria-label="'+(picture?'图片 '+(i+1):k)+'" '+(picture?'disabled':''))
    }).join('')+'</div>'
  }
  function listenTools(t){
    return '<div class="spTools">'+btn('model',speak+(t.part===0?'听一句':'听示范'),'spListen')+
      btn('slow','慢速 0.8×','spSpeed','aria-pressed="'+slow+'"')+
      (t.part<2?btn('hint','小提示','spHint'):'')+'</div>'
  }
  const picture=t=>'<div class="spArt">'+scene(t.b,t.index,true,'thumb')+'<span class="spSticker">'+small(t.k,58)+'</span></div>'
  const label=t=>'<div class="spNote" role="status" aria-live="polite">'+(t.part===0?'听完再选，没听清可以再听。':t.part===1?'看图片，把句子补完整。':'想一想，再把这句话说出来。')+'</div>'
  const stage=t=>'<div class="spStage"><span>第 '+(t.part+1)+' 步</span>'+stages[t.part]+'</div>'
  function board(t){
    const next=t.part===0?'听一句，找到对应的图':t.part===1?'看图，选出缺少的词':t.turn.say
    const clue='<div class="spClue" hidden></div>'
    const parent='<div class="spParent">'+btn('family','请家人读给我听')+'</div>'
    const sound=listenTools(t)
    if(t.part===0)return '<div class="spEar"><div class="spPrompt"><span>'+fox+'</span><div>'+stage(t)+'<h2>'+next+'</h2>'+sound+'</div></div>'+pads(t)+clue+label(t)+parent+'</div>'
    const words=t.part===1?mask(t)+pads(t)+sound+clue:
      '<div class="spDemo" hidden>'+line(t)+'</div>'+sound+
      '<div class="spTalk">'+btn('own',tick+'我自己说了','primary')+btn('echo','我跟着读了','spSoft','disabled')+'</div>'+
      '<details class="spRecord"><summary>录一小段，听听自己</summary>'+mic.panel().replace('data-story="mic"','data-step="mic"')+'</details>'
    return '<div class="spSplit">'+picture(t)+'<div>'+stage(t)+'<h2>'+next+'</h2>'+words+label(t)+(t.part===2?parent:'')+'</div></div>'
  }
  function phonics(t){
    const card=cards['blend-'+t.k]
    if(!card)return btn('word',speak+'听单词','spSoft')
    return '<div class="spPhonics">'+btn('blend',speak+'拼一拼','spSoft')+card.segments.map((ch,i)=>btn('sound:'+i,en(ch)+(card.phones[i]?'':'<small>不发音</small>'),'spPhon')).join('')+btn('word',en(t.k),'spWhole')+'</div>'
  }
  function feedback(t){
    return '<div class="spSplit">'+picture(t)+'<div><div class="spCorrect">'+tick+(t.part===0?'找到啦！':'句子拼好啦！')+'</div>'+
      line(t)+phonics(t)+'<div class="spTools">'+btn('next',(t.part===0?'补一个词':'试着说一句')+arrow,'primary')+'</div>'+
      '<p class="spNote" role="status">点英文可以再听一遍。</p></div></div>'
  }
  function finish(t){
    const r=t.r
    const one=themes[t.id]
    const advice=r.say===1?'跟着读完啦！':r.help?'你把这句话说出来啦！':'自己说出来啦！'
    const {review}=recommend(read(),cat)
    const other=setFor(read(),t.id).find(x=>x.ready&&x.index!==t.index&&(!review||tag(x)!==tag(review)))
    return '<div class="spSplit">'+picture(t)+'<div><div class="spCorrect">'+tick+(t.free?'温习好啦！':advice)+'</div>'+line(t)+
      '<p class="spNext">'+(t.free?'这次是自由温习。':'')+when(r.due,t.day)+'再试一次，看看能不能记住。</p>'+
      '<div class="spTools">'+(review?startBtn(review,'复习 '+en(review.word)):button('day:go:book','去读绘本'+arrow,'primary'))+
      (other?startBtn(other,'同组下一句','spSoft'):toMap())+'</div></div></div>'+
      '<details class="spFamily"><summary>家长陪练 · 换个词再说一句</summary><div><p><b>'+en(one.frame)+'</b>　'+esc(one.help)+'</p>'+
      '<p>请家长读给孩子听　'+en(t.turn.extra)+'　'+esc(t.turn.meaning)+'</p></div></details>'
  }
  function paint(t){
    stop()
    const mode=t.end?3:t.part+Number(t.correct)
    const content=t.end?finish(t):t.correct?feedback(t):board(t)
    show('step',top('每日一句',storyTitle(t)+(t.free?' · 自由温习':''),toMap())+
      '<section class="spLesson" data-phase="'+(t.end?'end':t.correct?'correct':parts[t.part])+'">'+track(mode)+content+'</section>')
    document.title='每日一句 · 芽芽湾 0.18'
    if(t.part===0&&!t.correct&&!t.end)play(t)
    if(!t.correct&&t.part<2&&!t.end&&t.hint)showHint(t)
    if(!t.correct&&t.part===2&&!t.end&&t.hint){
      find('.spDemo').hidden=false
      find('[data-step=own]').disabled=true
      tip('先点「听示范」，听完再跟着读。')
    }
  }
  function begin(x,part=x.ready?x.at:0){
    const b=book(x.id)
    turn={b,id:x.id,day:read().daily.day,p:b.pages[x.index],index:x.index,k:x.word,turn:themes[x.id].turns[x.index],
      free:!x.ready,r:x.r,part,hint:x.ready&&x.r?.day===read().daily.day&&!!(x.r.help&(1<<part)),
      opts:mix([x.word,...mix(b.words.filter(k=>k!==x.word)).slice(0,x.choices-1)]),
      heard:false,correct:false,tried:new Set()}
    paint(turn)
  }
  async function send(t,kind){
    if(t.free)return
    try{
      t.r=await store.step({id:t.id,index:t.index,part:parts[t.part],kind,day:t.day})
    }catch(e){
      await base.run('home')
      throw e
    }
  }
  function allowChoices(t){
    page.querySelectorAll('.spChoice').forEach(b=>b.disabled=t.tried.has(b.dataset.step.split(':')[1]))
  }
  function play(t){
    if(!valid()||turn!==t||!audio.soundAllowed())return
    pause()
    const node=find('.spLesson')
    node.classList.add('spPlaying')
    tip(slow?'正在慢慢读…':'仔细听…')
    audio.play(String(t.index+1),'once',{rate:slow ? 0.8 : 1,stop(){
      node.classList.remove('spPlaying')
      if(valid()&&turn===t)tip('点喇叭可以再听一次。')
    },done(){
      if(!valid()||turn!==t)return
      if(t.end||t.correct){tip('还可以点英文，跟着再读一次。');return}
      t.heard=true
      if(t.part===0){
        allowChoices(t)
        tip('听到了什么？点一张图。')
      }else if(t.part===2){
        find('[data-step=echo]').disabled=false
        tip('现在换你读。读完了，点「我跟着读了」。')
      }else tip('想一想，空格里应该放哪个词？')
    }})
  }
  async function model(t){
    if(t.part>0&&!t.correct&&!t.end&&!t.hint){
      await send(t,'help')
      if(!valid())return
      t.hint=true
    }
    if(t.part===2&&!t.end){
      find('.spDemo').hidden=false
      find('[data-step=own]').disabled=true
    }
    play(t)
  }
  function sounds(t,op,i){
    const card=cards['blend-'+t.k]
    pause()
    const ticket=serial
    const say=(voiceKey,done)=>voice.play(voiceKey,false,done)
    if(op==='word')return say(t.k)
    const chunks=page.querySelectorAll('.spPhon')
    const one=n=>card.phones[n]?'sounds/'+card.phones[n]:null
    function sound(n){
      if(ticket!==serial||!valid())return
      chunks.forEach((b,j)=>b.classList.toggle('active',j===n))
      if(n>=chunks.length)return say(t.k,()=>tip('把声音连起来，读出 '+t.k+'。'))
      const next=()=>sound(n+1)
      if(one(n))say(one(n),next)
      else next()
    }
    if(op==='blend')return sound(0)
    if(!one(i))return tip('这个 e 不出声，前面的元音会变长。')
    say(one(i))
  }
  async function choose(t,k){
    if(t.part>1||t.correct||t.end||!t.opts.includes(k)||t.tried.has(k)||t.part===0&&!t.heard)return
    pause()
    if(k!==t.k){
      await send(t,'miss')
      if(!valid())return
      t.hint=true;t.tried.add(k)
      const b=find('[data-step="pick:'+k+'"]')
      b.disabled=true;b.classList.add('spRetry')
      showHint(t)
      tip('再试试，听听要找的词。')
      voice.play(t.k)
      return
    }
    await send(t,'right')
    if(!valid())return
    t.correct=true
    paint(t)
    play(t)
  }
  async function route(op,a,b){
    if(q('popup').open)q('popup').close()
    voice.unlock()
    if(op==='map'||op==='chapter'||op==='open'){
      if(turn)stop()
      const day=read().daily.day
      await store.refresh()
      if(day!==read().daily.day){await base.run('home');return alert('新的一天，回到今日任务吧。')}
      if(page.hidden)await options.act('island')
      if(op==='open')return begin(item(read(),a,Number(b)))
      return map(op==='map'?turn?.id:a)
    }
    const t=turn
    if(!t||screen()!=='step')return
    if(!valid()){await base.run('home');return}
    if(op==='mic'){pause();mic.toggle();return}
    if(mic.busy())return alert('先停止录音，听听自己的声音吧。')
    if(op==='model'||op==='slow'){
      if(op==='slow'){slow=!slow;find('.spSpeed').setAttribute('aria-pressed',String(slow))}
      return model(t)
    }
    if(['word','blend','sound'].includes(op))return sounds(t,op,Number(a))
    if(op==='family'&&(t.part===0||t.part===2)&&!t.correct&&!t.end){
      pause()
      await send(t,'help')
      if(!valid())return
      t.hint=true
      find('.spParent').innerHTML='<b lang="en">'+esc(t.p.en)+'</b><p>请家长读一遍，再请孩子'+(t.part===0?'选图。':'跟着读。')+'</p>'+
        btn('readTogether','家人读完了','spSoft')
      if(t.part===2)find('[data-step=own]').disabled=true
      tip(t.free?'和家人读一次吧。':'这次记作有帮助的练习。')
      return
    }
    if(op==='readTogether'&&find('.spParent b')){
      t.heard=true
      if(t.part===0){
        allowChoices(t)
        tip('请选出家人读到的图。')
      }else{
        find('.spDemo').hidden=false
        find('[data-step=echo]').disabled=false
        tip('读完后，点「我跟着读了」。')
      }
      find('.spParent').hidden=true
      return
    }
    if(op==='hint'){
      if(!t.hint)await send(t,'help')
      t.hint=true
      showHint(t)
      return
    }
    if(op==='pick')return choose(t,a)
    if(op==='next'&&t.correct){
      const x=item(read(),t.id,t.index)
      return begin(x,t.part+1)
    }
    if(t.part===2&&(op==='own'&&!t.hint||op==='echo'&&t.heard)){
      pause()
      await send(t,op)
      t.end=true
      paint(t)
    }
  }
  root.addEventListener('click',event=>{
    const cmd=event.target.closest?.('[data-step]')?.dataset.step
    if(cmd)guard(()=>route(...cmd.split(':')))
  })
  page.addEventListener('toggle',e=>{if(e.target.matches?.('.spRecord')&&!e.target.open)mic.clear()},true)
  const onShow=name=>{
    if(name!=='step'&&turn){stop();turn=null}
    base.onShow(name)
    if(name==='daily'){
      find('#dayRoute').insertAdjacentHTML('beforebegin',panel())
      const p=read(),x=recommend(p,cat).focus
      const rest=p.daily.topic==null&&cat.groups.some(g=>!store.island.words[g.words[0]])
      find('.dayHero .isGreeting p').textContent=rest?'今天是巩固日。复习旧词，再讲一个熟悉的故事。':'今天的目标是'+themes[x.id].goal+'。'
      if(p.daily.topic==null)find('.tRibbon .ribbonName small').textContent='今天读熟悉的主题，试试自己说一句'
    }
    if(name==='end'&&find('.result')&&find('.trophy .buttons')){
      const x=recommend(read(),cat).focus
      find('.trophy .buttons').insertAdjacentHTML('beforeend',startBtn(x,'每日一句','spSoft'))
    }
    if(name==='step'||name==='step-map'){
      root.querySelectorAll('nav button').forEach(b=>{
        const active=b.classList.contains('dayNav')
        b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))
      })
    }
  }
  return {...base,onShow,stop(){if(turn)stop();base.stop?.()},async run(op,id){
    if(op==='report'){
      await base.run(op,id)
      q('inside').insertAdjacentHTML('afterbegin','<h3>每日一句 · 成长记录</h3>'+insight()+toMap())
      return
    }
    return base.run(op,id)
  }}
}
export default {...daily,style:daily.style+style,connect,extend(Base,cat){
  cat.paced=true
  return daily.extend(Base,cat)
}}
