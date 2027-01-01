import {course} from 'device:course'
import {solid} from '../src/land.js'
import {fresh} from '../src/simulation.js'

export const plan=course.plan
export function cells([x,y,z,axis],steps=plan){
  return steps.map(([id,dx,dy,en,zh])=>({id,at:[x+(axis?0:dx),y+dy,z+(axis?dx:0)],en,zh}))
}
export function checkGate(w,p){
  if(!p)return {count:0}
  const all=cells(p,w.projectSteps)
  let next,count=0
  for(const point of all){
    const current=w.get(...point.at)
    if(current===point.id)count++
    else if(!next)next={...point,blocked:!!current}
  }
  const [x,y,z]=p
  const clear=!!w.projectSteps||!solid(w.get(x,y,z))&&!solid(w.get(x,y+1,z))
  return {count,next,clear,complete:!next&&clear,all}
}
export function siteAt(w,x,y,z,axis){
  if(y<1||y>61)return null
  const p=[x,y,z,axis]
  for(let i=-2;i<=1;i++){
    const a=x+(axis?0:i),c=z+(axis?i:0)
    // A different book can already reserve a site without placing any blocks.
    if(w.otherSites?.some(([u,v,r,alongZ])=>Math.abs(y-v)<3&&
      (alongZ?a===u&&c>=r-2&&c<=r+1:c===r&&a>=u-2&&a<=u+1)))return null
    if(!solid(w.get(a,y-1,c)))return null
    for(let j=0;j<3;j++)if(w.get(a,y+j,c)||w.blocksPlayer([a,y+j,c]))return null
  }
  return p
}
export function findSite(w){
  const {player:p,camera:c}=w.state
  const axis=Math.abs(Math.sin(c.yaw))>.71?1:0
  let best,score=Infinity
  for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
    const x=Math.floor(p.x)+i,z=Math.floor(p.z)+j
    const depth=i*Math.sin(c.yaw)+j*Math.cos(c.yaw)
    const side=i*Math.cos(c.yaw)-j*Math.sin(c.yaw)
    const y=w.top(x,z)
    const weight=(side-1.7)**2+(depth-3.4)**2+Math.abs(y-p.y)*1.1
    if(weight>=score||Math.hypot(i,j)<2||Math.hypot(i,j,y-p.y)>13)continue
    const site=siteAt(w,x,y,z,axis)
    if(site){best=site;score=weight}
  }
  return best||null
}
export function goToGate(w,site){
  const [x,,z,axis]=site,a=x+(axis?4:0),b=z+(axis?0:4)
  if(Math.max(Math.abs(a+.5),Math.abs(b+.5))>1e7)return
  const yaw=axis?1.84:.27
  Object.assign(w.state.player,{x:a+.5,y:w.top(a,b),z:b+.5,fly:false,bearing:yaw})
  Object.assign(w.state.camera,fresh().camera,{yaw,pitch:.58})
  w.vy=0;w.grounded=true;w.onChange(true)
}
