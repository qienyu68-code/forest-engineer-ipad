import {boards,exits,allowedStep} from './maze.mjs'
import {esc,glyph} from '../../world/club/ui.js'
import {icon} from '../../world/src/icons.js'
import {bits,games} from './rules.mjs'
import {dayNumber} from '../island/rules.mjs'

const titles=['听音捞泡泡','故事小火车','小狐狸迷宫']
const icons=['fish','locomotive','fox']
const hints=['听真人读单词，捞回 5 个泡泡','把故事画面装进车厢','带小狐狸找到故事的答案']
const dirs={ArrowUp:-7,ArrowRight:1,ArrowDown:7,ArrowLeft:-1}
const check=icon('check')
export function playground({options,audio,scene,small,fox,btn,submit,book,data,money,display,stats,guard}){
  const {q,voice,art,page,host,alert,mix,arrow,star}=options
  let mode='',sequence=0,current=-1,caught=0,heard=false
  let train=[],pool=[],drag=null,loc=14,goals=[],trail=[],walls=[]
  const screen=()=>!host.hidden&&!page.hidden&&q('gameBoard')
  const done=k=>data()[k]===(k==='catch'?31:1)
  function stop(){mode='';sequence++;drag=null}
  function menu(){
    stop()
    display('play','<div class="playIntro"><b>小狐狸的游戏站</b><span>每关首次完成得 3 颗建造星，随时可以再玩。</span></div>'+
      (audio?.huntEntry?.()||'')+
      '<div class="gameBooths">'+games.map((key,i)=>btn('game:'+key,'<span class="boothPic">'+(i===2?fox:art(icons[i]))+'</span>'+
        '<b>'+titles[i]+'</b><span>'+hints[i]+'</span><strong>'+(done(key)?'再玩一遍':'开始')+arrow+money(key)+'</strong>',key)).join('')+'</div>'+
      '<div class="tActions">'+btn('read','回到故事','pale')+btn('say','去开口说'+arrow,'primary')+'</div>')
  }
  function board(text,body,base=true){
    display('play','<div id="gameBoard" class="g'+mode+'"><div class="gameGuide">'+btn('play',icon('close'),'smallIcon')+
      '<b>'+titles[games.indexOf(mode)]+'</b><span>'+text+'</span></div>'+body+'</div>',base)
  }
  function result(gain){
    const index=games.indexOf(mode)
    const next=games.find(k=>!done(k))
    stop()
    display('play','<div class="trophy storyPrize">'+art('trophy')+'<h2>'+titles[index]+'通关！</h2>'+
      '<p>'+(gain?'赢得 '+star('+'+gain)+' 颗建造星！':'练习成功！这个游戏的星星已经进过口袋啦。')+'</p>'+
      '<div class="playMedals">'+games.map((key,i)=>'<span class="'+(done(key)?'won':'')+'">'+art(icons[i])+(done(key)?check:'')+'</span>').join('')+'</div>'+
      '<div class="tActions">'+btn('play','选游戏','pale')+
      (next?btn('game:'+next,'下一站 · '+titles[games.indexOf(next)]+arrow,'primary'):btn('say','去开口说'+arrow,'primary'))+'</div></div>')
  }

  function bubbles(){
    const words=book().words
    current=mix([0,1,2,3,4].filter(i=>!(caught&1<<i)))[0]
    const cards=mix(words).map(w=>btn('pop:'+w,small(w,87),'tBubble').replace('<button ','<button disabled aria-label="选择'+catName(w)+'" ')).join('')
    board('听到哪个词，就点装着它的泡泡。','<div class="bubbleSea"><div class="bubbleSky">'+art('sun')+btn('listen',art('speaker-high-volume')+'<span>听一听</span>','listenB primary')+
      '<b>'+bits(caught)+' / 5</b></div><div class="bubbles">'+cards+'</div>'+
      '<div class="cargo">'+art('sailboat')+words.map((k,i)=>'<span>'+(caught&1<<i?small(k,42):'')+'</span>').join('')+'</div></div>'+
      '<div class="playStatus" id="bubbleMsg" aria-live="polite">等声音播完再选。不着急，泡泡不会跑掉。</div>')
    listen()
  }
  const catName=w=>options.cat.by[w].zh
  function listen(){
    if(mode!=='catch'||!q('bubbleMsg'))return
    const ticket=++sequence
    const el=page.querySelector('.listenB span')
    el.textContent='仔细听…'
    voice.play(book().words[current],false,()=>{
      if(ticket!==sequence||!el.isConnected)return
      heard=true
      el.textContent='再听一次'
      for(const b of page.querySelectorAll('.tBubble'))if(!b.classList.contains('missed'))b.disabled=false
    })
  }
  async function pop(k){
    if(mode!=='catch'||!heard)return
    const word=book().words[current],right=word===k
    const gain=await submit('catch',current,right)
    const el=page.querySelector('[data-story="pop:'+k+'"]')
    if(!right){
      el.disabled=true;el.classList.add('missed')
      q('bubbleMsg').textContent='再听一遍，帮小狐狸找「'+catName(word)+'」。'
      return listen()
    }
    sequence++
    heard=false
    voice.stop()
    caught|=1<<current
    for(const b of page.querySelectorAll('.tBubble'))b.disabled=true
    el.classList.add('popped')
    page.querySelectorAll('.cargo span')[current].innerHTML=small(word,42)
    page.querySelector('.bubbleSky b').textContent=bits(caught)+' / 5'
    const text=small(word,46)+'<b>'+word+' · '+catName(word)+'</b>'
    q('bubbleMsg').innerHTML=text+(caught===31?btn('prize','看成果'+arrow,'primary'):btn('more','再捞一个'+arrow,'primary'))
    page.querySelector('.listenB').dataset.story='replay'
    page.querySelector('.listenB span').textContent='听 '+word
    page.querySelector('#gameBoard').dataset.earned=String(gain)
  }
  function startTrain(){
    train=[]
    pool=mix([0,2,5])
    if(pool.join('')==='025')pool.reverse()
    board('点选或拖动画面上车，从左往右排。','<div class="trainGround"><div id="wagons"></div><div id="frames"></div></div><div id="trainAsk" class="playStatus" aria-live="polite"></div>')
    renderTrain()
  }
  function renderTrain(msg=''){
    const b=book()
    const available=pool.filter(n=>!train.includes(n))
    q('frames').innerHTML=available.map(n=>{
      const word=esc(b.pages[n].en)
      const tile='<button draggable="true" class="railTile" data-story="load:'+n+'">'+scene(b,n,true,'thumb')+'<strong lang="en"'+(audio?.toolbar?' data-line="'+(n+1)+'"':'')+'>'+word+'</strong></button>'
      if(!audio)return tile
      return '<div class="voiceTile">'+tile+btn('audio:'+(n+1),audio.speak+'听句子','trainListen')+'</div>'
    }).join('')
    q('wagons').innerHTML=[0,1,2].map(i=>{
      const n=train[i]
      return '<button class="railCar" data-slot="'+i+'" '+(n==null?'aria-label="车厢 '+(i+1)+'"':'data-story="unload:'+i+'"')+'>'+
        (n==null?'<b>'+['先','再','最后'][i]+'</b>':scene(b,n,true,'thumb'))+'</button>'
    }).join('')+'<span class="engine">'+art('locomotive')+'</span>'
    q('trainAsk').innerHTML='<span>'+esc(msg||(train.length===3?'乘客到齐，发车吧！':'点已上车的画面，可以把它取下来。'))+'</span>'+
      (train.length?btn('empty','重排','pale'):'')+(train.length===3?btn('depart','出发！'+arrow,'primary'):'')
  }
  function load(n,slot=train.length){
    if(mode!=='train'||!pool.includes(n)||train.includes(n))return
    train.splice(Math.min(slot,train.length),0,n)
    renderTrain()
  }
  page.addEventListener('dragstart',e=>{
    const el=e.target.closest('.railTile')
    if(!el||mode!=='train')return
    drag=+el.dataset.story.split(':')[1]
    e.dataTransfer.setData('text/plain','picture')
  })
  page.addEventListener('dragend',()=>{drag=null})
  page.addEventListener('dragover',e=>{if(drag!=null&&e.target.closest('.railCar'))e.preventDefault()})
  page.addEventListener('drop',e=>{
    const car=e.target.closest('.railCar')
    if(!car||drag==null)return
    e.preventDefault()
    load(drag,+car.dataset.slot);drag=null
  })
  async function depart(){
    if(mode!=='train'||train.length!==3)return
    const correct=train.join(',')==='0,2,5'
    const gain=await submit('train',0,correct)
    if(!correct){
      const wrong=train.findIndex((x,i)=>x!==[0,2,5][i])
      train=train.slice(0,wrong)
      renderTrain((wrong?'开头对啦！':'想想开头。')+' 下一幅的线索是「'+catName(book().words[wrong===0?0:2])+'」。')
      return
    }
    const el=q('wagons')
    el.classList.add('departing')
    q('trainAsk').textContent='呜——故事小火车出发啦！'
    await new Promise(resolve=>setTimeout(resolve,720))
    if(el.isConnected&&mode==='train'&&screen())result(gain)
  }
  function maze(){
    const b=book()
    loc=14;trail=[]
    goals=mix(b.targets)
    walls=boards[b.group%boards.length]
    board('用方向键，或点小狐狸旁边亮起的路。','<div class="mazeLayout"><div id="mazeCells" aria-label="故事迷宫"></div><aside>'+
      (audio?audio.phrase('ask',audio.speak+esc(b.question),'storyEn mazeListen',b.question):'<b class="storyEn">'+esc(b.question)+'</b>')+'<p>'+esc(b.prompt)+'</p>'+
      '<div class="tArrows">'+Object.keys(dirs).map((k,i)=>btn('move:'+k,['↑','→','↓','←'][i],'dir'+i)).join('')+'</div>'+
      btn('hint','想一想结局','pale')+'<p id="mazeHint" role="status"></p></aside></div>')
    paintMaze()
  }
  const allowed=to=>allowedStep(loc,to,walls)
  function paintMaze(){
    const alt={turtle:'海龟',ball:'球',rainbow:'彩虹',crab:'螃蟹'}
    q('mazeCells').innerHTML=Array.from({length:35},(_,i)=>{
      const target=goals[exits.indexOf(i)]
      const blocked=walls.includes(i),can=allowed(i)
      const cls=i===loc?'player':blocked?'wall':target?'portal':''
      const desc=target?alt[target]||catName(target):i===loc?'小狐狸':blocked?'树丛':'小路'
      return '<button class="'+cls+(can?' step':'')+(trail.includes(i)?' trace':'')+'" data-story="cell:'+i+'" aria-label="'+desc+'" '+(can?'':'disabled')+'>'+
        (i===loc?fox:blocked?art('deciduous-tree'):target?small(target,65):can?'•':'')+'</button>'
    }).join('')
  }
  async function move(to){
    if(mode!=='maze'||!allowed(to))return
    if(exits.includes(to)){
      const ok=goals[exits.indexOf(to)]===book().targets[0]
      const gain=await submit('maze',0,ok)
      if(!ok){
        q('mazeHint').textContent='差一点！想想最后一幅图，也可以点提示。'
        return
      }
      return result(gain)
    }
    trail.push(loc);trail=trail.slice(-20)
    loc=to;paintMaze()
  }
  window.addEventListener('keydown',e=>{
    if(mode!=='maze'||!screen()||q('popup').open||!Object.hasOwn(dirs,e.key)||e.ctrlKey||e.altKey||e.metaKey)return
    e.preventDefault()
    guard(()=>route('move',e.key))
  })
  function route(cmd,arg){
    if(dayNumber()!==options.store.profile.daily.day)return alert('回今日任务看看新的故事吧！')
    switch(cmd){
      case 'game':
        mode=arg
        if(arg==='catch'){
          caught=data().catch===31?0:data().catch
          heard=false
          return bubbles()
        }
        if(arg==='train')return startTrain()
        if(arg==='maze')return maze()
        return
      case 'listen':return listen()
      case 'replay':return voice.play(book().words[current])
      case 'pop':return pop(arg)
      case 'prize':return result(+q('gameBoard').dataset.earned)
      case 'more':return bubbles()
      case 'load':return load(+arg)
      case 'unload':train.splice(+arg,1);return renderTrain()
      case 'empty':train=[];return renderTrain()
      case 'depart':return depart()
      case 'cell':return move(+arg)
      case 'move':return move(loc+dirs[arg])
      case 'hint':q('mazeHint').innerHTML=small(book().targets[0],44)+(audio?audio.phrase('answer',audio.speak+esc(book().answer),'storyEn mazeListen',book().answer):esc(book().answer));return
    }
  }
  return {menu,route,stop}
}
