import wordplay from '../wordplay/app.js'
import {esc,glyph} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import {speak} from '../listen/app.js'
import {prompts,scenes,puzzles} from './prompts.mjs'
import {modes,titles,count,first,result,bit,income} from './rules.mjs'
import {extend} from './store.mjs'
import {puzzle} from './puzzle.js'
import puzzleCSS from './puzzle.css'
import style from './style.css'

const symbols=['headphone','puzzle-piece','microphone']
const labels=['开头','接着','最后']
const guides={
  red:'看画纸最上面的那滴颜料',tree:'找小岛上新出现的东西',eyes:'看画纸右边的小图',
  shirt:'看飞起来的那件大衣物',one:'数一数，有几颗星星',wood:'看小屋上方新添的东西',
  seed:'看土里长出的东西',milk:'看右边递过来的食物',hammer:'看机器人旁边的东西'
}
const btn=(op,label,cls='',attr='')=>'<button type="button" class="'+cls+'" data-story="quest:'+op+'" '+attr+'>'+label+'</button>'
const tick=icon('check')
const dots=n=>'<span class="qDots" aria-hidden="true">'+[0,1,2].map(i=>'<i class="'+(i<n?'filled':'')+'"></i>').join('')+'</span>'
const left=state=>6-3*Number(state.listen===3)-3*Number(state.build===3)
const stageTitle=mode=>titles[modes.indexOf(mode)]
const retryList=b=>modes.slice(0,2).flatMap(mode=>[0,1,2].map(n=>({mode,n}))).filter(({mode,n})=>b.review&bit(mode,n))
const qkey=(mode,id,n)=>mode==='listen'?scenes[id][n]:mode==='build'?puzzles[id][n]:prompts[id][n].i
const line=(b,i)=>'<div class="qLine" lang="en" data-line="'+(i+1)+'">'+esc(b.pages[i].en)+'</div>'
const again=(label='再听一遍')=>btn('hear',speak+label,'qHear primary')
const reel='<svg viewBox="0 0 80 72" class="qReel" aria-hidden="true"><rect x="8" y="18" width="66" height="48" rx="9" fill="#155672"/><path d="M8 27h66v9H8z" fill="#1b405c"/><g fill="#fff3c9"><path d="M19 27h10l-7 9H12zm20 0h10l-7 9H32zm20 0h10l-7 9H52z"/></g><g transform="rotate(-12 8 24)"><rect x="7" y="12" width="66" height="12" rx="4" fill="#1b405c"/><path d="M12 12h10l7 12H19zm20 0h10l7 12H39zm20 0h10l7 12H59z" fill="#fff3c9"/></g><path d="m41 37 4.4 8 9.4 1.4-6.9 6.5 1.7 9.2-8.6-4.6-8.6 4.6 1.7-9.2-6.9-6.5 9.4-1.4z" fill="#ffcf44"/></svg>'

function connect(options,mic,current,reader){
  const audio=wordplay.connect(options,mic,current,reader)
  const {page,root,voice,alert,cat,store,mix,art,star,arrow,button}=options
  function quest({book,day,scene,small,fox,display,back,stopGames}){
    let s=null,slow=false
    const find=sel=>page.querySelector(sel)
    const state=(b=book())=>result(store.profile,b.id)
    const picture=i=>scene(book(),i,true,'thumb')
    const earned=d=>income(store.profile.trail,d)
    const badge=(mode,r)=>r[mode]===3?tick+' 已完成':mode==='tell'?'自己讲':star('+3')
    function entry(b){
      const r=state(b)
      return reel+'<span><b>绘本闯关</b><small>听句选图　拼句子　看图复述</small></span>'+
        '<strong>'+(count(r)===9?'再玩一次':(count(r)?'继续闯关':'开始闯关'))+arrow+'</strong>'
    }
    function daily(b){return button('day:tale:quest',entry(b),'qEntry qDaily')}
    function shelf(b){
      const r=state(b),retry=retryList(r).length
      if(!retry&&!count(r))return ''
      return '<small class="qShelf">绘本闯关 '+count(r)+' / 9'+(retry?'　再练 '+retry+' 题':'')+'</small>'
    }
    function report(b){
      const r=state(b)
      return '<h3>绘本闯关 · '+esc(b.zh)+'</h3><p>'+modes.map(k=>stageTitle(k)+' '+r[k]+' / 3').join('　')+
        '。本书共获得 '+(6-left(r))+' 颗星，建议再练 '+retryList(r).length+' 题。</p>'+
        '<p>这是选做活动。前两关每本首次完成各得 3 星。复述只记孩子的自评，不保存声音。</p>'
    }
    function onShow(name){
      if(!find('.qBoard'))s=null
      if(find('.qMap,.qBoard'))displayDailyTab()
      if(name==='story-play'&&find('.playIntro'))find('.playIntro').insertAdjacentHTML('beforebegin',btn('menu',entry(book()),'qEntry'))
      if(name==='story-read'){
        const bar=find('#storyFlow')
        if(bar)bar.insertAdjacentHTML('beforebegin',btn('menu',reel+'绘本闯关'+arrow,'qAccess'))
      }
      if(name==='story-say'||name==='story-end')find('.taleWords')?.insertAdjacentHTML('beforebegin',btn('menu',entry(book()),'qEntry qAfter'))
    }
    function displayDailyTab(){
      const tab=find('.storyTabs [data-story=play]')
      if(tab)tab.innerHTML=glyph('game')+'日常游戏 <small>'+tab.querySelector('small').textContent+'</small>'
    }
    function suspend(){
      audio.stop()
      voice.stop()
      mic.pause()
    }
    function clear(){
      suspend()
      mic.clear()
      stopGames()
    }
    function menu(){
      clear()
      s=null
      const b=book(),r=state(),next=first(r)
      const intro=scenes[b.id][0],middle=prompts[b.id][1].i
      const pictureIds=[intro,puzzles[b.id].find(i=>i!==intro&&i!==middle&&i<5)??scenes[b.id].find(i=>i!==intro&&i!==middle),middle]
      const activities=modes.map((mode,k)=>{
        const i=pictureIds[k]
        const action=r[mode]===3?'再来一次':r[mode]?'继续':'开始'
        return btn('start-'+mode,
          '<span class="qPreview">'+picture(i)+'<span>'+art(symbols[k])+'</span></span>'+
          '<span class="qCardText"><b>'+titles[k]+'</b><small>'+['听一句，找出对应的画面','把词块排成听到的句子','看三幅图，讲自己的故事'][k]+'</small>'+
          '<span class="qCount">'+dots(r[mode])+r[mode]+' / 3</span><strong><span>'+action+arrow+'</span>'+badge(mode,r)+'</strong></span>',
          'qStage qStage'+k+(mode===next?' qSuggest':''))
      }).join('')
      const review=retryList(r)
      const extra=review.length?btn('retry',art('magnifying-glass-tilted-left')+'再练一练 · '+review.length+' 题','qFix'):''
      display('play','<section class="qMap"><div class="qWelcome">'+reel+'<div><h2>绘本闯关</h2><p>'+
        (next?'推荐先玩「'+stageTitle(next)+'」':'三关都完成啦！讲给家人听吧。')+
        '</p></div><span class="qStars">'+(left(r)?'本书还可得 '+star(left(r)):'本书已得 '+star(6))+'</span></div>'+
        '<div class="qStages">'+activities+'</div>'+
        '<div class="qFooter">'+btn('back',glyph('book')+'回绘本','pale')+extra+
        (next?'<span>不计时，可分几次玩</span>':btn('album',glyph('talk')+'连起来讲','primary'))+'</div></section>')
    }
    function frame(body,t,finish=false){
      const k=modes.indexOf(t.mode)
      const top='<div class="qBar">'+btn('menu',icon('close')+'选关','qExit')+
        '<h2>'+art(symbols[k])+(t.practice?'再练 · ':'')+titles[k]+'</h2><span class="qIndex">'+
        (finish?tick+' 完成':(t.n+1)+' / 3')+'</span></div>'
      display('play','<section class="qBoard qMode'+k+'" data-mode="'+t.mode+'" data-step="'+t.n+'">'+top+
        '<div class="qBody">'+body+'</div></section>')
    }
    function currentBoard(t){return t===s&&t.book===book()&&find('.qBoard')}
    function valid(t){return currentBoard(t)&&!document.hidden}
    function hear(i=s?.i){
      const t=s
      if(!t||!valid(t)||!audio.soundAllowed())return
      const board=find('.qBoard')
      audio.stop()
      board.classList.add('qPlaying')
      audio.play(String(i+1),'once',{
        rate:slow?.8:1,
        stop:()=>board.classList.remove('qPlaying'),
        done:()=>{
          if(!valid(t)||t.phase!=='question'||t.mode!=='listen')return
          t.heard=true
          for(const b of board.querySelectorAll('.qChoice'))if(!t.tried.has(+b.dataset.photo))b.disabled=false
          const note=find('.qNote')
          if(note&&!t.tried.size&&!t.help)note.textContent='轮到你了，点一张图吧！'
        }
      })
    }
    function word(token){
      if(!audio.soundAllowed())return
      const key=token.toLowerCase().replaceAll('’',"'")
      audio.stop()
      mic.pause()
      voice.play(cat.by[key]?key:['crab','drum','bath'].includes(key)?'words/'+key:'demo/'+key)
    }
    function send(t,kind){
      return store.adventure({id:t.book.id,mode:t.mode,n:t.n,kind,day:day(),help:t.help})
    }
    async function miss(t){t.help=true;await send(t,'miss')}
    function listening(t){
      const hint=guides[t.book.id]||'听小狐狸的声音，找一找是哪幅画'
      return '<div class="qListen"><div class="qDirector"><span>'+fox+'</span><div><b>'+hint+'</b>'+
        '<div class="qTools">'+again()+btn('slow','慢慢听 · 0.8×','qSlow','aria-pressed="'+slow+'"')+
        btn('hint','小提示','qHint')+'</div></div></div>'+
        '<div class="qChoices">'+mix(scenes[t.book.id]).map((i,n)=>btn('pick-'+i,
          picture(i)+'<span>'+'ABC'[n]+'</span>','qChoice','disabled data-photo="'+i+'" aria-label="图 '+'ABC'[n]+'"')).join('')+'</div>'+
        '<div class="qNote" role="status">先听完这一句，没听清可以再听。</div></div>'
    }
    async function pick(t,i){
      if(!t.heard||t.tried.has(i)||!scenes[t.book.id].includes(i))return
      if(t.i===i)return complete(t)
      await miss(t)
      if(!currentBoard(t))return
      t.tried.add(i)
      const b=find('.qChoice[data-photo="'+i+'"]')
      b.disabled=true
      b.classList.add('qTry')
      find('.qNote').textContent='再听一次，留意句子里说的东西。'
      hear()
    }
    function speech(t){
      const p=prompts[t.book.id][t.n]
      return '<div class="qTell"><div class="qStill">'+picture(t.i)+'<b>'+labels[t.n]+'</b></div>'+
        '<div class="qSpeak"><h3>'+esc(p.clue)+'</h3><p>用英语讲一讲，说一个词也可以。</p>'+
        '<div class="qTools">'+btn('hint','给我线索','qHint')+again('听示范')+'</div>'+
        '<div class="qCue" hidden>'+esc(p.hint)+'</div><div class="qDemo" hidden>'+line(t.book,t.i)+'</div>'+
        mic.panel()+btn('said','这一幅我讲好啦'+arrow,'qSaid primary')+'</div></div>'+
        '<p class="qPrivacy">自己决定什么时候继续。录音可选，仅供当前画面回听。</p>'
    }
    function launch(mode,n,practice=false){
      if(!modes.includes(mode)||n>2||n<0)return
      clear()
      const b=book(),i=qkey(mode,b.id,n)
      const t=s={book:b,mode,n,i,phase:'question',practice,help:false,tried:new Set(),heard:false}
      if(mode==='build')t.game=puzzle({book:b,i,options,small,scene,hear:()=>hear(),word,
        miss:()=>miss(t),complete:()=>complete(t)})
      frame(mode==='listen'?listening(t):mode==='build'?t.game.render():speech(t),t)
      if(mode!=='tell')hear()
    }
    async function complete(t){
      if(!valid(t)||t.phase!=='question'||mic.busy())return
      clear()
      const gain=await send(t,t.mode==='tell'?'said':'right')
      if(!currentBoard(t))return
      t.phase='feedback'
      const b=t.book,p=b.pages[t.i],last=t.n===2
      const title=t.mode==='tell'?'谢谢你讲给我听！':t.mode==='listen'?'画面找对啦！':'句子拼好啦！'
      const action=t.practice?'回选关':!last?'下一幅':t.mode==='listen'?'去拼句子':t.mode==='build'?'去看图复述':'连起来讲'
      frame('<div class="qFeedback"><div class="qStill">'+picture(t.i)+'</div><div class="qReply"><h3>'+title+'</h3>'+
        (gain?'<div class="qGain">本关首次完成，获得 '+star('+'+gain)+' 颗建造星</div>':last&&t.mode!=='tell'?'<div class="qGain">这关的建造星已领过啦</div>':'')+
        line(b,t.i)+'<p>'+esc(p.meaning)+'</p>'+
        (t.help?'<div class="qPractice">这题收进了「再练一练」，下次试试自己答。</div>':t.practice?'<div class="qPractice">这次自己答对了！这题已从「再练一练」移出。</div>':'')+
        '<div class="qTools">'+again(t.mode==='tell'?'听示范':'再听一遍')+
        btn('next',action+arrow,'qNext gold')+'</div></div></div>',t,last)
      if(t.mode!=='tell')hear()
    }
    function album(){
      if(state().tell!==3)return
      clear()
      const b=book(),items=prompts[b.id]
      s={mode:'tell',book:b,n:2,phase:'album'}
      frame('<div class="qAlbum"><h3>把三幅图连起来，讲给家人听吧！</h3><div class="qFrames">'+items.map(({i},n)=>
        '<div><div class="qStill">'+picture(i)+'<b>'+labels[n]+'</b></div>'+btn('sample-'+n,speak+'听这一句','qSample')+
        '<div class="qDemo" hidden>'+line(b,i)+'</div></div>').join('')+'</div>'+mic.panel()+
        '<p class="qPrivacy">录音只留在这里，离开页面就清除。</p><div class="qTools">'+btn('back',glyph('book')+'回绘本','pale')+
        btn('menu','再玩一关','primary')+'<button data-act="world" class="gold">'+glyph('cube')+'去芽芽湾</button></div></div>',s,true)
    }
    function start(mode){launch(mode,state()[mode]===3?0:state()[mode])}
    async function route(arg){
      if(mic.busy()&&!['menu','back'].includes(arg))return alert('先停止录音，再继续吧。')
      if(arg==='menu')return menu()
      if(arg==='back'){clear();return back()}
      if(arg==='album')return album()
      if(arg==='retry'){
        const item=retryList(state())[0]
        if(item)return launch(item.mode,item.n,true)
        return
      }
      if(arg.startsWith('start-'))return start(arg.slice(6))
      const t=s
      if(!t||!valid(t))return
      if(t.phase==='album'){
        if(/^sample-[012]$/.test(arg)){
          const n=+arg.at(-1)
          page.querySelectorAll('.qDemo')[n].hidden=false
          hear(prompts[t.book.id][n].i)
        }
        return
      }
      if(arg==='hear'){
        if(t.mode==='tell'&&find('.qDemo'))find('.qDemo').hidden=false
        slow=false
        find('.qSlow')?.setAttribute('aria-pressed','false')
        return hear()
      }
      if(t.phase==='feedback'){
        if(arg!=='next')return
        if(t.practice)return menu()
        if(t.n<2)return launch(t.mode,t.n+1)
        if(t.mode==='tell')return album()
        return start(modes[modes.indexOf(t.mode)+1])
      }
      if(t.mode==='build'){
        if(arg==='clue')t.help=true
        return t.game.route(arg)
      }
      if(t.mode==='tell'){
        if(arg==='hint'){find('.qCue').hidden=!find('.qCue').hidden;return}
        if(arg==='said')return complete(t)
        return
      }
      if(arg==='slow'){
        slow=true
        find('.qSlow').setAttribute('aria-pressed','true')
        return hear()
      }
      if(arg==='hint'){
        t.help=true
        find('.qNote').textContent='线索 · '+t.book.pages[t.i].meaning
        return
      }
      if(/^pick-[0-4]$/.test(arg))return pick(t,+arg.at(-1))
    }
    return {daily,shelf,report,menu,route,onShow,suspend,earned}
  }
  return {...audio,quest}
}
export default {connect,version:'0.15',style:wordplay.style+style+puzzleCSS,extend,earned:(p,d)=>income(p.trail,d)}
