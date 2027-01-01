import {dayNumber} from '../island/rules.mjs'
import {progress} from '../daily/rules.mjs'

// The course IDs below are permanent. Never use a translated title as a receipt.
export const ids='cat apple red one mom eyes shirt milk school book run home sun cow tree happy wood hammer seed map'.split(' ')
export const games=['catch','train','maze']
const extra=['rainbow','ball','turtle','crab']
const valid=condition=>{if(!condition)throw Error('故事记录或课程不完整，原存档已保留。')}
export function library(raw,cat){
  const stories=raw.trim().split(/\r?\n\s*\r?\n/).map((block,i)=>{
    const [head,...rest]=block.split(/\r?\n/)
    const [setting,title,zh,intro,question,prompt,answer,goals]=head.slice(1).split('|')
    const id=ids[i],group=cat.groups[i],targets=goals.split(' ')
    valid(head[0]==='#'&&rest.length===6&&group?.words[0]===id)
    valid([title,zh,intro,question,prompt,answer].every(Boolean)&&targets.length===3&&new Set(targets).size===3)
    const drawable=k=>Object.hasOwn(cat.by,k)||extra.includes(k)
    valid(targets.every(drawable))
    const pages=rest.map(line=>{
      const [key,en,meaning,prop]=line.split('|')
      valid(drawable(key)&&meaning&&prop&&en&&en.split(/\s+/).length<=9)
      return {key,en,meaning,prop,audio:null,audioReason:'原创短句，暂无配套真人整句录音'}
    })
    const words=pages.slice(0,5).map(p=>p.key)
    valid(group.words.every(k=>words.includes(k)))
    for(const p of pages.slice(0,5))valid(p.en.toLowerCase().split(/[^a-z]+/).includes(p.key))
    return {id,group:i,setting,title,zh,intro,question,prompt,answer,targets,pages,words}
  })
  valid(stories.length===ids.length&&ids.length===cat.groups.length)
  return stories
}
export const empty=()=>({v:1,records:{},wins:{},log:[]})
const blank=day=>({day,page:0,read:0,catch:0,train:0,maze:0,say:0,miss:0})
export const record=(p,id,d=dayNumber())=>{
  const r=p.tales?.records[id]
  return r?.day===d?r:blank(d)
}
export const bits=n=>n.toString(2).replaceAll('0','').length
export const firstMissing=(mask,n)=>Array.from({length:n},(_,i)=>i).find(i=>!(mask&1<<i))
export function assigned(route,cat){
  if(route.topic!=null)return route.topic
  // Once all topics have been opened, choose the theme best represented
  // among today's actual review words. Break ties in review priority order.
  const sequence=route.review.map(k=>cat.by[k].group)
  const count=i=>sequence.filter(x=>x===i).length
  return sequence.sort((a,b)=>count(b)-count(a))[0]??route.day%ids.length
}
export function score(p,id,d){
  const r=record(p,id,d)
  const read=bits(r.read),play=Number(r.catch===31)+r.train+r.maze,say=bits(r.say)
  const left=games.filter(k=>!p.tales?.wins[id+'/'+k]).length
  return {id:'book',key:id,total:12,done:read+play+say,read,play,say,points:left*3,
    section:read<6?'read':play<3?'play':say<3?'say':'end'}
}
export function dailyState(p,cat){
  const {day}=p.daily
  const old=progress(p,cat),list=old.list.slice(0,3)
  const story=score(p,ids[assigned(p.daily,cat)],day)
  list.push(story)
  const active=list.filter(t=>t.total)
  const next=active.find(t=>t.done<t.total)
  const stars=old.stars+Object.values(p.tales?.wins||{}).filter(x=>x===day).length*3
  return {list,next,story,words:old.words,done:active.filter(t=>t.done===t.total).length,total:active.length,stars}
}
export function summarize(p,cat){
  if(!p.tales||!p.daily)return
  const {day}=p.daily,{done,total,stars,story}=dailyState(p,cat)
  p.tales.log=[{day,key:story.key,done,total,stars},...p.tales.log.filter(x=>x.day!==day)].sort((a,b)=>b.day-a.day).slice(0,15)
}
export function actOnStory(p,{id,day,type,index,right},d=dayNumber()){
  if(d!==day)throw Error('新的一天开始了，请回到今日任务。')
  valid(ids.includes(id))
  const a=p.tales??=empty()
  const prev=a.records[id]
  if(prev?.day>d)throw Error('请核对电脑日期。')
  const r=a.records[id]=record(p,id,d)
  if(type==='read'||type==='page'){
    valid(int(index,0,5))
    r.page=index
    if(type==='read')r.read|=1<<index
    return 0
  }
  if(type==='say'){
    valid(int(index,0,2))
    r.say|=1<<index
    return 0
  }
  valid(games.includes(type)&&typeof right==='boolean')
  if(!right){r.miss++;return 0}
  if(type==='catch'){
    valid(int(index,0,4))
    r.catch|=1<<index
    if(r.catch!==31)return 0
  }else r[type]=1
  const key=id+'/'+type
  if(a.wins[key])return 0
  a.wins[key]=d
  return 3
}
const map=x=>x&&Object.getPrototypeOf(x)===Object.prototype
const exact=(x,list)=>map(x)&&Object.keys(x).length===list.length&&list.every(k=>Object.hasOwn(x,k))
const int=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
export function validate(a){
  valid(exact(a,['v','records','wins','log'])&&a.v===1&&map(a.records)&&map(a.wins)&&Array.isArray(a.log)&&a.log.length<=15)
  for(const [id,r] of Object.entries(a.records)){
    valid(ids.includes(id)&&exact(r,Object.keys(blank(0))))
    valid(int(r.day,1,1e6)&&int(r.page,0,5)&&int(r.read,0,63)&&int(r.say,0,7)&&int(r.miss,0,1e7))
    valid(int(r.catch,0,31)&&int(r.train,0,1)&&int(r.maze,0,1))
    for(const key of games)if(r[key]===(key==='catch'?31:1))valid(!!a.wins[id+'/'+key])
  }
  for(const [k,d] of Object.entries(a.wins)){
    const [id,game]=k.split('/')
    const r=a.records[id]
    valid(ids.includes(id)&&games.includes(game)&&k===id+'/'+game&&r&&int(d,1,r.day))
    if(r.day===d)valid(r[game]===(game==='catch'?31:1))
  }
  let last=1e6+1
  for(const x of a.log){
    valid(exact(x,['day','key','done','total','stars'])&&int(x.day,1,last-1)&&ids.includes(x.key))
    valid(int(x.total,1,4)&&int(x.done,0,x.total)&&int(x.stars,0,1e6))
    last=x.day
  }
  return a
}
export function merge(a,b){
  validate(a);validate(b)
  for(const [id,r] of Object.entries(b.records)){
    const old=a.records[id]
    if(!old||r.day>old.day){a.records[id]={...r};continue}
    if(old.day!==r.day)continue
    for(const key of ['read','say','train','maze'])old[key]|=r[key]
    // Imported partial games do not make a new receipt by combining fragments.
    if(bits(r.catch)>bits(old.catch))old.catch=r.catch
    old.miss=Math.max(old.miss,r.miss)
  }
  for(const [key,d] of Object.entries(b.wins))a.wins[key]=Math.min(a.wins[key]??d,d)
  const log=new Map()
  for(const row of [...a.log,...b.log])if(!log.has(row.day)||log.get(row.day).done<row.done)log.set(row.day,row)
  a.log=[...log.values()].sort((x,y)=>y.day-x.day).slice(0,15)
  return validate(a)
}
