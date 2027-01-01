import {course} from 'device:course'
import {earned,recommend,tasks} from '../world/club/learning.js'
export const {adventures}=course
export function nextTask(study,now=Date.now(),focus='auto'){
  const def=recommend(study,now)
  if(!def||Object.keys(study.review).length||Object.values(study.practice).some(p=>p.due<=now))return def
  const refs=adventures[study.work].after
  const scenes=t=>t.kind==='read'?[t.index]:t.kind==='game'&&t.index===2?
    adventures[study.work].pairs||[1,2,4]:t.kind==='game'&&t.index===1||t.kind==='say'&&t.index===4?
    [1,3,5]:[refs[t.index+(t.kind==='say'?7:0)]]
  const available=tasks.filter(t=>!earned(study,t)).sort((a,b)=>Math.max(...scenes(a))-Math.max(...scenes(b)))
  const choices=available.filter(t=>t.kind==='read'||scenes(t).every(n=>study.read[n]))
  const priority=choices.find(t=>t.kind===focus)
  if(priority)return {...priority,why:'今天的计划'}
  return choices.length?{...choices[0],why:'接下来试试'}:def
}
