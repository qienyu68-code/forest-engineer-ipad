import * as T from 'three'
import {materials,resources} from '../src/land.js'
import {icon,tile} from '../src/icons.js'
import {cells,checkGate,findSite,siteAt,goToGate} from './gate.js'

export function project(store,leave){
  const lib=store.lib
  const mission=()=>store.mission
  const hud=document.getElementById('hud')
  const host=document.createElement('div')
  host.id='schoolTools'
  host.innerHTML='<button id="returnClub">'+icon('undo')+'回书屋</button><button id="gateToggle"></button>'+
    '<div id="blueprint" hidden><button id="gateStep"></button><button id="siteChange">换位置</button><button id="siteBack">找校门</button></div>'+
    '<button id="targetCell" hidden aria-label="在高亮位置搭一块">'+icon('plus')+'</button>'
  hud.append(host)
  const q=id=>host.querySelector('#'+id)
  if(lib.world.wallet){
    const earn=document.createElement('button')
    earn.id='earnStars'
    earn.onclick=()=>exit('words')
    host.append(earn)
  }
  const cross=q('targetCell')
  let game,view,site,ghost,choosing=false,enabled=false,busy=false,memo='',token=0
  const box=new T.BoxGeometry(1.01,1.01,1.01)
  const outline=new T.EdgesGeometry(box)
  const white=new T.LineBasicMaterial({color:'#ffffff',transparent:true,opacity:.78})
  const pale=new T.MeshBasicMaterial({color:'#fff19a',transparent:true,opacity:.17,depthWrite:false})
  const gold=new T.MeshBasicMaterial({color:'#ffc531',transparent:true,opacity:.54,depthWrite:false})
  function resetGuide(){
    if(ghost)ghost.removeFromParent()
    ghost=null;cross.hidden=true;memo=''
  }
  function draw(){
    resetGuide()
    host.classList.toggle('building',enabled)
    q('gateToggle').innerHTML=enabled?icon('close')+(lib.world.wallet?'自己设计':'自由搭建'):icon('build')+mission().action
    document.getElementById('quest').hidden=enabled
    q('blueprint').hidden=!enabled
    q('siteChange').textContent=choosing?'取消':'换位置'
    if(!enabled)return
    if(!site)return
    ghost=new T.Group()
    for(const cell of cells(site,mission().steps)){
      const b=new T.Mesh(box,pale)
      b.position.set(...cell.at).addScalar(.5)
      b.add(new T.LineSegments(outline,white))
      ghost.add(b)
    }
    view.scene.add(ghost)
  }
  async function open(gameHandle,want=false){
    const ticket=++token
    busy=true;game=gameHandle;view=game.view
    lib.world.projectSteps=mission().steps
    lib.world.otherSites=Object.entries(lib.sites||{})
      .filter(([key,position])=>key!==store.work&&position).map(([,position])=>position)
    q('siteBack').textContent=mission().steps?'回工地':'找校门'
    choosing=false;enabled=want
    resetGuide()
    try{
      const saved=await store.site()
      if(ticket!==token)return
      site=saved
      if(want&&!site){
        site=findSite(lib.world)
        if(site)await store.setSite(site)
        else choosing=true
      }
      if(ticket===token)draw()
    }finally{if(ticket===token)busy=false}
  }
  function instruction(en,zh,id=0){
    const s=en+' '+zh
    if(memo===s)return
    q('gateStep').innerHTML=(id?tile(id):icon('map'))+'<span><strong>'+en+'</strong><small>'+zh+'</small></span>'
    memo=s
  }
  function frame(){
    if(!enabled||busy)return
    const w=lib.world,p=w.state.player
    if(choosing||!site){
      cross.hidden=true
      if(ghost)ghost.visible=false
      instruction('Choose a spot.','点一块平地，给项目选址')
      return
    }
    const far=Math.hypot(p.x-site[0]-.5,p.y-site[1],p.z-site[2]-.5)>14
    ghost.visible=!far
    if(far){
      cross.hidden=true;instruction('Find your build.','点下方右键回到工地');return
    }
    const info=checkGate(w,site)
    const {next,count}=info
    ghost.children.forEach((c,i)=>{
      const cell=info.all[i]
      c.visible=!w.get(...cell.at)
      c.material=next?.at===cell.at?gold:pale
    })
    if(!next){
      cross.hidden=true
      if(info.complete)instruction(mission().done,mission().name+'搭好啦！点这里回书屋演一演。',19)
      else instruction('Clear the way.','用铲子清空两根门柱之间的通道。')
      return
    }
    const material=materials[next.id],cost=material.cost
    instruction(next.en,next.blocked?'这里有东西，用铲子移开或换位置':
      (count+1)+'/6 '+next.zh+' · '+resources[cost]+' '+w.state.bag[cost]+(w.wallet?' · '+w.wallet.price(next.id)+' ★':''),next.id)
    const xy=view.project(next.at.map(n=>n+.5))
    const visible=xy&&xy[0]>30&&xy[1]>110&&xy[0]<innerWidth-30&&xy[1]<innerHeight-76
    cross.hidden=!!next.blocked||!visible
    if(!cross.hidden){cross.style.left=xy[0]+'px';cross.style.top=xy[1]+'px'}
  }
  function place(){
    if(busy||!enabled||!site||choosing)return
    const w=lib.world,step=checkGate(w,site).next
    if(!step||step.blocked)return
    const cost=materials[step.id].cost
    if(w.wallet&&!w.wallet.canPay(step.id))return game.notify(w.wallet.shortage(step.id),true)
    if(!w.state.bag[cost])return game.notify('需要'+resources[cost]+'，回书屋领材料或自己采集吧。',true)
    // A single explicit tap goes through the normal collision, inventory,
    // sparse edit, undo and autosave path, including in creative mode.
    const result=w.act(step.at,'build',step.id,true)
    if(!result.error)cross.hidden=true
    game.placed(result)
    if(checkGate(w,site).complete)game.notify(mission().done+'  搭好啦！')
  }
  function intercept(x,y,right){
    if(!enabled||busy)return false
    if(choosing&&!right){
      const hit=view.pick(x,y)
      if(hit?.pos&&hit.face[1]===1){
        const [a,b,c]=hit.pos,w=lib.world
        const axis=Math.abs(Math.sin(w.state.camera.yaw))>.71?1:0
        const next=siteAt(w,a,b+1,c,axis)
        if(next&&Math.hypot(w.state.player.x-a,w.state.player.z-c)<14){
          site=next;choosing=false;draw()
          store.setSite(site).catch(()=>game.notify('选址未保存，请导出备份',true))
          game.notify('位置选好啦，点加号搭建！')
          return true
        }
      }
      game.notify('选近一点的平地，需要一排 4 格空地。',true)
      return true
    }
    if(!right&&document.getElementById('build').classList.contains('selected')&&site){
      const hit=view.pick(x,y)
      if(hit?.actor)return false
      if(!cross.hidden&&Math.hypot(x-parseFloat(cross.style.left),y-parseFloat(cross.style.top))<40)place()
      else game.notify('点发亮的加号搭一块，或点「自由搭建」随便造。')
      return true
    }
    return false
  }
  async function exit(role=false){
    if(busy)return
    busy=true;enabled=false;draw()
    try{await leave(role)}finally{busy=false}
  }
  q('returnClub').onclick=()=>exit()
  q('gateToggle').onclick=()=>{
    if(!busy)open(game,!enabled).catch(()=>game.notify('任务暂时无法打开',true))
  }
  cross.onclick=place
  q('gateStep').onclick=()=>!choosing&&site&&checkGate(lib.world,site).complete?exit(true):game.notify(mission().cost+'。按加号逐块使用背包材料。')
  q('siteChange').onclick=()=>{if(!busy){choosing=site?!choosing:true;q('siteChange').textContent=choosing?'取消':'换位置'}}
  q('siteBack').onclick=()=>{
    if(!site||busy){game.notify('请先选一块平地');return}
    choosing=false;q('siteChange').textContent='换位置'
    goToGate(lib.world,site)
    view.anchor=null;view.chunks(true)
  }
  return {lib,open,frame,intercept,switched(){open(game,false).catch(()=>game.notify('请重新打开建造任务'))}}
}
