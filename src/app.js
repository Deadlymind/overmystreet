import {w,seconds,metres,loading,recap,bestTime,energyValue,changeLanguage} from './words.js'
import {sampleTown} from './example.js'
import {scene} from './scene.js'
import {renderer} from './render.js'
import {night,step,call,pulse,COST} from './echo.js'
import {bearing,dist,wrap,clamp} from './flight.js'
import {signal,sound} from './audio.js'
import {loadTown} from './map/town.js'
import {search,save,read,forget} from './map/search.js'
import {usable} from './resume.js'
import {durations,bestKey,controller,streetHash,decodeStreet} from './journey.js'
import {modern,mountFrame,shareURL} from './frame.js'
import {savePicture,download} from './picture.js'
import {onRoof} from './map/town.js'


const $=selector=>document.querySelector(selector)
const art=modern?await import('./new/dusk.js'):null
const canvas=$('#world'), draw=renderer(canvas,art)
const media=matchMedia('(prefers-reduced-motion: reduce)')
let calm=media.matches || !!read('calm'), audible=read('sound')!==false
let town,batches,place,flight,mode='ready',request=0,last=0,drag=null,buttonTurn=0
let ticket=0,feedback='',expires=0
const held=new Set()
const stage=$('#sky')

const set=(selector,text)=>{const el=$(selector); if(el.textContent!==text)el.textContent=text}
const press=(id,value)=>$(id).setAttribute('aria-pressed',String(value))
press('#calm',calm)
press('#sound',audible)
const stateKey='flight'
let pending=null, previous, task
let level='normal',lastPad={},incoming
function displayBest(time=read(bestKey(place,level))){
  set('#best',Number.isFinite(time)&&time>0&&time<=durations[level]+.04?bestTime(time):'')
}
function recordBest(){
  const key=bestKey(place,level), score=read(key)
  if(Number.isFinite(score)&&score>0&&score<=flight.elapsed)return
  if(!save(key,flight.elapsed))set('#storage',w.storeError)
  displayBest(flight.elapsed)
}
window.addEventListener('storage',e=>{
  if(e.key==='street:'+bestKey(place,level)||!e.key)displayBest()
  if(e.newValue&&/^street:(q:|best:)/.test(e.key))changedSinceClear()
  if(e.key==='street:cleared'){
    cancel()
    $('#query').value=''
    $('#results').replaceChildren()
    busy(false)
    set('#status','')
  }
})
const cancel=()=>{
  task?.abort()
  task=new AbortController()
  $('#recover').disabled=$('#accept').disabled=false
  busy(false)
  return ++ticket
}
function recovery(message=''){
  $('#recovery').hidden=!message
  $('#recover').hidden=!pending
  set('#recovery span',message)
}
// A search can save an answer even when the player never selects a town.
// The old one-step undo and its confirmation belong to the previous data.
function changedSinceClear(){
  if(previous?.clear){
    previous=null
    $('#undoClear').hidden=true
    $('#clear').disabled=false
  }
  set('#cleared','')
}
function remember(clear=false){
  previous={place,flight,town,mode,level,pending,clear}
  $('#restore').hidden=!!clear
  $('#undoClear').hidden=!clear
  $('#clear').disabled=!!clear&&clear.ok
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
  setup(saved.town,saved.place,saved.flight,saved.mode,saved.level)
  if(pending)recovery(w.expired)
  if(saved.clear){
    set('#cleared',await saved.clear.undo()?w.undone:w.storeError)
    displayBest()
    $('#clear').disabled=false
    $('#clear').focus()
  }
  else $('#launch').focus()
}
$('#undoClear').onclick=$('#undo').onclick=undo
function current(){
  return {place,flight,level,mode:mode==='running'?'paused':mode}
}
function snapshot(){
  const data=pending||(mode==='ready'&&!place&&level==='normal'?null:current())
  if(!save(stateKey,data,'sessionStorage'))set('#storage',w.storeError)
}
function paint(){
  const f=flight
  f.calm=calm
  draw(batches,f,mode==='running')
  const angle=wrap(bearing(f,f.target)-f.yaw)
  $('#needle').style.transform='rotate('+angle+'rad)'
  $('#compass').setAttribute('aria-label',Math.abs(angle)<.06?w.compassAhead:angle>0?w.compassRight:w.compassLeft)
  set('#timer',seconds(Math.max(0,Math.ceil(durations[level]-f.elapsed))))
  set('#range',metres(Math.round(dist(f,f.target))))
  $('#bar div').style.width=f.energy+'%'
  $('#bar').setAttribute('aria-label',energyValue(f.energy))
  const label=dist(f,f.target)<45?w.goHome:town.streetOf(f.x,f.z,28)
  set('#sky-label',mode==='running'?label:'')
  set('#message',mode==='running'&&f.elapsed<expires?feedback:'')
}
function notice(text){
  feedback=text
  expires=flight.elapsed+1
}
function switchMode(status){
  mode=status
  flight.duration=durations[level]
  $('#level').value=level
  set('#fileStatus','')
  stage.dataset.mode=mode
  held.clear()
  drag=null
  buttonTurn=0
  const running=mode==='running', paused=mode==='paused'
  if(running)$('#restore').hidden=true
  if(!running&&previous&&!previous.clear)$('#restore').hidden=false
  $('#pilot').hidden=!running
  $('#preview').hidden=running
  $('#reset').hidden=!paused
  set('#outcome',w[mode]||'')
  set('#goal',mode==='ready'?w.go:recap(flight))
  set('#launch span',paused?w.resume:mode==='ready'?w.start:w.restart)
  cancelAnimationFrame(request)
  if(running){
    lastPad=controller()
    last=performance.now()
    request=requestAnimationFrame(loop)
  }
  paint()
  snapshot()
}
function showTown(){
  const preset=presets.find(([lat,lon])=>place&&place.lat===lat&&place.lon===lon)
  const title=preset?w[preset[2]]:place?.title
  set('#town',place ? (town.streetOf(town.home.x,town.home.z)||title.split(',')[0]) : w.sample)
  set('#source',place?w.mapped:w.auto)
  $('#town').title=title||w.sample
  displayBest()
}
function setup(map,location,saved,status,selected=level){
  level=selected
  town=map
  place=location
  batches=scene(map)
  flight=saved||night(town)
  feedback=''
  showTown()
  switchMode(status||(saved?'paused':'ready'))
}
function loop(now){
  if(mode!=='running')return
  let delta=Math.min(.25,Math.max(0,(now-last)/1000))
  last=now
  const pad=controller()
  if(pad.pause&&!lastPad.pause){pause();return}
  if(pad.echo&&!lastPad.echo)echo()
  lastPad=pad
  const input={
    turn:buttonTurn||drag?.turn||pad.turn||(held.has('ArrowRight')||held.has('KeyD'))-(held.has('ArrowLeft')||held.has('KeyA')),
    lift:drag?.lift||pad.lift||held.has('ArrowUp')-held.has('ArrowDown'),
    fast:pad.fast||held.has('ShiftLeft')||held.has('ShiftRight'),calm
  }
  const caught=flight.caught
  while(delta>0&&flight.status==='flying'){
    const dt=Math.min(delta,1/30)
    step(town,flight,input,dt)
    delta-=dt
  }
  if(caught!==flight.caught){signal('moth'); notice(w.success)}
  if(flight.status!=='flying'){
    if(flight.status==='home')recordBest()
    signal(flight.status)
    switchMode(flight.status)
    // A final call can arrive just after landing. Announce the result first,
    // with Fly again one deliberate Tab away.
    $('#outcome').focus({preventScroll:true})
    if(modern)$('#launch').scrollIntoView({block:'nearest'})
    return
  }
  paint()
  request=requestAnimationFrame(loop)
}
function launch(){
  if(mode==='running')return
  changedSinceClear()
  cancel()
  if(pending||!['ready','paused'].includes(mode))remember()
  recovery()
  sound(audible)
  if(mode!=='paused') {
    flight=night(town)
    pulse(flight)
    signal('echo')
  }
  switchMode('running')
  if(!history.state?.flying)history.pushState({flying:true},'')
  stage.scrollIntoView({block:'nearest'})
  $('#call').focus({preventScroll:true})
}
function pause(){
  if(mode==='running'){
    switchMode('paused')
    $('#launch').focus({preventScroll:true})
    if(modern)$('#launch').scrollIntoView({block:'nearest'})
  }
}
function echo(){
  if(mode!=='running')return
  if(call(flight))signal('echo')
  else if(flight.energy<COST)notice(w.wait)
}

$('#launch').onclick=launch
$('#level').onchange=()=>{
  const selected=$('#level').value
  if(!Object.hasOwn(durations,selected)||selected===level)return
  cancel()
  remember()
  setup(town,place,null,'ready',selected)
}
$('#pause').onclick=pause
$('#reset').onclick=()=>{remember();flight=night(town);switchMode('ready'); $('#launch').focus({preventScroll:true})}
$('#call').onclick=echo
$('#sound').onclick=()=>{
  audible=!audible
  sound(audible)
  if(!save('sound',audible))set('#storage',w.storeError)
  press('#sound',audible)
  if(audible)signal('echo')
}
function setCalm(value){
  calm=value
  if(!save('calm',calm))set('#storage',w.storeError)
  press('#calm',calm)
  paint()
}
$('#calm').onclick=()=>setCalm(!calm)
media.addEventListener('change',e=>setCalm(e.matches))
window.addEventListener('keydown',e=>{
  if($('dialog[open]')||e.target.tagName==='SELECT')return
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
window.addEventListener('pagehide',pause)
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
window.addEventListener('popstate',()=>{
  if(history.state?.dialog)return
  if($('dialog[open]'))$('dialog[open]').close()
  else pause()
})
let activeDialog
function show(dialog){
  pause()
  activeDialog=dialog
  if(!history.state?.dialog)history.pushState({...history.state,dialog:true},'')
  dialog.showModal()
}
for(const dialog of document.querySelectorAll('dialog')){
  dialog.addEventListener('close',()=>{
    // A file chooser can hand off to a confirmation in the same frame. Only
    // the last modal owns that history entry, even if both close events queue.
    if(activeDialog!==dialog||dialog.open)return
    activeDialog=null
    if(history.state?.dialog&&!$('dialog[open]'))history.back()
  })
}
for(const [id,name] of [['#help','#guide'],['#change','#places'],['#privacy','#data'],['#file','#backup'],['#share','#send']]){
  $(id).onclick=()=>{
    show($(name))
    if(name==='#places')$('#query').focus()
    if(name==='#backup')set('#backupStatus','')
    if(name==='#send'){
      set('#disclose',place?w.realLink:w.exampleLink)
      set('#copied','')
      $('#link').value=shareURL(streetHash(place,level))
    }
  }
}
$('#copy').onclick=async()=>{
  try{
    await navigator.clipboard.writeText($('#link').value)
    set('#copied',w.copied)
  }catch{
    $('#link').select()
    set('#copied',w.manual)
  }
}
$('#photo').onclick=async()=>{
  pause()
  $('#photo').disabled=true
  try{
    const aspect=canvas.clientWidth/canvas.clientHeight
    const width=Math.min(1800,Math.max(800,Math.round(1440*aspect)))
    const height=Math.min(2200,Math.max(480,Math.round(width/aspect)))
    const still=document.createElement('canvas')
    renderer(still,art,{width,height})(batches,flight)
    await savePicture(still,{title:w.title,caption:mode==='ready'?w.go:recap(flight),credit:place?w.photoCredit:''})
    set('#fileStatus',w.savedFile)
  }catch{set('#fileStatus',w.photoError)}
  finally{$('#photo').disabled=false}
}
$('#saveFlight').onclick=()=>{
  try{
    const text=JSON.stringify({version:1,record:pending||current()})
    download(new Blob([text],{type:'application/json'}),'over-my-street.json')
    set('#backupStatus',w.savedFile)
  }catch{set('#backupStatus',w.fileError)}
}
$('#loadFlight').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  try{
    if(file.size>=100000)throw Error()
    const {version,record}=JSON.parse(await file.text())
    if(version!==1||!usable(record))throw Error()
    if(!$('#backup').open)return
    $('#backup').close()
    receive(record)
  }catch{set('#backupStatus',w.fileError)}
}
function receive(record){
  incoming=record
  set('#sharedTown',record.place?.title||w.sample)
  set('#opening','')
  $('#shareWarning').hidden=!record.place
  show($('#receive'))
}
$('#accept').onclick=()=>{
  if(incoming.place)choose(incoming.place,incoming,false,true)
  else{
    remember()
    setup(sampleTown(),null,incoming.flight,incoming.mode,incoming.level)
    $('#receive').close()
  }
}
$('#receive').onclose=()=>{cancel();incoming=null}
function readLink(){
  if(!location.hash||location.hash==='#game')return
  const info=decodeStreet(location.hash)
  history.replaceState(history.state,'',location.pathname+location.search)
  if(!info){recovery(w.invalidLink);return}
  if(!info.place&&!place&&!pending&&mode==='ready'){
    level=info.level
    switchMode('ready')
    displayBest()
  }else receive(info)
}
window.addEventListener('hashchange',readLink)
function busy(value){
  for(const element of document.querySelectorAll('#places button:not([data-close]),#query'))element.disabled=value
}
$('#places').onclose=()=>{cancel();busy(false); set('#status','')}
async function choose(p,saved=null,cachedOnly=false,shared=false){
  if(!cachedOnly)changedSinceClear()
  const id=cancel()
  busy(true)
  $('#recover').disabled=true
  $('#accept').disabled=true
  const report=message=>shared?set('#opening',message):saved?recovery(message):set('#status',message)
  try{
    const map=await loadTown(p,(i,total)=>{if(id===ticket&&!cachedOnly)report(loading(i,total))},cachedOnly,task.signal)
    if(id!==ticket)return
    if(!map.home){report(w.noRoof);return}
    if(saved?.flight&&dist(onRoof(map.home),saved.flight.target)>.5){report(w.mapChanged);return}
    if(!saved||shared)remember()
    pending=null
    recovery()
    setup(map,p,saved?.flight,saved?.mode,saved?.level)
    $('#places').close()
    $('#receive').close()
  }catch{
    if(id===ticket)report(cachedOnly?w.expired:w.mapError)
  }finally{
    if(id===ticket){busy(false);$('#recover').disabled=$('#accept').disabled=false}
  }
}
function choice(el,p){
  const btn=document.createElement('button')
  btn.textContent=p.title
  btn.onclick=()=>choose(p)
  $(el).append(btn)
}
const presets=[[47.5622,13.6493,'hallstatt'],[35.6595,139.7005,'tokyo'],[52.5219,13.4132,'berlin']]
function showPresets(){
  $('#presets').replaceChildren()
  for(const [lat,lon,id] of presets)choice('#presets',{lat,lon,title:w[id]})
}
showPresets()
$('#search').onsubmit=async e=>{
  e.preventDefault()
  $('#results').replaceChildren()
  const id=cancel()
  set('#status',w.searching)
  busy(true)
  try{
    const results=await search($('#query').value,task.signal)
    if(id!==ticket)return
    changedSinceClear()
    set('#status',results.length?'':w.noResults)
    for(const p of results)choice('#results',p)
  }catch(e){
    if(id===ticket)set('#status',['empty','disabled','range'].includes(e.message)?w[e.message]:w.service)
  }finally{
    if(id===ticket)busy(false)
  }
}
$('#example').onclick=()=>{remember();setup(sampleTown(),null);$('#places').close()}
$('#clear').onclick=async()=>{
  cancel()
  $('#clear').disabled=true
  save('cleared',Date.now())
  const removed=await forget()
  remember(removed)
  $('#results').replaceChildren()
  $('#query').value=''
  setup(sampleTown(),null,null,'ready','normal')
  $('#link').value=''
  incoming=null
  set('#cleared',removed.ok?w.erased:w.storeError)
  $('#undoClear').focus()
}
const saved=read(stateKey,'sessionStorage')
if(usable(saved)&&saved.place)pending=saved
const local=usable(saved)&&!pending?saved:null
setup(sampleTown(),null,local?.flight,local?.mode,local?.level)
if(pending)choose(pending.place,pending,true)
else if(saved&&!usable(saved))recovery(w.damaged)
$('#recover').onclick=()=>{if(pending)choose(pending.place,pending)}
readLink()
$('.still').hidden=true
$('#launch').disabled=false
window.addEventListener('loadout-theme',paint)
document.querySelector('[data-switch]')?.addEventListener('click',pause)
// A language change never discards a flight, pending map or in-memory undo.
async function translateFlight(lang){
  pause()
  const old={...w}
  const chosen=await changeLanguage(lang)
  for(const selector of ['#recovery span','#storage','#cleared','#status']){
    const key=Object.keys(old).find(id=>old[id]===$(selector).textContent)
    if(key)set(selector,w[key])
  }
  feedback=''
  showTown()
  showPresets()
  switchMode(mode)
  return chosen
}
mountFrame(w,{changeLanguage:translateFlight,pending:()=>!!$('#storage').textContent&&mode!=='ready'})
