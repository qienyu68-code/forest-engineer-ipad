import {materials,places,surface,resources} from './land.js'
import {deeds,fresh,pinTypes} from './simulation.js'
import {View} from './view.js'
import {Library} from './library.js'
import {tile,landscape,icon} from './icons.js'
import {controls} from './controls.js'
import {panels} from './panels.js'

const get=id=>document.getElementById(id)
const canvas=get('world')
let timer,muted=false,sound
function notify(text,problem=false){
  const n=get('notice')
  clearTimeout(timer)
  n.classList.toggle('problem',problem)
  n.textContent=text;n.hidden=!text
  if(text)timer=setTimeout(()=>n.hidden=true,problem?4900:3000)
}
function chime(ok){
  if(muted||!window.AudioContext)return
  try{
    sound??=new AudioContext()
    if(sound.state==='suspended')sound.resume().catch(()=>{})
    const t=sound.currentTime
    const tone=sound.createOscillator(),volume=sound.createGain()
    tone.type='sine'
    tone.frequency.setValueAtTime(ok?535:262,t)
    tone.frequency.exponentialRampToValueAtTime(ok?784:158,t+.075)
    volume.gain.setValueAtTime(.035,t)
    volume.gain.exponentialRampToValueAtTime(.0001,t+.18)
    tone.connect(volume);volume.connect(sound.destination)
    tone.start();tone.stop(t+.19)
  }catch{}
}
function status(text,warn){
  get('status').textContent=text
  get('save').classList.toggle('warn',warn)
  get('save').title=text+' · 存档和备份'
}
export async function start(link){
  const lib=link?.lib??new Library(status,notify)
  let w=lib.world??await lib.boot()
  if(link){
    lib.status=status;lib.notify=notify
    if(!lib.server)status(lib.autoSave?'本机已保存':'请导出备份',!lib.autoSave)
  }
  const view=new View(canvas,w)
  const hello=get('hello')
  let tool='build',hoverAt=null,lastRegion=-1
  let last=0,paused=false,lost=false,asleep=false
  const quick=[10,1,12,14,20,19,23]
  const itemId=i=>i===6&&!quick.includes(w.state.selected)?w.state.selected:quick[i]
  for(const el of document.querySelectorAll('[data-i]'))el.innerHTML=icon(el.dataset.i)
  get('landscape').innerHTML=landscape
  function updateLocation(){
    const p=w.state.player,n=surface(Math.floor(p.x),Math.floor(p.z)).biome
    if(n===lastRegion)return
    lastRegion=n
    get('location').textContent=places[n].title
    get('region').textContent=places[n].en
  }
  function hud(){
    const s=w.state,m=materials[s.selected]
    updateLocation()
    const next=deeds.find(([k])=>!s.achievements.includes(k))
    get('quest').querySelector('strong').textContent=next?.[1]||'Build your dream!'
    get('quest').querySelector('small').textContent=next?.[2]||'自由创造，继续探险'
    const flying=s.player.fly
    get('jump').lastElementChild.textContent=flying?'上升':'跳跃'
    get('descend').hidden=!flying
    get('fly').classList.toggle('selected',flying)
    get('fly').setAttribute('aria-pressed',flying)
    for(const t of ['build','dig','use']){
      get(t).classList.toggle('selected',t===tool)
      get(t).setAttribute('aria-pressed',t===tool)
    }
    get('undo').disabled=!w.undoStack.length
    get('redo').disabled=!w.redoStack.length
    const price=w.wallet?' · '+w.wallet.price(m.id)+' ★':''
    if(w.wallet)get('earnStars').textContent='★ '+w.wallet.balance+'  学单词'
    get('item').textContent=tool==='dig'?'拆除 · Dig':tool==='use'?'互动 · Use':m.zh+' · '+m.en+price+(s.mode==='gather'&&m.cost?'　'+resources[m.cost]+' '+s.bag[m.cost]:'')
    get('palette').innerHTML=quick.map((_,i)=>{
      const id=itemId(i),active=tool==='build'&&s.selected===id,item=materials[id]
      return '<button class="'+(active?'hot':'')+'" data-slot="'+i+'" aria-pressed="'+active+'" title="'+item.zh+' · '+item.en+'">'+tile(id)+'<small>'+(i+1)+'</small></button>'
    }).join('')
  }
  function changed(now){
    lib.mark(now)
    hud()
  }
  function hover(at){
    hoverAt=at
    if(!at)view.highlight(null)
  }
  function pick(id){
    w.state.selected=id
    tool='build';hover(null);changed(false)
  }
  function slot(i){pick(itemId(i))}
  function result(r,action){
    hover(null)
    if(r.error){notify(r.error,true);return}
    if(r.at){
      view.burst(r.at,action==='dig'?'#f2b985':materials[w.state.selected].color)
      chime(action!=='dig')
    }
    notify(r.message||(r.badge?'✓ '+r.badge:''))
  }
  function tap(x,y,right){
    if(link?.intercept(x,y,right))return
    const hit=view.pick(x,y)
    if(!hit){notify('这里太远了，试试走近些');return}
    if(hit.actor){ui.show(hit.actor);return}
    const action=right?'dig':tool
    const pos=w.target(hit,action,w.state.selected)
    result(w.act(pos,action),action)
  }
  function camera(){
    lib.mark()
    hover(null)
  }
  function travel(i,pin=false){
    input.clear()
    if(pin)w.returnTo(i)
    else w.visit(i)
    view.anchor=null;view.chunks(true)
    notify(pin?pinTypes[w.state.pins[i].type].slice(0,2).join(' · '):places[i].title+' · '+places[i].en)
    last=0
  }
  function command(id){
    if(['save','bag','map','help','quest','post'].includes(id)){
      ui.show(id);return
    }
    if(['build','dig','use'].includes(id)){
      tool=id;hover(null);hud()
      notify(id==='build'?'点地面或方块的侧面搭建':id==='dig'?'点方块收进背包，弯箭头可以撤销':'点麦子收获，点嫩芽浇水，点方块看英文')
    }else if(id==='undo'||id==='redo')result(w.history(id==='undo'?-1:1))
    else if(id==='home')travel(0)
    else if(id==='fly'){
      const p=w.state.player
      p.fly=!p.fly
      w.vy=0
      changed(true)
      notify(p.fly?'按住上升或空格，按下降或 Shift 飞低':'回到地面')
    }else if(id==='near'||id==='far')input.zoom(id==='near'?.82:1.22)
    else if(id==='reset'){w.state.camera=fresh().camera;camera()}
    else if(id==='sound'){
      muted=!muted
      get('sound').innerHTML=icon(muted?'mute':'sound')
      get('sound').title=muted?'开启音效':'关闭音效'
      chime(true)
    }else if(id==='full'){
      const mode=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
      mode.catch(()=>notify('这个窗口暂时不能全屏'))
    }
  }
  const input=controls(canvas,()=>w,{command,slot,tap,hover,camera,paused:()=>paused||lost||asleep})
  const ui=panels(lib,view,{
    backup:link?.backup,
    pause(){paused=true;input.clear();lib.flush();notify('')},
    resume(){paused=false;last=0},
    replace(world){
      w=world;w.onChange=changed
      tool='build'
      view.reload(w);hud();link?.switched()
    },
    travel,pick,notify,command,chime
  })
  for(const id of ['map','quest','save','sound','full','help','undo','redo','near','far','reset','build','dig','use','fly','bag']){
    get(id).onclick=()=>command(id)
  }
  get('full').hidden=!document.fullscreenEnabled
  get('palette').onclick=e=>{
    const btn=e.target.closest('button')
    if(btn)slot(+btn.dataset.slot)
  }
  hello.onclick=()=>command('post')
  function positionBubble(){
    const a=view.post.position
    const pos=view.post.visible&&view.project([a.x,a.y+1.48,a.z])
    if(!pos||pos[1]<120||pos[1]>innerHeight-112||pos[0]<42||pos[0]>innerWidth-42||
       Math.abs(pos[0]-innerWidth*.5)<35&&Math.abs(pos[1]-innerHeight*.5)<55||view.camera.position.distanceTo(a)>32){
      hello.hidden=true;return
    }
    hello.hidden=false;hello.style.left=Math.round(pos[0])+'px';hello.style.top=Math.round(pos[1])+'px'
  }
  window.addEventListener('resize',()=>{view.resize();last=0})
  document.addEventListener('visibilitychange',()=>{
    last=0;input.clear()
    if(document.hidden)lib.flush()
  })
  window.addEventListener('pagehide',()=>lib.flush())
  window.addEventListener('blur',()=>lib.flush())
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    lost=true;lib.flush()
    notify('画面暂时中断，可以先导出备份',true)
  })
  canvas.addEventListener('webglcontextrestored',()=>{lost=false;last=0})
  // Movement coalesces into one write. Building and resource changes start a
  // transaction immediately. A pause freezes both motion and the growth clock.
  setInterval(()=>{if(!asleep&&!paused&&!document.hidden)lib.flush()},1100)
  function frame(now){
    if(!asleep&&!paused&&!lost&&!document.hidden&&(!last||now-last>16)){
      view.sample(last?now-last:0)
      const dt=last?Math.min(.1,(now-last)/1000):.016
      last=now
      const moving=input.update(dt)
      if(moving){
        hover(null);lib.mark();updateLocation()
      }
      w.grow(dt)
      if(Object.keys(w.state.crops).length)lib.mark()
      if(hoverAt){
        const hit=view.pick(...hoverAt)
        view.highlight(hit?.pos?w.target(hit,tool,w.state.selected):null,tool,w.state.selected)
        hoverAt=null
      }
      view.animate(w,dt,w.state.elapsed,moving)
      positionBubble()
      link?.frame(view)
    }
    requestAnimationFrame(frame)
  }
  w.onChange=changed
  hud()
  view.chunks(true)
  view.animate(w,0,w.state.elapsed,false)
  get('loading').hidden=true;get('hud').hidden=false
  if(!lib.warning)notify(matchMedia('(pointer:coarse)').matches?'摇杆走路 · 拖动转视角 · 轻点搭建':'WASD 走路 · 拖动转视角 · 点击搭建')
  requestAnimationFrame(frame)
  return {
    hud,notify,view,command,
    placed(r){result(r,'build')},
    sleep(){asleep=true;input.clear();lib.mark();return lib.flush()},
    resume(){
      if(w!==lib.world){w=lib.world;w.onChange=changed;tool='build';view.reload(w)}
      view.resize();hud();last=0;asleep=false
    }
  }
}
export function unavailable(error){
  console.error(error)
  get('loading').lastElementChild.previousElementSibling.textContent='未能启动 3D 画面。请使用新版 Chrome 或 Edge，开启图形加速和 WebGL 2 后重试。'
}
