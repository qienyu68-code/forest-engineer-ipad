import {SIZE,GEN,SEED,HEIGHT,materials,items,resources,indexOf,region,chunkKey,generate,solid,cube,floor,clamp,blockKey,places} from './land.js'

export const PLAYER_W=.29, BODY=1.65, STEP=1, MAX_REACH=18
export function fresh(){
  return {version:1,generator:GEN,seed:SEED,
    player:{x:.5,y:7,z:3.5,bearing:.32,fly:false},
    camera:{yaw:.31,pitch:.375,radius:16.5},
    bag:{wood:30,stone:30,soil:30,seed:8,crystal:3,wheat:3,egg:0},
    mode:'free',selected:10,elapsed:0,crops:{},hens:2,feeds:0,trade:0,
    pins:[],visits:[0],achievements:[],chunks:{}}
}
export const pinTypes=[
  ['家','Home',24],['城堡','Castle',15],['农场','Farm',20],['桥','Bridge',10],
  ['港口','Harbour',6],['城市','City',14],['树屋','Tree house',8],['营地','Camp',23]
]
export const deeds=[
  ['wood','Place a wood block.','搭一块木板'],
  ['seed','Plant a seed.','在草地或泥土上播种'],
  ['harvest','Pick the wheat.','收一次麦子'],
  ['hen','Feed a hen.','给小鸡喂麦子'],
  ['lamp','Place a lamp.','装一盏星灯'],
  ['trade','Trade an egg.','用鸡蛋和邮差换水晶']
]
export const recipes=[
  {give:'egg',count:1,get:'crystal',amount:2,en:'An egg for two crystals.'},
  {give:'wood',count:2,get:'seed',amount:5,en:'Two logs for five seeds.'},
  {give:'stone',count:2,get:'wood',amount:4,en:'Two stones for four logs.'},
  {give:'wheat',count:1,get:'stone',amount:5,en:'Wheat for five stones.'}
]
export class World {
  constructor(state=fresh()){
    this.state=state
    state.pins??=[]
    this.loaded=new Map()
    this.dirty=new Set()
    this.changed=new Set()
    this.undoStack=[];this.redoStack=[]
    this.onChange=()=>{}
    this.vy=0;this.grounded=false
    this.plantAge=0
  }
  chunk(cx,cz){
    const key=cx+','+cz
    let chunk=this.loaded.get(key)
    if(!chunk){
      const base=generate(cx,cz),data=base.slice()
      const patch=this.state.chunks[key]
      if(patch)for(const k in patch)data[k]=patch[k]
      chunk={cx,cz,base,data}
      this.loaded.set(key,chunk)
    }
    return chunk
  }
  // Only terrain near the active camera stays resident. Modified blocks are sparse.
  trim(cx,cz,limit){
    for(const [key,c] of this.loaded){
      if(Math.max(Math.abs(c.cx-cx),Math.abs(c.cz-cz))>limit){
        this.loaded.delete(key)
        this.dirty.delete(key)
      }
    }
  }
  get(x,y,z){
    if(y<0)return 35
    if(y>=HEIGHT)return 0
    return this.chunk(region(x),region(z)).data[indexOf(x,y,z)]
  }
  top(x,z){
    x=floor(x);z=floor(z)
    const data=this.chunk(region(x),region(z)).data
    for(let y=HEIGHT-1;y>=0;y--){
      const b=data[indexOf(x,y,z)]
      if(solid(b)||b===6)return y+1
    }
    return 1
  }
  space(x,y,z){
    for(let a=floor(x-PLAYER_W);a<=floor(x+PLAYER_W);a++)
      for(let b=floor(z-PLAYER_W);b<=floor(z+PLAYER_W);b++)
        for(let h=floor(y+.001);h<=floor(y+BODY-.001);h++)
          if(solid(this.get(a,h,b)))return false
    return true
  }
  write(x,y,z,id){
    if(y<1||y>=HEIGHT)throw Error('height')
    const key=chunkKey(x,z),idx=indexOf(x,y,z)
    const chunk=this.chunk(region(x),region(z))
    chunk.data[idx]=id
    const patches=this.state.chunks
    if(id===chunk.base[idx]){
      if(patches[key]){
        delete patches[key][idx]
        if(!Object.keys(patches[key]).length)delete patches[key]
      }
    }else (patches[key]??={})[idx]=id
    this.changed.add(key)
    for(const [a,b] of [[0,0],[0,1],[0,-1],[-1,0],[1,0]])this.dirty.add(chunkKey(x+a,z+b))
  }
  award(deed){
    const a=this.state.achievements
    if(a.includes(deed))return null
    a.push(deed)
    return deeds.find(d=>d[0]===deed)?.[1]
  }
  target(hit,tool,id){
    const [x,y,z]=hit.pos,old=this.get(x,y,z)
    // Touching the soil between thin stems still reaches the plant.
    if((tool==='use'||tool==='dig')&&hit.face[1]===1&&[18,19,20,21,22,28,30,34].includes(this.get(x,y+1,z))){
      return [x,y+1,z]
    }
    if(tool==='dig'||tool==='use'||id!==30&&[36,18,19,28,30,6].includes(old))return hit.pos
    return hit.pos.map((v,i)=>v+hit.face[i])
  }
  act(pos,tool='build',id=this.state.selected,spend=false){
    const [x,y,z]=pos,s=this.state,player=s.player
    if(y<1)return {error:'这是地基，换一块试试'}
    if(y>=HEIGHT)return {error:'到达天空边界啦'}
    if(Math.hypot(player.x-x-.5,player.z-z-.5,player.y+.8-y)>MAX_REACH)return {error:'走近一点，或飞过去吧'}
    const prev=this.get(x,y,z),key=blockKey(x,y,z)
    if(tool==='use'){
      if(prev===20){
        this.finishCrop(key)
        this.barrier()
        return {message:'Grow! 麦子熟了，再点一次收获。',at:pos}
      }
      if(prev===34)return this.feed()
      if([21,22,29,18,19,28].includes(prev))tool='dig'
      else return {message:materials[prev].en+'  ·  '+materials[prev].zh}
    }
    const dest=tool==='dig'?0:id
    let message,deed
    const diff={}
    if(tool==='dig'){
      if(!prev||prev===35)return {error:'这里没有可拆的方块'}
      const gain=materials[prev].cost
      if(gain)diff[gain]=1
      if(prev===21){diff.seed=2;deed='harvest'}
      message=gain?Object.keys(diff).map(k=>resources[k]+' +'+diff[k]).join('　'):'收起清水'
    }else{
      if(!items.includes(id)||![0,6,36,18,19,28,30].includes(prev)||prev===id)return {error:'选一个空位置'}
      if(solid(id)&&this.blocksPlayer(pos))return {error:'这里站着小狐狸，换个位置吧'}
      const below=this.get(x,y-1,z)
      if(id===20&&![1,2].includes(below))return {error:'种子需要草地或泥土'}
      if(id===30&&below!==6)return {error:'把睡莲放在水面上'}
      if(id===20&&Object.keys(s.crops).length>=1024)return {error:'先收获成熟的麦子吧'}
      const cost=materials[id].cost
      if(this.wallet&&!this.wallet.canPay(id))return {error:this.wallet.shortage(id)}
      if(cost&&(this.wallet||spend||s.mode==='gather')){
        if(s.bag[cost]<1)return {error:resources[cost]+(this.wallet?'用完啦，去采集或回书屋领材料':'用完啦，试试采集或切换自由建造')}
        diff[cost]=-1
      }
      if(id===20){message='Seed · 用小手点它浇水，也可以等它长大';deed='seed'}
      if(id===23)deed='lamp'
      if(id===10)deed='wood'
    }
    const edit={pos,prev,dest,diff,before:s.crops[key]??null,after:dest===20?s.elapsed:null}
    if(this.wallet&&dest)edit.stars=this.wallet.price(dest)
    this.apply(edit,1)
    this.undoStack.push(edit);if(this.undoStack.length>40)this.undoStack.shift()
    this.redoStack.length=0
    const badge=deed&&this.award(deed)
    this.onChange(true)
    return {at:pos,message,badge}
  }
  blocksPlayer([x,y,z]){
    const p=this.state.player
    return p.x-PLAYER_W<x+1&&p.x+PLAYER_W>x&&p.z-PLAYER_W<z+1&&p.z+PLAYER_W>z&&p.y+BODY>y&&p.y+.001<y+1
  }
  apply(edit,dir){
    const {pos,diff,before,after}=edit
    if(edit.stars)this.wallet.charge(dir*edit.stars)
    const id=dir>0?edit.dest:edit.prev
    this.write(...pos,id)
    for(const k in diff)this.state.bag[k]+=dir*diff[k]
    const crop=dir>0?after:before
    if(crop===null)delete this.state.crops[pos.join(',')]
    else this.state.crops[pos.join(',')]=crop
  }
  history(dir){
    const from=dir>0?this.redoStack:this.undoStack,to=dir>0?this.undoStack:this.redoStack
    const e=from.at(-1)
    if(!e)return {error:'没有可操作的记录'}
    const current=this.get(...e.pos)
    if(current!==(dir>0?e.prev:e.dest))return {error:'这块土地已变化，请直接编辑'}
    if(solid(dir>0?e.dest:e.prev)&&this.blocksPlayer(e.pos))return {error:'先让小狐狸走开一点'}
    if(Object.keys(e.diff).some(k=>this.state.bag[k]+dir*e.diff[k]<0))return {error:'材料已被使用'}
    if(dir>0&&e.stars&&this.wallet.balance<e.stars)return {error:this.wallet.shortage(e.dest)}
    this.apply(e,dir);to.push(from.pop())
    this.onChange(true)
    return {at:e.pos,message:dir>0?'已重做':'已撤销'}
  }
  barrier(){
    this.undoStack.length=this.redoStack.length=0
    this.onChange(true)
  }
  finishCrop(key){
    const pos=key.split(',').map(Number)
    if(this.get(...pos)===20)this.write(...pos,21)
    delete this.state.crops[key]
    // Growth affects only the edited plant, never leave a stale undo target.
    this.undoStack=this.undoStack.filter(e=>e.pos.join(',')!==key)
    this.redoStack=this.redoStack.filter(e=>e.pos.join(',')!==key)
  }
  grow(dt){
    const s=this.state
    s.elapsed+=dt;this.plantAge+=dt
    if(this.plantAge<.5)return
    this.plantAge=0
    let matured=false
    for(const [k,time] of Object.entries(s.crops))if(s.elapsed-time>=24){
      this.finishCrop(k);matured=true
    }
    if(matured)this.onChange(true)
  }
  feed(){
    const s=this.state
    if(!s.bag.wheat)return {error:'收一棵金黄的麦子，再来喂小鸡'}
    s.bag.wheat--;s.feeds++;s.bag.egg++
    const chick=s.feeds%2===0&&s.hens<8
    if(chick)s.hens++
    const badge=this.award('hen')
    this.barrier()
    return {message:chick?'A chick! 小鸡出生了　鸡蛋 +1':'Thank you! 鸡蛋 +1',badge}
  }
  trade(i){
    const s=this.state,r=recipes[i]
    if(!r||s.bag[r.give]<r.count)return {error:'还缺一点材料'}
    s.bag[r.give]-=r.count;s.bag[r.get]+=r.amount;s.trade++
    const badge=i===0?this.award('trade'):null
    this.barrier()
    return {message:resources[r.get]+' +'+r.amount,badge}
  }
  visit(i){
    const p=places[i],s=this.state
    Object.assign(s.player,{x:p.x+.5,y:this.top(p.x,p.z),z:p.z+.5,bearing:.32,fly:false})
    Object.assign(s.camera,fresh().camera)
    if(i){
      s.camera.pitch=[0,.85,.70,.43,.55][i]
      if(i===4)s.camera.yaw=2.55
      s.player.bearing=s.camera.yaw
    }
    if(!s.visits.includes(i))s.visits.push(i)
    this.vy=0;this.grounded=true;this.onChange(true)
  }
  pin(type){
    const {pins,player:p,camera:c}=this.state
    if(!pinTypes[type]||pins.length>=64)return {error:'地图已放满 64 面旗，可以先收起一面'}
    if(pins.some(v=>Math.hypot(v.player.x-p.x,v.player.y-p.y,v.player.z-p.z)<1))return {error:'这里已经有一面旗啦'}
    pins.push({type,player:{...p},camera:{...c}})
    this.onChange(true)
    return {message:'已标记 '+pinTypes[type][1]+' · '+pinTypes[type][0]}
  }
  unpin(i){
    if(!this.state.pins[i])return
    this.state.pins.splice(i,1)
    this.onChange(true)
  }
  returnTo(i){
    const s=this.state,pin=s.pins[i]
    if(!pin)return
    Object.assign(s.player,pin.player)
    Object.assign(s.camera,pin.camera)
    const p=s.player
    // Another build may now occupy the saved viewpoint.
    if(!this.space(p.x,p.y,p.z)){
      let y=1
      for(const x of [p.x-PLAYER_W,p.x+PLAYER_W])
        for(const z of [p.z-PLAYER_W,p.z+PLAYER_W])y=Math.max(y,this.top(x,z))
      p.y=y
    }
    this.vy=0;this.grounded=false
    this.onChange(true)
  }
  jump(){
    if(this.grounded&&!this.state.player.fly)this.vy=8.3
  }
  step(dt,dx,dz,lift){
    const p=this.state.player
    if(p.fly)this.vy=lift*5.2
    else this.vy=Math.max(-17,this.vy-dt*23)
    const feet=this.get(floor(p.x),floor(p.y-.01),floor(p.z))
    const pace=p.fly?7:feet===6?3.9:4.6
    let moved=false
    for(const [axis,amount] of [['x',dx],['z',dz]]){
      if(!amount)continue
      const old=p[axis]
      const next=old+dt*amount*pace
      if(Math.abs(next)>10000000)continue
      p[axis]=next
      if(!this.space(p.x,p.y,p.z)){
        if(!p.fly&&this.grounded&&this.space(p.x,p.y+STEP,p.z)){
          p.y+=STEP;this.vy=0
        }else p[axis]=old
      }
      if(p[axis]!==old)moved=true
    }
    let y=clamp(p.y+dt*this.vy,1,HEIGHT+6)
    this.grounded=false
    if(!this.space(p.x,y,p.z)){
      if(this.vy<=0){y=Math.round(p.y);this.grounded=true}
      else y=Math.ceil(p.y+BODY)-BODY
      this.vy=0
    }
    // No drowning or fall damage. Floating still allows low bridges and islands.
    if(!p.fly&&this.vy<=0&&this.get(floor(p.x),floor(y),floor(p.z))===6){
      const level=floor(y)+1
      if(this.space(p.x,level,p.z)){y=level;this.vy=0;this.grounded=true}
    }
    if(Math.abs(y-p.y)>.00001)moved=true
    p.y=y
    return moved
  }
}
