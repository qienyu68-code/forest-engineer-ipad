import {materials} from './land.js'

const shapes={
  map:'<path fill="#70c09f" d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3z"/><path fill="#ffdd88" d="M9 3v15l6 3V6z"/>',
  pin:'<path fill="#ff8462" d="M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0Z"/><circle cx="12" cy="10" r="2.6" fill="white"/>',
  save:'<path d="M5 3h12l4 4v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" fill="#88d4b8"/><path d="M8 3v6h8V3M7 21v-8h10v8" fill="#faffee"/>',
  help:'<path stroke-width="3.1" d="M7 8a5 4.6 0 1 1 7 4c-1.7.7-2 1.6-2 2.8M12 19.5v.1"/>',
  sound:'<path fill="#ffcb68" d="M3 9h4l5-5v16l-5-5H3Z"/><path d="M16 8q4 4 0 8M19 5q7 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3ZM16 10l5 5m0-5-5 5"/>',
  full:'<path d="M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5"/>',
  close:'<path stroke-width="2.8" d="m6 6 12 12M6 18 18 6"/>',
  check:'<path stroke-width="3" d="m4 12 5.5 5.5L20 6"/>',
  arrow:'<path d="m9 5 7 7-7 7"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  jump:'<path d="M4 12 12 4 20 12M12 5v12M6 21h12" stroke-width="2.6"/>',
  drop:'<path d="m4 12 8 8 8-8M12 19V7M6 3h12" stroke-width="2.6"/>',
  fly:'<path fill="#97dcfc" d="M3 20c2-5 3-10 6-13 4-4 10-4 13-4 0 3-1 6-5 7 3 0 3 0 3 1-1 2-4 4-7 4l2 1c-2 3-5 4-9 3Z"/><path d="m3 21 10-11"/>',
  build:'<path fill="#ffb959" d="m3 18 12-12 3 3L6 21H4Z"/><path fill="#edf7f7" d="M8 7c3-4 6-5 9-3l5 5-4 4-5-5-2 1z"/>',
  dig:'<path d="m8 16 9-9"/><path d="m17 3-2 2 4 4 2-2z" fill="#ffb263"/><path d="m8 11 5 5-3 3c-1 1-4 2-7 2 0-3 0-5 2-7Z" fill="#96d1e5"/>',
  use:'<path fill="#ffdda2" stroke-width="1.7" d="M7 13V6a1.7 1.7 0 1 1 3.4 0v5-7a1.7 1.7 0 1 1 3.4 0v7-5a1.7 1.7 0 1 1 3.4 0v6-3a1.7 1.7 0 1 1 3.4 0v6q0 7-7 7h-1c-5 0-5-2-10-9-1.4-2 1-4 2.5-2.4Z"/>',
  undo:'<path d="M9 4 3 10l6 6M4 10h10c6 0 7 5 6 9"/>',
  redo:'<path d="m15 4 6 6-6 6m5-6H10c-6 0-7 5-6 9"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  camera:'<path d="M3 8h4l2-3h6l2 3h4v12H3Z"/><circle cx="12" cy="13" r="3.5"/>',
  bag:'<path d="M9 6V4a3 2 0 1 1 6 0v2"/><rect x="4" y="5" width="16" height="17" rx="4" fill="#ff9853"/><path d="M8 9h8"/><rect x="7" y="13" width="10" height="6" rx="1.6" fill="#ffd579"/><path d="M12 13v2"/>',
  star:'<path stroke="#c68026" fill="#ffcf3c" stroke-width="1.6" d="m12 2 3.2 6.1 6.8 1-4.9 5 .98 7L12 18l-6.1 3.1 1-7-4.9-5 6.8-1Z"/><path stroke="white" d="m10 10 1-2" stroke-width="1.8"/>',
  export:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
  import:'<path d="M12 15V3M7 8l5-5 5 5M4 15v5h16v-5"/>',
  heart:'<path fill="#ff7978" stroke="#bd4b52" d="M12 21 3.7 12a5.3 5.3 0 0 1 8.3-7 5.3 5.3 0 0 1 8.3 7Z"/>'
}
export const icon=name=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round" stroke-linecap="round">'+shapes[name]+'</svg>'
const art=s=>'<svg viewBox="0 0 48 48" class="art" aria-hidden="true">'+s+'</svg>'
const path=(d,c)=>'<path fill="'+c+'" d="'+d+'"/>'
const stroke=(d,c,w=3)=>'<path fill="none" d="'+d+'" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>'
const circle=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
export const landscape=art(circle(24,24,23,'#76d7f5')+circle(33,14,7,'#fff6af')+
  path('M3 31 17 10l12 18 6-9 10 14Q27 55 3 31','#268583')+path('M10 21 17 10l7 11-5-2-3 3-2-3','#f8fff9')+
  path('M1 27q10-4 23 4 10-6 22-4C42 54 6 53 1 27','#a5d849')+path('M7 39q13-12 38-10C41 45 23 55 7 39','#50b980')+path('M30 31q-16 7-7 16h9q-12-6-2-16','#fff4b5'))
const sprout=stroke('M24 40V21','#447929',4)+path('M23 28Q5 29 3 11q21-2 20 17','#7ebc34')+path('M24 21Q23 3 45 4q0 19-21 17','#3fa653')+path('M26 17Q30 5 43 6','#9cde47')
function block(id,color){
  const plank=[10,12,13,24,25].includes(id)
  const side=id===1?'#bd8051':color
  let face=path('M4 13 24 3 44 13 44 35 24 45 4 35Z',side)
  if(id===1)face+=path('M4 13 24 3 44 13V21l-5 2v5l-4 2v-5L24 31l-8-4v5l-6-3v-5l-6-3Z','#91ce45')
  face+=path('M24 23 44 13V35L24 45Z','#48181440')+path('M4 13 24 3 44 13 24 23Z','#ffffff41')
  if(plank)face+=stroke('M5 20 24 30 43 20M5 27 24 37 43 27M11 10 31 20M18 6 38 16'+(id===12?'M11 17v6m6 4v6m-6-2v7M34 18v7m5-2v6m-9 5v7':''),'#60281680',1.6)
  if(id===14)face+=stroke('M5 13 24 23 43 13M14 19v20m20 0V19M5 24l19 11 19-11M24 23v21','#794531',3)
  if(id===7)face+=stroke('M10 20v13m8-8v12m12-10v11m8-18v13M14 13l10-5 9 5-9 5Z','#703916',2.4)
  if(id===3||id===15||id===1||id===2)face+=path('M8 26l6 3v4l-6-3ZM17 34l4 2v4l-4-2Zm14-2 6-3v4l-6 3Z','#44281640')
  return face+stroke('M4 13 24 3 44 13V35L24 45 4 35Z','#45291250',1.6)
}
export function tile(id){
  const m=materials[id]
  if([18,19,28].includes(id))return art(stroke('M24 44V22','#2a8956',5)+path('M24 40Q8 40 5 29q14-2 19 11M24 36Q29 24 43 26q-3 11-19 10','#72b738')+
    [0,1,2,3,4,5].map(i=>circle(24+Math.cos(i*Math.PI/3)*10,18+Math.sin(i*Math.PI/3)*10,7,m.color)).join('')+circle(24,18,7,id===19?'#925124':'#ffa621'))
  if(id===20||id===36)return art(path('M5 40q17-14 38 0l-19 6Z','#ad683c')+sprout)
  if(id===22)return art(path('M4 21 13 11 24 17 29 2 42 15 38 37 26 46 10 40','#168fbd')+path('M16 18 29 2 37 16 26 46 20 38Z','#79f6ff')+path('M4 21l8-9 5 12-3 15Z','#4cdbf0')+path('M16 18 29 2 24 22Z','#f2fffa'))
  if(id===23)return art(path('M17 6h14v8h8v25H9V14h8zM6 36h36v7H6Z','#295265')+path('M13 17h22v18H13Z','#ffb32c')+path('m24 18 3 5 6 2-5 4v5l-4-3-5 3v-5l-5-4 7-2','#fff9be'))
  if(id===17)return art(stroke('M4 14h40M4 30h40M11 8v32M37 8v32','#90552f',7)+stroke('M9 7v32M35 7v32','#df9b5a',3))
  if(id===34)return art(circle(24,21,13,'#fff6df')+path('M3 23h42l-6 17H10Z','#df9343')+stroke('M8 30h32','#9f6125'))
  if(id===37)return art(circle(24,37,7,'#cc6a16')+path('M5 36 11 26Q10 9 20 9V4h8v5q10 0 9 17l6 10Z','#ffb936')+stroke('m16 27 1-7','#fff5ae',4))
  if(id===30)return art(path('M4 24q20-17 40-2L24 27l18 3Q19 47 4 24','#389964')+circle(20,21,7,'#ff9fb3')+circle(25,16,6,'#ffc5d4'))
  return art(block(id,m.color))
}
