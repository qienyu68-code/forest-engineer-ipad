import * as T from 'three'
import {region,SIZE,hash,clamp,materials,solid} from './land.js'
import {Builder,chunkMesh,hitCell} from './mesh.js'
import {fox,hen,postie,rotor} from './actors.js'

const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const sq=(x,z)=>x*x+z*z
const disposeMesh=m=>{m.removeFromParent();m.geometry.dispose()}
function selection(scene){
  const root=new T.Group()
  const g=new T.BoxGeometry(1.015,1.015,1.015)
  const face=new T.Mesh(g,new T.MeshBasicMaterial({color:0xfffabb,transparent:true,opacity:.34,depthWrite:false}))
  const edge=new T.LineSegments(new T.EdgesGeometry(g),new T.LineBasicMaterial({color:0xffffff}))
  face.renderOrder=3;edge.renderOrder=4;root.add(face,edge);scene.add(root)
  root.visible=false
  return (pos,tool,id)=>{
    root.visible=!!pos
    if(!pos)return
    root.position.set(...pos).addScalar(.5)
    face.material.color.set(tool==='dig'?'#ff4438':tool==='use'?'#fff0a4':materials[id].color)
    edge.material.color.set(tool==='dig'?'#ffb593':'#ffffff')
  }
}

export class View{
  constructor(canvas,world){
    this.canvas=canvas;this.world=world
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    const gl=this.renderer
    gl.shadowMap.enabled=true;gl.shadowMap.type=T.PCFShadowMap
    this.camera=new T.PerspectiveCamera(45,1,.085,130)
    const scene=this.scene=new T.Scene()
    scene.background=new T.Color('#a4e2f9')
    const sun=this.sun=new T.DirectionalLight('#fff1cc',2.18)
    const ambient=new T.HemisphereLight('#fffaff','#c3d1ec',1.87)
    scene.add(sun,sun.target,ambient)
    sun.castShadow=true
    sun.shadow.mapSize.set(1536,1536)
    Object.assign(sun.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:2,far:85})
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias=-.00038;sun.shadow.normalBias=.018;sun.shadow.radius=1.5
    this.mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:false})
    this.actorMat=new T.MeshLambertMaterial({vertexColors:true})
    const avatar=this.avatar=fox(this.actorMat)
    scene.add(avatar.root)
    this.post=postie(this.actorMat);scene.add(this.post)
    this.post.userData.interaction='post'
    this.mill=rotor(this.actorMat);scene.add(this.mill)
    this.birds=[];this.hits=[];this.meshes=new Map();this.pickRay=new T.Raycaster()
    this.highlight=selection(scene)
    this.anchor=null;this.fx=[];this.cx=null
    this.clouds=[]
    for(let i=0;i<15;i++){
      const c=new Builder()
      const w=4+hash(i,22)*9
      c.box(0,0,0,w,1.3,3,'#ffffff').box(2,0,-.7,w*.46,2.4,4,'#ffffff')
      const cloud=c.mesh(this.mat);cloud.castShadow=cloud.receiveShadow=false
      scene.add(cloud);this.clouds.push(cloud)
    }
    this.puffShape=new T.BoxGeometry(.12,.12,.12)
    this.blob=new T.Mesh(new T.CircleGeometry(.41,24),new T.MeshBasicMaterial({color:0x422339,transparent:true,opacity:.22,depthWrite:false}))
    this.blob.rotation.x=-Math.PI/2;scene.add(this.blob)
    this.resize()
  }
  resize(){
    const {width,height}=this.canvas.getBoundingClientRect()
    this.camera.aspect=width/height
    this.camera.fov=width<height?52:43
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width,height,false)
    this.quality(this.low??(width<640||navigator.hardwareConcurrency<4),false)
  }
  // Judge sustained frame delivery only while playing. A resize, menu or
  // hidden tab starts a new sample. An explicit HD choice always wins.
  sample(interval){
    if(this.manualHD||this.economy)return
    if(!interval||interval>1000){this.frames=0;this.sampleTime=0;return}
    this.frames++
    this.sampleTime+=interval
    if(this.frames<10||this.sampleTime<3200)return
    const fps=this.frames*1000/this.sampleTime
    this.frames=0;this.sampleTime=0
    if(fps<10)this.economy=true
    if(this.economy||!this.low&&fps<18)this.quality(true,false)
  }
  quality(low,manual=true){
    if(manual){this.manualHD=!low;this.economy=false}
    this.frames=0;this.sampleTime=0
    this.low=low
    this.radius=low?3:4
    this.scene.fog=new T.Fog('#baebf6',low?19:26,low?38:51)
    this.renderer.shadowMap.enabled=!low
    const pixels=this.economy?460000:low?930000:2300000
    this.renderer.setPixelRatio(Math.min(low?1:1.5,devicePixelRatio||1,Math.sqrt(pixels/(innerWidth*innerHeight))))
    this.cx=null
  }
  rebuild(x,z){
    const key=x+','+z
    if(this.meshes.has(key))disposeMesh(this.meshes.get(key))
    const mesh=chunkMesh(this.world,x,z,this.mat)
    this.meshes.set(key,mesh);this.scene.add(mesh);mesh.updateMatrixWorld()
  }
  reload(world){
    this.world=world;this.cx=null;this.anchor=null
    for(const m of this.meshes.values())disposeMesh(m)
    this.meshes.clear()
    this.highlight(null)
    this.chunks(true)
  }
  chunks(first=false){
    const {x,z}=this.world.state.player
    const cx=region(x),cz=region(z),r=this.radius
    const moved=cx!==this.cx||cz!==this.cz
    if(moved){
      this.cx=cx;this.cz=cz
      for(const [key,mesh] of this.meshes){
        const [a,b]=mesh.userData.chunk
        if(Math.max(Math.abs(a-cx),Math.abs(b-cz))>r){
          disposeMesh(mesh);this.meshes.delete(key)
        }
      }
      this.queue=[]
      for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
        if(!this.meshes.has([cx+i,cz+j].join(',')))this.queue.push([cx+i,cz+j,sq(i,j)])
      }
      this.queue.sort((a,b)=>b[2]-a[2])
      this.world.trim(cx,cz,r+1)
    }
    const dirty=this.world.dirty
    const changed=moved||dirty.size||this.queue.length
    if(!changed)return
    for(const key of dirty)if(this.meshes.has(key))this.rebuild(...key.split(',').map(Number))
    if(dirty.size)this.world.trim(cx,cz,r+1)
    dirty.clear()
    let budget=first?100:3
    while(this.queue.length&&(budget-->0||this.queue.at(-1)[2]<5)){
      const [a,b]=this.queue.pop();this.rebuild(a,b)
    }
    this.hits=[...this.meshes.values()]
  }
  pick(x,y){
    const rect=this.canvas.getBoundingClientRect()
    const ray=this.pickRay
    ray.setFromCamera({x:(x-rect.left)/rect.width*2-1,y:1-(y-rect.top)/rect.height*2},this.camera)
    const objs=[...this.hits]
    if(this.post.visible)objs.push(this.post)
    for(const a of this.birds)if(a.root.visible)objs.push(a.root)
    const hit=ray.intersectObjects(objs,true)[0]
    if(!hit)return null
    let obj=hit.object
    while(obj){
      if(obj.userData.interaction)return {actor:obj.userData.interaction,point:hit.point}
      obj=obj.parent
    }
    return hitCell(hit)
  }
  project(pos){
    const p=v(...pos).project(this.camera)
    if(Math.abs(p.z)>1)return null
    return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]
  }
  burst(pos,color){
    const mat=new T.MeshBasicMaterial({color})
    const group=new T.Group()
    group.position.set(...pos).addScalar(.5)
    for(let i=0;i<8;i++){
      const bit=new T.Mesh(this.puffShape,mat)
      bit.userData.vel=v((Math.random()-.5)*4,Math.random()*3+1,(Math.random()-.5)*4)
      group.add(bit)
    }
    this.scene.add(group);this.fx.push({group,mat,age:0})
  }
  effects(dt){
    for(const fx of this.fx){
      fx.age+=dt
      for(const b of fx.group.children){
        b.position.addScaledVector(b.userData.vel,dt)
        b.userData.vel.y-=dt*11
        b.rotation.x+=dt*6;b.rotation.y+=dt*4;b.scale.setScalar(Math.max(0,1-fx.age*2))
      }
      if(fx.age>.5){fx.group.removeFromParent();fx.mat.dispose()}
    }
    this.fx=this.fx.filter(f=>f.age<=.5)
  }
  animate(world,dt,time,moving){
    const p=world.state.player,cam=world.state.camera,avatar=this.avatar
    this.chunks()
    const {x,y,z}=p
    const target=v(x,y+1.15,z)
    if(!this.anchor||this.anchor.distanceToSquared(target)>9)this.anchor=target
    else this.anchor.lerp(target,1-Math.exp(-dt*15))
    avatar.root.position.set(x,y,z)
    avatar.root.rotation.y=p.bearing
    avatar.animate(time,moving,p.fly)
    this.blob.visible=!p.fly&&world.grounded
    this.blob.position.set(x,y+.023,z)
    this.sun.position.copy(this.anchor).add(v(19,33,13))
    this.sun.target.position.copy(this.anchor)
    const dir=v(),dist=cam.radius*(this.camera.aspect<.84?1.08:1)
    // If a low tree blocks the player, look down over it before zooming
    // all the way in. Indoors, retreat to the nearest visible point.
    const line=pitch=>{
      dir.set(Math.cos(pitch)*Math.sin(cam.yaw),Math.sin(pitch),Math.cos(pitch)*Math.cos(cam.yaw))
      for(let i=.48;i<=dist;i+=.22){
        const a=this.anchor.x+dir.x*i,b=this.anchor.y+dir.y*i,c=this.anchor.z+dir.z*i
        if(solid(world.get(Math.floor(a),Math.floor(b),Math.floor(c))))return Math.max(.28,i-.37)
      }
      return dist
    }
    let free=line(cam.pitch)
    if(free<Math.min(5,dist*.65)){
      let best=cam.pitch
      for(let a=cam.pitch+.15;a<=1.49;a+=.15){
        const d=line(a)
        if(d>free){best=a;free=d}
        if(free>=Math.min(7,dist))break
      }
      line(best)
    }
    this.camera.position.copy(this.anchor).addScaledVector(dir,free)
    this.camera.lookAt(this.anchor)
    this.camera.updateMatrixWorld()
    avatar.root.visible=free>=1.55
    this.mill.visible=sq(x-5,z+17)<55*55&&world.get(5,13,-16)===25
    this.mill.rotation.z=-time*.42
    for(let i=0;i<this.clouds.length;i++){
      const cloud=this.clouds[i]
      cloud.position.set(x+((i*29+time*.34)%95)-52,22+hash(i,72)*10,z+hash(i,13)*90-45)
    }
    this.post.visible=sq(x-.65,z+1.45)<36*36
    if(this.post.visible){
      this.post.position.set(.65,world.top(.65,-1.45)+.055*Math.sin(time*3),-1.45)
      this.post.rotation.y=Math.atan2(x-.65,z+1.45)
    }
    while(this.birds.length<world.state.hens){
      const f=hen(this.actorMat,this.birds.length>=2)
      f.root.userData.interaction='hen';this.scene.add(f.root);this.birds.push(f)
    }
    for(let i=0;i<this.birds.length;i++){
      const f=this.birds[i]
      f.root.visible=i<world.state.hens&&sq(x,z)<36*36
      if(!f.root.visible)continue
      const phase=time*.62+i*2.5
      const a=(i===0?-2.05:i===1?2.35:-1.5+.53*i)+Math.sin(phase)*.72,c=(i===0?3.88:i===1?.65:1.3+Math.sin(i)*1.7)+Math.cos(phase)*.62
      f.root.position.set(a,world.top(a,c)+Math.abs(Math.sin(time*7+i))*.047,c)
      f.root.rotation.y=phase+1.5
      f.animate(time+i)
    }
    this.effects(dt)
    this.renderer.render(this.scene,this.camera)
  }
}
