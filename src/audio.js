// All audio comes from local oscillators with short pitch sweeps.
let audio, enabled=true
export function sound(active){
  enabled=active
  if(!enabled || !window.AudioContext)return
  try{
    audio??=new AudioContext()
    audio.resume().catch(()=>{})
  }catch{}
}
function chirp(a,b,start,length,volume){
  if(!audio||!enabled)return
  const o=audio.createOscillator(),g=audio.createGain()
  const t=audio.currentTime+start
  o.frequency.setValueAtTime(a,t)
  o.frequency.exponentialRampToValueAtTime(b,t+length)
  g.gain.setValueAtTime(.0001,t)
  g.gain.exponentialRampToValueAtTime(volume,t+.008)
  g.gain.exponentialRampToValueAtTime(.0001,t+length)
  o.connect(g).connect(audio.destination)
  o.start(t)
  o.stop(t+length)
}
export function signal(kind){
  if(kind==='echo'){
    for(let i=0;i<4;i++)chirp(1750,470,i*.14,.21,.07/(i*2+1))
  }else if(kind==='moth')chirp(560,1800,0,.17,.05)
  else if(kind==='home')chirp(240,1150,0,.72,.09)
  else chirp(240,66,0,.82,.06)
}
