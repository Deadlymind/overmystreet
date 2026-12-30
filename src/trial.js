import {sampleTown} from './example.js'
import {start, advance, dist, bearing, wrap} from './flight.js'
import {scene} from './scene.js'
import {renderer} from './render.js'

const canvas=document.querySelector('canvas'), button=document.querySelector('button'), clock=document.querySelector('output')
import {seconds} from './words.js'
import './standalone.js'
const town=sampleTown(), batches=scene(town,true), draw=renderer(canvas)
let f=start(town,0,true),last,playing=false,drag=null
const held=new Set()
window.onkeydown=e=>{if(e.target.tagName!=='SELECT')held.add(e.key)}
window.onkeyup=e=>held.delete(e.key)
window.onblur=()=>held.clear()
canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,turn:0,lift:0}}
canvas.onpointermove=e=>{if(drag){drag.turn=(e.clientX-drag.x)/75;drag.lift=Math.max(-1,Math.min(1,(drag.y-e.clientY)/75))}}
canvas.onlostpointercapture=()=>drag=null
button.onclick=()=>{
  f=start(town,0,true)
  button.hidden=true
  playing=true
  last=performance.now()
  requestAnimationFrame(loop)
}
function loop(t){
  const dt=Math.max(0,Math.min(.1,(t-last)/1000))
  last=t
  let turn=drag?.turn??(held.has('ArrowRight')-held.has('ArrowLeft'))
  if(dist(f,f.target)>408)turn=wrap(bearing(f,f.target)-f.yaw)
  advance(town,f,{turn,lift:drag?.lift??(held.has('ArrowUp')-held.has('ArrowDown')),fast:held.has('Shift')},dt)
  draw(batches,f)
  clock.textContent=seconds(Math.max(0,Math.ceil(60-f.elapsed)))
  if(f.status==='flying')requestAnimationFrame(loop)
  else {playing=false; button.hidden=false}
}
window.onresize=()=>{if(!playing)draw(batches,f)}
window.addEventListener('loadout-language',()=>{if(clock.textContent)clock.textContent=seconds(Math.max(0,Math.ceil(60-f.elapsed)))})
window.onresize()
