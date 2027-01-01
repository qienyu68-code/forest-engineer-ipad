// One short take lives in memory only. No samples, device names or permissions
// are written to the progress database or the exported family archive.
export function microphone(q,voice){
  let take=null,serial=0,url='',timer,playback=null
  const panel=()=>'<div class="tRecorder"><button class="pale" data-story="mic" id="micKey">录一段</button><span id="micHint" role="status">可选 · 最长 20 秒，离开本页清除</span><audio id="myTake" controls hidden></audio></div>'
  function pause(){playback?.pause()}
  function release(){
    pause();playback=null
    if(url){URL.revokeObjectURL(url);url=''}
  }
  function clear(){
    ++serial
    clearTimeout(timer)
    if(take?.state==='recording')take.stop()
    take?.stream.getTracks().forEach(t=>t.stop())
    take=null
    release()
    if(q('micKey')){
      q('micKey').textContent='录一段'
      q('micKey').disabled=false
      q('myTake').hidden=true
      q('myTake').removeAttribute('src')
      q('micHint').textContent='可选 · 最长 20 秒，离开本页清除'
    }
  }
  function toggle(){
    const key=q('micKey'),hint=q('micHint'),audio=q('myTake')
    if(take?.state==='recording'){take.stop();key.disabled=true;return}
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){
      hint.textContent='这里无法录音，和家人一起读就好。'
      return
    }
    voice.stop()
    clear()
    const ticket=serial
    key.disabled=true
    hint.textContent='请家长帮忙允许麦克风，也可以直接开口说。'
    navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{
      const free=()=>stream.getTracks().forEach(t=>t.stop())
      if(serial!==ticket||!key.isConnected){free();return}
      try{
        const rec=take=new MediaRecorder(stream),chunks=[]
        rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
        rec.onstop=()=>{
          free()
          if(serial!==ticket||!key.isConnected)return
          clearTimeout(timer)
          take=null;key.disabled=false;key.textContent='再录一次'
          if(!chunks.length){hint.textContent='这次没录到，再试一次吧。';return}
          playback=audio
          audio.src=url=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType}))
          audio.hidden=false
          hint.textContent='听听刚才的声音吧。'
        }
        rec.start();key.textContent='停止录音';key.disabled=false
        hint.textContent='正在录音…说完点停止。'
        timer=setTimeout(()=>{if(rec.state==='recording')rec.stop()},20000)
      }catch(e){free();throw e}
    }).catch(()=>{
      if(serial!==ticket)return
      take=null
      key.disabled=false
      hint.textContent='麦克风不可用，直接和家人读也可以。'
    })
  }
  return {panel,clear,toggle,pause,busy:()=>take?.state==='recording'||!!q('micKey')?.disabled}
}
