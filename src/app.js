import {en} from './en.js'
import {sampleTown} from './example.js'
import {scene} from './scene.js'
import {renderer} from './render.js'
import {night,step,call,pulse,COST} from './echo.js'
import {bearing,dist,wrap,clamp} from './flight.js'
import {signal,sound} from './audio.js'
import {loadTown} from './map/town.js'
import {search,save,read,forget} from './map/search.js'
import {usable} from './resume.js'

document.getElementById('first').outerHTML=en.main
const $=selector=>document.querySelector(selector)
const canvas=$('#world'), draw=renderer(canvas)
const media=matchMedia('(prefers-reduced-motion: reduce)')
let calm=media.matches || !!read('calm'), audible=read('sound')!==false
let town,batches,place,flight,mode='ready',request=0,last=0,drag=null,buttonTurn=0
let ticket=0,feedback='',expires=0
const held=new Set()
const stage=$('#sky')
$('#credits').innerHTML=$('.credit').innerHTML=en.credit
const set=(selector,text)=>{const el=$(selector); if(el.textContent!==text)el.textContent=text}
const press=(id,value)=>$(id).setAttribute('aria-pressed',String(value))
press('#calm',calm)
press('#sound',audible)
const stateKey='flight'
let pending=null, previous, task
const cancel=()=>{
  task?.abort()
  task=new AbortController()
  return ++ticket
}
function recovery(message=''){
  $('#recovery').hidden=!message
  $('#recover').hidden=!pending
  set('#recovery span',message)
}
function remember(clear=false){
  previous={place,flight,town,mode,pending,clear}
  $('#restore').hidden=clear
  $('#undoClear').hidden=!clear
  set('#cleared','')
  pending=null
  recovery()
}
async function undo(){
  const saved=previous
  if(!saved)return
  previous=null
  cancel()
  $('#restore').hidden=$('#undoClear').hidden=true
  pending=saved.pending
  setup(saved.town,saved.place,saved.flight,saved.mode)
  if(pending)recovery(en.expired)
  if(saved.clear)set('#cleared',await saved.clear.undo()?en.undone:en.storeError)
  else $('#launch').focus()
}
$('#undoClear').onclick=$('#undo').onclick=undo
function snapshot(){
  const data=pending||(mode==='running'||mode==='paused'?{place,flight}:null)
  if(!save(stateKey,data,'sessionStorage'))set('#storage',en.storeError)
}
function paint(){
  const f=flight
  f.calm=calm
  draw(batches,f,mode==='running')
  const angle=wrap(bearing(f,f.target)-f.yaw)
  $('#needle').style.transform='rotate('+angle+'rad)'
  $('#compass').setAttribute('aria-label',en.home+' · '+(Math.abs(angle)<.06?en.align:angle>0?en.right:en.left))
  set('#timer',en.seconds(Math.max(0,Math.ceil(60-f.elapsed))))
  set('#range',en.metres(Math.round(dist(f,f.target))))
  $('#bar div').style.width=f.energy+'%'
  $('#bar').setAttribute('aria-label',Math.round(f.energy)+'%')
  const label=dist(f,f.target)<45?en.goHome:town.streetOf(f.x,f.z,28)
  set('#sky-label',mode==='running'?label:'')
  set('#message',mode==='running'&&f.elapsed<expires?feedback:'')
}
function notice(text){
  feedback=text
  expires=flight.elapsed+1
}
function switchMode(status){
  mode=status
  stage.dataset.mode=mode
  held.clear()
  drag=null
  buttonTurn=0
  const running=mode==='running', paused=mode==='paused'
  $('#pilot').hidden=!running
  $('#preview').hidden=running
  $('#reset').hidden=!paused
  set('#outcome',en.outcomes[mode]||'')
  set('#goal',mode==='ready'?en.go:en.recap(flight))
  set('#launch span',paused?en.resume:mode==='ready'?en.start:en.restart)
  cancelAnimationFrame(request)
  if(running){
    last=performance.now()
    request=requestAnimationFrame(loop)
  }
  paint()
  snapshot()
}
function setup(map,location,saved,status){
  town=map
  place=location
  batches=scene(map)
  flight=saved||night(town)
  feedback=''
  set('#town',location ? (town.streetOf(town.home.x,town.home.z)||location.title.split(',')[0]) : en.sample)
  set('#source',location?en.mapped:en.auto)
  $('#town').title=location?.title||en.sample
  switchMode(status||(saved?'paused':'ready'))
}
function loop(now){
  if(mode!=='running')return
  let delta=Math.min(.25,Math.max(0,(now-last)/1000))
  last=now
  const input={
    turn:buttonTurn||drag?.turn||(held.has('ArrowRight')||held.has('KeyD'))-(held.has('ArrowLeft')||held.has('KeyA')),
    lift:drag?.lift||held.has('ArrowUp')-held.has('ArrowDown'),
    fast:held.has('ShiftLeft')||held.has('ShiftRight'),calm
  }
  const caught=flight.caught
  while(delta>0&&flight.status==='flying'){
    const dt=Math.min(delta,1/30)
    step(town,flight,input,dt)
    delta-=dt
  }
  if(caught!==flight.caught){signal('moth'); notice(en.success)}
  if(flight.status!=='flying'){
    signal(flight.status)
    switchMode(flight.status)
    // A final call can arrive just after landing. Announce the result first,
    // with Fly again one deliberate Tab away.
    $('#outcome').focus({preventScroll:true})
    return
  }
  paint()
  request=requestAnimationFrame(loop)
}
function launch(){
  if(mode==='running')return
  cancel()
  if(pending)remember()
  recovery()
  sound(audible)
  if(mode!=='paused') {
    flight=night(town)
    pulse(flight)
    signal('echo')
  }
  switchMode('running')
  $('#call').focus({preventScroll:true})
}
function pause(){
  if(mode==='running'){
    switchMode('paused')
    $('#launch').focus({preventScroll:true})
  }
}
function echo(){
  if(mode!=='running')return
  if(call(flight))signal('echo')
  else if(flight.energy<COST)notice(en.wait)
}

$('#launch').onclick=launch
$('#pause').onclick=pause
$('#reset').onclick=()=>{remember();flight=night(town);switchMode('ready'); $('#launch').focus({preventScroll:true})}
$('#call').onclick=echo
$('#sound').onclick=()=>{
  audible=!audible
  sound(audible)
  save('sound',audible)
  press('#sound',audible)
  if(audible)signal('echo')
}
function setCalm(value){
  calm=value
  save('calm',calm)
  press('#calm',calm)
  paint()
}
$('#calm').onclick=()=>setCalm(!calm)
media.addEventListener('change',e=>setCalm(e.matches))
window.addEventListener('keydown',e=>{
  if($('dialog[open]'))return
  if(e.code==='Space' && e.target===$('#outcome')){e.preventDefault();return}
  if(e.code==='KeyP'&&!e.repeat){if(mode==='paused')launch(); else pause();return}
  if(mode!=='running')return
  if(e.code==='Escape'){pause();return}
  if(e.code==='Space'){
    e.preventDefault()
    if(!e.repeat)echo()
  }
  if(e.code.startsWith('Arrow'))e.preventDefault()
  held.add(e.code)
})
window.addEventListener('keyup',e=>held.delete(e.code))
window.addEventListener('blur',pause)
window.addEventListener('pagehide',()=>{pause();snapshot()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
new ResizeObserver(()=>{if(town)paint()}).observe(canvas)

for(const [id,sign] of [['#left',-1],['#right',1]]){
  const b=$(id)
  b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);buttonTurn=sign}
  b.onlostpointercapture=()=>{buttonTurn=0}
  b.onclick=e=>{if(!e.detail){buttonTurn=sign;setTimeout(()=>buttonTurn=0,145)}}
}
canvas.onpointerdown=e=>{
  if(mode!=='running')return
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,turn:0,lift:0}
}
canvas.onpointermove=e=>{
  if(!drag)return
  drag.turn=clamp((e.clientX-drag.x)/78,-1,1)
  drag.lift=clamp((drag.y-e.clientY)/105,-1,1)
}
canvas.onlostpointercapture=()=>drag=null

for(const button of document.querySelectorAll('[data-close]'))button.onclick=()=>button.closest('dialog').close()
for(const [id,name] of [['#help','#guide'],['#change','#places'],['#privacy','#data']]){
  $(id).onclick=()=>{
    pause()
    $(name).showModal()
    if(name==='#places')$('#query').focus()
  }
}
function busy(value){
  for(const element of document.querySelectorAll('#places button:not([data-close]),#query'))element.disabled=value
}
$('#places').onclose=()=>{cancel();busy(false); set('#status','')}
async function choose(p,saved=null,cachedOnly=false){
  const id=cancel()
  busy(true)
  $('#recover').disabled=true
  const report=message=>saved?recovery(message):set('#status',message)
  try{
    const map=await loadTown(p,(i,total)=>{if(id===ticket&&!cachedOnly)report(en.loading(i,total))},cachedOnly,task.signal)
    if(id!==ticket)return
    if(!map.home){report(en.noRoof);return}
    if(!saved)remember()
    pending=null
    recovery()
    setup(map,p,saved)
    $('#places').close()
  }catch{
    if(id===ticket)report(cachedOnly?en.expired:en.mapError)
  }finally{
    if(id===ticket){busy(false);$('#recover').disabled=false}
  }
}
function choice(el,p){
  const btn=document.createElement('button')
  btn.textContent=p.title
  btn.onclick=()=>choose(p)
  $(el).append(btn)
}
for(const p of en.spots)choice('#presets',p)
$('#search').onsubmit=async e=>{
  e.preventDefault()
  $('#results').replaceChildren()
  const id=cancel()
  set('#status',en.searching)
  busy(true)
  try{
    const results=await search($('#query').value,task.signal)
    if(id!==ticket)return
    set('#status',results.length?'':en.noResults)
    for(const p of results)choice('#results',p)
  }catch(e){
    if(id===ticket)set('#status',['empty','disabled','range'].includes(e.message)?en[e.message]:en.service)
  }finally{
    if(id===ticket)busy(false)
  }
}
$('#example').onclick=()=>{remember();setup(sampleTown(),null);$('#places').close()}
$('#clear').onclick=async()=>{
  cancel()
  $('#clear').disabled=true
  const removed=await forget()
  remember(removed)
  $('#results').replaceChildren()
  $('#query').value=''
  setup(sampleTown(),null)
  $('#clear').disabled=false
  set('#cleared',removed.ok?en.erased:en.storeError)
}
const saved=read(stateKey,'sessionStorage')
if(usable(saved)&&saved.place)pending=saved
setup(sampleTown(),null,usable(saved)&&!saved.place?saved.flight:null)
if(pending)choose(pending.place,pending.flight,true)
else if(saved&&!usable(saved))recovery(en.damaged)
$('#recover').onclick=()=>{if(pending)choose(pending.place,pending.flight)}
try{
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
}catch{}
