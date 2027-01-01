import {letters as course} from 'device:course'
import {dayNumber} from '../island/rules.mjs'
export const alphabet=[...'abcdefghijklmnopqrstuvwxyz']
export const letters=course.letters,units=course.units,groups=course.groups
export const parts={name:[1,2,4],sound:[1,2],blend:[1,2]}
export const milestones=[0,1,2,4,7,16]
export const rewards={name:3,sound:3,blend:4}
export const idFor=(kind,base)=>kind+'-'+base
export const lessons={name:[],sound:[],blend:[]},cards={}
const check=ok=>{if(!ok)throw Error('字母或拼读记录不完整，原存档已保留。')}
for(const kind of ['name','sound']){
  for(const [index,group] of groups.entries()){
    const rows=[]
    for(const base of group){
      const id=idFor(kind,base)
      const [sound,word,meaning,pic,hint]=letters[base]
      const focus=base==='q'?'qu':base
      const pos=base==='x'?word.length-1:0
      check(!Object.hasOwn(cards,id)&&word.slice(pos,pos+focus.length)===focus)
      rows.push(id)
      cards[id]={kind,base,id,index,sound,word,meaning,pic,hint,focus,pos}
    }
    lessons[kind].push(rows)
  }
}
const sounds={sh:'sh',ng:'ng',th:'th',ch:'ch',ck:'k',wh:'wh',ai:'long-a',ee:'long-e',oa:'long-o'}
for(const [index,[title,hint,list]] of units.entries()){
  const rows=[]
  for(const [split,meaning,pic] of list){
    const segments=split.split(' '),word=segments.join(''),id=idFor('blend',word)
    const silent=['cake','bike','bone'].includes(word)
    const phones=segments.map((piece,i)=>silent&&i===3?null:silent&&i===1?'long-'+piece:(sounds[piece]||letters[piece][0]))
    check(!Object.hasOwn(cards,id))
    cards[id]={kind:'blend',base:word,id,index,title,word,meaning,pic,hint,segments,phones}
    rows.push(id)
  }
  lessons.blend.push(rows)
}
check(Object.keys(cards).length===82&&alphabet.every(c=>Object.hasOwn(cards,'name-'+c)))
export const fresh=()=>({v:1,records:{}})
export const reward=(card,level)=>level?1:rewards[card.kind]
export function income(a){
  let n=0
  for(const [id,r] of Object.entries(a?.records??{})){
    if(r.level)n+=reward(cards[id],0)+r.level-1
  }
  return n
}
const full=k=>k==='name'?7:3
const map=x=>x&&Object.getPrototypeOf(x)===Object.prototype
const int=(n,min=0,max=1e7)=>Number.isSafeInteger(n)&&n>=min&&n<=max
export function validate(a){
  check(map(a)&&a.v===1&&map(a.records)&&Object.keys(a).length===2)
  for(const [id,r] of Object.entries(a.records)){
    check(Object.hasOwn(cards,id)&&map(r)&&Object.keys(r).length===6)
    const kind=cards[id].kind
    check(int(r.level,0,10000)&&int(r.last,1)&&int(r.due,1)&&int(r.passed,0,full(kind)-1))
    const hits=parts[kind].filter(bit=>r.passed&bit).length
    check(int(r.miss)&&int(r.tries,1)&&r.tries>=r.level*parts[kind].length+r.miss+hits)
    check((r.passed||!r.level)?r.due<=r.last:r.due<=r.last+30)
  }
  return a
}
export function status(a,kind,d=dayNumber()){
  const rows=a.records,items=lessons[kind].flat()
  const done=items.filter(id=>rows[id]?.level)
  const due=done.filter(id=>rows[id].due<=d).sort((x,y)=>rows[x].due-rows[y].due||rows[y].miss-rows[x].miss)
  const active=items.find(id=>rows[id]&&!rows[id].level)
  const next=active||items.find(id=>!rows[id])
  return {total:items.length,known:done.length,strong:done.filter(id=>rows[id].level>=3).length,
    next:next?cards[next].index:null,due,mistakes:items.filter(id=>rows[id]?.miss).sort((x,y)=>rows[y].miss-rows[x].miss)}
}
// A round of untimed preview never writes, even if midnight passes while it is open.
export function tasks(a,ids,d=dayNumber()){
  const queue=[]
  for(const part of parts[cards[ids[0]].kind]){
    for(const id of ids){
      const r=a.records[id]
      const graded=!r||r.due<=d
      if(graded&&r?.last===d&&(r.passed&part))continue
      queue.push({id,part,day:d,level:r?.level??0,graded})
    }
  }
  return queue
}
export function answer(a,{id,day,part,level,right},d=dayNumber()){
  check(Object.hasOwn(cards,id)&&parts[cards[id].kind].includes(part)&&typeof right==='boolean')
  const r=a.records[id]??{level:0,last:d,due:d,passed:0,tries:0,miss:0}
  if(day!==d||level!==r.level||r.last>d||r.due>d||r.last===d&&(r.passed&part))throw Error('进度已更新，请回到课程继续。')
  if(r.last!==d)r.passed=0
  a.records[id]=r
  r.last=d;r.tries++
  if(!right){r.miss++;return 0}
  r.passed|=part
  if(r.passed!==full(cards[id].kind))return 0
  r.level++
  r.passed=0
  r.due=d+(milestones[r.level]??30)
  return reward(cards[id],level)
}
// Merge by skill ID, never sum the two copies or combine separate partial answers into a pass.
export function merge(a,b){
  validate(a);validate(b)
  for(const [id,next] of Object.entries(b.records)){
    const old=a.records[id]
    if(!old){a.records[id]={...next};continue}
    const wins=next.level>old.level||(next.level===old.level&&(next.last>old.last||next.last===old.last&&next.tries>old.tries))
    const best={...(wins?next:old)}
    best.miss=Math.max(next.miss,old.miss)
    best.tries=Math.max(old.tries-old.miss,next.tries-next.miss)+best.miss
    a.records[id]=best
  }
  return validate(a)
}
