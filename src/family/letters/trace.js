// The paper is ephemeral. It never contributes to a grade or to a stored profile.
export function traceSheet(key,modal,q){
  const letters=key.toUpperCase()+' '+key
  modal('描一描 · '+letters,'<p>用鼠标或手指沿浅色字母描一遍，边写边说出字母名。</p>'+
    '<canvas id="letterPaper" width="1000" height="540" aria-label="描写字母 '+letters+'"></canvas>'+
    '<div class="abcButtons"><button id="eraseLetter" class="pale">擦掉重写</button><button class="primary" data-act="close">写好了</button></div>'+
    '<p class="abcFoot">自由练习，不打分，不保存笔迹。</p>')
  const canvas=q('letterPaper'),ctx=canvas.getContext('2d')
  let pointer=null
  function reset(){
    pointer=null
    ctx.clearRect(0,0,1000,540)
    ctx.lineCap='butt';ctx.lineWidth=3;ctx.strokeStyle='#c5dedd'
    for(const y of [80,190,375,470]){
      ctx.setLineDash(y===190?[14,12]:[])
      ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(1000,y);ctx.stroke()
    }
    ctx.setLineDash([])
    ctx.textAlign='center';ctx.font='700 365px SproutABC, Arial, sans-serif'
    ctx.fillStyle='#d4e1ea'
    ctx.fillText(key.toUpperCase(),252,375,431)
    ctx.fillText(key,750,375,431)
    ctx.strokeStyle='#108b74';ctx.lineWidth=20;ctx.lineCap='round';ctx.lineJoin='round'
  }
  function pos(e){
    const rect=canvas.getBoundingClientRect()
    return [(e.clientX-rect.left)*1000/rect.width,(e.clientY-rect.top)*540/rect.height]
  }
  canvas.onpointerdown=e=>{
    if(pointer!==null)return
    pointer=e.pointerId;canvas.setPointerCapture(pointer)
    const [x,y]=pos(e)
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+.1,y);ctx.stroke()
  }
  canvas.onpointermove=e=>{
    if(pointer===e.pointerId){ctx.lineTo(...pos(e));ctx.stroke()}
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(pointer===e.pointerId)pointer=null}
  q('eraseLetter').onclick=reset
  reset()
}
