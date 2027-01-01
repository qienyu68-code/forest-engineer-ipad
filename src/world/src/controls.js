import {clamp} from './land.js'

export function controls(canvas,getWorld,actions){
  const el=id=>document.getElementById(id)
  const keys=new Set(),touches=new Map()
  let joyX=0,joyY=0,stick=null,up=false,down=false,span=0
  const knob=el('joystick').firstElementChild
  function clear(){
    keys.clear()
    joyX=joyY=0;stick=null;up=down=false
    knob.style.translate='0 0'
    touches.clear()
    canvas.classList.remove('drag')
    actions.hover(null)
  }
  const pair=()=>{
    const [a,b]=touches.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }
  function zoom(factor){
    const c=getWorld().state.camera
    c.radius=clamp(c.radius*factor,4,32)
    actions.camera()
  }
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(!actions.paused())zoom(Math.exp(clamp(e.deltaY*.0017,-.35,.35)))
  },{passive:false})
  canvas.onpointerdown=e=>{
    if(actions.paused())return
    canvas.setPointerCapture(e.pointerId)
    let p={x:e.clientX,y:e.clientY,drag:false,button:e.button}
    touches.set(e.pointerId,p)
    if(touches.size>=2){
      for(const t of touches.values())t.drag=true
      span=pair()
    }
  }
  canvas.onpointermove=e=>{
    if(actions.paused())return
    const p=touches.get(e.pointerId)
    if(!p){
      if(e.pointerType==='mouse')actions.hover([e.clientX,e.clientY])
      return
    }
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    if(!p.drag&&Math.hypot(dx,dy)<6)return
    p.drag=true;p.x=e.clientX;p.y=e.clientY
    if(touches.size>1){const d=pair();zoom(span/d);span=d;return}
    canvas.classList.add('drag')
    const c=getWorld().state.camera
    const phase=c.yaw-dx*.007
    c.yaw=Math.atan2(Math.sin(phase),Math.cos(phase))
    c.pitch=clamp(c.pitch+dy*.005,.16,1.47)
    actions.camera()
  }
  function release(e){
    const p=touches.get(e.pointerId)
    if(!p)return
    touches.delete(e.pointerId)
    if(!touches.size)canvas.classList.remove('drag')
    if(e.type==='pointerup'&&!p.drag&&!actions.paused())actions.tap(e.clientX,e.clientY,p.button===2)
  }
  canvas.onpointerleave=()=>actions.hover(null)
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=release
  const joy=el('joystick')
  joy.onpointerdown=e=>{
    if(stick!==null)return
    joy.setPointerCapture(e.pointerId);stick=e.pointerId;joy.onpointermove(e)
  }
  joy.onpointermove=e=>{
    if(stick!==e.pointerId)return
    const r=joy.getBoundingClientRect(),s=r.width*.32
    const x=(e.clientX-r.left-r.width*.5)/s,y=(e.clientY-r.top-r.height*.5)/s
    const k=Math.max(1,Math.hypot(x,y))
    joyX=x/k;joyY=y/k
    knob.style.translate=joyX*s+'px '+joyY*s+'px'
  }
  joy.onpointerup=joy.onpointercancel=joy.onlostpointercapture=e=>{
    if(e.pointerId!==stick)return
    stick=null;joyX=joyY=0;knob.style.translate='0 0'
  }
  for(const id of ['jump','descend']){
    const button=el(id),lift=id==='jump'
    button.onpointerdown=e=>{
      button.setPointerCapture(e.pointerId)
      if(lift){up=true;getWorld().jump()}
      else down=true
    }
    button.onpointerup=button.onpointercancel=button.onlostpointercapture=()=>{if(lift)up=false;else down=false}
    if(lift)button.onclick=e=>{if(!e.detail)getWorld().jump()}
  }
  const commands={KeyE:'bag',KeyF:'fly',KeyM:'map',KeyH:'home',KeyC:'reset',KeyB:'build',KeyX:'dig',KeyG:'use',Slash:'help',Equal:'near',Minus:'far',Escape:'help'}
  window.addEventListener('keydown',e=>{
    const code=e.code
    if(actions.paused()||e.altKey)return
    if(e.metaKey||e.ctrlKey){
      if(code==='KeyZ'||code==='KeyY'){
        e.preventDefault()
        if(!e.repeat)actions.command(code==='KeyY'||e.shiftKey?'redo':'undo')
      }
      return
    }
    if(!['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','ShiftLeft','ShiftRight'].includes(code)&&
      !commands[code]&&!/^Digit[1-7]$/.test(code))return
    e.preventDefault()
    if(e.repeat)return
    keys.add(code)
    if(code==='Space')getWorld().jump()
    else if(commands[code])actions.command(commands[code])
    else if(code.startsWith('Digit'))actions.slot(Number(code.slice(-1))-1)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',clear)
  const held=(...names)=>names.some(k=>keys.has(k))
  function update(dt){
    const w=getWorld(),s=w.state
    const x=joyX+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')
    const z=joyY+held('KeyS','ArrowDown')-held('KeyW','ArrowUp')
    const lift=(up||held('Space'))-(down||held('ShiftLeft','ShiftRight'))
    const length=Math.max(1,Math.hypot(x,z))
    const cos=Math.cos(s.camera.yaw)/length,sin=Math.sin(s.camera.yaw)/length
    let moved=false
    const steps=Math.max(1,Math.ceil(dt*60))
    for(let i=0;i<steps;i++)moved=w.step(dt/steps,x*cos+z*sin,z*cos-x*sin,lift)||moved
    if(moved&&(x||z))s.player.bearing=Math.atan2(x*cos+z*sin,z*cos-x*sin)
    return moved
  }
  return {clear,update,zoom}
}
