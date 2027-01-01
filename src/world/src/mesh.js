import * as T from 'three'
import {SIZE,HEIGHT,materials,hash,cube,indexOf} from './land.js'

const normals=[[0,0,1],[1,0,0],[0,0,-1],[-1,0,0],[0,1,0],[0,-1,0]]
const planes=[
  [[0,0,1],[1,0,1],[1,1,1],[0,1,1]],
  [[1,0,1],[1,0,0],[1,1,0],[1,1,1]],
  [[1,0,0],[0,0,0],[0,1,0],[1,1,0]],
  [[0,0,0],[0,0,1],[0,1,1],[0,1,0]],
  [[0,1,1],[1,1,1],[1,1,0],[0,1,0]],
  [[0,0,0],[1,0,0],[1,0,1],[0,0,1]]
]
const colors=new Map()
function linear(c){
  if(!colors.has(c))colors.set(c,new T.Color(c))
  return colors.get(c)
}
// A chunk shares buffers across different materials. Each emitted triangle
// keeps the editable source voxel, including the parts of non-cubic props.
export class Builder{
  constructor(){
    this.positions=[];this.normals=[];this.colors=[];this.indices=[]
    this.owner=[];this.block=-1
  }
  face(d,x,y,z,w,h,l,color,shade=1,base=1){
    const n=normals[d],offset=this.positions.length/3,c=linear(color)
    const quad=planes[d]
    for(let i=0;i<4;i++){
      const a=quad[i],s=shade*(i<2&&d<4?base:1)
      this.positions.push(x+a[0]*w,y+a[1]*h,z+a[2]*l)
      this.normals.push(n[0],n[1],n[2])
      this.colors.push(c.r*s,c.g*s,c.b*s)
    }
    this.indices.push(offset,offset+1,offset+2,offset,offset+2,offset+3)
    if(this.block>=0)this.owner.push(this.block,this.block)
  }
  box(x,y,z,w,h,l,c,s=1){
    for(let d=0;d<6;d++)this.face(d,x,y,z,w,h,l,c,s,.94)
    return this
  }
  mesh(mat){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
    g.setIndex(this.indices);g.computeBoundingSphere()
    const m=new T.Mesh(g,mat)
    m.castShadow=m.receiveShadow=true
    if(this.owner.length)m.userData.blocks=new Uint16Array(this.owner)
    return m
  }
}
function prop(shape,b,x,y,z,id,get,r){
  const box=(a,h,c,w,d,l,t)=>b.box(x+a,y+h,z+c,w,d,l,t)
  const color=materials[id].color
  switch(shape){
    case 'tuft':
      box(.18,0,.46,.09,.24,.08,'#65a93a')
      box(.32,0,.46,.09,.39,.09,'#70b93c')
      box(.48,0,.50,.1,.17,.07,'#57a13a')
      break
    case 'lily':
      box(.08,-.16,.1,.75,.07,.72,color)
      box(.28,-.09,.31,.32,.12,.28,'#ffadb4')
      break
    case 'flower':{
      const h=id===19?.78:.35+r*.14
      box(.457,0,.46,.08,h,.08,'#48913e')
      box(.27,h*.36,.49,.41,.09,.12,'#68b431')
      box(.28,h-.075,.38,.44,.16,.2,color)
      box(.42,h-.2,.38,.17,.41,.2,color)
      box(.43,h-.075,.35,.15,.15,.28,id===19?'#874324':'#ffc033')
      break
    }
    case 'grain':
    case 'sprout':
      for(let i=0;i<4;i++){
        const h=shape==='grain'?.58+.16*((i+r)%2):.16+(i%3)*.08
        const dx=.18+(i%2)*.44,dz=.20+(i>>1)*.4
        box(dx,0,dz,.086,h,.086,shape==='grain'?'#d99628':'#509f38')
        box(dx-.09,h*.42,dz,.29,.1,.09,shape==='grain'?'#ffbc28':'#a7dc32')
        if(shape==='grain')box(dx-.046,h-.13,dz-.04,.18,.31,.17,'#ffda44')
      }
      break
    case 'gem':
      box(.24,0,.35,.36,.88,.34,'#3acce8')
      box(.27,.87,.39,.29,.14,.28,'#bafffc')
      box(.52,.01,.52,.24,.62,.26,'#729ee9')
      box(.16,.05,.16,.2,.4,.22,'#8ae7ee')
      break
    case 'light':
      box(.23,0,.23,.54,.31,.54,'#624741')
      box(.21,.26,.21,.58,.52,.58,'#ffbf43')
      box(.16,.34,.16,.68,.35,.68,'#fff9a7')
      box(.1,.77,.1,.8,.12,.8,'#365371')
      box(.33,.88,.33,.34,.12,.34,'#f98146')
      break
    case 'bell':
      box(.46,0,.45,.08,.63,.08,'#80452f')
      box(.25,.60,.25,.5,.32,.5,'#ffce3d')
      box(.20,.52,.20,.6,.10,.6,'#ef8f32')
      box(.43,.36,.43,.15,.21,.15,'#ffcb68')
      break
    case 'rail':{
      box(.365,0,.365,.27,1,.27,'#a46639')
      box(.32,.88,.32,.36,.14,.36,'#ffd493')
      for(const [a,,c] of normals.slice(0,4)){
        const next=get(x+a,y,z+c)
        if(next===17||cube(next))for(const h of [.17,.66])
          box(.42+(a<0?-.42:0),h,.42+(c<0?-.42:0),a?.58:.16,.15,c?.58:.16,'#d79147')
      }
      break
    }
    case 'nest':
      box(.02,0,.02,.96,.27,.96,'#cd823b')
      box(.09,.25,.09,.82,.08,.82,'#ffc94a')
      box(.36,.3,.34,.27,.32,.26,'#ffefd4')
      box(.17,.3,.56,.25,.24,.23,'#fff8ec')
      break
  }
}
function detail(b,id,d,x,y,z,r){
  const front=(a,h,w,l,c)=>{
    const k=.014
    if(d===0)b.face(d,x+a,y+h,z+1+k,w,l,0,c)
    if(d===1)b.face(d,x+1+k,y+h,z+a,0,l,w,c)
    if(d===2)b.face(d,x+a,y+h,z-k,w,l,0,c)
    if(d===3)b.face(d,x-k,y+h,z+a,0,l,w,c)
  }
  if(id===14&&d<4){
    for(let a of [0,.456,.92])front(a,0,.08,1,'#613d39')
    for(let h of [0,.475,.92])front(0,h,1,.08,'#734332')
    front(.12,.58,.28,.20,'#ffee9b')
  }
  if(id===10||id===12||id===24||id===13||id===11&&d===4){
    const trim=id===10?'#bd7944':id===12?'#a24d37':id===24?'#b33924':id===13?'#225c80':'#ecd8ad'
    if(d===4){
      for(const a of [0,.5])b.face(4,x,y+1.006,z+a,1,0,.036,trim)
      if(id!==10)b.face(4,x+.04+r*.85,y+1.007,z,.033,0,.50,trim)
    }else if(d<4){
      for(const a of [0,.5])front(0,a,1,.036,trim)
      if(id!==10){front(.45,0,.045,.5,trim);front(.94,.5,.05,.5,trim)}
    }
  }
  if(id===7&&d===4){
    b.face(4,x+.10,y+1.007,z+.10,.8,0,.8,'#e4a464')
    b.face(4,x+.25,y+1.01,z+.25,.5,0,.5,'#c48c54')
  }
  if(id===29&&d<4){
    for(const a of [.14,.44,.74])front(a,0,.05,1,'#e6781d')
  }
  if(id===29&&d===4)b.box(x+.39,y+1,z+.38,.22,.17,.22,'#5b983f')
  if([1,4,5,16,8,26,9,3].includes(id)&&d===4&&r<.44){
    const t=materials[id].color
    b.face(4,x+.12+r,y+1.006,z+.19,.2,0,.11,t,.81)
    b.face(4,x+.66-r,y+1.006,z+.58,.13,0,.12,t,1.17)
  }
}
export function chunkMesh(world,cx,cz,mat){
  const b=new Builder(),chunk=world.chunk(cx,cz),ox=cx*SIZE,oz=cz*SIZE
  const get=(x,y,z)=>world.get(x,y,z)
  for(let i=0;i<chunk.data.length;i++){
    const id=chunk.data[i]
    if(!id)continue
    const x=ox+i%SIZE,z=oz+Math.floor(i/SIZE)%SIZE,y=Math.floor(i/(SIZE*SIZE))
    b.block=i
    const {shape,color}=materials[id]
    const r=hash(x+17*y,z,18)
    if(shape&&id!==6){prop(shape,b,x,y,z,id,get,r);continue}
    const tint=id===1?.91+r*.17:[8,26,9,3,4,6,16].includes(id)?.85+r*.26:.92+r*.10
    for(let d=0;d<6;d++){
      const [a,h,c]=normals[d]
      const nb=get(x+a,y+h,z+c)
      if(cube(nb)||nb===6&&id===6)continue
      if(id===6){
        if(d===4){
          const sea=hash(x,z,6)
          b.face(4,x,y+.86,z,1,0,1,'#2cc6cd',.93+sea*.11)
          let edge=false
          for(let [u,,v] of normals.slice(0,4)){
            if(cube(get(x+u,y,z+v))){
              edge=true
              b.face(4,x+(u>0?.9:0),y+.868,z+(v>0?.9:0),u?.10:1,0,v?.10:1,'#a0fff2')
            }
          }
          if(r<.137||edge&&r<.42)b.face(4,x+.13,y+.87,z+.29,.34+sea*.4,0,.05,'#baffff')
        }else b.face(d,x,y,z,1,.86,1,'#28a8bd')
        continue
      }
      if(id===1&&d<4){
        b.face(d,x,y,z,1,.75,1,'#bf895b',tint,.78)
        b.face(d,x,y+.75,z,1,.25,1,'#82b64a',tint)
      }else{
        const albedo=id===1?(hash(x,z,5)<.18?'#a5d862':'#95d256'):color
        b.face(d,x,y,z,1,1,1,albedo,tint,cube(get(x+a,y-1,z+c))?.8:.94)
      }
      detail(b,id,d,x,y,z,r)
    }
  }
  const mesh=b.mesh(mat)
  mesh.userData.chunk=[cx,cz]
  return mesh
}
export function hitCell(hit){
  const {blocks,chunk}=hit.object.userData,i=blocks[hit.faceIndex]
  return {pos:[chunk[0]*SIZE+i%SIZE,Math.floor(i/(SIZE*SIZE)),chunk[1]*SIZE+Math.floor(i/SIZE)%SIZE],
    face:hit.face.normal.toArray().map(Math.round),point:hit.point}
}
