import stories from 'offline:stories'
import style from './style.css'
import {extend} from './store.mjs'
import {progress} from './rules.mjs'
import {dayNumber,dateTag,bonus,plan} from '../island/rules.mjs'
import {cards,reward,status} from '../letters/rules.mjs'
import {names as games,pending} from '../../world/club/learning.js'
import {icon} from '../../world/src/icons.js'
import {glyph,esc} from '../../world/club/ui.js'
import {edition} from '../courses.mjs'

const labels={names:'字母乐园',phonics:'自然拼读',words:'单词探险',book:'绘本时光'}
const whyBook={first:'第一次读这本故事',resume:'接着上次没读完的画面',retry:'再试一次上次做错的题',due:'这本书有一道题该复习了',again:'重读熟悉的故事'}
const tile=chars=>'<span class="blockLetters" aria-hidden="true">'+[...chars].map(c=>'<i>'+c+'</i>').join('')+'</span>'
const dayTitle=d=>{
  const date=new Date(d*86400000)
  return (date.getUTCMonth()+1)+' 月 '+date.getUTCDate()+' 日　星期'+'日一二三四五六'[date.getUTCDay()]
}
const soundArt='<svg class="music" viewBox="0 0 106 85" aria-hidden="true"><path d="M19 52V39a34 34 0 0 1 68 0v13" fill="none" stroke="#5543a4" stroke-width="10"/><path d="M19 45V39a34 34 0 0 1 68 0v6" fill="none" stroke="#9977ee" stroke-width="10"/><path d="M24 21Q37 -1 64 6" fill="none" stroke="#ccb5ff" stroke-width="4" stroke-linecap="round"/><g id="dayEar"><rect fill="#6954bb" x="6" y="38" width="26" height="36" rx="12"/><rect fill="#9375df" x="6" y="38" width="21" height="33" rx="11"/><rect fill="#543d99" x="21" y="33" width="14" height="45" rx="7"/><rect fill="#ffae34" x="21" y="33" width="10" height="41" rx="5"/><path d="M12 52v-3l2-4" stroke="#cfb8ff" stroke-width="4" stroke-linecap="round"/></g><use href="#dayEar" transform="translate(106) scale(-1 1)"/><path d="M43 51v9m7-15v21m7-28v32m7-21v12" stroke="#895bdb" stroke-width="4" stroke-linecap="round"/></svg>'
const clock='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg>'
const calendar='<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-9 5v1m4-1v1m-8-1v1"/></svg>'

function connect(options){
  const {root,q,page,show,warning,store,alert,modal,voice,art,button,star,arrow,cat,act,cove,school,start,review,footer,screen}=options
  const nav=root.querySelector('nav')
  nav.insertAdjacentHTML('afterbegin',button('day:home',art('compass')+'今日任务','dayNav'))
  root.querySelector('.bar').classList.add('dayHeader')
  const dailyNav=nav.querySelector('.dayNav'),wordNav=nav.querySelector('[data-act=island]')
  const desk=document.createElement('div')
  desk.id='dayDesk';desk.hidden=true
  q('readerbar').append(desk)
  let first=true,returning=false,playing=false,shownDay=0,signature=''
  const tales=stories?.connect(options,()=>run('home'))
  const state=()=>(stories?.dailyState||progress)(store.profile,cat)
  const route=()=>store.profile.daily
  const model=()=>JSON.stringify([route(),store.profile.island,store.profile.letters,store.profile.today,store.profile.studies,store.profile.tales,store.profile.trail,store.profile.steps])
  const goBay='<button data-act="world" class="white">'+glyph('cube')+'去芽芽湾</button>'
  const nameOf=ids=>ids.map(k=>cards[k].base.toUpperCase()).join(' · ')
  const soundsOf=ids=>ids.map(k=>cards[k].kind==='blend'?cards[k].base:cards[k].focus).join(' · ')
  function caption(t){
    if(!t.total)return '今天可以休息'
    if(t.id==='names')return nameOf(route().names)
    if(t.id==='phonics')return soundsOf(route().phonics)
    if(t.id==='book'&&tales)return tales.title()
    if(t.id==='book')return esc(edition(route().book.work).title)
    if(route().topic==null)return '复习 '+route().review.length+' 个词'
    return cat.groups[route().topic].title
  }
  function tip(t){
    if(!t.total)return '也可以自由练一练'
    if(t.id==='names')return '听字母名，配大小写'
    if(t.id==='phonics'){
      const types=route().phonics.map(id=>cards[id].kind)
      return types.includes('blend')?types.includes('sound')?'先听字母音，再拼单词':'听音合词，动手拆拼':'听发音，找对应字母'
    }
    if(t.id==='words'){
      const n=route().review.length
      return [n?'复习 '+n+' 词':'',route().topic!=null?'新学 5 词':''].filter(Boolean).join(' · ')||'听音选图，看图认词'
    }
    if(tales)return '读绘本 · 玩一玩 · 开口说'
    return (route().book.again?'重读':'听读')+' 5 幅 · '+games[route().book.game]
  }
  function coinsLeft(t){
    if(t.id==='book'){
      if(tales)return t.points
      const {work,game}=route().book
      return t.solved||store.island.books[work+'/'+game]?0:3
    }
    if(t.id==='words')return t.left.reduce((n,k)=>n+bonus(store.island.words[k]?.level||0),0)
    return t.left.reduce((n,k)=>n+reward(cards[k],store.letters.records[k]?.level||0),0)
  }
  function picture(id){
    if(id==='names')return tile(route().names.length?nameOf(route().names).replaceAll(' · ',''):'ABC')
    if(id==='phonics')return soundArt
    if(id==='words'){
      const group=cat.groups[route().topic]
      const set=(group?.words||route().review).slice(0,3)
      return set.length?'<span class="dayAnimals">'+set.map(k=>art(cat.by[k].art)).join('')+'</span>':art('backpack')
    }
    if(tales)return tales.cover()
    const work=route().book.work
    const cover=root.querySelector('.volume[data-act="volume-'+work+'"] .cover')
    return cover?'<span class="dayBook">'+cover.outerHTML+'</span>':art('books')
  }
  function card(t,i,next){
    const active=next===t,complete=t.total>0&&t.done===t.total
    const points=coinsLeft(t)
    const play=t.id==='book'?'去阅读':t.id==='words'&&t.due.length?'去复习':'去闯关'
    const cta=complete?'已通关':!t.total?'自由练习':t.done?'继续':play
    return '<button class="dayCard '+t.id+(complete?' checked':'')+(active?' upcoming':'')+'" data-w="day:go:'+t.id+'">'+
      '<span class="dayArt"><span class="dayNo">'+(complete?icon('check'):'0'+(i+1))+'</span>'+picture(t.id)+
      (points?'<span class="earnChip">'+star('+'+points)+'</span>':'')+'</span>'+
      '<span class="dayBody"><b>'+labels[t.id]+'</b><span class="dayTarget">'+caption(t)+'</span><small>'+tip(t)+'</small></span>'+
      '<span class="dayBottom">'+(t.total?'<span class="smallSteps">'+t.done+' / '+t.total+(t.id==='book'?' 项':'')+'</span>':'')+
      '<strong>'+cta+(complete?icon('check'):arrow)+'</strong></span></button>'
  }
  function home(){
    const r=route(),{list,next,total,done,stars,story}=state()
    const complete=!next,started=list.some(t=>t.done)||stars
    playing=false;shownDay=r.day;signature=model()
    document.title='今日任务 · 芽芽湾 '+(stories?.version||'0.10')
    const primary=complete?'<button data-act="world" class="primary">'+glyph('cube')+'去芽芽湾建造'+arrow+'</button>':
      button('day:go:next',(started?'继续':'开始')+' · '+labels[next.id]+arrow,'primary')
    const headline=complete?'小探险家，今天通关啦！':started?'小探险家，接着探险吧！':'小探险家，出发吧！'
    const intro=complete?'带上建造星和材料，去芽芽湾盖新建筑吧！':'闯关收集建造星，给芽芽湾添一块积木吧！'
    const collect=!tales&&story.done===story.total&&pending(store.profile.studies[r.book.work]).length
      ?button('day:collect',glyph('box')+'领本册材料','dayCollect gold'):''
    const time=list.filter(t=>t.total).length*5+(tales?5:0)
    show('daily',warning()+'<div class="isHero dayHero"><div class="waves"></div><div class="skyBits"></div>'+
      '<img class="cove" alt="小狐狸在芽芽湾的星星灯塔等你" src="'+cove+'"><div class="isGreeting">'+
      '<div class="todayDate">'+calendar+dayTitle(r.day)+'<span></span>'+clock+'约 '+time+' 分钟</div><h1>'+headline+'</h1><p>'+intro+'</p>'+
      '<div class="buttons">'+primary+(complete?button('day:report','看看今天的收获','white'):goBay)+'</div></div></div>'+
      '<section id="dayRoute"><div class="dayHeading"><h2><span class="dot"></span>今日闯关</h2>'+
      '<div class="dayCount"><b>'+done+' / '+total+' 关</b><span class="dayMeter" aria-hidden="true">'+list.filter(t=>t.total).map(t=>'<i style="--pct:'+Math.round(100*t.done/t.total)+'%"></i>').join('')+'</span></div>'+
      '<span class="dayEarned">'+art('star')+'今天已赚 <b>'+stars+'</b> 星</span></div>'+
      '<div class="dayRows">'+list.map((t,i)=>card(t,i,next)).join('')+'</div></section>'+
      (tales?tales.ribbon(story):'')+
      '<div class="dayNote">'+art(complete?'trophy':'fox')+'<span>'+(complete?'今天的任务完成了，明天再来探险。':'可以分几次玩，答过的题会自动记下。')+'</span>'+collect+
      button('day:report','任务安排与记录'+arrow,'dayReport')+'</div>'+footer())
  }
  function report(){
    const r=route(),s=state(),a=store.letters,w=store.island,{known,due}=plan(w,cat)
    const group=cat.groups[r.topic]
    const level=k=>status(a,k).known
    const list=(ids,display)=>ids.length?display(ids):'暂无'
    const rep=ids=>ids.filter(id=>a.records[id]?.level&&a.records[id].due<=r.day||a.records[id]?.last===r.day&&a.records[id].level>1)
    const describe=ids=>ids.map(k=>cards[k].base+(a.records[k]?.miss?'（练过错题）':'')).join('、')
    const log=tales?tales.history(s):[{day:r.day,done:s.done,total:s.total,work:r.book.work,stars:s.stars},...r.recent]
    const weak=r.review.filter(k=>w.words[k]?.fix||w.words[k]?.mistakes)
    modal('任务安排与记录',(tales?'<p>北京时间每天更新。字母、拼读和单词各约 5 分钟，故事探险约 10 分钟。可以分开玩，没做完不扣星。</p>':'<p>北京时间每天更新。每关预留约 5 分钟，可以换顺序，也可以分几次完成。没做完不扣星。</p>')+
      '<h3>字母 · 已过关 '+level('name')+' / 26</h3><p>今天 '+list(r.names,nameOf)+'。先补未过关和到期项目，再认识新字母。复习项有 '+list(rep(r.names),describe)+'。</p>'+
      '<h3>自然拼读 · 辨音 '+level('sound')+' / 26　拼词 '+level('blend')+' / 30</h3><p>今天 '+list(r.phonics,soundsOf)+'。先学字母音，再用熟悉的音拼词。复习项有 '+list(rep(r.phonics),describe)+'。</p>'+
      '<h3>单词 · 已过关 '+known+' / 100</h3><p>'+(group?'第 '+(group.stage+1)+' 阶「'+group.title+'」每天最多 5 个新词。':(cat.groups.some(g=>!w.words[g.words[0]])?'今天是巩固日，先复习熟悉的词组，明天再看学习情况。':'所有主题都已开启。'))+
      (r.review.length?'本次复习 '+r.review.join('、')+'。'+(weak.length?'曾经答错的词有 '+weak.join('、')+'。':''):'今天没有安排旧词。')+
      (due.length>s.words.due.length?'还有 '+(due.length-s.words.due.length)+' 个词可在单词岛复习。':'')+'</p>'+
      (tales?tales.reason(s):'<h3>绘本 · '+esc(edition(r.book.work).title)+'</h3><p>'+whyBook[r.book.reason]+'。'+(r.book.again?'重读 5 幅。':'上次读过的画面算数。')+'完成「'+games[r.book.game]+'」就好。</p>')+
      '<h3>建造星</h3><p>卡片右上角是还能获得的星。通过游戏自动入账。重复练习不重复发星。点顶部星星查看收支和规则。</p>'+
      '<h3>最近的学习日</h3><table class="studyGrid"><thead><tr><th>日期</th><th>通关</th><th>获得</th><th>安排的绘本</th></tr></thead><tbody>'+
      log.map(v=>'<tr><th>'+dateTag(v.day).slice(5)+'</th><td>'+v.done+' / '+v.total+'</td><td>'+v.stars+' ★</td><td>'+(v.key?tales.name(v.key):esc(edition(v.work).title))+'</td></tr>').join('')+
      '</tbody></table><p class="localHint">只记录打开过的日子。完成数按真实过关记录计算，不要求连续打卡。</p>')
  }
  function onShow(name){
    const active=name==='daily'
    for(const [el,on] of [[dailyNav,active],[wordNav,!active]]){
      el.classList.toggle('active',on)
      el.setAttribute('aria-pressed',String(on))
    }
    tales?.onShow(name)
    if(!playing)return
    if(!['letters','flash','quiz','end'].includes(name)){playing=false;return}
    const exit=page.querySelector('.wPlayHead button.smallIcon')
    if(exit){exit.dataset.w='day:home';exit.setAttribute('aria-label','返回今日任务')}
    const bottom=page.querySelector('.abcDone .abcButtons,.trophy .buttons')
    if(bottom){
      const current=state(),next=current.list.find(t=>t.id===playing&&t.done<t.total)||current.next
      bottom.innerHTML=button('day:home','回今日任务','pale')+
        (next?button('day:go:'+(next.id===playing?playing:'next'),'继续 · '+labels[next.id]+arrow,'primary'):'<button data-act="world" class="primary">'+glyph('cube')+'去建造</button>')
    }
  }
  function refresh(){
    if(!route())return
    if(tales)return tales.refresh()
    const {work,game}=route().book
    desk.hidden=q('readerbar').hidden||store.work!==work
    if(desk.hidden)return
    const {missing,solved}=state().story
    const goPage=missing[0]
    const same=nav.querySelector('[data-act=read].active')&&store.study.page===goPage
    const inGame=nav.querySelector('[data-act=game].active')&&q('reader').shadowRoot?.querySelector('[data-round="'+game+'"].primary')
    const label=goPage?same?'听完或确认自读':'读第 '+goPage+' 幅':solved?'绘本过关啦！':inGame?'试着答一答':'去答题'
    const lead=goPage?'听读 '+(5-missing.length)+' / 5':games[game]
    const link=same||inGame&&!solved?'<span>'+label+'</span>':button(solved&&!goPage?'day:home':'day:go:book',label+arrow,'dayMove')
    desk.innerHTML='<div class="wrap">'+button('day:home','今日任务')+'<b>'+lead+'</b>'+link+'</div>'
  }
  if(!tales)new MutationObserver(refresh).observe(q('desk'),{childList:true})
  function open(wordHome){
    const today=first||returning
    first=returning=false
    playing=false
    if(today)home()
    else wordHome()
  }
  async function run(op,id){
    if(op==='home'){
      returning=true
      try{return await act('island')}finally{returning=false}
    }
    if(op==='report')return report()
    if(tales&&op==='tale')return tales.run(id)
    if(op==='collect'){
      const work=route().book.work
      if(store.work!==work)await act('volume-'+work)
      await act('send')
      return home()
    }
    if(op!=='go')return
    voice.unlock()
    const day=route().day
    await store.refresh()
    if(day!==route().day||screen()==='daily'&&shownDay!==day){
      await run('home');return alert('新的一天，今天的任务已经排好啦。')
    }
    const {next,list}=state()
    const t=id==='next'?next:list.find(v=>v.id===id)
    if(!t)return run('home')
    if(t.id==='book'){
      if(tales)return tales.run(t.section==='end'?'read':'resume')
      const {work,game}=route().book
      if(store.work!==work)await act('volume-'+work)
      if(t.missing.length)return act('read'+t.missing[0])
      if(!t.solved)return act('game'+game)
      return act('read1')
    }
    if(page.hidden)await act('island')
    if(!t.total||t.done===t.total){
      if(t.id==='words')return act('island')
      return school.run('map',t.id==='names'?'name':route().phonics.some(id=>cards[id].kind==='blend')?'blend':'sound')
    }
    playing=t.id
    if(t.id==='words')return t.due.length?review(t.due):start(route().topic)
    const k=cards[t.left[0]].kind
    return school.lesson(t.left.filter(id=>cards[id].kind===k))
  }
  function onFocus(){
    if(screen()!=='daily'||page.hidden)return false
    if(signature!==model())home()
    return true
  }
  setInterval(()=>{
    if(!page.hidden&&!document.hidden&&screen()==='daily'&&dayNumber()!==shownDay&&!q('popup').open)run('home').catch(()=>alert('请重新打开今日任务。'))
  },30000)
  return {open,onShow,onFocus,run,refresh,stop:tales?.stop,landing:tales?()=>run('home'):null}
}
export default {connect,stories:!!stories,version:stories?.version||'0.10',
  extend:stories?(Store,cat)=>stories.extend(extend(Store,cat),cat):extend,style:style+(stories?.style||'')}
