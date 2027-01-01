// The versioned terrain function is the base layer. Never change a shipped seed's
// function in place. The save only needs coordinates that differ from this layer.
export const SIZE=12, HEIGHT=64, SEA=5, SEED=1608, GEN=1
export const clamp=(n,a,b)=>Math.max(a,Math.min(n,b))
export const floor=Math.floor, blockKey=(x,y,z)=>[x,y,z].join(','), region=n=>floor(n/SIZE)
export const chunkKey=(x,z)=>region(x)+','+region(z)
export const indexOf=(x,y,z)=>(y*SIZE+(z-region(z)*SIZE))*SIZE+x-region(x)*SIZE
export const materials=[
  // display name / English / albedo / resource / shape
  ['空气','Air','#fff'],                          // 0
  ['草地','Grass','#94cd59','soil'],               // 1
  ['泥土','Soil','#bf875d','soil'],
  ['岩石','Stone','#9fabb6','stone'],
  ['沙子','Sand','#f6d996','soil'],
  ['积雪','Snow','#e2f6fc','soil'],
  ['清水','Water','#4ec8d2',null,'water'],         // 6
  ['原木','Log','#a86a3b','wood'],
  ['绿叶','Leaves','#5fb755','seed'],
  ['松叶','Pine','#268b66','seed'],
  ['木板','Wood','#ecad61','wood'],               // 10
  ['白墙','Wall','#fff0cd','stone'],
  ['红砖','Brick','#cf654a','stone'],
  ['蓝瓦','Tile','#3988ac','stone'],
  ['琥珀窗','Window','#ffc04e','wood'],
  ['花岗岩','Granite','#6c7d92','stone'],
  ['石径','Path','#dbba83','soil'],
  ['木栅栏','Fence','#b47744','wood','rail'],     // 17
  ['雏菊','Daisy','#fff5e4','seed','flower'],
  ['向日葵','Sunflower','#ffb325','seed','flower'],
  ['小麦种子','Seed','#90cc4b','seed','sprout'],   // 20
  ['麦穗','Wheat','#f6bd32','wheat','grain'],
  ['蓝水晶','Crystal','#56e6ee','crystal','gem'],
  ['星灯','Lamp','#ffe26b','crystal','light'],
  ['莓果瓦','Roof','#e45130','stone'],
  ['深木','Timber','#855338','wood'],              // 25
  ['桃花','Blossom','#fc97a7','seed'],
  ['仙人掌','Cactus','#48a974','seed'],
  ['红花','Poppy','#ef5540','seed','flower'],
  ['南瓜','Pumpkin','#ff8a30','seed'],
  ['睡莲','Lily','#6bae63','seed','lily'],          // 30
  ['云蓝','Sky','#88d9f2','stone'],
  ['花瓣粉','Rose','#fcadc4','stone'],
  ['薄荷','Mint','#66d4a4','stone'],
  ['鸡窝','Nest','#d9954a','wood','nest'],
  ['基岩','Bedrock','#4e576b'],                     // 35
  ['草丛','Fern','#60a54f','seed','tuft'],
  ['风铃','Bell','#ffbb53','crystal','bell'],
  ['樱桃红','Cherry','#cc3653','stone'],
  ['金黄','Gold','#ffca42','stone'],
].map(([zh,en,color,cost,shape],id)=>({id,zh,en,color,cost,shape}))
export const items=materials.filter(m=>m.cost&&m.id!==21||m.id===6).map(m=>m.id)
export const cube=id=>!!id&&!materials[id].shape
export const solid=id=>cube(id)||[17,23].includes(id)
export const resources={wood:'木材',stone:'石料',soil:'土沙',seed:'种子',crystal:'水晶',wheat:'麦子',egg:'鸡蛋'}
export const places=[
  {title:'风车草甸',en:'Meadow',x:0,z:3,desc:'小屋、麦田和咕咕鸡',color:'#97ce58'},
  {title:'松果森林',en:'Forest',x:-57,z:-10,desc:'找找高大的松树',color:'#258963'},
  {title:'糖霜雪山',en:'Snow',x:40,z:-61,desc:'到山顶寻找蓝水晶',color:'#9dccee'},
  {title:'蜂蜜沙漠',en:'Desert',x:67,z:17,desc:'在沙丘旁种一片绿洲',color:'#f0b058'},
  {title:'泡泡海岸',en:'Ocean',x:-15,z:59,desc:'从小岛出发修一座桥',color:'#34c2ca'}
]
export function hash(x,z,s=0){
  let a=Math.imul(x,0x1f1f1f1f)^Math.imul(z,0x5bd1e995)^Math.imul(s+SEED,0x6c8e9cf5)
  a=Math.imul(a^(a>>>16),0x7feb352d)
  a=Math.imul(a^(a>>>15),0x846ca68b)
  return ((a^(a>>>16))>>>0)/4294967296
}
const lerp=(a,b,t)=>a+(b-a)*t
const smooth=t=>t*t*(3-2*t)
function noise(x,z,stride,salt){
  const px=x/stride,pz=z/stride,u=floor(px),v=floor(pz),a=smooth(px-u),b=smooth(pz-v)
  return lerp(lerp(hash(u,v,salt),hash(u+1,v,salt),a),lerp(hash(u,v+1,salt),hash(u+1,v+1,salt),a),b)
}
const dist=(x,z,a,b)=>Math.hypot(x-a,z-b)
// Every point in the plane belongs to a soft-edged habitat. The origin contains
// five reachable examples. Beyond it the same rules use generated island centres.
export function surface(x,z){
  const n=noise(x,z,15,1),fine=noise(x,z,6,2)
  let id=-1,w=-1,h=6+noise(x,z,37,3)*4+(n-.5)*4+fine
  const local=Math.hypot(x,z)
  if(local<105){
    for(let i=0;i<places.length;i++){
      const p=places[i],v=1-dist(x,z,p.x,p.z)/(i===0?37:45)
      if(v>w){id=i;w=v}
    }
  }
  if(w<0){
    let a=floor(x/60),b=floor(z/60),d=1e5
    for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++){
      const q=dist(x,z,(i+.2+.6*hash(i,j,21))*60,(j+.2+.6*hash(i,j,22))*60)
      if(q<d){d=q;id=floor(hash(i,j,23)*5)}
    }
    w=Math.max(.02,1-d/52)
    if(local<105)w*=clamp((local-70)/30,0,1)
  }
  if(id===1)h+=n*3*w
  if(id===2)h+=w*(6+n*13)+fine*2
  if(id===3)h+=(n*5-1)*w
  if(id===4){
    h-=(5+(1-n)*5)*clamp(w*3,0,1)
    const island=dist(x,z,-15,59)
    if(island<10)h=Math.max(h,9-island*.55+fine)
  }
  if(local<40){
    const bend=5.7+Math.sin(z*.22)*1.25+Math.sin(z*.097)*2
    const river=Math.abs(x-bend)
    const bank=river-(2.25+Math.max(0,z-5)*.40+Math.max(0,-z-7)*.6)
    let valley=7
    const rising=Math.max(0,Math.max(-x-10,x-13,-z-11,z-13))
    valley+=Math.min(rising*.32,5)*(.3+n*1.2)+Math.max(0,rising-7)*fine*.2
    if(bank<0)valley=4-Math.min(2,-bank)
    else if(bank<1.05)valley=6
    if(x>=-10&&x<=1&&z>=-6&&z<=5)valley=7
    if(x>=3&&x<=8&&z>=-20&&z<=-14)valley=7
    if(x>=-4&&x<=10&&z>=-1&&z<=0)valley=x>=4&&x<=7?4:7
    const t=smooth(clamp((local-25)/15,0,1))
    h=lerp(valley,h,t);if(t<.6)id=0
  }
  h=clamp(floor(h),2,39)
  let type=h<=SEA+1?4:id===2&&h>10?5:id===3?4:1
  if(id===4&&h>SEA+1&&h<8)type=4
  return {h,type,biome:id}
}
function nearPad(x,z,r=2){
  return places.some(p=>Math.abs(x-p.x)<=r&&Math.abs(z-p.z)<=r)
}
// A little workshop and bridge are editable parts of the world, not meshes
// stamped into the scene. Redevelopment and removal use the same save system.
function village(){
  const cells=new Map()
  const set=(x,y,z,id)=>cells.set(blockKey(x,y,z),id)
  const fill=(x1,x2,y1,y2,z1,z2,id)=>{
    for(let x=x1;x<=x2;x++)for(let z=z1;z<=z2;z++)for(let y=y1;y<=y2;y++)set(x,y,z,id)
  }
  // Wattle, wooden beams, amber panes and a stepped gable
  fill(-9,-4,6,6,-4,0,10)
  fill(-9,-4,7,9,-4,0,11)
  fill(-8,-5,7,9,-3,-1,0)
  for(const x of [-9,-4])for(const z of [-4,0])fill(x,x,7,9,z,z,25)
  for(const x of [-8,-5])set(x,8,0,14)
  for(const z of [-1,-2])set(-4,8,z,14)
  fill(-7,-6,7,8,0,0,0)
  fill(-7,-6,9,9,0,0,25)
  for(let d=0;d<4;d++){
    if(d<3)fill(-9+d,-4-d,10+d,10+d,-4,0,11)
    for(const x of [-10+d,-3-d])fill(x,x,10+d,10+d,-5,1,24)
  }
  fill(-9,-9,11,14,-3,-3,12); set(-9,15,-3,15)
  set(-7,11,0,14);set(-6,11,0,14)
  for(const x of [-8,-5])set(x,7,1,19)
  for(let x=-9;x<=-4;x++)if(x!==-7&&x!==-6)set(x,7,3,17)
  for(let x=-7;x<=1;x++)for(let z=1;z<=2;z++)
    if(x>=-6||z===2)set(x,6,z,16)
  for(let x=-7;x<=-6;x++)for(let z=1;z<=5;z++)set(x,6,z,16)
  for(let x=0;x<=10;x++)for(let z=-1;z<=0;z++)set(x,6,z,x<3||x>8?16:10)
  for(const x of [3,8])for(const z of [-2,1]){
    fill(x,x,4,7,z,z,25);set(x,8,z,23)
  }
  for(let x=4;x<8;x++)for(const z of [-2,1]){
    set(x,6,z,10);set(x,7,z,17)
  }
  for(let x=-6;x<=-4;x++)for(let z=5;z<=7;z++){
    set(x,6,z,2);set(x,7,z,x===-4&&z===7?29:21)
  }
  for(const [x,z,b] of [[-3,1,28],[-3,4,18],[-4,4,19],[-3,5,18],[2,3,19],[2,4,18],[0,-3,18],[-1,-3,19],[1,-3,28],[-4,7,29],[-1,6,36],[-2,6,28],[1,6,18],[2,7,36],[-4,2,36],[-2,-5,34]])set(x,7,z,b)
  // An island mill
  for(let y=7;y<=13;y++){const d=y<=10?2:1;fill(5-d,5+d,y,y,-17-d,-17+d,11)}
  fill(3,7,14,14,-19,-15,13);fill(4,6,15,15,-18,-16,13);set(5,16,-17,13)
  fill(5,5,7,8,-15,-15,25);set(5,10,-15,14);set(5,13,-16,25)
  // A small jetty on the ocean island
  for(let x=-16;x<=-15;x++)for(let z=64;z<=74;z++)set(x,6,z,10)
  for(const z of [67,73])for(const x of [-17,-14]){fill(x,x,2,7,z,z,25);set(x,8,z,23)}
  return [...cells.entries()].map(([pos,id])=>[...pos.split(',').map(Number),id])
}
const structures=village()
const landmarks=[[-11,2,26],[-10,7,8],[-3,-6,8],[0,-9,26],[9,-5,8],[10,3,26],[11,7,8],[-12,-7,9],[-9,-10,9],[14,-11,9],[-5,-11,8]]
export function generate(cx,cz){
  const data=new Uint8Array(SIZE*SIZE*HEIGHT),ox=cx*SIZE,oz=cz*SIZE
  const set=(x,y,z,id,empty=false)=>{
    if(x<ox||z<oz||x>=ox+SIZE||z>=oz+SIZE||y<0||y>=HEIGHT)return
    const k=(y*SIZE+z-oz)*SIZE+x-ox
    if(!empty||data[k]===0)data[k]=id
  }
  for(let x=ox;x<ox+SIZE;x++)for(let z=oz;z<oz+SIZE;z++){
    const {h,type}=surface(x,z)
    for(let y=0;y<h;y++)set(x,y,z,y===0?35:y===h-1?type:y>=h-3?(type===4?4:2):hash(x+y*177,z,12)<.014?22:3)
    for(let y=h;y<=SEA;y++)set(x,y,z,6)
  }
  // The two-cell halo makes trees identical regardless of chunk visitation order.
  function tree(x,y,z,id,k,snow=false){
    const h=id===9?4+k:3+k
    for(let n=0;n<h;n++)set(x,y+n,z,7)
    for(let j=-1;j<=(id===9?3:2);j++){
      const r=id===9?(j===3?0:j<1?2:1):j===2?1:2
      for(let i=-r;i<=r;i++)for(let l=-r;l<=r;l++){
        if(i*i+l*l>r*r+1||j<0&&i===0&&l===0)continue
        if(j===-1&&i*i+l*l>=4&&hash(x+i,z+l,24)<.6)continue
        const top=id===9?(j===3||j===2&&i*i+l*l>0||j===0&&i*i+l*l>2):j===2
        set(x+i,y+h+j,z+l,snow&&top?5:id,true)
      }
    }
  }
  for(let x=ox-2;x<ox+SIZE+2;x++)for(let z=oz-2;z<oz+SIZE+2;z++){
    if(nearPad(x,z,6)||x>=-16&&x<=15&&z>=-12&&z<=10||x>=1&&x<=9&&z>=-21&&z<=-13||
       x>=-18&&x<=-13&&z>=62&&z<=75)continue
    const r=hash(x,z,8),{h,type,biome}=surface(x,z)
    if(h<=SEA)continue
    if(r<.012){set(x,h,z,22,true);continue}
    if(type===4&&biome===3&&r<.065){
      for(let i=0;i<3;i++)set(x,h+i,z,27)
      set(x+1,h+1,z,27,true);set(x+1,h+2,z,27,true)
    }else if((type===1||type===5)&&r<(biome===1?.125:biome===2?.049:.041)){
      tree(x,h,z,(biome===1||type===5||hash(x,z,40)<.35)?9:hash(x,z,43)<.15?26:8,
           floor(hash(x,z,90)*2),type===5)
    }else if(type===1&&r<.20)set(x,h,z,r<.08?18:r<.10?28:r<.117?19:36,true)
  }
  for(const [x,z,id] of [[-60,-12,18],[-59,-9,19],[-53,-12,36],[-55,-7,28],[-62,-10,36],[38,-63,22],[43,-64,22],[44,-60,22],[65,15,27],[65,14,27],[72,18,27],[71,15,22]]){
    const h=surface(x,z).h
    set(x,h,z,id,true)
    if(id===27)set(x,h+1,z,id,true)
  }
  for(const [x,z,id] of landmarks)if(x>=ox-2&&x<ox+SIZE+2&&z>=oz-2&&z<oz+SIZE+2)tree(x,surface(x,z).h,z,id,0)
  if(cx>=-1&&cx<=1&&cz>=-1&&cz<=1){
    for(let x=ox;x<ox+SIZE;x++)for(let z=oz;z<oz+SIZE;z++){
      if(Math.abs(x)>14||Math.abs(z)>11||nearPad(x,z)||x>=-10&&x<=-3&&z>=-5&&z<=0)continue
      const {h,type}=surface(x,z),v=hash(x,z,28)
      if(type===1&&v<.18)set(x,h,z,v<.03?19:v<.05?28:v<.09?18:36,true)
      if(h<SEA&&v<.066)set(x,6,z,30,true)
    }
  }
  for(const [x,y,z,id] of structures)set(x,y,z,id)
  return data
}
