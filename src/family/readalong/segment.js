// Decode just the small original clip that contains multiple sentences. Give
// the player only the selected PCM range: a late paint cannot leak the next
// sentence. Decoding and playback both stay on this device.
let last
export async function segment(id,mp3,a,b){
  if(last?.id!==id){
    const ctx=new OfflineAudioContext(1,1,24000)
    last={id,audio:ctx.decodeAudioData(mp3.buffer)}
  }
  const audio=await last.audio
  const rate=audio.sampleRate
  const first=Math.round(a*rate/1000)
  const end=Math.min(audio.length,Math.round(b*rate/1000))
  if(end<=first)throw Error('Empty phrase')
  const channels=audio.numberOfChannels
  const count=(end-first)*channels
  const data=new ArrayBuffer(44+count*2)
  const v=new DataView(data)
  const label=(i,s)=>{for(const ch of s)v.setUint8(i++,ch.charCodeAt(0))}
  const u32=(i,n)=>v.setUint32(i,n,true)
  const u16=(i,n)=>v.setUint16(i,n,true)
  label(0,'RIFF');u32(4,count*2+36);label(8,'WAVEfmt ');u32(16,16)
  u16(20,1);u16(22,channels);u32(24,rate);u32(28,rate*channels*2)
  u16(32,channels*2);u16(34,16);label(36,'data');u32(40,count*2)
  for(let c=0;c<channels;c++){
    const channel=audio.getChannelData(c)
    for(let i=first;i<end;i++){
      const value=Math.max(-1,Math.min(1,channel[i]))
      v.setInt16(44+2*((i-first)*channels+c),Math.round(32767*value),true)
    }
  }
  return new Blob([data],{type:'audio/wav'})
}
